# Hướng dẫn kiểm thử Smart Expense

Tài liệu này dùng để kiểm thử thủ công các luồng giao diện, API, phân quyền và PostHog. Đánh dấu trạng thái trong cột kết quả và ghi lại lỗi kèm bước tái hiện.

## 1. Chuẩn bị

1. Dùng tài khoản Google được thêm làm Test user trong Google Auth Platform.
2. Chạy `npm run check:env` rồi `npm run dev`.
3. Mở `http://localhost:3000` và đăng nhập.
4. Dùng dữ liệu giả khi thử Gemini Free Tier. API gửi nội dung nhập cho Gemini.
5. Nên có hai tài khoản thử nghiệm A và B để kiểm tra quyền sở hữu dữ liệu.
6. Mở Neon để kiểm tra bản ghi; mở PostHog Project → Activity hoặc Events để xem sự kiện.

### Quy ước ghi nhận

| Trạng thái | Ý nghĩa |
|---|---|
| Chưa chạy | Chưa thực hiện test |
| Đạt | Kết quả đúng như mong đợi |
| Không đạt | Sai mong đợi, ghi bước tái hiện và ảnh/chứng cứ |
| Bỏ qua | Không thể kiểm tra, ghi rõ lý do |

Không dùng giao dịch thật để kiểm thử. Sau test, xóa các bản ghi thử bằng giao diện ứng dụng.

## 2. Checklist màn hình và luồng chính

