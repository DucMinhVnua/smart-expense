# QA TASK-001

## R1

- HEAD 922104f, cả ba SHA-256 khớp [bản tích hợp](../../tasks/TASK-001.md). Contract N/A. Chrome trên Windows, Next.js 16.5.3 production cục bộ, PGlite tạm, AI giả lập, tắt analytics server.
- npm.cmd run test:ledger đạt, mã thoát 0, “Ledger E2E passed”.
- AC-01 đạt. Nhập tay và AI báo lưu 1 giao dịch, sửa và xóa báo đúng nội dung. Đã kiểm tra mã dùng savedCount và CSS cố định theo màn hình.
- AC-02 đạt. Hủy nhập, lỗi lưu 500 giả lập và chờ xác nhận trùng không báo thành công. Thử lưu lại thành công. Ngân sách vẫn báo cập nhật.
- AC-03 đạt. Kiểm tra role status, không nhận focus, tự ẩn, thay thông báo AI bằng xóa và hiển thị trọn ở 390 px. Đối chiếu mã thấy timer 4000 ms được hủy và tạo lại theo revision kể cả khi nội dung giống nhau.
- Hồi quy bộ ledger đạt. Chưa chạy thủ công TX-05 đến TX-08, gồm AI nhiều mục, cuộn danh sách dài ở 320 px và đo thời gian hai lần sửa giống nhau. Không có lỗi hay blocker.
- Kết luận PASS theo E2E và đối chiếu mã.
