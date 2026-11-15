# Hợp đồng thiết bị

Mỗi thiết bị trong căn hộ có một `entity_id` cố định. Automation, dashboard và căn hộ 3D chỉ dùng
`entity_id` này. Bản giả lập và phần cứng thật là hai cách hiện thực của cùng một hợp đồng, nên thay
giả lập bằng phần cứng không phải sửa automation.

## Quy tắc sinh `entity_id` từ node ESPHome

`entity_id = <loại>.<friendly_name của node>_<tên entity>` (viết thường, dấu cách thành `_`).

Ví dụ: node có `friendly_name: Rental Room Bed`, module `led-strip` đặt tên đèn là `LED Strip`
→ `light.rental_room_bed_led_strip`.

Tên hiển thị tiếng Việt đặt bằng `homeassistant: customize:` trong package, không đặt ở node.

## Bảng hợp đồng

Cột "Node + tên entity" là `friendly_name` của node và tên entity cần có để sinh ra đúng `entity_id`.

| Khu vực | `entity_id` | Loại | Node + tên entity | File giả lập |
|---|---|---|---|---|
| Phòng khách | `light.living_room_main_light` | Đèn | `Living Room` + `Main Light` | `sim_living_room.yaml` |
| Phòng khách | `light.living_room_accent_light` | Đèn | `Living Room` + `Accent Light` | `sim_living_room.yaml` |
| Phòng khách | `cover.living_room_curtain` | Rèm | `Living Room` + `Curtain` | `sim_living_room.yaml` |
| Phòng khách | `climate.living_room_ac` | Điều hòa | `Living Room` + `AC` | `sim_living_room.yaml` |
| Phòng khách | `media_player.living_room_tv` | TV | tích hợp TV, đặt tên `Living Room TV` | `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_temperature` | Nhiệt độ | `Living Room` + `Temperature` | `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_humidity` | Độ ẩm | `Living Room` + `Humidity` | `sim_living_room.yaml` |
| Phòng ngủ master | `light.master_bedroom_ceiling_light` | Đèn | `Master Bedroom` + `Ceiling Light` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `light.master_bedroom_night_light` | Đèn | `Master Bedroom` + `Night Light` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `cover.master_bedroom_curtain` | Rèm | `Master Bedroom` + `Curtain` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `climate.master_bedroom_ac` | Điều hòa | `Master Bedroom` + `AC` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `sensor.master_bedroom_temperature` | Nhiệt độ | `Master Bedroom` + `Temperature` | `sim_master_bedroom.yaml` |
| Phòng bé | `light.kids_room_light` | Đèn | `Kids Room` + `Light` | `sim_kids_room.yaml` |
| Phòng bé | `climate.kids_room_ac` | Điều hòa | `Kids Room` + `AC` | `sim_kids_room.yaml` |
| Phòng bé | `sensor.kids_room_temperature` | Nhiệt độ | `Kids Room` + `Temperature` | `sim_kids_room.yaml` |
| Bếp | `light.kitchen_light` | Đèn | `Kitchen` + `Light` | `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_kettle_plug` | Ổ cắm | `Kitchen` + `Kettle Plug` | `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_rice_cooker_plug` | Ổ cắm | `Kitchen` + `Rice Cooker Plug` | `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_smoke` | Khói | `Kitchen` + `Smoke` | `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_gas` | Gas | `Kitchen` + `Gas` | `sim_kitchen.yaml` |
| Nhà tắm | `light.bathroom_light` | Đèn | `Bathroom` + `Light` | `sim_bathroom.yaml` |
| Nhà tắm | `switch.bathroom_water_heater` | Bình nóng lạnh | `Bathroom` + `Water Heater` | `sim_bathroom.yaml` |
| Hành lang | `light.hallway_light` | Đèn | `Hallway` + `Light` | `sim_hallway.yaml` |
| Hành lang | `binary_sensor.hallway_motion` | Chuyển động | `Hallway` + `Motion` | `sim_hallway.yaml` |
| Cửa chính | `lock.front_door_lock` | Khóa | `Front Door` + `Lock` | `sim_front_door.yaml` |
| Cửa chính | `binary_sensor.front_door_contact` | Cảm biến cửa | `Front Door` + `Contact` | `sim_front_door.yaml` |
| Cửa chính | `image.front_door_camera` | Ảnh camera | camera thật, xem ghi chú | `sim_front_door.yaml` |
| Căn hộ | `switch.apartment_siren` | Còi | `Apartment` + `Siren` | `sim_apartment.yaml` |
| Ngoài trời | `sensor.outdoor_temperature` | Nhiệt độ | `Outdoor` + `Temperature` | `sim_apartment.yaml` |
| Phòng trọ | `light.rental_room_bed_led_strip` | Dải LED | `Rental Room Bed` + `LED Strip` | `sim_rental_room.yaml` |
| Phòng trọ | `binary_sensor.rental_room_bed_presence` | Hiện diện | `Rental Room Bed` + `Presence` | `sim_rental_room.yaml` |
| Phòng trọ | `sensor.rental_room_bed_illuminance` | Độ sáng | `Rental Room Bed` + `Illuminance` | `sim_rental_room.yaml` |

File giả lập nằm trong `homeassistant/packages/simulation/`.

## Hiện trạng module ESPHome

Hiện chỉ có ba module tạo entity, với tên đặt sẵn: `led-strip` (`LED Strip`), `presence-ld2410`
(`Presence`), `lux-bh1750` (`Illuminance`). Chúng khớp sẵn với hợp đồng của **phòng trọ**. Các
khu vực khác trong bảng cần tên entity khác (`Light`, `Main Light`, `Smoke`…), nên khi lắp phần cứng
cho chúng phải viết module mới hoặc đổi `entity_id` sau khi thêm node — xem
`docs/hardware-onboarding.md`, mục "Khi tên entity không khớp".

## Ghi chú

- **Điều hòa giả lập** dùng `generic_thermostat` với một công tắc "máy nén" ảo
  (`switch.<area>_ac_compressor`). Công tắc này chỉ phục vụ giả lập và bảng công suất, không thuộc
  hợp đồng; điều hòa thật chỉ cần cung cấp `climate.<area>_ac`. Bảng công suất trong
  `packages/apartment/energy.yaml` đang đọc công tắc máy nén, nên khi thay điều hòa thật phải sửa
  cả bảng đó.
- **Camera cửa chính**: dashboard dùng `image.front_door_camera`. Camera thật thường tạo entity
  `camera.*`; khi lắp cần thêm một `template: image` chụp từ camera đó, hoặc đổi thẻ trên dashboard.
- **Mở cửa bằng mã tạm**: script `unlock_with_temp_code` nằm trong lớp giả lập vì nó mô phỏng người
  bấm mã trên khóa. Khóa thật tự kiểm tra mã; khi đó cần một automation mới phản ứng với sự kiện mở
  khóa bằng mã của khóa đó.
- **`input_number.distance_to_home`** đóng vai vị trí điện thoại chủ nhà. Khi dùng thật, thay bằng
  cảm biến khoảng cách của ứng dụng Home Assistant trên điện thoại.
- **Giờ kịch bản** (`input_datetime.scenario_time`) là công cụ demo; lắp đặt thật thì các trigger
  theo giờ đổi sang `trigger: time`.
