# Phát triển Smart Expense

Dùng Node.js 22.13 trở lên trong nhánh 22 LTS và chạy `npm ci`.
Chạy `npm run dev` rồi mở http://localhost:3000.

Trước khi chạy ứng dụng, điền cấu hình local
theo `env.template` và giữ khóa thật ngoài Git. Lệnh `npm run check:env`
kiểm tra định dạng cấu hình Neon, Better Auth, Google OAuth, Gemini
và PostHog. Lệnh này bỏ qua Redis và chưa kiểm tra kết nối.

- `npm run lint` và `npm run typecheck` kiểm tra mã nguồn.
- `npm run format:check` kiểm tra định dạng. Chạy `npm run format` để sửa.
- `npm test` chạy kiểm thử với dữ liệu giả.
- `npm run build` tạo bản production. Chạy `npm start` để xem bản build.

## Google OAuth

Chạy migration trước khi đăng nhập. Đặt BETTER_AUTH_URL và NEXT_PUBLIC_APP_URL
thành http://localhost:3000. Trong Google Cloud, đặt origin trùng địa chỉ này
và đăng ký chính xác http://localhost:3000/api/auth/callback/google.
Khi triển khai, dùng URL HTTPS của ứng dụng và secret riêng cho môi trường đó.

Mở /login, đăng nhập bằng Google rồi kiểm tra /api/me trả về id và tên.
Sau khi đăng xuất, /api/me phải trả 401 và / chuyển về /login.
Trang riêng tư dùng requireUser(), API dùng currentUser() và trả 401 nếu thiếu
phiên. Luôn giới hạn truy vấn theo id lấy từ phiên.

## PostgreSQL

Ứng dụng dùng `DATABASE_URL` qua pool. Migration, seed và Studio dùng
`DIRECT_DATABASE_URL`. Kiểm tra đúng nhánh Neon trước khi ghi dữ liệu.

1. Sửa `src/server/db/schema.ts`, chạy `npm run db:generate` và xem SQL trong
   `db/migrations`. Lưu cả SQL và thư mục meta vào Git.
2. Chạy `npm test` để thử migration và seed trên PGlite trong bộ nhớ.
3. Chạy `npm run db:migrate` rồi `npm run db:seed` trên database đích.
   Seed chỉ thêm danh mục còn thiếu theo slug, giữ nguyên dữ liệu đã có.
4. Dùng `npm run db:studio` để xem bảng khi cần.

Schema xuất user, account, session, verification cho adapter Better Auth.
Danh mục mặc định dùng chung. category_budgets lưu hạn mức riêng theo
người dùng, danh mục và ngày đầu tháng theo múi giờ người dùng.
Giao dịch AI lưu parse_id dạng UUID để liên kết sự kiện sửa hoặc xóa nhanh.
Các truy vấn nghiệp vụ phải giới hạn theo user_id lấy từ phiên server.

## Phân tích giao dịch

Chạy migration 0001 trước khi thử POST /api/ai/parse-expenses. Dùng phiên
đăng nhập và JSON `{"text":"Ăn phở 60k"}`. Chỉ dùng dữ liệu giả khi thử
Gemini Free Tier. API gửi nội dung đến Gemini và không lưu giao dịch.
Kết quả gồm items và cached. Giữ X-Parse-Id, X-Review-Signature và items gốc
để lưu sau khi duyệt. Lỗi 400, 401, 429 và 500 trả về trường error.

Giới hạn ban đầu là 10 lượt/user và 30 lượt/IP mỗi phút. Dùng IP do Vercel
cung cấp. Khi chạy local hoặc thiếu IP, tất cả dùng chung một hạn mức IP.
Bảng ai_limits chỉ giữ mã HMAC, mốc phút và số lượt. Cache hợp lệ tối đa
200 kết quả trong 15 phút trên mỗi tiến trình, tách theo user và ngày địa phương.
Cache không được chia sẻ giữa các instance.

Server gửi ai_parse_succeeded hoặc ai_parse_failed sau khi trả phản hồi.
confidence là mảng theo thứ tự giao dịch. UI sẽ gọi discardParse khi người
dùng chủ động bỏ kết quả. Không truyền ghi chú hay nội dung nhập vào PostHog.

## Kiểm thử giao dịch

Sau khi chạy `npm run build`, dùng `npm run test:ledger` với Chrome đã cài.
Bài test chạy Next.js tại 127.0.0.1:3791, PostgreSQL tạm bằng PGlite tại
127.0.0.1:55791 và phiên Better Auth chỉ tồn tại trong database thử nghiệm.
Phản hồi Gemini được giả lập. Tiến trình test tắt analytics server.
Trong ứng dụng thường, nút lưu sẽ ghi dữ liệu vào database đã cấu hình.
