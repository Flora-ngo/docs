import { messagingApi } from '@line/bot-sdk';
import { Summary } from './summarizer';
import * as dotenv from 'dotenv';
dotenv.config();

export const lineClient = new messagingApi.MessagingApiClient({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN!,
});

const PRIORITY_ICON: Record<string, string> = {
  high: '🔴',
  medium: '🟡',
  low: '🟢',
};

// Format summary thành tin nhắn text đẹp
export function formatSummary(summary: Summary, groupLabel: string, date: string): string {
  const lines: string[] = [];

  lines.push(`📋 TÓM TẮT NGÀY ${date}`);
  lines.push(`Nhóm: ${groupLabel}`);
  lines.push('─────────────────');

  // Tasks
  if (summary.tasks_for_me.length > 0) {
    lines.push('\n✅ VIỆC CẦN LÀM:');
    summary.tasks_for_me.forEach((t, i) => {
      const icon = PRIORITY_ICON[t.priority] ?? '⚪';
      lines.push(`${i + 1}. ${icon} ${t.task}`);
      if (t.from) lines.push(`   → Từ: ${t.from}`);
      if (t.deadline && t.deadline !== 'Không rõ') lines.push(`   ⏰ Deadline: ${t.deadline}`);
    });
  } else {
    lines.push('\n✅ Không có việc mới được giao hôm nay');
  }

  // Follow-ups
  if (summary.need_to_follow.length > 0) {
    lines.push('\n👀 CẦN THEO DÕI:');
    summary.need_to_follow.forEach((f, i) => {
      lines.push(`${i + 1}. ${f.item}`);
      lines.push(`   → ${f.reason}`);
    });
  }

  // Decisions
  if (summary.decisions_made.length > 0) {
    lines.push('\n🎯 QUYẾT ĐỊNH ĐÃ ĐƯA RA:');
    summary.decisions_made.forEach((d, i) => {
      lines.push(`${i + 1}. ${d}`);
    });
  }

  lines.push('\n─────────────────');
  lines.push(`💬 ${summary.summary}`);

  return lines.join('\n');
}

// Gửi daily digest về DM của owner
export async function sendDailyDigest(
  ownerUserId: string,
  summary: Summary,
  groupLabel: string
): Promise<void> {
  const today = new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const text = formatSummary(summary, groupLabel, today);

  await lineClient.pushMessage({
    to: ownerUserId,
    messages: [{ type: 'text', text }],
  });
}
