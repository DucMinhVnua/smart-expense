# Technical & Product Spec: Smart Expense & AI Action Inbox

## 1. Problem & Target User
- **Target user:** cá nhân người dùng bận rộn không muốn ghi chép sổ sách việc chi tiêu cá nhân và gia đình.
- **Core problem:** Vấn đề ghi lại chi tiêu thường phức tạp, quản lý khó dẫn đến việc tìm kiếm và thống kê cuối tháng khó khăn.
- **Goal:** Cho phép sử dụng ngôn ngữ tự nhiên để ghi chép thống kê, dễ dàng theo dõi chi tiêu, tổng kết cuối tháng tự động.

## 2. Scope

## In-Scope (MVP)
- Nhập chi tiêu theo ngôn ngữ tự nhiên -> AI bóc tách giao dịch (số tiền, loại thu/chi, danh mục, ngày tháng, số tiền, ghi chú).
- Màn hình **Human-in-the-loop** cho phép user chỉnh sửa item sau khi nhập chi tiêu xong.
- Danh sách giao dịch cho phép lọc theo ngày/tháng/năm, tìm kiếm, sửa, xóa.
- Dashboard ngân sách hàng tháng theo từng danh mục + cảnh báo nếu đạt 80% ngưỡng.
- Tracking các core event.

## Out-Scope (chưa làm ở v1)
- Sử dụng giọng nói thay vì chỉ nhập text.
- Chụp ảnh parse thông tin từ bill hoặc sổ chi tiêu.
- Hẹn báo thức nhắc nhở theo giờ.
- Âm thanh tương tác.
- Cache data AI parse với Redis.
- Thêm A/B test.

## 3. Core User Flows & Edge Cases

### Flow chính: Nature Language -> Review -> Save
1. User nhập text (VD: *"Trưa ăn bún chả 60k"*, *"Tối đi liên hoan 120.000đ"*) -> click **Parse**.
2. Hệ thống trả về danh sách item có cấu trúc (confidence < 0.75 đánh dấu **Needs Review**).
3. User sửa nếu cảm thấy không hợp lý, còn không click **Save**.

### Phản hồi sau khi thay đổi giao dịch
Sau khi server xác nhận lưu (nhập tay hoặc AI), sửa hoặc xóa, hiển thị một thông báo nổi có thể đóng và không lấy focus. Khi lưu, hiển thị số giao dịch đã lưu. Thông báo tự ẩn sau 4 giây kể từ lần thành công gần nhất. Hủy, lỗi và yêu cầu xác nhận trùng không tạo thông báo thành công.

### Edge cases
**1. Input rỗng hoặc không chứa thông tin giao dịch** thông báo rõ ràng và không cho submit.

**2. AI trả sai format hoặc timeout** tự động retry tối đa 1 lần nếu vẫn lỗi thì thông báo rõ ràng tới user.

**3. Giao dịch bị trùng lặp trong thời gian ngắn** thông báo tồn tại giao dịch tương tự để xác nhận.

## 4. Data Model & API Contracts

### Entities
- `User`: `id`, `currency`, `timezone`, `monthly_budget`
- `Category`: `id`, `name`, `slug`, `budget_limit`
- `Transaction`: `id`, `user_id`, `category_id`, `amount`, `type` (`expense` | `income`), `note`, `occurred_at`, `source` (`ai_assisted` | `manual`)

### AI Structured Output Contract (Zod)
- `items[]`: `{ amount: number, type: "expense" | "income", categorySlug: string, note: string, occurredAt: string, confidence: number }`

