# TruongHA · Nhà · Đợt 1

Mở trực tiếp `index.html` bằng file://. Không cần máy chủ, mạng hay Home Assistant. Không điều khiển thiết bị thật.
Chạy `python build.py` trong thư mục này để gộp lại HTML, CSS, JS, Three.js r170, BufferGeometryUtils và giấy phép từ kho cục bộ.
`demo.json` được sinh từ `sites/demo/site.yaml`. Chạy `python build.py --refresh` với PyYAML khi hồ sơ thay đổi.
Mỗi lần dựng đều đọc `twin-plan.js` và phần nội thất của `twin-build.js` ở kho gốc. Nếu các tệp này đổi cấu trúc, kiểm tra lại bộ gộp.
Ba entity phòng trọ lấy từ gói mô phỏng và auto_light.yaml. Xem `ROOMS.md` để đối chiếu phạm vi.

## Dùng thử
- Mở Nhà bằng `#nha` hoặc không có hash. Chạm vào sàn, dấu phòng hoặc dòng trong danh sách. Nút Nhà và nút quay lại trong phòng đưa về tổng quan. Back của trình duyệt đi theo lịch sử.
- Có thể mở trực tiếp `#phong-khach`, `#phong-ngu-master` và `#bep`. Bốn mục đợt 2 báo “Sẽ dựng ở đợt 2”. Phòng trọ ở ngoài căn hộ.
- Mẫu khởi đầu ở chế độ Ở nhà, an ninh tắt, cửa đã khóa. Cảnh Buổi tối trong phòng khách, hai đèn master, rèm master và đèn bếp đang mở. Tải lúc đầu 213 W.
- Công suất tính từ 150 W nền và định mức từng tải bật. Đèn khách dù chỉnh sáng vẫn tính đủ công suất. Khi phòng đạt nhiệt độ đặt, máy đang bật tính 40 W cho quạt. Không mô phỏng quán tính nhiệt.
- Bốn ngữ cảnh trên màn hình Nhà tác động theo blueprint. Đi vắng hỏi về ổ bếp còn bật. Đi ngủ nhắc khóa cửa nếu cần. Có thể xử lý sau từ dòng nhắc trên tổng quan.
- Trong Phòng khách, các cảnh cục bộ, thanh chỉnh sáng và kéo rèm theo phần trăm giữ như bản duyệt. Đèn master, đèn bếp, ổ cắm và rèm master chỉ có hai trạng thái.
- Thử cảnh báo nằm trên thanh bản mẫu, trên điện thoại là tam giác ở góc trái mô hình. Chọn Có khói, Rò rỉ gas hoặc Hết sự cố. Báo gas không thay đổi đèn. Kết thúc thử giữ nguyên thiết bị và khóa.
- Đổi bảng màu Ấm hoặc TruongHA bằng thanh công cụ hay biểu tượng bảng màu. Kéo mô hình để xoay. Dùng Tab, Enter, Space, phím mũi tên, Home và End. Escape đóng hộp thoại hoặc danh sách phòng.
- Từ 1024 px có chế độ xem thử điện thoại. Từ 700 đến 1023 px bảng điều khiển nằm dưới mô hình. Điện thoại ngang 568–1023 px, cao tối đa 500 px dùng hai cột. Cuộn trong bảng nếu cần.
- Mỗi phòng có mô-đun riêng trong `src/`. Một canvas hiển thị và một renderer giữ tối đa bốn cảnh, chỉ vẽ cảnh hiện tại. Luồng gió chuyển động ngắn rồi dừng. Giảm chuyển động bỏ nội suy.
- Thiếu WebGL 2 vẫn dùng được danh sách và bảng điều khiển. Trạng thái chỉ tồn tại trong phiên, tải lại trang để đặt lại. Không mô phỏng lịch, mã tạm, camera hay tự động hóa theo thời gian.

## API kiểm tra
- `window.__home.getState()` trả bản sao với các khóa entity_id, công suất ước tính và các trường room, tab, scene, theme, view.
- `__home.setState({'switch.kitchen_kettle_plug':true})` cập nhật một phần. Thiết bị nhị phân dùng boolean, khóa true là đã khóa, rèm master true là mở. Hai đèn và rèm khách dùng 0–100.
- `__home.setState({'climate.master_bedroom_ac':{on:true,target:25}})` đặt điều hòa. Cảm biến số dùng số, khói và gas dùng boolean.
- `__home.setState({homeScene:'away'})` nhận home, away, movie, sleep. `scene` dùng riêng cho phòng khách với evening, movie, sleep, off.
- `__home.open('bep')` chuyển phòng. `__home.renderInfo()` cho biết WebGL, phòng đang mở, các cảnh đã dựng, số khung hình và trạng thái idle.

## Kiểm tra
- PASS · `python -B build.py --refresh`, `python -B build.py` và `node check.cjs`. Node kiểm tra logic, phép chiếu, vùng chạm và chọn phòng bằng tia với Three.js. Canvas vẽ họa tiết được mô phỏng.
- PASS · `node` đọc mã kiểm thử từ stdin với DOM và renderer mô phỏng, thử chuyển phòng, thẻ, bảng màu, hỏi xác nhận, cảnh báo và dừng khi rảnh.
- PASS · Chromium ở 6 cỡ màn hình cho Nhà, Bếp, Phòng ngủ master và Phòng khách: bố cục, chuyển phòng, Back, bốn ngữ cảnh, khói và gas.
- NOT RUN · Điện thoại thật, Home Assistant và CI.
