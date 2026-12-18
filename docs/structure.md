# Cấu trúc Smart Expense

Khung thư mục bám theo [đặc tả MVP](spec.md). Các tệp `.gitkeep` giúp Git giữ thư mục trống. Có thể bỏ chúng khi thêm mã vào cùng thư mục.

## Giao diện và API

Trong `src/app/`, đặt trang ở `page.tsx` và API ở `route.ts`. Trang ghép các thành phần giao diện. Route handler xác thực phiên, kiểm tra đầu vào và gọi logic của tính năng.

| Thư mục trong `src/app/` | Trách nhiệm |
| --- | --- |
| `dashboard/` | Tổng kết tháng, ngân sách và cảnh báo theo danh mục |
| `inbox/` | Nhập văn bản, duyệt, sửa và xác nhận kết quả AI |
| `transactions/` | Nhập tay, tìm kiếm, lọc, sửa và xóa giao dịch |
| `api/ai/parse-expenses/` | POST phân tích văn bản |
| `api/transactions/` | GET danh sách và tổng kết tháng |
| `api/transactions/bulk/` | POST lưu các mục đã duyệt |

## Mã nguồn và dữ liệu

- `src/features/` chia theo `inbox`, `transactions`, `budgets` và `categories`. Mỗi tính năng có `ui/` cho giao diện, `schemas/` cho schema Zod và `server/` cho nghiệp vụ phía máy chủ. Cả nhập tay và lưu từ AI dùng chung logic lưu của `transactions`.
- `src/server/` chứa xác thực, kết nối PostgreSQL, Redis, AI, giới hạn tần suất và PostHog phía máy chủ. Tránh import mã từ các thư mục server vào Client Components.
- `src/client/analytics/` chứa tích hợp PostHog phía trình duyệt. `src/shared/` chứa UI, hàm xử lý tiền và ngày dùng chung.
- `db/migrations/` lưu thay đổi cấu trúc PostgreSQL. `db/seeds/` lưu dữ liệu khởi tạo. `public/` chứa tài nguyên công khai.
- `tests/` chia thành `unit/`, `integration/` và `e2e/`. Dùng dữ liệu giả trong `fixtures/`.
