# Hợp đồng thiết bị

Mỗi thiết bị trong căn hộ có một `entity_id` cố định. Automation, dashboard và căn hộ 3D chỉ dùng
`entity_id` này. Bản giả lập và phần cứng thật là hai cách hiện thực của cùng một hợp đồng, nên thay
giả lập bằng phần cứng không phải sửa automation.

Nguồn khai báo duy nhất là [`registry/apartment.yaml`](../registry/apartment.yaml). Bảng dưới đây
được sinh từ registry; đừng sửa tay phần nằm giữa hai dấu `GENERATED`.

## Quy tắc sinh `entity_id` từ node ESPHome

`entity_id = <loại>.<friendly_name của node>_<tên entity>` (viết thường, dấu cách thành `_`).

Ví dụ: node có `friendly_name: Kitchen` và `led_name: Light` → `light.kitchen_light`.

Tên entity của từng module đặt qua substitutions (`led_name`, `presence_name`, `illuminance_name`),
xem `esphome/templates/node-template.yaml`. Tên hiển thị tiếng Việt đặt bằng
`homeassistant: customize:` trong package, không đặt ở node.

## Bảng hợp đồng căn hộ

Cột "Node + tên entity" là `friendly_name` của node và tên entity cần có để sinh ra đúng `entity_id`.
File giả lập nằm trong `homeassistant/packages/simulation/generated/`.

<!-- GENERATED:BEGIN (python tools/generate.py) -->
| Khu vực | `entity_id` | Loại | Node + tên entity | Hiện thực |
|---|---|---|---|---|
| Phòng khách | `light.living_room_main_light` | Đèn | `Living Room` + `Main Light` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `light.living_room_accent_light` | Đèn | `Living Room` + `Accent Light` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `cover.living_room_curtain` | Rèm | `Living Room` + `Curtain` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_temperature` | Cảm biến | `Living Room` + `Temperature` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_humidity` | Cảm biến | `Living Room` + `Humidity` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `climate.living_room_ac` | Điều hòa | `Living Room` + `AC` | giả lập: `sim_living_room.yaml` |
| Phòng khách | `media_player.living_room_tv` | TV | `Living Room` + `TV` | giả lập: `sim_living_room.yaml` |
| Phòng ngủ master | `light.master_bedroom_ceiling_light` | Đèn | `Master Bedroom` + `Ceiling Light` | giả lập: `sim_master_bedroom.yaml` |
| Phòng ngủ master | `light.master_bedroom_night_light` | Đèn | `Master Bedroom` + `Night Light` | giả lập: `sim_master_bedroom.yaml` |
| Phòng ngủ master | `cover.master_bedroom_curtain` | Rèm | `Master Bedroom` + `Curtain` | giả lập: `sim_master_bedroom.yaml` |
| Phòng ngủ master | `sensor.master_bedroom_temperature` | Cảm biến | `Master Bedroom` + `Temperature` | giả lập: `sim_master_bedroom.yaml` |
| Phòng ngủ master | `climate.master_bedroom_ac` | Điều hòa | `Master Bedroom` + `AC` | giả lập: `sim_master_bedroom.yaml` |
| Phòng bé | `light.kids_room_light` | Đèn | `Kids Room` + `Light` | giả lập: `sim_kids_room.yaml` |
| Phòng bé | `sensor.kids_room_temperature` | Cảm biến | `Kids Room` + `Temperature` | giả lập: `sim_kids_room.yaml` |
| Phòng bé | `climate.kids_room_ac` | Điều hòa | `Kids Room` + `AC` | giả lập: `sim_kids_room.yaml` |
| Bếp | `light.kitchen_light` | Đèn | `Kitchen` + `Light` | giả lập: `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_kettle_plug` | Công tắc / ổ cắm | `Kitchen` + `Kettle Plug` | giả lập: `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_rice_cooker_plug` | Công tắc / ổ cắm | `Kitchen` + `Rice Cooker Plug` | giả lập: `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_smoke` | Cảm biến nhị phân | `Kitchen` + `Smoke` | giả lập: `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_gas` | Cảm biến nhị phân | `Kitchen` + `Gas` | giả lập: `sim_kitchen.yaml` |
| Nhà tắm | `light.bathroom_light` | Đèn | `Bathroom` + `Light` | giả lập: `sim_bathroom.yaml` |
| Nhà tắm | `switch.bathroom_water_heater` | Công tắc / ổ cắm | `Bathroom` + `Water Heater` | giả lập: `sim_bathroom.yaml` |
| Hành lang | `light.hallway_light` | Đèn | `Hallway` + `Light` | giả lập: `sim_hallway.yaml` |
| Hành lang | `binary_sensor.hallway_motion` | Cảm biến nhị phân | `Hallway` + `Motion` | giả lập: `sim_hallway.yaml` |
| Cửa chính | `lock.front_door_lock` | Khóa | `Front Door` + `Lock` | giả lập: `sim_front_door.yaml` |
| Cửa chính | `binary_sensor.front_door_contact` | Cảm biến nhị phân | `Front Door` + `Contact` | giả lập: `sim_front_door.yaml` |
| Căn hộ | `switch.apartment_siren` | Công tắc / ổ cắm | `Apartment` + `Siren` | giả lập: `sim_apartment.yaml` |
| Ngoài trời | `sensor.outdoor_temperature` | Cảm biến | `Outdoor` + `Temperature` | giả lập: `sim_outdoor.yaml` |
<!-- GENERATED:END -->

## Phòng trọ

Phòng trọ không nằm trong registry: bản giả lập của nó viết tay trong
`homeassistant/packages/simulation/sim_rental_room.yaml` vì đèn LED có độ sáng và màu.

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
