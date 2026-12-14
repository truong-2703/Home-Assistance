# TruongHA · Phòng khách

Mở trực tiếp `index.html`. Chạy `python build.py` trong thư mục này để tạo lại trang bằng Python 3.
Trình dựng gộp `src/`, `living-room.json`, Three.js r170 và BufferGeometryUtils từ `core/www/digital-twin/vendor/` vào một tệp ngoại tuyến.

## Bố cục

- Từ 1024 px, Web là mặc định. Thanh bên có năm mục. Bấm tên phòng để chọn phòng, bấm Escape để đóng danh sách.
- TV và nút tắt hết nằm cạnh tên phòng. Ngữ cảnh ở đầu cột bên phải, tiếp theo là đèn, rèm và điều hòa.
- Dùng Web / Điện thoại cạnh bảng màu để so sánh với khung điện thoại rộng 390 px.
- Từ 700 đến 1023 px, các nhóm điều khiển nằm dưới phòng. Dưới 700 px, dùng các thẻ và thanh điều hướng dưới cùng như bản điện thoại.
- Riêng màn hình rộng 568–1023 px và cao tối đa 500 px, phòng nằm bên trái cạnh thanh biểu tượng, các thẻ điện thoại và nhóm đang chọn nằm bên phải. Khi xoay máy vẫn giữ thẻ đang mở. Trên Web từ 1024 px, cửa sổ thấp cho phép cuộn riêng cột điều khiển.
- Các bố cục dùng chung trạng thái, phần tử điều khiển, canvas và cảnh 3D. Đổi kích thước hoặc bảng màu vẫn giữ ngữ cảnh và thẻ đã chọn.

## Thao tác

- Kéo phòng để xoay, thả để trở về. Bấm dấu trên thiết bị để bật hoặc tắt. Trên web, công tắc TV và dấu TV luôn đồng bộ.
- Bấm thẻ đèn để tắt hoặc khôi phục độ sáng gần nhất. Kéo ngang để chỉnh sáng. Kéo hai bên rèm ra ngoài để mở.
- Dùng Tab để chuyển nút, Enter hoặc Space để kích hoạt. Phím mũi tên, Home và End điều khiển thanh trượt và các thẻ điện thoại.
- Chọn bảng màu Ấm hoặc TruongHA ở góc trên phải. Trên điện thoại, dùng biểu tượng bảng màu phía trên mô hình.
- Buổi tối là mặc định, đèn chính 80%, đèn trang trí 55%, rèm mở. Xem phim bật TV và điều hòa 25°C. Đi ngủ giữ máy ở 27°C.
- Tắt hết đóng rèm và tắt các thiết bị. Thay đổi thiết bị bằng tay bỏ chọn ngữ cảnh.

## Giới hạn và kiểm tra

- Chỉ Phòng khách có dữ liệu. Các mục chưa có báo “Chưa có trong bản mẫu”. Nhiệt độ 29°C và độ ẩm 68% cố định.
- Không kết nối thiết bị thật hoặc lưu trạng thái khi tải lại. Nếu thiếu WebGL 2, các điều khiển vẫn dùng được.
- Góc nhìn web thay đổi theo tỉ lệ vùng vẽ. Hình dừng khi ổn định, trừ luồng gió lúc làm mát. Chế độ giảm chuyển động giữ luồng gió tĩnh.
- Đã kiểm tra phép chiếu Three.js với kích thước ước tính từ CSS và thử logic bằng Node với DOM và bộ vẽ mô phỏng. Đã kiểm tra bằng Chromium ở 14 cỡ màn hình, dọc và ngang. Chưa thử trên điện thoại thật.

## API kiểm thử

- `window.__room.getState()` trả bản sao trạng thái. `setState({scene:'movie'})` áp dụng ngữ cảnh. `renderInfo()` cho biết WebGL và số khung hình.
- `main`, `accent`, `curtain` nhận 0–100, trong đó 100 là mở hết rèm. `tv`, `ac` là boolean, `target` từ 16 đến 30.
- `scene` nhận evening, movie, sleep, off hoặc null. `tab` nhận lights, curtain, ac, scenes. `theme` nhận warm hoặc brand. `view` nhận web hoặc phone trên màn hình rộng.