| ID | Screen | Steps test | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| AUTH-01 | Đăng nhập `/login` | Mở trang khi chưa đăng nhập, chọn “Đăng nhập bằng Google”, đăng nhập bằng Test user | Google hoàn tất OAuth, quay về Dashboard, hiện đúng tên tài khoản | Chưa chạy |
| AUTH-02 | Bảo vệ trang và API | Khi đăng xuất, mở `/dashboard`, gọi `GET /api/me`, `GET /api/transactions` | Trang riêng tư chuyển đến `/login`; API trả `401` | Chưa chạy |
| AUTH-03 | Đăng xuất | Mở menu tài khoản, chọn đăng xuất, tải lại trang | Trở về đăng nhập; session hiện tại bị thu hồi | Chưa chạy |
| AUTH-04 | Phân quyền | Đăng nhập A tạo một giao dịch; đăng nhập B mở lịch sử và thử PATCH/DELETE ID của A | B không thấy, sửa hoặc xóa được dữ liệu của A. API trả `404` cho bản ghi không thuộc B | Chưa chạy |
| NAV-01 | Điều hướng | Dùng sidebar desktop và thanh điều hướng mobile mở Tổng quan, Trợ lý AI, Giao dịch, Ngân sách | Đúng màn hình, trạng thái điều hướng hiện tại rõ ràng | Chưa chạy |
| DASH-01 | Dashboard `/dashboard` | Ghi nhận khoản thu và chi trong tháng hiện tại; tải Dashboard | Tổng thu, tổng chi, số dư ngân sách và giao dịch gần đây khớp danh sách theo tháng | Chưa chạy |
| DASH-02 | Dashboard | Đặt hạn mức danh mục; tạo chi tiêu đạt 79%, đúng 80%, và trên 80% | Cảnh báo chưa xuất hiện ở 79%; xuất hiện ở 80% và trên 80% | Chưa chạy |
| AI-07 | Khung AI | 1. Dán 201 ký tự. 2. Xóa một ký tự. | Bộ đếm dừng ở 200/200 rồi giảm còn 199/200. Không tự gửi yêu cầu AI. | Chưa chạy |
| AI-01 | Trợ lý AI `/inbox` | Để trống, nhập dấu cách, thử phân tích; sau đó nhập `Ăn phở 60k` | Input rỗng không gửi request; input hợp lệ trả danh sách có số tiền, loại, danh mục, ngày và confidence | Chưa chạy |
| AI-02 | Trợ lý AI | Nhập `Sáng ăn phở 60k, trưa uống cafe 35k` | Hiện hai giao dịch để duyệt, chưa có giao dịch nào được lưu | Chưa chạy |
| AI-03 | Duyệt kết quả AI | Với kết quả có confidence dưới `0.75`, thử lưu khi chưa sửa; sửa danh mục hoặc số tiền rồi lưu | Mục dưới `0.75` có nhãn Needs Review; thay đổi được lưu sau xác nhận | Chưa chạy |
| AI-04 | Lỗi AI và nhập tay | Khi Gemini trả lỗi/quota, chọn nhập thủ công và lưu một khoản | Hiện thông báo có thể hiểu được; luồng nhập tay hoạt động | Chưa chạy |
| AI-05 | Hủy kết quả | Phân tích thành công rồi chọn Hủy; thử thêm trường hợp chuyển sang nhập tay | Không lưu giao dịch; quay lại/đi tới đúng màn hình; gửi event discard đúng lý do | Chưa chạy |
| AI-06 | Giao dịch tương tự | Lưu một giao dịch, phân tích lại cùng loại, danh mục, số tiền và ngày | Cảnh báo giao dịch tương tự; chỉ lưu sau khi xác nhận | Chưa chạy |
| MAN-01 | Nhập thủ công `/manual` | Mở từ Dashboard, Giao dịch và Trợ lý AI; điền số tiền, danh mục, ngày, ghi chú rồi lưu | Lưu thành công; quay về lịch sử; giao dịch xuất hiện sau tải lại | Chưa chạy |
| MAN-02 | Hủy nhập thủ công | Mở nhập thủ công từ Dashboard/Ngân sách/Giao dịch/Trợ lý AI rồi bấm Hủy | Quay lại màn hình vừa mở trước đó | Chưa chạy |
| TX-01 | Giao dịch `/transactions` | Tìm bằng ghi chú hoặc danh mục; lọc theo khoản thu/chi và danh mục | Danh sách chỉ hiện bản ghi phù hợp; không gửi nội dung tìm kiếm vào analytics | Chưa chạy |
| TX-02 | Lọc thời gian | Chọn ngày cụ thể, tháng/năm, và Cả năm | Kết quả và tổng thu/chi đúng; ngày dùng timezone của user | Chưa chạy |
| TX-03 | Sửa giao dịch | Sửa ghi chú, loại, danh mục, số tiền, ngày; lưu rồi tải lại | Giá trị mới tồn tại trong Neon và phản ánh đúng trong danh sách/tổng kết | Chưa chạy |
| TX-04 | Xóa giao dịch | Xóa một giao dịch, xác nhận, tải lại | Bản ghi không còn trong danh sách và tổng kết được cập nhật | Chưa chạy |
| TX-05 | Thông báo lưu | 1. Làm MAN-01. 2. Chờ thông báo ẩn. 3. Lưu cả hai mục của AI-02 trong môi trường thử. | Sau mỗi lần lưu, lịch sử hiện một thông báo nổi “Đã lưu 1 giao dịch.” hoặc “Đã lưu 2 giao dịch.” tương ứng. Tải lại thấy đủ dữ liệu của A, B không thấy (AUTH-04). | Chưa chạy |
| TX-06 | Lịch sử ở chiều rộng 320 px | 1. Cuộn cuối danh sách dài. 2. Thực hiện TX-03 rồi TX-04. 3. Kiểm tra focus và Tab. | “Đã cập nhật giao dịch.” rồi “Đã xóa giao dịch.” hiện trọn trong màn hình, có role status, không lấy focus hay cản Tab. | Chưa chạy |
| TX-07 | Thời gian thông báo | 1. Sửa ghi chú một giao dịch. 2. Sau khoảng 2 giây sửa lại lần nữa. 3. Theo dõi tới giây thứ 6. | Chỉ một thông báo. Dù cùng nội dung, thông báo vẫn hiện ở giây thứ 4 tính từ lần đầu, tự ẩn sau 4 giây tính từ lần sau. | Chưa chạy |
| TX-08 | Hủy, trùng, lỗi | 1. Chờ thông báo cũ ẩn. 2. Mở xóa rồi hủy. 3. Làm AI-06 và dừng trước xác nhận. 4. Trong môi trường thử, chặn yêu cầu POST /api/transactions/bulk bằng DevTools khi lưu tay. | Không có thông báo thành công mới, không thay đổi dữ liệu hay phát event lưu. Cảnh báo trùng và lỗi kết nối vẫn hiện ở bước tương ứng. | Chưa chạy |
| BUD-01 | Ngân sách `/budgets` | Thiết lập ngân sách tổng và hạn mức danh mục; lưu, tải lại | Giá trị được lưu; hạn mức danh mục thuộc user và tháng đã chọn | Chưa chạy |
| BUD-02 | Danh mục ngân sách | Mở modal thiết lập | Có danh mục chi tiêu; Salary và Bonus không xuất hiện; Đầu tư và Khác vẫn có | Chưa chạy |
| BUD-04 | Thiết lập ngân sách | 1. Tháng trống, đặt tổng 100, ăn uống 60, đi lại 41. 2. Đổi 41 thành 40 và lưu. 3. Mở lại, xóa 40. | Tổng 101, vượt 1, báo “Danh mục vượt quá ngân sách” và khóa lưu. Tổng 100 lưu được. Xóa xong còn dư 40. | Chưa chạy |
| BUD-05 | PUT /api/budgets trên DB thử | 1. Sau BUD-04, chỉ gửi hạn mức đi lại 41 với tổng 100. 2. Thử slug lạ. 3. Tải lại và kiểm tra bằng tài khoản khác. | Lần đầu 400 vượt ngân sách, lần sau 400 danh mục không tồn tại. Dữ liệu cũ giữ nguyên, tài khoản khác không thấy hạn mức này. | Chưa chạy |
| BUD-03 | Modal ngân sách | Mở ở desktop và mobile; cuộn đến danh mục cuối; đóng bằng X, Hủy và Escape | Tiêu đề/nút lưu không bị cuộn khỏi khung; nội dung không bị che hoặc làm lệch trang | Chưa chạy |
| UI-01 | Responsive và bàn phím | Kiểm tra ở 320px, 390px và desktop; dùng Tab, Enter, mũi tên, Escape | Không tràn ngang; focus rõ; dropdown/lịch dùng được bằng bàn phím | Chưa chạy |

