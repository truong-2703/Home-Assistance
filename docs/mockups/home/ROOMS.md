# Căn hộ nhà anh Minh · Đối chiếu demo
Nguồn thiết bị, tọa độ và tải là `sites/demo/site.yaml`. Kích thước theo tim tường (m), Bắc hướng ban công (−z).
Dùng `twin-plan.js` cho bố trí, `twin-build.js` và `twin-devices.js` cho hình khối. Mặt bằng 12 × 9, tường cắt ở 1,25.
Tất cả thiết bị căn hộ là giả lập. Hồ sơ demo chỉ bật/tắt đèn căn hộ. Theo quyết định của chủ sản phẩm, bản mẫu chỉnh sáng 0–100% cho cả chín đèn, nhớ mức gần nhất khi bật lại. Cảm biến chỉ đọc.
Điều hòa có tắt/làm mát, đặt 16–30 °C bước 1, chế độ ngủ 26 °C. Các số đo dưới đây là giá trị ban đầu.

## Phòng khách · 5,2 × 5,3
Cửa trượt Bắc 3 ra ban công 5,2 × 1,2 có cây, bàn ghế. Thông bếp, sảnh và hành lang.
Sofa, ghế đơn, thảm, bàn trà, kệ TV, kệ sách, cây. Bản duyệt cách điệu kích thước và góc ghế.
- `light.living_room_main_light` Đèn chính 18 W, `light.living_room_accent_light` Đèn trang trí 12 W.
- `cover.living_room_curtain` Rèm, `media_player.living_room_tv` TV bật/tắt 120 W.
- `climate.living_room_ac` Điều hòa 1.100 W, đặt 25 °C. `sensor.living_room_temperature` Nhiệt độ 29 °C, `sensor.living_room_humidity` Độ ẩm 68%.
- Riêng phòng khách giữ vị trí rèm liên tục, cảnh Buổi tối và Tắt hết. Xem phim cục bộ còn bật điều hòa 25 °C, Đi ngủ cục bộ giữ 27 °C. Không đồng nhất hai nút này với cảnh cả nhà.

## Phòng ngủ master · 6,8 × 4,1
Cửa sổ Bắc 2,4 và lối vào Nam 0,9. Giường 1,8 × 2 tựa Đông, hai táp, tủ áo, tủ thấp, thảm và cây.
- `light.master_bedroom_ceiling_light` Đèn trần 15 W, `light.master_bedroom_night_light` Đèn ngủ 6 W.
- `cover.master_bedroom_curtain` Rèm, `climate.master_bedroom_ac` Điều hòa 800 W đặt 26 °C, `sensor.master_bedroom_temperature` Nhiệt độ 26,5 °C.
- Mẫu chỉ cho mở/đóng hết rèm. Nếp vải chuyển động và ánh nắng là minh họa.

## Phòng bé · 3,4 × 4,9
Cửa Tây 0,85 và cửa sổ Nam 1,6. Giường đơn 1 × 2, bàn học, ghế, thảm tròn, hộp đồ chơi và khối xếp hình.
- `light.kids_room_light` Đèn 15 W, `climate.kids_room_ac` Điều hòa 800 W đặt 26 °C, `sensor.kids_room_temperature` Nhiệt độ 26,5 °C.

## Bếp · 3,6 × 3,7
Thông phòng khách phía Bắc, cửa sổ Tây 1,4. Quầy chữ L, chậu rửa, bếp nấu, tủ lạnh, bàn ăn và bốn ghế.
- `light.kitchen_light` Đèn 12 W, `switch.kitchen_kettle_plug` Ổ cắm ấm siêu tốc 1.800 W, `switch.kitchen_rice_cooker_plug` Ổ cắm nồi cơm 650 W. Chỉ biết ổ có điện, không biết món đã nấu xong.
- `binary_sensor.kitchen_smoke` Khói và `binary_sensor.kitchen_gas` Gas báo có/không. Thử tình huống là công cụ của bản mẫu.
- Hai sự cố đều bật còi, mở khóa và báo khẩn. Khói chỉ bật mọi đèn căn hộ ở 100% và tắt ba điều hòa khi không có gas. Gas giữ nguyên đèn, điều hòa và ổ cắm, kể cả khi khói đã làm đèn sáng. Hết cả hai thì tắt còi trừ khi an ninh đang báo động.

