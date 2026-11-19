# Thêm thiết bị và nối phần cứng thật

Mọi thiết bị của một nhà khai báo một lần trong hồ sơ của nhà đó: `sites/<nhà>/site.yaml` (căn demo:
[`sites/demo/site.yaml`](../sites/demo/site.yaml); mô tả các trường: [sites/README.md](../sites/README.md)).
Sau mỗi lần sửa hồ sơ, build lại:

```bash
python tools/build.py --site demo        # cần PyYAML: pip install pyyaml
```

Build sinh thiết bị ảo (chỉ căn demo), nhóm, bảng công suất, script reset, căn hộ 3D, tab Phòng, sơ đồ 2D,
tên hiển thị tiếng Việt và `build/<nhà>/DEVICES.md`. Không sửa tay file trong `build/`.

## Thêm một thiết bị

Ví dụ: thêm đèn bàn ăn trong bếp của căn demo (nhà thật làm y hệt trong hồ sơ của nhà đó).

1. Thêm vào mục `devices:` của `sites/demo/site.yaml`:

   ```yaml
   - id: light.kitchen_dining_light
     name: "Đèn bàn ăn"
     icon: mdi:ceiling-light
     watts: 10
     twin: {x: -4, z: 2.3}          # vị trí (mét) trên căn hộ 3D và sơ đồ 2D, xem sites/README.md
   ```

2. Chạy `python tools/build.py --site demo`, rồi `docker compose restart homeassistant`. Không còn file nào phải sửa tay.

Đèn mới tự có mặt trong nhóm `light.apartment_lights` (nên "Đi ngủ", "Đi vắng" tắt nó), trong công
suất ước tính, trong "Khôi phục từ đầu", trong căn hộ 3D, trên tab Phòng của dashboard (thẻ xếp theo
loại: đèn, ổ cắm, TV, rèm, khóa, điều hòa, rồi cảm biến) và trên sơ đồ 2D ở tab Tổng quan (icon bấm được,
đèn bật thì phòng sáng lên). Thiết bị không có `twin` thì không có icon trên hai sơ đồ.
Khu vực mới cần `icon` (tiêu đề tab Phòng) và `twin: {floor, rects}` (sàn trên cả hai sơ đồ).

`id` phải bắt đầu bằng tên một khu vực trong mục `areas` (`kitchen_`, `living_room_`…). Các loại được
hỗ trợ và trường riêng của từng loại ghi trong sites/README.md.

## Nối phần cứng thật cho một thiết bị của căn demo

Ví dụ: đèn bếp `light.kitchen_light` đã có node ESP32.

1. **Tạo node.** Copy `esphome/templates/node-template.yaml` thành `esphome/kitchen-light.yaml`.
   Tra cột "Node + tên entity" trong `build/demo/DEVICES.md`: đèn bếp cần `Kitchen` + `Light`, nên
   đặt `friendly_name: Kitchen` và `led_name: Light`.
2. **Kiểm tra và nạp.** `esphome config esphome/kitchen-light.yaml`, rồi
   `esphome run esphome/kitchen-light.yaml`.
3. **Tắt giả lập cho thiết bị đó.** Trong hồ sơ, thêm `simulated: false` vào mục
   `light.kitchen_light`, chạy `python tools/build.py --site demo`, rồi khởi động lại Home Assistant.
   Build bỏ helper và đèn ảo của nó; nhóm, công suất, căn hộ 3D vẫn giữ thiết bị.
4. **Dọn entity cũ.** Vào Cài đặt → Thiết bị & dịch vụ → Thực thể, xóa thực thể giả lập cũ (đang ở
   trạng thái "không khả dụng"). Bỏ bước này thì node thật sẽ nhận id có đuôi `_2`.
5. **Thêm node.** Home Assistant tự phát hiện node ESPHome; bấm Cấu hình và nhập khóa API.

Làm được từng thiết bị một; các thiết bị khác trong cùng khu vực vẫn chạy giả lập. Nhà thật của khách thì
không có giả lập: mọi thiết bị trong hồ sơ là phần cứng thật, chỉ cần bước 1, 2 và 5.

## Thiết bị không sinh tự động

Build chỉ sinh các loại chuẩn. Những phần giả lập sau viết tay trong `core/packages/simulation/` (chỉ có
trong build demo):

- `sim_rental_room.yaml`: node phòng trọ (đèn LED có độ sáng, màu). Có ESP32 thật thì xóa cả file.
- `sim_front_door_extras.yaml`: camera giả, script mở cửa bằng mã, script mở/đóng cửa.
- `sim_climate_physics.yaml`: nhiệt độ phòng thay đổi theo điều hòa. Xóa khi mọi phòng có cảm biến thật.

Các nút demo trong `packages/demo/demo_scenes.yaml` bấm thẳng vào helper `sim_*` (ví dụ giả lập khói).
Khi một cảm biến chuyển sang phần cứng thật, nút demo tương ứng không còn tác dụng và nên xóa.

## Kiểm tra

- `python tools/build.py --site <nhà>` chạy không lỗi.
- `python tools/check_sim_boundary.py` in `OK`.
- `check_config` không báo lỗi; log không có dòng "could not be found".
- `python tools/test_scenes.py` in `OK`: toàn bộ kịch bản demo vẫn chạy đúng (chạy khi Home Assistant đang bật).
- Trong Công cụ nhà phát triển → Trạng thái, `light.kitchen_light` tồn tại và **không** có
  `light.kitchen_light_2`.
- Bật/tắt thiết bị từ dashboard và từ căn hộ 3D: thiết bị thật phản hồi.
- Chạy lại cảnh có dùng thiết bị đó (ví dụ "Đi vắng"): thiết bị thật phản ứng như bản giả lập.

## Nhà thật của khách

- Hồ sơ riêng: copy `sites/example/` thành `sites/<mã-khách>/`, sửa `site.name`, `site.owner`, khu vực, thiết bị.
- Build của nhà thật không có nút demo, thiết bị giả lập, dashboard Điều khiển demo.
- **Giờ:** `sensor.home_clock` chạy theo giờ thật (`input_boolean.scenario_clock_enabled` tắt khi cài mới),
  mọi automation theo giờ (bình nóng lạnh 6:00, chào buổi sáng 6:30, trời tối…) chạy theo giờ thật.
- **Khoảng cách chủ nhà:** `input_number.distance_to_home` trong demo do nút bấm điều khiển; nhà thật thay bằng
  vị trí điện thoại (app Home Assistant, `proximity`).

## Tên hiển thị tiếng Việt

Node ESPHome đặt tên tiếng Anh. Build tự đặt tên hiển thị tiếng Việt `"<Khu vực> · <name>"` cho mọi thiết
bị thật trong hồ sơ (`packages/core/generated/device_names.yaml`), nên không phải viết tay.
