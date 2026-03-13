import Redis from 'ioredis';
import * as dotenv from 'dotenv';
dotenv.config();

// Kết nối Upstash Redis (TLS port 6380)
const redisUrl = process.env.REDIS_URL || '';
const redisToken = process.env.REDIS_TOKEN || '';

let parsedHost = 'localhost';
let parsedPort = 6379;
try {
  const url = new URL(redisUrl);
  parsedHost = url.hostname;
  parsedPort = parseInt(url.port) || 6380;
} catch {
  console.warn('[Storage] REDIS_URL không hợp lệ, dùng localhost');
}

const redis = new Redis({
  host: parsedHost,
  port: parsedPort,
  password: redisToken,
  tls: redisUrl.startsWith('rediss://') ? {} : undefined,
  lazyConnect: true,
});

redis.on('error', (err) => {
  console.error('[Redis] Lỗi kết nối:', err.message);
});

redis.on('connect', () => {
  console.log('[Redis] Đã kết nối thành công');
});

export interface Message {
  groupId: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: number;
}

// Key Redis theo ngày: "messages:GROUP_ID:2024-01-15"
function getDayKey(groupId: string): string {
  const today = new Date().toISOString().split('T')[0];
  return `messages:${groupId}:${today}`;
}

// Lưu 1 tin nhắn, giữ 48 giờ
export async function saveMessage(msg: Message): Promise<void> {
  const key = getDayKey(msg.groupId);
  await redis.rpush(key, JSON.stringify(msg));
  await redis.expire(key, 60 * 60 * 48);
}

// Lấy toàn bộ tin nhắn hôm nay của 1 group
export async function getTodayMessages(groupId: string): Promise<Message[]> {
  const key = getDayKey(groupId);
  const raw = await redis.lrange(key, 0, -1);
  return raw.map((r) => JSON.parse(r) as Message);
}

// Lấy danh sách group IDs có tin nhắn hôm nay
export async function getTodayGroupIds(): Promise<string[]> {
  const today = new Date().toISOString().split('T')[0];
  const keys = await redis.keys(`messages:*:${today}`);
  // key format: "messages:GROUP_ID:DATE"
  return keys.map((k) => k.split(':')[1]).filter(Boolean);
}

export default redis;
