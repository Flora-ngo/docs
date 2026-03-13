import Anthropic from '@anthropic-ai/sdk';
import { Message } from './storage';
import * as dotenv from 'dotenv';
dotenv.config();

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface TaskItem {
  task: string;
  from: string;
  deadline: string;
  priority: 'high' | 'medium' | 'low';
}

export interface FollowItem {
  item: string;
  reason: string;
}

export interface Summary {
  tasks_for_me: TaskItem[];
  need_to_follow: FollowItem[];
  decisions_made: string[];
  summary: string;
}

// Trả về summary rỗng khi không có messages
function emptySummary(note: string): Summary {
  return {
    tasks_for_me: [],
    need_to_follow: [],
    decisions_made: [],
    summary: note,
  };
}

// Gọi Claude để phân tích transcript và trả về JSON
export async function summarizeMessages(
  messages: Message[],
  ownerName: string
): Promise<Summary> {
  if (messages.length === 0) {
    return emptySummary('Hôm nay không có tin nhắn nào trong nhóm.');
  }

  // Gộp messages thành transcript
  const transcript = messages
    .map((m) => {
      const time = new Date(m.timestamp).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Ho_Chi_Minh',
      });
      return `[${time}] ${m.userName}: ${m.text}`;
    })
    .join('\n');

  const prompt = `Bạn là trợ lý cá nhân của ${ownerName}.
Phân tích đoạn chat nhóm sau và trả về JSON hợp lệ (chỉ JSON thuần, không có markdown):

<chat>
${transcript}
</chat>

Trả về JSON theo format sau:
{
  "tasks_for_me": [
    {
      "task": "mô tả việc cần làm",
      "from": "tên người giao",
      "deadline": "deadline nếu có, nếu không ghi 'Không rõ'",
      "priority": "high | medium | low"
    }
  ],
  "need_to_follow": [
    {
      "item": "điều cần theo dõi",
      "reason": "tại sao cần theo dõi"
    }
  ],
  "decisions_made": ["quyết định 1", "quyết định 2"],
  "summary": "tóm tắt ngắn 2-3 câu về ngày hôm nay"
}

Quy tắc:
- Chỉ liệt kê tasks liên quan đến ${ownerName} hoặc được mention/giao trực tiếp cho họ
- priority "high" khi có từ: gấp, urgent, ngay, hôm nay, deadline gần
- Viết tiếng Việt tự nhiên
- Nếu không có gì → trả về mảng rỗng, KHÔNG bịa`;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = response.content[0].type === 'text' ? response.content[0].text : '{}';

    // Xử lý nếu Claude wrap trong markdown fences
    const cleaned = raw.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();

    return JSON.parse(cleaned) as Summary;
  } catch (err) {
    console.error('[Summarizer] Lỗi:', err);
    return emptySummary('Không thể tạo tóm tắt lúc này. Thử lại sau nhé!');
  }
}
