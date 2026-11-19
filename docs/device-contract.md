# Hợp đồng thiết bị

Mỗi thiết bị trong căn hộ có một `entity_id` cố định. Automation, dashboard và căn hộ 3D chỉ dùng
`entity_id` này. Bản giả lập và phần cứng thật là hai cách hiện thực của cùng một hợp đồng, nên thay
giả lập bằng phần cứng không phải sửa automation.

Nguồn khai báo duy nhất là hồ sơ của nhà, `sites/<nhà>/site.yaml` (căn demo:
[`sites/demo/site.yaml`](../sites/demo/site.yaml)).

## Quy tắc sinh `entity_id` từ node ESPHome

`entity_id = <loại>.<friendly_name của node>_<tên entity>` (viết thường, dấu cách thành `_`).

Ví dụ: node có `friendly_name: Kitchen` và `led_name: Light` → `light.kitchen_light`.

Tên entity của từng module đặt qua substitutions (`led_name`, `presence_name`, `illuminance_name`),
xem `esphome/templates/node-template.yaml`. Tên hiển thị tiếng Việt đặt bằng
`homeassistant: customize:` trong package, không đặt ở node.

## Danh sách thiết bị của một nhà

`python tools/build.py --site <nhà>` ghi bảng thiết bị của nhà đó vào `build/<nhà>/DEVICES.md`. Cột
"Node + tên entity" là `friendly_name` của node và tên entity cần có để sinh ra đúng `entity_id`.

## Phòng trọ

Phòng trọ (tính năng `rental_room`) không nằm trong danh sách thiết bị của hồ sơ: bản giả lập của nó viết tay trong
`core/packages/simulation/sim_rental_room.yaml` vì đèn LED có độ sáng và màu.

| `entity_id` | Loại | Node + tên entity |
|---|---|---|
| `light.rental_room_bed_led_strip` | Dải LED | `Rental Room Bed` + `LED Strip` |
| `binary_sensor.rental_room_bed_presence` | Hiện diện | `Rental Room Bed` + `Presence` |
| `sensor.rental_room_bed_illuminance` | Độ sáng | `Rental Room Bed` + `Illuminance` |

## Ghi chú

- **Điều hòa giả lập** dùng `generic_thermostat` với một công tắc "máy nén" ảo
  (`switch.<area>_ac_compressor`). Công tắc này chỉ phục vụ giả lập, không thuộc hợp đồng; điều hòa
  thật chỉ cần cung cấp `climate.<area>_ac`. Bảng công suất đọc thuộc tính `hvac_action` của chính
  entity điều hòa, nên điều hòa thật cần báo `hvac_action` để công suất được tính đúng.
- **Camera cửa chính**: dashboard dùng `image.front_door_camera`, khai báo viết tay trong
  `sim_front_door_extras.yaml`. Camera thật thường tạo entity `camera.*`; khi lắp cần thêm một
  `template: image` chụp từ camera đó, hoặc đổi thẻ trên dashboard.
- **Mở cửa bằng mã tạm**: script `unlock_with_temp_code` nằm trong lớp giả lập vì nó mô phỏng người
  bấm mã trên khóa. Khóa thật tự kiểm tra mã; khi đó cần một automation mới phản ứng với sự kiện mở
  khóa bằng mã của khóa đó.
- **`input_number.distance_to_home`** đóng vai vị trí điện thoại chủ nhà. Khi dùng thật, thay bằng
  cảm biến khoảng cách của ứng dụng Home Assistant trên điện thoại.
- **Giờ kịch bản** (`input_datetime.scenario_time`) là công cụ demo; lắp đặt thật thì các trigger
  theo giờ đổi sang `trigger: time`.
