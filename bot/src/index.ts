import * as dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response } from 'express';
import { middleware, WebhookEvent, MessageEvent, JoinEvent } from '@line/bot-sdk';
import cron from 'node-cron';
import { saveMessage, getTodayMessages, getTodayGroupIds } from './storage';
import { summarizeMessages } from './summarizer';
import { lineClient, sendDailyDigest } from './messenger';

const app = express();

const lineConfig = {
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN!,
  channelSecret: process.env.LINE_CHANNEL_SECRET!,
};

// ────────────────────────────────────────────────
// WEBHOOK
// ────────────────────────────────────────────────
app.post('/webhook', middleware(lineConfig), async (req: Request, res: Response) => {
  // Phải reply 200 ngay lập tức, LINE sẽ retry nếu không nhận được
  res.sendStatus(200);

  const events: WebhookEvent[] = req.body.events;

  for (const event of events) {
    try {
      await handleEvent(event);
    } catch (err) {
      console.error('[Webhook] Lỗi xử lý event:', err);
    }
  }
});

async function handleEvent(event: WebhookEvent): Promise<void> {
  // ── Tin nhắn trong GROUP ──
  if (
    event.type === 'message' &&
    event.message.type === 'text' &&
    event.source.type === 'group'
  ) {
    const msg = event as MessageEvent;
    const groupId = (event.source as any).groupId as string;
    const userId = event.source.userId!;
    const text = (msg.message as any).text as string;

    console.log(`[Group ${groupId.slice(-6)}] User ${userId.slice(-6)}: ${text.slice(0, 60)}`);

    // Lấy tên người gửi
    let userName = `User_${userId.slice(-4)}`;
    try {
      const profile = await lineClient.getGroupMemberProfile(groupId, userId);
      userName = profile.displayName;
    } catch {
      // Tiếp tục với tên mặc định nếu lỗi
    }

    await saveMessage({ groupId, userId, userName, text, timestamp: event.timestamp });
    return;
  }

  // ── DM từ owner ──
  if (
    event.type === 'message' &&
    event.message.type === 'text' &&
    event.source.type === 'user'
  ) {
    const msg = event as MessageEvent;
    const userId = event.source.userId!;
    const text = ((msg.message as any).text as string).toLowerCase().trim();
    const replyToken = msg.replyToken;

    // In ra userId để owner biết ID của mình (chỉ cần lần đầu)
    console.log(`[DM] userId=${userId} | text="${text}"`);

    if (userId !== process.env.OWNER_LINE_USER_ID) {
      // Bot không phản hồi người lạ
      return;
    }

    if (text === '/summary' || text === '/tasks' || text === 'tóm tắt' || text === 'tóm tắt hôm nay') {
      await lineClient.replyMessage({
        replyToken,
        messages: [{ type: 'text', text: '⏳ Đang tổng hợp, chờ xíu nhé...' }],
      });
      await sendOnDemandSummary(userId);
    } else if (text === '/help' || text === 'help') {
      await lineClient.replyMessage({
        replyToken,
        messages: [{
          type: 'text',
          text: '📖 Các lệnh:\n\n/summary — Tóm tắt hôm nay\n/tasks — Công việc của bạn\n/help — Menu này',
        }],
      });
    } else {
      await lineClient.replyMessage({
        replyToken,
        messages: [{ type: 'text', text: 'Nhắn /help để xem các lệnh nhé!' }],
      });
    }
    return;
  }

  // ── Bot được mời vào group ──
  if (event.type === 'join' && event.source.type === 'group') {
    const joinEvent = event as JoinEvent;
    const groupId = (event.source as any).groupId as string;
    console.log(`[Join] Bot vào group: ${groupId}`);

    await lineClient.replyMessage({
      replyToken: joinEvent.replyToken,
      messages: [{
        type: 'text',
        text: `Xin chào mọi người! 👋\nTôi là trợ lý cá nhân của ${process.env.OWNER_NAME}.\nTôi sẽ theo dõi chat và gửi tóm tắt mỗi tối ${process.env.SUMMARY_HOUR}:00 nhé!`,
      }],
    });
  }
}

// ────────────────────────────────────────────────
// SUMMARY ON-DEMAND
// ────────────────────────────────────────────────
async function sendOnDemandSummary(ownerUserId: string): Promise<void> {
  const groupIds = await getTodayGroupIds();

  if (groupIds.length === 0) {
    await lineClient.pushMessage({
      to: ownerUserId,
      messages: [{ type: 'text', text: '📭 Hôm nay chưa có tin nhắn trong nhóm nào.' }],
    });
    return;
  }

  for (const groupId of groupIds) {
    const messages = await getTodayMessages(groupId);
    const summary = await summarizeMessages(messages, process.env.OWNER_NAME!);
    await sendDailyDigest(ownerUserId, summary, `Nhóm ...${groupId.slice(-8)}`);
  }
}

// ────────────────────────────────────────────────
// CRON: Tự động gửi digest theo lịch
// ────────────────────────────────────────────────
const summaryHour = process.env.SUMMARY_HOUR || '18';

cron.schedule(
  `0 ${summaryHour} * * *`,
  async () => {
    console.log(`[Cron] Chạy daily summary lúc ${summaryHour}:00...`);

    const ownerUserId = process.env.OWNER_LINE_USER_ID;
    if (!ownerUserId) {
      console.error('[Cron] OWNER_LINE_USER_ID chưa được set trong .env!');
      return;
    }

    await sendOnDemandSummary(ownerUserId);
    console.log('[Cron] Gửi xong daily summary.');
  },
  { timezone: 'Asia/Ho_Chi_Minh' }
);

// ────────────────────────────────────────────────
// START SERVER
// ────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`\n✅ Bot đang chạy tại port ${PORT}`);
  console.log(`📡 Webhook endpoint: POST /webhook`);
  console.log(`⏰ Daily summary: ${summaryHour}:00 (Asia/Ho_Chi_Minh)`);
  console.log(`👤 Owner: ${process.env.OWNER_NAME || '(chưa set OWNER_NAME)'}\n`);
});
