# Điều phối tính năng

Lead thực hiện các bước trong phiên đang chạy. Đổi trạng thái Markdown không tự kích hoạt agent. Chỉ Lead ghi trạng thái tổng. Thay <ID> bằng mã duy nhất như TASK-001. Mọi đường dẫn tính từ gốc repo.

## 1. Chuẩn bị

- Lead tạo docs/tasks/<ID>.md từ [mẫu task](templates/task.md), trạng thái `draft`. Ghi mục tiêu, AC đo được, phạm vi loại trừ, baseline Git, lệnh kiểm tra và người sở hữu từng file. Kiểm tra thay đổi có sẵn để giữ nguyên việc của người dùng.
- Nếu có giao tiếp giữa các phần, Lead chốt docs/contracts/<ID>.md theo [mẫu contract](templates/contract.md). Nếu không, ghi N/A và lý do. Chỉ chuyển `ready-for-dev` khi AC, phạm vi và phiên bản contract đã rõ.
- Mặc định dùng chung workspace. Mỗi file chỉ có một người ghi, kể cả src/shared, schema, test helper và lockfile. Nếu hai việc phụ thuộc cùng file, xếp tuần tự. Lead xếp lịch riêng cho build, typecheck và E2E dùng chung .next hoặc DB.
- Nếu dùng worktree riêng, kiểm tra quyền ghi, git worktree list, nhánh, HEAD và thay đổi cục bộ. Chỉ định đường dẫn tuyệt đối cho từng role. Đồng bộ role, task, contract và baseline đã duyệt tới từng nơi, xác nhận cùng phiên bản trước khi làm. Khi được phép commit và tích hợp, nhận hash từng role, tích hợp vào nhánh dành cho task, chuyển xung đột cho chủ file. Đồng bộ bản tích hợp sang QA và nhận lại cả test lẫn report. Nếu chưa đủ quyền, dùng workspace chung từ đầu. Không tự reset, commit, push hay sửa nhánh ngoài phạm vi được phép.

## 2. Giao việc và nhận kết quả

- Ngay khi sẵn sàng, Lead chuyển `in-progress`, gọi công cụ tạo subagent theo [mẫu giao việc](templates/assignment.md). Chọn [frontend](../.agents/roles/frontend.md), [backend](../.agents/roles/backend.md) theo phạm vi và [test](../.agents/roles/test.md) để lập kế hoạch. Chạy song song phần độc lập. Nếu công cụ chỉ nhận prompt, giao rõ đường dẫn role tương ứng. Nếu không có delegation, ghi `blocked` và báo giới hạn thực tế.
- Ưu tiên context mới (fork_turns=none khi có). Gửi đường dẫn, phiên bản và AC thay vì toàn bộ hội thoại. Đọc quy tắc bắt buộc và phần mã liên quan. Mục tiêu 100–300 từ mỗi giao việc, tối đa khoảng 250 từ mỗi báo cáo, giữ đủ bằng chứng. Không đưa bí mật, dữ liệu thật hay log thô vào tài liệu.
- Lead lưu mã agent và chờ thông báo. FE/BE ghi [handoff](templates/handoff.md) riêng rồi gửi tóm tắt trực tiếp. QA gửi kế hoạch và chờ bản tích hợp. Báo ngay blocker kèm tác động và đề xuất. Lead giải quyết hoặc ghi `blocked` kèm bước tiếp tục. Chỉ hỏi người dùng khi cần quyền hoặc quyết định của họ.
- Nếu contract cần đổi, dừng phần bị ảnh hưởng. Lead đánh giá, cập nhật spec khi đã thống nhất, tăng phiên bản contract, đồng bộ và yêu cầu các role xác nhận lại. Bỏ kết quả cũ bị ảnh hưởng và quay về bước 2.

## 3. Review và tích hợp

Lead chuyển `in-review` khi đủ handoff. Đối chiếu diff với AC, contract, quyền truy cập, dữ liệu, analytics và kiểm tra từng role. Nếu lỗi, thực hiện bước 4 phần sửa lỗi. Nếu đạt, tích hợp và ghi mã bản kiểm thử rồi chuyển `ready-for-test`.

Dùng commit sạch hoặc mã vòng R1, R2… kèm HEAD, danh sách file và SHA-256 nội dung thay đổi kể cả file mới, đánh dấu file xóa. Cố định mã sản phẩm trong lúc QA chạy. Loại báo cáo và tài liệu điều phối khỏi danh sách. Mọi thay đổi mã hoặc test sau khi chạy đều cần kiểm tra lại.

## 4. Kiểm thử và sửa lỗi

- Lead giao lại QA mã bản tích hợp và chuyển `testing`. QA ghi docs/reports/<ID>/test.md theo [mẫu QA](templates/test-report.md). Nếu thiếu môi trường hoặc chưa chạy đủ AC, đánh dấu BLOCKED và ghi rõ cách tiếp tục.
- Nếu review yêu cầu sửa hoặc QA báo FAIL, Lead chuyển `changes-requested`, gửi mã lỗi, AC, bằng chứng và kết quả mong đợi cho đúng agent bằng followup_task nếu có. Lỗi test giao QA, lỗi contract quay về bước 1. Chuyển `in-progress` khi bắt đầu sửa. Dùng agent mới với handoff gần nhất nếu agent cũ không còn khả dụng.
- Sau sửa, cập nhật handoff, quay lại bước 3 rồi QA chạy lại ca lỗi và hồi quy. Sau hai lần sửa cùng lỗi chưa đạt, Lead kiểm tra nguyên nhân, dữ liệu và giả định trước khi thử hướng khác. Không hạ AC hay lặp lại cùng cách sửa.

## 5. Nghiệm thu

Lead kiểm tra PASS đúng bản cuối và đủ AC, kiểm tra diff cuối, kết quả lint, typecheck, test, build và test:ledger theo phạm vi. Xác nhận docs/test-guide.md đã cập nhật với thay đổi nghiệp vụ. Nếu có lỗi quay lại bước 4. Nếu thiếu kiểm tra bắt buộc, ghi `blocked`. Chỉ khi đạt và không còn blocker mới ghi `done` cùng docs/reports/<ID>/final-review.md theo [mẫu nghiệm thu](templates/final-review.md) và báo người dùng.

Khi khôi phục phiên, Lead đọc task, contract, handoff và report mới nhất, đối chiếu với Git trước khi tiếp tục từ bước chưa đạt.
