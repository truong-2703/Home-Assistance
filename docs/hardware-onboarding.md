# Thêm thiết bị và nối phần cứng thật

Mọi thiết bị của căn hộ khai báo một lần trong [`registry/apartment.yaml`](../registry/apartment.yaml).
Sau mỗi lần sửa registry, chạy:

```bash
python tools/generate.py        # cần PyYAML: pip install pyyaml
```

Script sinh lại thiết bị ảo, nhóm, bảng công suất, script reset, cấu hình căn hộ 3D, tab Phòng của dashboard và bảng trong
`docs/device-contract.md`. Không sửa tay các file trong thư mục `generated/`.

## Thêm một thiết bị giả lập

Ví dụ: thêm đèn bàn ăn trong bếp.

1. Thêm vào `registry/apartment.yaml`:

   ```yaml
   - id: light.kitchen_dining_light
     name: "Đèn bàn ăn"
     icon: mdi:ceiling-light
     watts: 10
     twin: {x: -4, z: 2.3}          # vị trí (mét) trên căn hộ 3D và sơ đồ 2D, xem đầu file registry
   ```

2. Chạy `python tools/generate.py`, rồi `docker compose restart homeassistant`. Không còn file nào phải sửa tay.

Đèn mới tự có mặt trong nhóm `light.apartment_lights` (nên "Đi ngủ", "Đi vắng" tắt nó), trong công
suất ước tính, trong "Khôi phục từ đầu", trong căn hộ 3D, trên tab Phòng của dashboard (thẻ xếp theo
loại: đèn, ổ cắm, TV, rèm, khóa, điều hòa, rồi cảm biến) và trên sơ đồ 2D ở tab Tổng quan (icon bấm được,
đèn bật thì phòng sáng lên). Thiết bị không có `twin` thì không có icon trên hai sơ đồ.
Khu vực mới cần `icon` (tiêu đề tab Phòng) và `twin: {floor, rects}` (sàn trên cả hai sơ đồ).

`id` phải bắt đầu bằng tên một khu vực trong mục `areas` (`kitchen_`, `living_room_`…). Các loại được
hỗ trợ và trường riêng của từng loại ghi ở đầu file registry.

## Nối phần cứng thật cho một thiết bị

Ví dụ: đèn bếp `light.kitchen_light` đã có node ESP32.

1. **Tạo node.** Copy `esphome/templates/node-template.yaml` thành `esphome/kitchen-light.yaml`.
   Tra cột "Node + tên entity" trong `docs/device-contract.md`: đèn bếp cần `Kitchen` + `Light`, nên
   đặt `friendly_name: Kitchen` và `led_name: Light`.
2. **Kiểm tra và nạp.** `esphome config esphome/kitchen-light.yaml`, rồi
   `esphome run esphome/kitchen-light.yaml`.
3. **Tắt giả lập cho thiết bị đó.** Trong registry, thêm `simulated: false` vào mục
   `light.kitchen_light`, chạy `python tools/generate.py`, rồi khởi động lại Home Assistant.
   Generator bỏ helper và đèn ảo của nó; nhóm, công suất, căn hộ 3D vẫn giữ thiết bị.
4. **Dọn entity cũ.** Vào Cài đặt → Thiết bị & dịch vụ → Thực thể, xóa thực thể giả lập cũ (đang ở
   trạng thái "không khả dụng"). Bỏ bước này thì node thật sẽ nhận id có đuôi `_2`.
5. **Thêm node.** Home Assistant tự phát hiện node ESPHome; bấm Cấu hình và nhập khóa API.

Làm được từng thiết bị một; các thiết bị khác trong cùng khu vực vẫn chạy giả lập.

## Thiết bị không sinh tự động

Generator chỉ lo các loại chuẩn. Những phần sau viết tay trong `homeassistant/packages/simulation/`
và phải gỡ bằng tay khi có phần cứng:

- `sim_rental_room.yaml`: node phòng trọ (đèn LED có độ sáng, màu). Có ESP32 thật thì xóa cả file.
- `sim_front_door_extras.yaml`: camera giả, script mở cửa bằng mã, script mở/đóng cửa.
- `sim_climate_physics.yaml`: nhiệt độ phòng thay đổi theo điều hòa. Xóa khi mọi phòng có cảm biến thật.

Các nút demo trong `packages/demo/demo_scenes.yaml` bấm thẳng vào helper `sim_*` (ví dụ giả lập khói).
Khi một cảm biến chuyển sang phần cứng thật, nút demo tương ứng không còn tác dụng và nên xóa.

## Kiểm tra

- `python tools/generate.py --check` in `OK`.
- `python tools/check_sim_boundary.py` in `OK`.
- `check_config` không báo lỗi; log không có dòng "could not be found".
- `python tools/test_scenes.py` in `OK`: toàn bộ kịch bản demo vẫn chạy đúng (chạy khi Home Assistant đang bật).
- Trong Công cụ nhà phát triển → Trạng thái, `light.kitchen_light` tồn tại và **không** có
  `light.kitchen_light_2`.
- Bật/tắt thiết bị từ dashboard và từ căn hộ 3D: thiết bị thật phản hồi.
- Chạy lại cảnh có dùng thiết bị đó (ví dụ "Đi vắng"): thiết bị thật phản ứng như bản giả lập.

## Chuyển từ demo sang nhà thật

- **Giờ:** tắt `input_boolean.scenario_clock_enabled` ("Dùng giờ kịch bản (demo)"). `sensor.home_clock`
  chuyển sang giờ thật, và mọi automation theo giờ (bình nóng lạnh 6:00, chào buổi sáng 6:30, trời tối…)
  chạy theo giờ thật mà không phải sửa. Bấm bất kỳ nút demo nào cũng bật lại giờ kịch bản.
- **Tên gia đình:** đổi `initial` của `input_text.owner_name` trong `homeassistant/packages/core/home_mode.yaml`
  (ví dụ `"chị Hoa"`), và `name:` trong `homeassistant/configuration.yaml`.
- **Khoảng cách chủ nhà:** `input_number.distance_to_home` đang do nút demo điều khiển; nhà thật thay bằng
  vị trí điện thoại (app Home Assistant, `proximity`).

## Tên hiển thị tiếng Việt

Thiết bị ảo lấy tên tiếng Việt từ registry. Node ESPHome đặt tên tiếng Anh, nên khi chuyển sang phần
cứng thật hãy thêm tên tiếng Việt trong một package viết tay, ví dụ
`homeassistant/packages/apartment/hardware_names.yaml`:

```yaml
homeassistant:
  customize:
    light.kitchen_light:
      friendly_name: "Bếp · Đèn"
```
