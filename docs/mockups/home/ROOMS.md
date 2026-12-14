# Căn hộ nhà anh Minh · Đối chiếu demo
Nguồn thiết bị, tọa độ và tải là `sites/demo/site.yaml`. Kích thước theo tim tường (m), Bắc hướng ban công (−z).
Dùng `twin-plan.js` cho bố trí, `twin-build.js` và `twin-devices.js` cho hình khối. Mặt bằng 12 × 9, tường cắt ở 1,25.
Tất cả thiết bị căn hộ là giả lập. Đèn và ổ cắm chỉ bật/tắt, rèm chỉ mở/đóng. Cảm biến chỉ đọc.
Điều hòa có tắt/làm mát, đặt 16–30 °C bước 1, chế độ ngủ 26 °C. Các số đo dưới đây là giá trị ban đầu.

## Phòng khách · 5,2 × 5,3
Cửa trượt Bắc 3 ra ban công 5,2 × 1,2 có cây, bàn ghế. Thông bếp, sảnh và hành lang.
Sofa, ghế đơn, thảm, bàn trà, kệ TV, kệ sách, cây. Bản duyệt cách điệu kích thước và góc ghế.
- `light.living_room_main_light` Đèn chính 18 W, `light.living_room_accent_light` Đèn trang trí 12 W.
- `cover.living_room_curtain` Rèm, `media_player.living_room_tv` TV bật/tắt 120 W.
- `climate.living_room_ac` Điều hòa 1.100 W, đặt 25 °C. `sensor.living_room_temperature` Nhiệt độ 29 °C, `sensor.living_room_humidity` Độ ẩm 68%.
- Riêng bản mẫu giữ chỉnh sáng, vị trí rèm liên tục, cảnh Buổi tối và Tắt hết. Xem phim cục bộ còn bật điều hòa 25 °C, Đi ngủ cục bộ giữ 27 °C. Không đồng nhất hai nút này với cảnh cả nhà.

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
- `binary_sensor.kitchen_smoke` Khói và `binary_sensor.kitchen_gas` Gas báo có/không. Thử cảnh báo là công cụ của bản mẫu.
- Hai sự cố đều bật còi và mở khóa. Khói bật mọi đèn căn hộ và tắt ba điều hòa. Gas giữ nguyên đèn, điều hòa và ổ cắm. Hết cả hai thì tắt còi trừ khi an ninh đang báo động.

## Nhà tắm · 3,4 × 3,7
Cửa Bắc 0,8 và cửa sổ Nam 0,7. Lavabo, bồn cầu, vách tắm, máy giặt, thảm.
- `light.bathroom_light` Đèn 9 W, `switch.bathroom_water_heater` Bình nóng lạnh bật/tắt 2.500 W, lịch bật 06:00.

## Hành lang và sảnh · 3,4 × 1,2 và 1,6 × 3,7
Hai dải gặp nhau ở góc, đi qua phần mở phòng khách. Thông hai phòng ngủ và nhà tắm. Cửa chính Nam 1. Tủ giày, thảm và cây.
- `light.hallway_light` Đèn 9 W, `binary_sensor.hallway_motion` Chuyển động. Ban đêm bật đèn lối đi và nhà tắm, hết chuyển động 20 giây thì tắt.
- `lock.front_door_lock` Khóa có khóa/mở khóa, `binary_sensor.front_door_contact` Cảm biến cửa đóng/mở độc lập. `image.front_door_camera` Ảnh camera giả lập từ gói riêng, không phải video.
- `switch.apartment_siren` Còi báo động thuộc căn hộ, đặt ở sảnh, tự động bật/tắt, chỉ đọc trên mô hình.

## Phòng trọ · ngoài căn hộ
Không có kích thước, ô cửa hay sơ đồ nội thất. Node ESP32 tự làm ở giường, có nút vật lý. Dữ liệu ngoài danh sách devices.
- `light.rental_room_bed_led_strip` Đèn LED bật/tắt, chỉnh sáng và RGB. `binary_sensor.rental_room_bed_presence` Có người, `sensor.rental_room_bed_illuminance` Độ sáng phòng (lx).
- `input_boolean.rental_room_auto_light` Đèn tự động và `input_number.rental_room_lux_threshold` Ngưỡng lux (30). Có người và tối bật 80%, sau 22:30 đến 06:00 bật 10%. Tối dần chờ 1 phút, vắng 3 phút thì tắt.
- Đợt 2 gồm phòng trọ, phòng bé, nhà tắm và hành lang. Đợt này chỉ hiển thị trạng thái, không mô phỏng lịch và cảm biến theo thời gian.

## Phạm vi và điểm dễ nhầm
- `input_select.home_mode` Chế độ nhà, `alarm_control_panel.apartment_security` An ninh, `sensor.outdoor_temperature` Nhiệt độ ngoài trời 27 °C. `sensor.apartment_power` Công suất ước tính từ 150 W nền cộng tải bật, điều hòa nghỉ máy nén tính quạt 40 W. Phòng trọ không cộng vào căn hộ.
- Theo modes.yaml và blueprint, Ở nhà tắt an ninh, khác luồng tự động mở khóa khi về tối. Đi vắng tắt đèn, điều hòa, TV, bình nóng lạnh, đóng rèm, khóa cửa, bật an ninh và hỏi riêng về ổ bếp đang bật.
- Xem phim cả nhà chỉ đổi hai đèn khách, rèm khách và TV. Đi ngủ còn đóng cả hai rèm và tắt điều hòa khách dù bảng demo tóm tắt không ghi. Cửa chưa khóa thì hỏi.
- Kịch bản 4b dọn cảnh trước khi tạo sự cố. Nút thử gas ở đây chạy phản ứng của blueprint, không dọn đèn. Không tự khóa lại sau sự cố.
- Hai phòng ngủ có reset 26,2 °C khác initial 26,5 °C. Mẫu mở vào buổi tối thay vì mốc khôi phục 05:55. Các vật dụng không có entity chỉ làm cảnh.