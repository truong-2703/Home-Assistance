# TruongHA · Nhà · Bản mẫu hoàn chỉnh

Mở trực tiếp `index.html` qua file://. Không cần mạng hay Home Assistant. Tất cả điều khiển đều là giả lập.
Chạy `python build.py` tại đây để gộp CSS, JS, Three.js r170, BufferGeometryUtils và giấy phép từ kho cục bộ.
Khi hồ sơ đổi, chạy `python build.py --refresh` với PyYAML để cập nhật `demo.json` từ `sites/demo/site.yaml`.
Mỗi lần dựng đều đọc `twin-plan.js` và phần nội thất của `twin-build.js`. Đối chiếu thiết bị và kịch bản trong `ROOMS.md`.

## Dùng thử
- Mở tổng quan bằng `#nha` hoặc không có hash. Chạm sàn, dấu phòng hay dòng trong danh sách. Nút Nhà và quay lại trong phòng đưa về tổng quan. Back theo lịch sử.
- Mở thẳng `#phong-khach`, `#phong-ngu-master`, `#phong-be`, `#bep`, `#nha-tam`, `#hanh-lang` và `#phong-tro`. Phòng trọ có dòng riêng, ngoài căn hộ.
- Khởi đầu ở chế độ Ở nhà, cửa đã khóa, an ninh tắt. Phòng khách ở cảnh Buổi tối, phòng master mở rèm và bật cả hai đèn, đèn bếp bật. Đèn phòng bé và nhà tắm sáng 70%, hành lang 60%. Công suất căn hộ ước tính 246 W.
- Phòng trọ có người, cảm biến đo 8 lx, LED sáng 80% màu Mật ong và chế độ tự động đang bật. Giờ máy chỉ quyết định mức sáng khi tự bật lần sau.
- Chạm đèn để bật/tắt, kéo ngang để chỉnh sáng. Dùng Tab, Enter, Space, mũi tên, Page Up/Down, Home và End. Escape đóng hộp thoại hoặc danh sách phòng.
- Đèn sáng ở bất kỳ mức nào cũng tính đủ watt. Phòng trọ không cộng vào công suất căn hộ. Rèm master chỉ mở/đóng. Đổi màu LED bật lại ở mức nhớ gần nhất.
- Đi vắng hỏi về ổ bếp đang bật. Đi ngủ nhắc khóa cửa nếu cần. Xử lý sau từ dòng nhắc trên tổng quan. Nút nguồn trong hành lang chỉ tắt đèn.
- Thử tình huống ở thanh công cụ hoặc biểu tượng tam giác trên điện thoại. Hết sự cố xóa khói và gas, giữ các thiết bị và khóa như sau phản ứng.
- Chọn Đi vắng trước khi thử mở cửa. Có thể tắt báo động tại tổng quan hoặc trong Thử tình huống. Ảnh người là hình vẽ giả lập. Chọn Đi ngủ trước khi thử đi lại ban đêm.
- Trong Phòng trọ có thêm tình huống vào phòng tối, trời tối dần và rời phòng. Giờ máy quyết định mức tự bật. Muốn thử lại lúc vào, chọn rời phòng trước.
- Các khoảng chờ chạy theo thời gian thực. Mở lại Thử tình huống để mô phỏng nhanh tới mốc kế tiếp, áp dụng cho các bộ đếm đang chạy trong toàn bản mẫu.
- Từ 1024 px có chế độ xem thử điện thoại. Từ 700 đến 1023 px bảng nằm dưới mô hình. Điện thoại ngang 568–1023 px, cao tối đa 500 px dùng hai cột. Hai bảng màu Ấm và TruongHA.
- Một canvas và một renderer. Giữ tối đa bốn cảnh gần nhất, giải phóng hình học, vật liệu, bản đồ bóng và texture riêng khi loại cảnh. Chỉ vẽ khi có thay đổi. Giảm chuyển động bỏ nội suy và nháy đèn.
- Thiếu WebGL 2 vẫn dùng được bảng điều khiển. Tải lại để đặt lại trạng thái. Không chạy lịch buổi sáng, mã tạm, định vị, gửi thông báo thật hoặc mô phỏng quán tính nhiệt.

## API kiểm tra
- `window.__home.getState()` trả bản sao theo entity_id cùng room, tab, scene, theme, view, ledColor và công suất ước tính.
- `__home.setState({'light.kids_room_light':32})` đặt sáng 0–100. Boolean tắt/bật lại mức nhớ. Rèm khách 0–100, rèm master true là mở, khóa true là đã khóa.
- `__home.setState({'climate.kids_room_ac':{on:true,target:25}})` đặt điều hòa. Có thể đưa số đo và tín hiệu cảm biến vào bằng entity_id để thử phản ứng. Lux null là thiếu số đo.
- `__home.setState({ledColor:[255,120,30],'light.rental_room_bed_led_strip':10})` đặt màu sRGB và độ sáng LED độc lập.
- `__home.setState({homeScene:'away'})` nhận home, away, movie, sleep. `scene` riêng phòng khách nhận evening, movie, sleep, off.
- `__home.open('hanh-lang')` chuyển phòng. `__home.renderInfo()` báo WebGL, phòng, các cảnh đang giữ, số khung và idle.

## Kiểm tra đợt này
- PASS · `python build.py --refresh`, `python build.py`, `node check.cjs`. Kiểm tra logic, tải, thời gian, hình học, tia nhìn, vùng chạm và lệnh giải phóng tài nguyên bằng Three.js với canvas giả lập.
- PASS · `node` qua stdin với DOM và renderer giả lập, thử bốn hash mới, chuyển phòng, chế độ ngang, giảm chuyển động, thiếu WebGL, thẻ, màu LED, hộp thoại, giới hạn cảnh và dừng khi rảnh.
- PASS · Chromium, 8 màn hình ở 8 cỡ từ 360 × 740 đến 1920 × 1080: bố cục, chuyển phòng, ngữ cảnh, khói, gas, cửa bị mở, đi lại ban đêm và phòng trọ.
- NOT RUN · Điện thoại thật, Home Assistant và CI.
