# Thay một khu vực giả lập bằng phần cứng thật

Ví dụ xuyên suốt: lắp node thật cho **Bếp**.

## Trước khi bắt đầu

- Mở `docs/device-contract.md`, ghi lại các `entity_id` của khu vực và cột "Node + tên entity".
- Node phải cung cấp **đủ** các entity mà `sim_<area>.yaml` đang giả lập. Nếu phần cứng mới chỉ có
  một phần (ví dụ có đèn, chưa có cảm biến khói), giữ phần còn lại trong file giả lập và chỉ xóa
  các khối đã có phần cứng.

## Các bước

1. **Tạo node.** Copy `esphome/templates/node-template.yaml` thành `esphome/kitchen-light.yaml`,
   đặt `friendly_name: Kitchen`, chọn module.
2. **Kiểm tra và nạp.** `esphome config esphome/kitchen-light.yaml`, rồi
   `esphome run esphome/kitchen-light.yaml`.
3. **Gỡ giả lập.** Xóa `homeassistant/packages/simulation/sim_kitchen.yaml` (hoặc các khối tương
   ứng), xóa các dòng `input_boolean.sim_kitchen_*` trong `packages/demo/demo_reset.yaml` và các nút
   demo dùng chúng, rồi khởi động lại Home Assistant.
4. **Dọn entity cũ.** Vào Cài đặt → Thiết bị & dịch vụ → Thực thể, xóa các thực thể giả lập cũ của
   khu vực (đang ở trạng thái "không khả dụng"). Bỏ bước này thì node thật sẽ nhận id có đuôi `_2`.
5. **Thêm node.** Home Assistant tự phát hiện node ESPHome; bấm Cấu hình và nhập khóa API.

## Khi tên entity không khớp

Các module trong `esphome/common/` đặt tên entity sẵn (`LED Strip`, `Presence`, `Illuminance`).
Node `Kitchen` dùng module `led-strip` sẽ tạo `light.kitchen_led_strip`, trong khi hợp đồng cần
`light.kitchen_light`. Có hai cách:

- **Viết module mới** trong `esphome/common/` với `name` khớp hợp đồng (ví dụ `name: "Light"`).
  Nên chọn cách này khi loại thiết bị sẽ dùng lại ở nhiều phòng.
- **Đổi `entity_id` một lần trong Home Assistant**: Cài đặt → Thực thể → chọn thực thể → biểu tượng
  bánh răng → sửa "ID thực thể" thành id trong hợp đồng. Nhanh hơn, nhưng phải làm lại nếu xóa và
  thêm lại node.

## Kiểm tra

- Trong Công cụ nhà phát triển → Trạng thái, `light.kitchen_light` tồn tại và **không** có
  `light.kitchen_light_2`.
- `python tools/check_sim_boundary.py` in `OK`.
- `check_config` không báo lỗi; log không có dòng "could not be found".
- Bật/tắt đèn bếp từ dashboard và từ căn hộ 3D: đèn thật phản hồi.
- Chạy lại cảnh có dùng khu vực đó (ví dụ "Đi vắng"): thiết bị thật phản ứng như bản giả lập.

## Tên hiển thị tiếng Việt

Node ESPHome đặt tên tiếng Anh. Thêm tên tiếng Việt trong một package của khu vực, ví dụ
`homeassistant/packages/apartment/kitchen.yaml`:

```yaml
homeassistant:
  customize:
    light.kitchen_light:
      friendly_name: "Bếp · Đèn"
```
