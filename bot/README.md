# LINE Personal Assistant Bot

Bot LINE theo dõi group chat và tóm tắt công việc hàng ngày bằng Claude AI.

## Setup nhanh

**1. Clone và cài dependencies:**
```bash
git clone <repo-url>
cd bot
npm install
```

**2. Tạo file `.env` từ template:**
```bash
cp .env.example .env
# Mở .env và điền đầy đủ các key
```

**3. Chạy bot (development):**
```bash
npm run dev
```

**4. Expose ra internet để LINE gọi webhook (dùng ngrok):**
```bash
ngrok http 3000
# Copy URL https://xxx.ngrok-free.app
```

**5. Điền Webhook URL vào LINE Developers Console:**
```
https://xxx.ngrok-free.app/webhook
```

## Hướng dẫn đầy đủ

Xem tại: [line-chatbot/overview](/line-chatbot/overview)

## Lệnh bot

Nhắn DM với bot:
- `/summary` hoặc `tóm tắt` — Xem tóm tắt hôm nay
- `/tasks` — Danh sách công việc
- `/help` — Menu trợ giúp

## Deploy lên Railway

```bash
# Đẩy code lên GitHub → kết nối Railway → điền Variables → done
```

Xem chi tiết: [line-chatbot/step5-deploy](/line-chatbot/step5-deploy)