### API Contracts (Cốt lõi)
- `POST /api/ai/parse-expenses`: Input `{ text: string }` -> Output `{ items: ParsedExpenseItem[], cached: boolean }` (hoặc lỗi chuẩn hóa `400/429/500`) - Bóc tách chi tiêu từ văn bản bằng AI. UI và API giới hạn 200 ký tự trước khi cắt khoảng trắng. UI hiển thị bộ đếm.
- `POST /api/transactions/bulk`: Input `{ items: ValidatedTransactionInput[] }` -> Output `{ savedCount: number, transactions: Transaction[] }` - Lưu nhiều giao dịch đã duyệt cùng lúc.
- `GET /api/transactions`: Query `month`, `year`, `date` (YYYY-MM-DD), `categorySlug`, `type`, `q` -> Output `{ items: Transaction[], summary: MonthlySummary }` - Lấy danh sách giao dịch & tổng hợp tháng.

### Chi tiết API Phase 6
- GET mặc định trả tháng hiện tại theo múi giờ user. Chỉ truyền year để lấy cả năm. date phải khớp month/year nếu có. Summary gồm income, expense theo bộ lọc, currency, timezone, monthlyBudget và limits theo danh mục của tháng.
- Mỗi item gửi lên gồm amount, type, categorySlug, note và occurredAt (ISO có múi giờ hoặc YYYY-MM-DD). Ngày không kèm giờ được lưu lúc 12 giờ trưa địa phương.
- Parse trả thêm header X-Parse-Id và X-Review-Signature. Khi lưu AI, gửi thêm review gồm parseId, signature, original (items gốc), reviewMs. Server xác minh chữ ký theo user và so sánh theo thứ tự item. Nhập tay không gửi review.
- PATCH /api/transactions/[id] nhận một item. DELETE cùng URL xóa giao dịch thuộc phiên hiện tại. Cùng ngày địa phương, loại, số tiền và danh mục được coi là tương tự. Khi nhận 409 với code duplicate, chỉ gửi lại với confirmDuplicate=true sau khi người dùng xác nhận.
- PUT /api/budgets nhận period (YYYY-MM), monthlyBudget dùng chung các tháng và limits (slug → số tiền theo tháng). Giá trị null để xóa hạn mức, danh mục không gửi giữ nguyên. Hiển thị tổng hạn mức chi khi nhập và số tiền còn lại hoặc vượt. Nếu có ngân sách tổng, tổng hạn mức tháng đang chỉnh không được vượt ngân sách (400 “Danh mục vượt quá ngân sách”, không lưu thay đổi). Tự bổ sung danh mục mặc định còn thiếu khi đặt hạn mức, từ chối slug lạ.
- Mốc sửa/xóa nhanh là 5 phút từ khi lưu. ai_transactions_saved bổ sung edited_items theo thứ tự confidence và review_latency_ms. manual_transaction_saved bổ sung after_ai_error. Không gửi nội dung giao dịch, giá trị tìm kiếm hoặc ngày cụ thể vào PostHog.

## 5. Non-Functional Requirements

- **Performance:** AI parse/response phản hồi < 1.5s, thao tác trên màn hình không bị giật lag.
- **Caching:** Cache kết quả phản hồi cho AI.
- **Security:** Auth qua `HttpOnly`, actions thêm/sửa/xóa luôn kèm theo `userId`, AI handle luôn kèm theo userId/Ip.
- **Accessibility (a11y):** Thao tác đầy đủ bằng bàn phím (`Tab`, `Enter`, `Escape`), dùng semantic HTML và label/focus hợp lý sẽ đo bằng `Lighthouse` tool.

## Metrics

### Success Metrics (Đo hiệu quả cốt lõi)
- **Parse-to-Save Rate:** Tỷ lệ lượt parse AI dẫn tới lưu giao dịch thành công (`ai_transactions_saved / ai_parse_succeeded`, đối chiếu qua `parse_id`).
- **AI vs. Manual Share:** Tỷ trọng giao dịch tạo qua AI so với tổng giao dịch (`ai_transactions_saved / (ai_transactions_saved + manual_transaction_saved)`), phản ánh mức độ AI thay thế nhập tay.
- **Item Edit Rate:** Tỷ lệ item AI bị người dùng sửa trước khi lưu (`edited_item_count / saved_count` trên event `ai_transactions_saved`), đặc biệt theo dõi riêng nhóm `confidence < 0.75` và phân rã theo `edited_fields` (`category`, `price`, `type`) để hiệu chỉnh ngưỡng và prompt.

