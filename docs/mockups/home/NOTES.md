# TruongHA · Nhà · Bản mẫu hoàn chỉnh

Mở trực tiếp `index.html` qua file://. Không cần mạng hay Home Assistant. Tất cả điều khiển đều là giả lập.
Chạy `python build.py` tại đây để gộp CSS, JS, Three.js r170, BufferGeometryUtils và giấy phép từ kho cục bộ.
Khi hồ sơ hoặc biểu giá đổi, chạy `python build.py --refresh` với PyYAML để cập nhật `demo.json` từ `sites/demo/site.yaml` và `core/dashboards/truongha/energy.yaml`.
Mỗi lần dựng đều đọc `twin-plan.js` và phần nội thất của `twin-build.js`. Đối chiếu thiết bị và kịch bản trong `ROOMS.md`.

## Dùng thử
- Mở tổng quan bằng `#nha` hoặc không có hash. Chạm sàn, dấu phòng hay dòng trong danh sách. Nút Nhà và quay lại trong phòng đưa về tổng quan. Back theo lịch sử.
- Mở thẳng `#phong-khach`, `#phong-ngu-master`, `#phong-be`, `#bep`, `#nha-tam`, `#hanh-lang` và `#phong-tro`. Phòng trọ có dòng riêng, ngoài căn hộ.
- `#thiet-bi` nhóm theo phòng, lọc theo loại thiết bị. Chạm tên phòng để mở mô hình. “Đang bật” đếm đèn, điều hòa, TV, ổ cắm và bình nóng lạnh.
- `#nang-luong` cập nhật công suất theo thiết bị. Chạm biểu đồ hoặc dùng phím mũi tên để xem từng giờ. Tổng 24 cột là 11,6 kWh, tương ứng 348 kWh trong 30 ngày minh họa.
- `#lich` cho sửa giờ và chạy thử. Giờ máy đánh dấu việc tiếp theo. Lịch không tự chạy. Đi vắng thì bỏ qua lịch bình nóng lạnh. Có khói hoặc gas thì không bật bình theo lịch hay bật trước điều hòa ở mốc 2 km.
- `#toi` cho sửa và thử mã cửa, đổi bảng màu, xem tối đa 30 thông báo. Mở tab để đánh dấu đã đọc. Tải lại trang để đặt lại mọi thay đổi.
- Bốn tab dừng vẽ 3D và giữ cảnh trong bộ nhớ. Khi có khói, gas hoặc báo động, chạm thanh cảnh báo để về Nhà.
- Khi có cảnh báo, bản mẫu tạm chặn chạy thử lịch, thử mã, khách ra về và chuyển cảnh cả nhà. Riêng Chào buổi sáng bỏ qua khi đi vắng hoặc đang báo động cửa. Nếu ở nhà và có khói hoặc gas, lịch này chỉ tắt an ninh đêm và chuyển về Ở nhà. Còi vẫn kêu đến khi hết sự cố.
- Khởi đầu ở chế độ Ở nhà, cửa đã khóa, an ninh tắt. Phòng khách ở cảnh Buổi tối, phòng master mở rèm và bật cả hai đèn, đèn bếp bật. Đèn phòng bé và nhà tắm sáng 70%, hành lang 60%. Công suất căn hộ ước tính 246 W.
- Phòng trọ có người, cảm biến đo 8 lx, LED sáng 80% màu Mật ong và chế độ tự động đang bật. Giờ máy chỉ quyết định mức sáng khi tự bật lần sau.
- Chạm đèn để bật/tắt, kéo ngang để chỉnh sáng. Dùng Tab, Enter, Space, mũi tên, Page Up/Down, Home và End. Escape đóng hộp thoại hoặc danh sách phòng.
- Đèn sáng ở bất kỳ mức nào cũng tính đủ watt. Phòng trọ không cộng vào công suất căn hộ. Rèm master chỉ mở/đóng. Đổi màu LED bật lại ở mức nhớ gần nhất.
- Đi vắng hỏi về ổ bếp đang bật. Đi ngủ nhắc khóa cửa nếu cần. Xử lý sau từ dòng nhắc trên tổng quan. Nút nguồn trong hành lang chỉ tắt đèn.
- Trong Thử tình huống, chọn Rò rỉ gas rồi Có khói. Còi kêu, cửa mở khóa, đèn và điều hòa giữ nguyên. Thử theo thứ tự ngược lại sau khi chọn Hết sự cố. Đèn đã bật và điều hòa đã tắt do khói sẽ giữ nguyên khi có thêm gas.
- Khói hoặc gas hủy hẹn tắt đèn lối đi. Hết sự cố xóa cả hai cảnh báo, không tự tắt đèn hay khóa lại cửa.
- Chọn Đi vắng hoặc Đi ngủ trước khi thử mở cửa. Tắt báo động khi đèn còn nháy để khôi phục hai đèn. Sau 10 phút, an ninh tự về chế độ trước đó. Khói hoặc gas ngăn báo động đột nhập và dừng nháy đèn. Ảnh người là hình vẽ giả lập. Chọn Đi ngủ trước khi thử đi lại ban đêm.
- Trong Phòng trọ có thêm tình huống vào phòng tối, trời tối dần và rời phòng. Giờ máy quyết định mức tự bật. Muốn thử lại lúc vào, chọn rời phòng trước.
- Các khoảng chờ chạy theo thời gian thực. Mở lại Thử tình huống để mô phỏng nhanh tới mốc kế tiếp, áp dụng cho các bộ đếm đang chạy trong toàn bản mẫu.
- Từ 1024 px có chế độ xem thử điện thoại. Từ 700 đến 1023 px bảng nằm dưới mô hình. Điện thoại ngang 568–1023 px, cao tối đa 500 px dùng hai cột. Hai bảng màu Ấm và TruongHA.
- Một canvas và một renderer. Giữ tối đa bốn cảnh gần nhất, giải phóng hình học, vật liệu, bản đồ bóng và texture riêng khi loại cảnh. Chỉ vẽ khi có thay đổi. Giảm chuyển động bỏ nội suy và nháy đèn.
- Thiếu WebGL 2 vẫn dùng được bảng điều khiển. Không định vị, gửi thông báo thật hoặc mô phỏng quán tính nhiệt.