## 3. Kiểm thử API

Thực hiện khi đã đăng nhập và dùng DevTools Network hoặc Postman có cookie session. Không chép cookie vào báo cáo.

| ID | API | Steps test | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| API-01 | `POST /api/ai/parse-expenses` | Gửi `{ "text": "Ăn phở 60k" }` | `200`, `{items, cached}`, có `X-Parse-Id` và `X-Review-Signature` | Chưa chạy |
| API-02 | Parse validation | Gửi body thiếu text, text rỗng, text trên 200 ký tự hoặc field `userId` | Trả `400`; không gọi Gemini với input sai; client không thể khai userId | Chưa chạy |
| API-03 | Rate limit | Gửi quá 10 request/user/phút hoặc quá 30 request/IP/phút | Trả `429`; PostHog ghi `ai_parse_failed` với `error_category` phù hợp | Chưa chạy |
| API-04 | `POST /api/transactions/bulk` | Gửi một item manual hợp lệ, sau đó nhiều item hợp lệ | Trả `savedCount` và transactions đã lưu | Chưa chạy |
| API-05 | Review signature | Sửa `original`, `parseId` hoặc signature trước khi gửi lưu AI | Server từ chối, không tạo giao dịch | Chưa chạy |
| API-06 | Duplicate | Gửi giao dịch giống bản ghi đã có; sau đó gửi lại với xác nhận | Lần đầu `409` và `code: duplicate`; lần xác nhận lưu đúng một lần | Chưa chạy |
| API-07 | `GET /api/transactions` | Thử query `month`, `year`, `date`, `categorySlug`, `type`, `q`; thử ngày không hợp lệ | Query hợp lệ trả items và summary; ngày sai trả `400` | Chưa chạy |
| API-08 | `PATCH/DELETE /api/transactions/[id]` | Cập nhật/xóa bản ghi của user hiện tại; thử ID user khác | Bản ghi hiện tại thay đổi; ID user khác không truy cập được | Chưa chạy |
| API-09 | `PUT /api/budgets` | Lưu ngân sách tổng và hạn mức; gửi slug không hợp lệ, amount âm, salary/bonus | Dữ liệu hợp lệ lưu; payload không hợp lệ bị từ chối | Chưa chạy |

