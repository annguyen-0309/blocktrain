# AgriTrace - Truy xuất nguồn gốc nông sản

AgriTrace là ứng dụng demo quản lý và truy xuất nguồn gốc nông sản bằng blockchain mô phỏng. Dự án gồm frontend React, backend Node.js/Express, MongoDB và xác thực người dùng bằng JWT.

## 1. Công nghệ

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, Express, TypeScript
- Database: MongoDB với Mongoose
- Xác thực: JWT và bcrypt
- Blockchain: mô phỏng Proof of Work
- Triển khai: Docker Compose và Nginx

## 2. Cấu trúc dự án

```text
blocktrain/
├── backend/              # API, xác thực, database và blockchain
├── frontend/             # Giao diện React
├── docker-compose.yml    # MongoDB, backend, seed và frontend
└── README.md
```

## 3. Yêu cầu môi trường

### Chạy bằng Docker

- Docker Desktop
- Docker Compose
- Docker Desktop đang chạy Docker Engine ở chế độ Linux containers

### Chạy thủ công

- Node.js 20 trở lên
- npm
- MongoDB đang chạy ở cổng `27017`

## 4. Chạy bằng Docker

Mở PowerShell tại thư mục dự án:

```powershell
cd D:\blocktrain
docker compose up --build
```

Docker sẽ khởi động MongoDB, backend, service tạo dữ liệu mẫu và frontend.

Chạy ở chế độ nền:

```powershell
docker compose up --build -d
```

Kiểm tra trạng thái:

```powershell
docker compose ps
```

Xem log:

```powershell
docker compose logs backend
docker compose logs frontend
docker compose logs seed
```

Dừng ứng dụng:

```powershell
docker compose down
```

Xóa cả dữ liệu MongoDB trong volume:

```powershell
docker compose down -v
```

Lưu ý: `docker compose down -v` sẽ xóa dữ liệu database hiện tại.

## 5. Địa chỉ truy cập

- Website: http://localhost:5173
- Trang đăng nhập: http://localhost:5173/login
- API health check: http://localhost:4000/api/health
- MongoDB: `localhost:27017`

## 6. Tài khoản mẫu

Service `seed` tự tạo các tài khoản sau:

| Username | Password | Vai trò |
|---|---|---|
| `admin` | `Admin@123` | Quản trị viên |
| `farmer` | `Farmer@123` | Nông hộ |
| `logistics` | `Logistics@123` | Logistics |

Khi mở website, người dùng bắt đầu ở chế độ khách. Muốn vào khu vực quản lý, chọn **Đăng nhập**.

Trong phiên bản hiện tại, chỉ tài khoản `ADMIN` được tạo lô hàng mới. Các vai trò khác chỉ được cập nhật những chặng được phân quyền.

## 7. Luồng sử dụng

### Khách

- Truy cập trang truy xuất nguồn gốc.
- Nhập mã lô hoặc quét QR để xem dữ liệu công khai.
- Không được truy cập trang quản lý.

### Admin

1. Đăng nhập bằng `admin / Admin@123`.
2. Vào trang **Quản lý**.
3. Tạo lô mới với mã lô, tên sản phẩm và dữ liệu gieo trồng.
4. Cập nhật các chặng thu hoạch, đóng gói và phân phối.
5. Tải mã QR của lô hàng.
6. Mở **Explorer** để xem các block.

### Nông hộ và logistics

- Nông hộ có thể cập nhật chặng thu hoạch của lô được giao.
- Logistics có thể cập nhật chặng đóng gói và phân phối.
- Quyền được kiểm tra ở backend, không chỉ ở giao diện.

## 8. Dữ liệu theo từng chặng

### Gieo trồng

- Giống cây
- Mã vùng trồng
- Tên trang trại
- Ngày xuống giống
- Chứng nhận VietGAP

### Thu hoạch

- Ngày thu hoạch
- Sản lượng (kg)
- Kết quả kiểm nghiệm dư lượng thuốc BVTV
- Tên đơn vị thu hoạch

### Đóng gói

- Cơ sở đóng gói
- Quy cách đóng gói
- Ngày đóng gói
- Hạn sử dụng
- Nhiệt độ kho lạnh

### Phân phối

- Đơn vị vận chuyển
- Biển số xe
- Nhiệt độ vận chuyển trung bình
- Siêu thị/Điểm bán lên kệ

Backend kiểm tra trường bắt buộc, ngày tháng, số và giới hạn độ dài dữ liệu trước khi lưu.

## 9. API chính

Base URL:

```text
http://localhost:4000/api
```

### Xác thực

```text
POST /auth/login
```

### Lô hàng

```text
GET  /batches
POST /batches
POST /batches/:batchCode/blocks
```

Các endpoint quản lý yêu cầu header:

```text
Authorization: Bearer <token>
```

### Truy xuất công khai

```text
GET /public/trace/:batchCode
```

### Explorer demo

```text
PATCH /demo/tamper/:blockId
```

Endpoint mô phỏng sửa dữ liệu chỉ dành cho `ADMIN`.

## 10. Chạy thủ công không dùng Docker

### Backend

Đảm bảo MongoDB đang chạy, sau đó mở terminal:

```powershell
cd D:\blocktrain\backend
npm install
copy .env.example .env
npm run seed
npm run dev
```

Backend chạy tại `http://localhost:4000`.

### Frontend

Mở terminal thứ hai:

```powershell
cd D:\blocktrain\frontend
npm install
npm run dev
```

Frontend chạy tại `http://localhost:5173`.

## 11. Build và kiểm thử

Build backend:

```powershell
cd backend
npm run build
```

Build frontend:

```powershell
cd frontend
npm run build
```

Chạy test backend:

```powershell
cd backend
npm test
```

## 12. Biến môi trường backend

Các biến môi trường chính nằm trong `backend/.env`:

```env
PORT=4000
MONGO_URI=mongodb://localhost:27017/agri_trace
JWT_SECRET=change-this-secret-with-at-least-32-characters
JWT_EXPIRES_IN=1d
JWT_ISSUER=agri-trace-api
JWT_AUDIENCE=agri-trace-client
POW_DIFFICULTY=3
```

Trong môi trường production, cần thay `JWT_SECRET` bằng một chuỗi bí mật mạnh và không công khai tài khoản mẫu.