## API kiểm tra
- `window.__home.getState()` trả bản sao theo entity_id cùng `page`, `room`, `tab`, `scene`, `theme`, `view`, `ledColor`, công suất, `schedules`, `tempCode` (che mã), `notifications` và `unread`.
- `__home.setState({'light.kids_room_light':32})` đặt sáng 0–100. Boolean tắt/bật lại mức nhớ. Rèm khách 0–100, rèm master true là mở, khóa true là đã khóa.
- `__home.setState({'climate.kids_room_ac':{on:true,target:25}})` đặt điều hòa. Có thể đưa số đo và tín hiệu cảm biến vào bằng entity_id để thử phản ứng. Lux null là thiếu số đo.
- `__home.setState({ledColor:[255,120,30],'light.rental_room_bed_led_strip':10})` đặt màu sRGB và độ sáng LED độc lập.
- `__home.setState({homeScene:'away'})` nhận home, away, movie, sleep. `scene` riêng phòng khách nhận evening, movie, sleep, off.
- `__home.open('lich')` mở tab, `__home.open('hanh-lang')` mở phòng trong Nhà. `__home.renderInfo()` báo WebGL, trang, phòng, cảnh đang giữ, số khung và idle.
- Khi Đi vắng, thử `__home.setState({'input_number.distance_to_home':2})` rồi `__home.setState({'input_number.distance_to_home':0,'lock.front_door_lock':false})` để mô phỏng chủ nhà về.

## Kiểm tra đợt này
- PASS · `python build.py --refresh`, `python build.py`, `node check.cjs`. Kiểm tra hình học và phản ứng cũ, danh sách thiết bị, bộ lọc, tải điện, biểu giá, lịch, mã cửa và thông báo. DOM và renderer giả lập kiểm tra điều hướng, giữ nội dung đang sửa và dừng vẽ trên bốn tab.
- PASS · Chromium: bốn tab ở 8 cỡ từ 360 × 740 đến 1920 × 1080; mọi thao tác trên bốn tab ở cỡ web và điện thoại; khói và cửa bị mở cùng lúc. Tổng quan và bảy phòng giữ nguyên bố cục ở 6 cỡ.
- NOT RUN · Điện thoại thật, Home Assistant và CI.