## 4. Kiểm thử PostHog

### A. Mở đúng project và xem event

1. Mở PostHog Cloud, chọn organization **Smart Expense** và project tương ứng môi trường đang test. Kiểm tra URL project để tránh nhầm Dev với Production.
2. Chọn **Activity** hoặc **Events** ở thanh điều hướng. Trong Activity, dùng bộ lọc event. Trong Events, chọn event name rồi mở event gần nhất.
3. Mở chi tiết sự kiện và kiểm tra `distinct_id`, `user_id`, thời gian, event name và properties. App dùng user ID làm PostHog `distinct_id`.
4. Sau thao tác, đợi vài giây rồi refresh danh sách. Nếu event chưa có, kiểm tra project/host/token, đăng nhập đúng user và xem request ingestion trong DevTools → Network trước khi đánh dấu lỗi.
5. Mỗi parse có UUID `parse_id`. Dùng cùng ID để tìm `ai_parse_succeeded` rồi event save/discard/quick undo tương ứng. Không chỉ dựa vào event count.
6. Có thể xem payload trong Network, nhưng không chụp/chia sẻ cookie, token hay dữ liệu giao dịch.

### B. Các thao tác kiểm thử cụ thể

Trước mỗi ca, ghi lại giờ bắt đầu và user test. Mỗi thao tác dùng dữ liệu giả.

| Ca | Steps thực hiện | Xác nhận trong PostHog |
|---|---|---|
| Parse thành công | Mở Trợ lý AI, nhập `QA cafe 35k`, bấm Phân tích. Chưa lưu kết quả | Tìm `ai_parse_succeeded` sau thời điểm test. Ghi `parse_id`, xác nhận `item_count > 0`, `confidence` là mảng, `cached` là boolean và `latency_ms` là số |
| Cache hit | Gửi lại chính xác cùng câu trong cùng server process, cùng user/ngày/model. Phân tích lần hai | Event thành công mới có `cached=true`. Nếu request tới instance khác hoặc cache đã hết hạn, ghi “Bỏ qua” vì cache theo process |
| Parse không có giao dịch | Nhập `QA thời tiết đẹp`, bấm Phân tích | UI báo không có giao dịch; nếu server nhận request và trả lỗi `empty`, có `ai_parse_failed`, `error_category=empty`, `http_status=400` |
| Input không hợp lệ | Thử text rỗng hoặc vượt 200 ký tự. UI thường chặn trước khi gửi | Nếu request được gửi tới API thì `ai_parse_failed` với `input`/`400`; input bị UI chặn không tạo event server. Ghi rõ trường hợp đã test |
| Quota/rate limit | Chỉ trong môi trường test, vượt quota theo user/IP | Response `429`, event `ai_parse_failed`, `error_category=limit` hoặc `quota`, `http_status=429`. Không cố tạo tải trên Production |
| Lưu AI không sửa | Parse câu giả, ghi lại `parse_id`, bấm lưu | Có một `ai_transactions_saved` cùng `parse_id`, `saved_count` đúng, `has_edit=false`, `edited_item_count=0` |
| Lưu AI có sửa | Parse; sửa amount, category hoặc type; lưu | Cùng `parse_id`; `has_edit=true`; `edited_fields` chỉ liệt kê trường thay đổi; `edited_items` và `confidence` theo thứ tự item |
| Bỏ kết quả | Parse thành công rồi bấm Hủy | Có `ai_parse_discarded`, cùng `parse_id`, `reason=cancel`; không có `ai_transactions_saved` cho lượt này |
| Chuyển nhập tay sau khi bỏ | Parse thành công, chọn Nhập thủ công, lưu khoản giả | Có `ai_parse_discarded` với `reason=switch_to_manual`, sau đó `manual_transaction_saved` có `after_ai_discarded=true` |
| Fallback nhập tay sau lỗi AI | Gặp lỗi AI thật trong môi trường test, chọn nhập tay và lưu | Có `ai_parse_failed`; `manual_transaction_saved` có `after_ai_error=true`. Nếu không tạo lỗi an toàn được, bỏ qua ca này |
| Lưu thủ công bình thường | Mở Nhập thủ công từ một màn hình không liên quan AI, lưu một khoản | Có `manual_transaction_saved`, `saved_count=1`, `after_ai_discarded=false`, `after_ai_error=false` |
| Sửa giao dịch AI nhanh | Lưu AI rồi sửa trong vòng 5 phút | Có `transaction_quick_undone`, cùng `parse_id`, `action_type=edit` |
| Xóa giao dịch AI nhanh | Lưu AI rồi xóa trong vòng 5 phút | Có `transaction_quick_undone`, cùng `parse_id`, `action_type=delete` |
| Xóa/sửa manual nhanh | Sửa hoặc xóa giao dịch manual trong 5 phút | Không phát `transaction_quick_undone`, vì giao dịch manual không có `parse_id` |
| API chậm | Chọn bộ lọc/đọc danh sách và quan sát duration trong Network. Chỉ dùng môi trường test có kiểm soát nếu cần vượt 800ms | Chỉ request trên 800ms có `transactions_list_slow`; kiểm tra `latency_ms`, `filter_keys`, `q_len`. Không được có giá trị tìm kiếm |
| API nhanh | Thực hiện request dưới hoặc bằng 800ms | Không có `transactions_list_slow` cho request đó |