## Nhà tắm · 3,4 × 3,7
Cửa Bắc 0,8 và cửa sổ Nam 0,7. Lavabo, bồn cầu, vách tắm, máy giặt, thảm.
- `light.bathroom_light` Đèn 9 W, `switch.bathroom_water_heater` Bình nóng lạnh bật/tắt 2.500 W, lịch bật 06:00 trong demo gốc. Đèn báo màu cam cho biết bình đang có điện. Mẫu chỉ chạy lịch khi bấm thử. Đi vắng hoặc có khói hay gas thì bỏ qua.

## Hành lang và sảnh · 3,4 × 1,2 và 1,6 × 3,7
Hai dải sàn đá chỉ chạm nhau ở góc. Bản cắt giữ 1,2 × 1,6 m sàn gỗ phòng khách để thấy đoạn nối. Thông hai phòng ngủ và nhà tắm. Cửa chính Nam 1. Tủ giày, thảm và cây.
- `light.hallway_light` Đèn 9 W, `binary_sensor.hallway_motion` Chuyển động. Chỉ chế độ Ban đêm bật hai đèn trong `features.night_path` ở 35%. Cảnh 6c lúc 02:00 có chuyển động 4 giây. Chờ tắt 20 giây liên tục kể từ lúc hết chuyển động, đi tiếp sẽ tính lại. Có khói hoặc gas thì hủy lượt chờ và ngừng điều khiển hai đèn theo chuyển động.
- `lock.front_door_lock` Khóa có khóa/mở khóa, `binary_sensor.front_door_contact` Cảm biến cửa đóng/mở độc lập. `image.front_door_camera` Hình minh họa tĩnh giả lập trong hộp Thử tình huống khi báo động, không truy cập camera.
- `switch.apartment_siren` Còi báo động thuộc căn hộ, đặt ở sảnh, tự động bật/tắt, chỉ đọc trên mô hình.
- Thử mở cửa 4 giây khi đi vắng (14:00, ngoài trời 34 °C) hoặc ban đêm (02:00). Khi an ninh ở `armed_away` hoặc `armed_night`, cửa mở gây báo động một lần, không đổi khóa. Có khói hoặc gas thì mở cửa thoát hiểm không gây báo động đột nhập.
- Đèn chính phòng khách và hành lang đảo trạng thái 6 lần cách nhau 700 ms rồi sáng 100%. Tắt báo động lúc còn nháy sẽ khôi phục mức sáng cũ. Có khói hoặc gas thì ngừng nháy ngay, không khôi phục. Giảm chuyển động bỏ nháy.
- Đóng cửa không tắt còi. Sau 600 giây, an ninh trở về chế độ đã bật trước đó. Nếu tắt báo động cửa khi còn khói hoặc gas, còi vẫn kêu. Hết sự cố bếp không hủy báo động cửa.

## Phòng trọ · ngoài căn hộ
Demo không có mặt bằng phòng trọ. Bố trí 3,94 × 3,08 m do người thiết kế tự dựng, gồm giường bục có ngăn kéo, bàn nhỏ, kệ đĩa và cửa sổ. Node ESP32 ở giường nằm ngoài danh sách devices.
- `light.rental_room_bed_led_strip` Đèn LED bật/tắt, chỉnh sáng và RGB. `binary_sensor.rental_room_bed_presence` Có người, `sensor.rental_room_bed_illuminance` Độ sáng phòng (lx).
- `input_boolean.rental_room_auto_light` Đèn tự động và `input_number.rental_room_lux_threshold` Ngưỡng lux (30). Khoảng 0–200 lx, bước 5 lx. Khởi đầu buổi tối, tự động bật, phòng có người, 8 lx, LED sáng 80%.
- Vào phòng đặt 8 lx. Chỉ bật LED đang tắt khi có người, bật tự động và dưới ngưỡng hoặc mất số đo. Từ 22:30 đến trước 06:00 theo giờ máy, LED tăng dần lên 10% RGB (255,120,30) trong 2 giây. Các giờ khác tăng lên 80% RGB (255,200,140) trong 1 giây.
- Thử tối dần tắt LED, đặt 250 lx và có người, 2 giây sau giảm còn 15 lx. Cần dưới ngưỡng 1 phút. Khi vắng liên tục 3 phút và tự động còn bật, LED tắt dần trong 3 giây. Đổi ngưỡng hay công tắc tự động không tự kích hoạt đèn.

