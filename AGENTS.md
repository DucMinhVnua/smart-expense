# Smart Expense & AI Action Inbox

## Quy tắc cho mọi tác vụ

- Áp dụng cho toàn bộ dự án và mọi thư mục con. Trước khi làm việc, đọc [docs/spec.md](docs/spec.md) và đối chiếu yêu cầu với các mục liên quan. Đây là nguồn chuẩn về sản phẩm, kỹ thuật và đo lường.
- Chỉ triển khai phần được yêu cầu. Nếu yêu cầu thay đổi đặc tả, nêu rõ ảnh hưởng và giữ tài liệu đồng bộ với thay đổi đã thống nhất. Khi bản tóm tắt này lệch với đặc tả, ưu tiên đặc tả.
- Kiểm tra mã, cấu trúc thư mục và lệnh có sẵn trước khi sửa. Giữ các thay đổi không liên quan của người dùng. Không tự khởi tạo ứng dụng hoặc thay stack khi tác vụ chỉ liên quan đến tài liệu.

## Điều phối subagent

- Với yêu cầu triển khai tính năng, agent chính là [Lead](.agents/roles/lead.md). Bắt buộc đọc [workflow](docs/workflow.md) và chủ động tạo subagent Frontend, Backend theo phạm vi và Test để nghiệm thu. Người dùng không cần mở từng tab. Câu hỏi và thay đổi thuần tài liệu không tự kích hoạt quy trình tính năng.
- Agent được giao việc chỉ thực hiện role đã nhận, không tạo agent con. Mọi role tuân thủ các quy tắc chung ở đây. Chỉ Lead duyệt và báo cáo cuối cùng.

## Phạm vi MVP

- Giúp người dùng bận rộn ghi thu chi cá nhân và gia đình bằng văn bản tự nhiên, tìm lại giao dịch và xem tổng kết tháng tự động.
- Hỗ trợ nhập tay, duyệt kết quả AI, tìm kiếm, lọc theo ngày/tháng/năm và danh mục, sửa và xóa giao dịch. Dashboard hiển thị ngân sách tháng theo danh mục và cảnh báo khi mức chi đạt hoặc vượt 80% hạn mức.
- Chưa triển khai nhập giọng nói, đọc ảnh hóa đơn hoặc sổ chi tiêu, báo thức theo giờ, âm thanh tương tác hay A/B test trong v1.

## Kiến trúc và dữ liệu

- Dùng Next.js App Router, TypeScript và Zod. Tổ chức theo tính năng, tách UI, schema và logic nghiệp vụ. Dùng PostgreSQL cho dữ liệu chính, Redis cho cache AI và hỗ trợ giới hạn tần suất. Duy trì khả năng preview và deploy trên Vercel.
- Giữ đúng các trường của `User`, `Category` và `Transaction` theo mục 4 của đặc tả. Phân biệt `expense` với `income`, `ai_assisted` với `manual`. Tôn trọng `currency` và `timezone` của người dùng khi xử lý tiền, ngày và kỳ báo cáo.
- Xác thực bằng cookie `HttpOnly`. Lấy `userId` từ phiên phía server và giới hạn mọi truy vấn đọc, thêm, sửa, xóa theo người dùng. Không tin `userId` do client tự khai. Xử lý yêu cầu AI theo cả người dùng và IP, tránh chia sẻ kết quả cache giữa người dùng.

## Luồng nhập và hợp đồng API

1. Chặn văn bản rỗng. Nếu không có thông tin giao dịch, giải thích rõ và chặn lưu.
2. Khi người dùng chọn **Parse**, gọi `POST /api/ai/parse-expenses` với `{ text: string }`. Trả `{ items: ParsedExpenseItem[], cached: boolean }` hoặc lỗi chuẩn hóa `400/429/500`. Cache kết quả hợp lệ và hướng tới thời gian phản hồi dưới 1,5 giây.
3. Dùng Zod kiểm tra đầu ra AI có mảng `items`. Mỗi phần tử phải khớp kiểu sau.

   ```ts
   type ParsedExpenseItem = {
     amount: number
     type: "expense" | "income"
     categorySlug: string
     note: string
     occurredAt: string
     confidence: number
   }
   ```