#### Đọc kết quả event

- Parse thành công và lưu AI dùng cùng `parse_id`; parse discarded cũng dùng ID của lượt parse đó.
- `edited_fields` chỉ báo tên trường, không có giá trị trước/sau. Note hoặc ngày được tính vào `edited_item_count` nhưng không thêm tên vào danh sách category/price/type.
- Event thất bại gửi từ server qua tác vụ nền sau response. Chờ hoàn tất trước khi kết luận event thiếu.
- `ai_parse_discarded` gửi từ trình duyệt. Kiểm tra request ingestion trong DevTools → Network nếu event không xuất hiện.
- `manual_transaction_saved` chỉ xuất hiện sau khi transaction đã commit thành công.

| ID | Hành động | Event cần thấy | Thuộc tính cần kiểm tra | Không được có |
|---|---|---|---|---|
| PH-01 | Parse thành công, kể cả cache hit | `ai_parse_succeeded` | `user_id`, `parse_id`, `variant`, `item_count`, `confidence`, `cached`, `latency_ms` | Text nhập, ghi chú, số tiền cụ thể, raw AI response |
| PH-02 | Parse sai input, lỗi schema/provider, quota | `ai_parse_failed` | `user_id`, `parse_id`, `variant`, `error_category`, `http_status`, `latency_ms` | Input hoặc lỗi provider chứa prompt |
| PH-03 | Bỏ kết quả AI hoặc chuyển nhập tay | `ai_parse_discarded` | `user_id`, cùng `parse_id`, `variant`, `reason` | Text nhập và ghi chú |
| PH-04 | Lưu AI chưa chỉnh | `ai_transactions_saved` | Cùng `parse_id`, `saved_count`, `has_edit=false`, `edited_item_count=0`, `confidence` | Ghi chú/số tiền giao dịch |
| PH-05 | Sửa kết quả AI rồi lưu | `ai_transactions_saved` | `has_edit`, `edited_item_count`, `edited_fields` gồm `category`, `price`, `type` tương ứng, `edited_items`, `review_latency_ms` | Giá trị cũ/mới hoặc nội dung giao dịch |
| PH-06 | Lưu nhập tay | `manual_transaction_saved` | `user_id`, `saved_count`, `after_ai_discarded`, `after_ai_error` | Ghi chú và số tiền |
| PH-07 | Sửa/xóa giao dịch AI trong 5 phút | `transaction_quick_undone` | Cùng `parse_id`, `action_type` là `edit` hoặc `delete` | Nội dung hoặc ID giao dịch nhạy cảm |
| PH-08 | Đọc danh sách chậm hơn 800ms | `transactions_list_slow` | `latency_ms`, `filter_keys`, `q_len` | Giá trị query `q`, ngày cụ thể, ghi chú |
| PH-09 | Đọc danh sách nhanh | Không có `transactions_list_slow` | Không ghi event khi thời gian `<= 800ms` | — |