### Event Tracking (PostHog)
- Sử dụng **PostHog** (`posthog-js` ở client cho UI/feature flag, `posthog-node` ở server cho các API route), tách biệt khỏi PostgreSQL và không lưu nội dung chi tiêu thô nhạy cảm trong event properties.
- **Các sự kiện cốt lõi:**
  - `ai_parse_succeeded`: Bắn ở server khi parse AI thành công (`user_id`, `parse_id`, `variant`, `item_count`, `confidence`, `cached`, `latency_ms`).
  - `ai_parse_failed`: Bắn ở server khi request parse lỗi, timeout hoặc sai schema, limit quota (`user_id`, `parse_id`, `variant`, `error_category`, `http_status`, `latency_ms`).
  - `ai_transactions_saved`: Bắn ở server khi lưu giao dịch từ AI (`user_id`, `parse_id`, `variant`, `saved_count`, `has_edit`, `edited_item_count`, `edited_fields` [`category`, `price`, `type`], `confidence`).
  - `ai_parse_discarded`: Bắn ở client khi người dùng chủ động hủy/bỏ kết quả AI (`user_id`, `parse_id`, `variant`, `reason`).
  - `manual_transaction_saved`: Bắn ở server khi lưu giao dịch nhập tay (`user_id`, `saved_count`, `after_ai_discarded`).
  - `transaction_quick_undone`: Bắn ở server khi người dùng xóa/sửa giao dịch AI trong thời gian ngắn sau khi lưu (`user_id`, `parse_id`, `variant`, `action_type`).
  - `transactions_list_slow`: Bắn ở server khi `GET /api/transactions` vượt ngưỡng chậm (`latency_ms > 800`), kèm `filter_keys` (`month`, `year`, `categorySlug`, `q_len`) và `latency_ms`.

### Guardrail Metrics
- **AI Error & Timeout Rate:** Tỷ lệ request parse lỗi, timeout hoặc sai schema (`ai_parse_failed / (ai_parse_succeeded + ai_parse_failed)`), phân loại theo `error_category` và `latency_ms`.
- **AI Misparse / Quick Undo Rate:** Tỷ lệ giao dịch AI phải sửa trước khi lưu (`has_edit`, `edited_fields`) hoặc bị xóa/sửa nhanh ngay sau khi lưu (`transaction_quick_undone`), bắt ca gen sai nhưng vẫn lưu.
- **List & Filter Latency (Slow Query Guardrail):** Theo dõi số lần và tần suất `transactions_list_slow` của `GET /api/transactions` theo các bộ lọc (`month`, `year`, `categorySlug`, `q`) để kịp thời tối ưu index/query khi dữ liệu tăng.

### Guardrail Metrics (Phanh an toàn)
- **AI Error / Timeout Rate:** Tỷ lệ request parse lỗi, timeout hoặc sai schema (`ai_parse_failed / ai_parse_submitted`).
- **Fallback-to-Manual Rate:** Tỷ lệ người dùng chuyển sang tạo thủ công sau khi AI lỗi hoặc trả kết quả không đạt.
- **Quick Undo / Delete Rate:** Tỷ lệ giao dịch vừa lưu bị sửa/xóa nhanh trong vài phút (bắt ca lưu nhầm).
- **Save Latency:** Thời gian hoàn tất từ lúc mở luồng duyệt đến lúc lưu thành công không bị xấu đi.

## 7. Technical

### Technical
- **Frontend:** Next.js (App Router) + TypeScript, zod, cấu trúc phân tách rõ ràng theo feature/schema/UI.
- **Backend & Data:** PostgreSQL (lưu dữ liệu chính) + Redis (cache kết quả AI & hỗ trợ rate limit).
- **Infra:** Deploy và preview trên Vercel.
- **Analytics & Experimentation**: PostHog (Cloud hoặc SDK posthog-js + posthog-node)
