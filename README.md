# Agri Traceability Blockchain

Phần 1: Backend Node.js, Express, TypeScript, MongoDB/Mongoose và blockchain mô phỏng Proof of Work.

## Chạy backend

```bash
cd backend
npm install
copy .env.example .env
npm run seed
npm run dev
```

Tài khoản mẫu: `admin/Admin@123`, `farmer/Farmer@123`, `logistics/Logistics@123`.

## Chạy toàn bộ bằng Docker

Từ thư mục gốc dự án:

```bash
docker compose up --build
```

Sau khi khởi động:

- Frontend: http://localhost:5173
- Backend: http://localhost:4000/api/health
- MongoDB: localhost:27017

Service `seed` tự động tạo 3 tài khoản mẫu trong MongoDB. Dữ liệu MongoDB được lưu trong volume `mongodb_data`.