### Kiểm tra không rò rỉ dữ liệu

- Tìm kiếm bằng chuỗi dễ nhận diện như `QA-PRIVATE-9472`, sau đó kiểm tra event properties và URL analytics. Chuỗi chỉ được dùng cục bộ trong test, không nhập dữ liệu tài chính thật.
- Kiểm tra PostHog autocapture/session recording đã tắt.
- Xác nhận events server phát sau khi thao tác database thành công. Request lưu thất bại không được có `ai_transactions_saved` hoặc `manual_transaction_saved`.
- So sánh `ai_parse_succeeded.parse_id` với `ai_transactions_saved.parse_id` khi lưu cùng parse.
- Với lượt parse bỏ, so sánh `ai_parse_succeeded.parse_id` với `ai_parse_discarded.parse_id` và xác nhận không có event save cùng lượt.
- Event PostHog hiện được tạo bằng server/client SDK tại thời điểm thao tác. Không giả định có event khi UI chặn thao tác trước khi request được gửi.

## 5. Smoke test nhanh

1. Đăng nhập Google.
2. Nhập tay một khoản chi thử, xác nhận nó tồn tại sau khi reload.
3. Kiểm tra AI-07 rồi phân tích một câu có hai giao dịch giả, sửa một trường, lưu và đối chiếu PostHog.
4. Tạo giao dịch tương tự, xác nhận cảnh báo rồi lưu có chủ ý.
5. Tạo giao dịch AI, xóa trong 5 phút và kiểm tra quick undo event.
6. Kiểm tra BUD-04 rồi thiết lập ngân sách danh mục, tạo chi tiêu đạt 80%, kiểm tra cảnh báo.
7. Kiểm tra TX-05 đến TX-08. Lọc, tìm kiếm, sửa và xóa; xác nhận kết quả và quyền sở hữu.
8. Đăng xuất, thử mở route riêng tư và API.

## 6. Ghi nhận lỗi

Mỗi lỗi nên kèm ID test, môi trường, kích thước màn hình, tài khoản thử (A/B, không ghi email thật), bước tái hiện, kết quả mong đợi, kết quả thực tế và ảnh/payload đã loại bỏ secrets cùng dữ liệu chi tiêu.

## 7. Giới hạn cần lưu ý khi đọc kết quả

- UI giao dịch được nối với Neon; hãy chỉ dùng dữ liệu QA và dọn sau khi chạy.
- Gemini Free Tier có quota; nếu gặp `429`, ghi lại và bỏ qua các bước cần AI cho đến khi quota hồi phục.
- Cache parse nằm trong bộ nhớ từng tiến trình. Lượt gọi giống nhau có thể không cache nếu request đến instance khác hoặc server vừa khởi động.
- `ai_parse_discarded` chỉ được gửi khi đã có kết quả parse kèm `parse_id`.
- `transactions_list_slow` chỉ phát khi request vượt 800ms. Muốn kiểm tra, dùng môi trường test hoặc truy vấn lớn có kiểm soát, không cố tình làm chậm production.
- Đặc tả chưa định nghĩa `ai_parse_submitted`; không suy ra AI error rate từ event này.