4. Khi AI timeout hoặc trả sai định dạng, tự thử lại tối đa một lần. Nếu vẫn lỗi, thông báo rõ và cho phép nhập tay.
5. Hiển thị từng mục để người dùng duyệt và chỉnh sửa. Đánh dấu **Needs Review** khi `confidence < 0.75`. Nếu phát hiện giao dịch tương tự trong thời gian ngắn, cảnh báo và yêu cầu xác nhận trước khi lưu.
6. Chỉ lưu khi người dùng chọn **Save**. Kiểm tra lại dữ liệu phía server. `POST /api/transactions/bulk` nhận `{ items: ValidatedTransactionInput[] }` và trả `{ savedCount: number, transactions: Transaction[] }`.
7. `GET /api/transactions` nhận `month`, `year`, `date` (YYYY-MM-DD), `categorySlug`, `type`, `q` và trả `{ items: Transaction[], summary: MonthlySummary }`. Kiểm tra ngày khớp tháng và năm nếu có theo mục 4 của đặc tả.

## Đo lường và quyền riêng tư

- Dùng PostHog tách biệt với PostgreSQL. Đối chiếu từng thuộc tính sự kiện với mục **Event Tracking (PostHog)** trong đặc tả. Không gửi văn bản nhập, ghi chú, chuỗi tìm kiếm hay nội dung chi tiêu thô nhạy cảm vào analytics.
- Dùng `posthog-node` ở server cho `ai_parse_succeeded`, `ai_parse_failed`, `ai_transactions_saved`, `manual_transaction_saved` và `transaction_quick_undone`. Chỉ ghi nhận lưu thành công sau khi dữ liệu đã được lưu.
- Khi `GET /api/transactions` mất hơn 800 ms, phát `transactions_list_slow` ở server với `latency_ms` và `filter_keys`. Dùng `q_len` cho tìm kiếm.
- Dùng `posthog-js` cho UI và feature flag. Phát `ai_parse_discarded` ở client khi người dùng chủ động bỏ kết quả.
- Giữ cùng `parse_id` xuyên suốt một lượt parse, duyệt, lưu hoặc hủy và sửa/xóa nhanh. Duy trì khả năng đo tỷ lệ parse thành lưu, tỷ trọng AI và nhập tay, tỷ lệ sửa theo độ tin cậy và `edited_fields` (`category`, `price`, `type`), lỗi, chuyển sang nhập tay, sửa/xóa nhanh và độ trễ lưu, lọc.
- Đặc tả có hai mẫu số cho tỷ lệ lỗi AI và chưa định nghĩa sự kiện `ai_parse_submitted`. Khi triển khai chỉ số này, làm rõ công thức trước khi thêm sự kiện hoặc thay đổi cách tính.

## Kiểm tra trước khi hoàn tất

- Với UI, dùng HTML ngữ nghĩa, label và focus phù hợp. Kiểm tra thao tác bằng Tab, Enter, Escape, độ mượt và khả năng truy cập bằng Lighthouse khi có thể.
- Với thay đổi hành vi, bổ sung hoặc cập nhật kiểm thử liên quan. Chú ý các biên 0.75, 80%, 800 ms, giới hạn thử lại, xác nhận trùng, phân quyền và dữ liệu analytics tùy phạm vi.
- Chạy các lệnh lint, kiểm tra kiểu, test và build phù hợp mà dự án cung cấp. Với thay đổi chỉ ở tài liệu, kiểm tra nội dung và đường dẫn tham chiếu. Báo rõ kết quả và phần chưa xác minh.
- Khi thêm hoặc đổi business feature, cập nhật `docs/test-guide.md` trong cùng tác vụ với steps thủ công, kết quả mong đợi, phân quyền/lưu dữ liệu và PostHog nếu liên quan. Làm theo `.agents/skills/business-feature-test-guide/SKILL.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