## Bốn tab chính

| Tab | Hệ thống hiện có | Riêng bản mẫu |
| --- | --- | --- |
| Thiết bị | Điều khiển theo phòng, an ninh và đèn tự động phòng trọ | Gom 35 mục ở 7 khu vực, gồm camera, an ninh và hai cài đặt phòng trọ. Lọc theo loại, kéo chỉnh sáng đèn căn hộ. |
| Năng lượng | Ước tính công suất, lịch sử một giờ và hóa đơn minh họa trong demo | Biểu đồ 24 giờ cố định, tính theo tải và thời lượng dùng giả định trong ngày demo. Tắt từng tải ngay trên danh sách. |
| Lịch | Tự chạy theo giờ và điều kiện của hồ sơ. Phòng trọ có công tắc tự động. | Chủ nhà sửa giờ, bật/tắt lịch và chạy thử trong ứng dụng. Thử bình nóng lạnh có thêm thông báo. |
| Tôi | Demo có một người dùng mã tạm, kiểm tra khung giờ và gửi thông báo. | Sửa mã 4–8 số, thử vào và ra, lưu 30 thông báo trong phiên. Chưa cấp quyền riêng cho nhiều người hoặc ghi mã vào khóa thật. |

Mã tạm tính cả phút đầu và phút cuối, không kích hoạt Về nhà. Bản mẫu mở cửa ngay và đóng sau 3 giây. Khi khách ra về, cửa khóa lại và an ninh theo chế độ nhà hiện tại. Chọn lại chế độ nhà kết thúc lượt khách đang mô phỏng.

Khi có khói hoặc gas, đến mốc 2 km không bật trước điều hòa hay gửi thông báo sắp về.
Chủ nhà mở khóa khi Đi vắng, điện thoại cách nhà dưới 0,5 km và không có cảnh báo mới kích hoạt Về nhà. Từ 18:00 đến trước 06:00 bật thêm đèn hành lang và đèn chính phòng khách. Bản mẫu chặn cả Về nhà và thử mã tạm khi đang báo động cửa.

Chào buổi sáng bỏ qua khi nhà hoặc an ninh ở chế độ Đi vắng hay đang báo động cửa. Nếu có khói hoặc gas lúc gia đình ở nhà, lịch chỉ tắt an ninh đêm và chuyển về Ở nhà.

## Phạm vi và điểm dễ nhầm
- `input_select.home_mode` Chế độ nhà, `alarm_control_panel.apartment_security` An ninh, `sensor.outdoor_temperature` Nhiệt độ ngoài trời 27 °C. `sensor.apartment_power` Công suất ước tính từ 150 W nền cộng tải bật, điều hòa nghỉ máy nén tính quạt 40 W. Phòng trọ không cộng vào căn hộ.
- Theo modes.yaml và blueprint, Ở nhà tắt an ninh, khác luồng tự động mở khóa khi về tối. Đi vắng tắt đèn, điều hòa, TV, bình nóng lạnh, đóng rèm, khóa cửa, bật an ninh và hỏi riêng về ổ bếp đang bật.
- Xem phim cả nhà tắt đèn chính, đặt đèn trang trí 24%, đóng rèm khách và bật TV. Đi ngủ còn đóng cả hai rèm và tắt điều hòa khách dù bảng demo tóm tắt không ghi. Cửa chưa khóa thì hỏi.
- Kịch bản 4b dọn cảnh trước khi tạo sự cố. Nút thử gas ở đây chạy phản ứng của blueprint, không dọn đèn. Không tự khóa lại sau sự cố.
- Hai phòng ngủ có reset 26,2 °C khác initial 26,5 °C. Mẫu mở vào buổi tối thay vì mốc khôi phục 05:55. Các vật dụng không có entity chỉ làm cảnh.
