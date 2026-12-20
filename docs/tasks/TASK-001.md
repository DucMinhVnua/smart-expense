# TASK-001 — Thông báo thành công giao dịch

- Trạng thái done. Lịch sử draft → ready-for-dev → in-progress → in-review → ready-for-test → testing → done.
- Workspace chung develop 922104f sạch. Contract N/A vì dùng lại refresh(message), không đổi API, DB, PostHog.
- AC-01 Thêm tay hoặc lưu AI thành công hiện một thông báo nổi đúng số lượng. Sửa và xóa thành công hiện đúng nội dung sẵn có kể cả khi cuộn trang.
- AC-02 Không báo thành công mới khi hủy, lỗi hay đang chờ xác nhận trùng. Giữ thông báo ngân sách hiện có.
- AC-03 Thông báo có role status, không lấy focus, tự ẩn sau 4 giây, thao tác tiếp theo thay thông báo và tính lại thời gian kể cả cùng nội dung. Vừa màn hình nhỏ.
- Frontend /root/frontend sở hữu workspace.tsx, UI thông báo và CSS liên quan, docs/handoffs/TASK-001/frontend.md. Backend không cần thay đổi.
- QA /root/test sở hữu tests/e2e/ledger.ts, docs/test-guide.md và docs/reports/TASK-001/test.md.
- Lead chạy lint, typecheck, test, build rồi QA chạy test:ledger trên bản tích hợp.

## R1 tại 922104f — SHA-256
- .\src\app\globals.css 81505E503FBA34BCA7B768842CB8E5AC8A79E76B2FA3F213A2451E69E87291B8
- .\src\shared\ui\workspace.tsx 891D0D36FBE8CF11E18BE03BE03CB49907339D5FB3A0EC7F8FD05E9FA2B2FA66
- .\tests\e2e\ledger.ts 512622DE9B8F94A926C9CB836BF92D47E1CD3FC4BB34A98EE72639FD2761CC5F
