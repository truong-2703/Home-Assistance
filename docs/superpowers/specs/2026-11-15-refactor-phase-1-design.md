# Refactor giai đoạn 1 — Tách lớp giả lập và chuẩn hóa khai báo phần cứng

Ngày: 2026-11-15 · Nhánh: `feature/refactor` · Trạng thái: đã duyệt thiết kế

## Mục tiêu

Repo phục vụ hai việc cùng lúc: làm nhiều về giả lập ngay bây giờ, và nối phần cứng thật vào ngay
khi có mà không phải sửa automation hay dashboard. Giai đoạn 1 làm cho ranh giới giữa "giả lập" và
"thật" rõ ràng, kiểm tra được bằng máy, và chốt một mẫu khai báo phần cứng chuẩn.

Giai đoạn 2 (registry thiết bị + script sinh code) có tài liệu thiết kế riêng, làm sau khi giai
đoạn 1 đã merge.

## Khái niệm trung tâm: hợp đồng thiết bị

Mỗi thiết bị có một `entity_id` cố định (ví dụ `light.kitchen_light`). Giả lập và phần cứng thật là
hai cách hiện thực của cùng hợp đồng đó. Automation, dashboard và digital twin chỉ biết hợp đồng.

## Ràng buộc

- Không đổi hành vi: mọi `entity_id` thiết bị, id automation, tên script giữ nguyên. Demo trong
  `docs/demo-script.md` chạy y như cũ sau mỗi commit.
- Ngoại lệ có chủ ý: giá trị của `input_select.home_mode` đổi từ `Ở nhà` / `Đi vắng` / `Ban đêm`
  sang `home` / `away` / `night`. Nơi hiển thị dịch sang tiếng Việt. Sau lần khởi động đầu, chế độ
  nhà về giá trị mặc định `night`.
- Chỉ dùng card có sẵn của Lovelace, không thêm phụ thuộc mới cho Home Assistant.
- Tên file package không được trùng nhau giữa các thư mục con: `!include_dir_named` duyệt đệ quy và
  lấy tên file làm khóa (đã kiểm tra trên Home Assistant 2026.10.1).

## Cấu trúc `homeassistant/packages/`

| Thư mục | Vai trò | Được chứa `sim_`? |
|---|---|---|
| `core/` | Thông báo, chế độ nhà, đồng hồ kịch bản, theme | Không |
| `apartment/` | Automation thật: cảnh trong ngày, an ninh, an toàn khói/gas, năng lượng, nhóm thiết bị | Không |
| `rental_room/` | Đèn tự động phòng trọ | Không |
| `simulation/` | Thiết bị ảo theo khu vực, vật lý nhiệt độ, camera giả | Có |
| `demo/` | Nút cảnh của người thuyết trình, `demo_reset` | Có |

File cụ thể:

- `core/`: `notify.yaml`, `home_mode.yaml`, `scenario_clock.yaml`, `theme.yaml`
- `apartment/`: `groups.yaml`, `daily_scenes.yaml`, `security.yaml`, `safety.yaml`, `energy.yaml`
- `rental_room/`: `auto_light.yaml`
- `simulation/`: `sim_living_room.yaml`, `sim_master_bedroom.yaml`, `sim_kids_room.yaml`,
  `sim_kitchen.yaml`, `sim_bathroom.yaml`, `sim_hallway.yaml`, `sim_front_door.yaml`,
  `sim_apartment.yaml`, `sim_climate_physics.yaml`, `sim_rental_room.yaml`
- `demo/`: `demo_scenes.yaml`, `demo_reset.yaml`

Giả lập chia theo khu vực vì phần cứng về theo từng node, mỗi node thường phục vụ một khu vực. Thay
một khu vực bằng phần cứng thật = xóa đúng một file `sim_<area>.yaml` và thêm node ESPHome.

### Quy tắc ranh giới

Chuỗi `sim_` chỉ được xuất hiện trong `packages/simulation/`, `packages/demo/` và
`dashboards/demo_control.yaml`. Script `tools/check_sim_boundary.py` kiểm tra quy tắc này; CI chạy nó.

## Các chỗ rò cần vá

1. **Camera giả.** `truongha_break_in` và `truongha_alarm_disarmed` không còn bật/tắt
   `input_boolean.sim_front_door_camera_person`. `sim_front_door.yaml` có automation riêng: báo động
   chuyển sang `triggered` thì bật ảnh "có người", rời `triggered` thì tắt.
2. **Vật lý nhiệt độ.** Automation `truongha_simulate_temperature` chuyển sang
   `sim_climate_physics.yaml`, giữ nguyên id.
3. **Mở/đóng cửa.** Script `open_close_front_door` chuyển sang `sim_front_door.yaml`. Script
   `unlock_with_temp_code` cũng chuyển sang đó: nó mô phỏng người bấm mã trên khóa, khóa thật sẽ tự
   làm việc này.
4. **`entity_id: all`.** Thay bằng `light.apartment_lights`, `cover.apartment_curtains` (nền tảng
   `group`) và danh sách tường minh ba điều hòa, khai báo trong `apartment/groups.yaml`. Đèn phòng
   trọ không thuộc nhóm căn hộ.
5. **URL camera.** Thử đường dẫn tương đối `/local/camera/...`; nếu Home Assistant không chấp nhận
   thì giữ `http://127.0.0.1:8123` kèm chú thích lý do.

## Chế độ nhà

`input_select.home_mode` nhận `home`, `away`, `night`. Mọi điều kiện và trigger so sánh với khóa
tiếng Anh. Dashboard và digital twin hiển thị qua bảng dịch `home → Ở nhà`, `away → Đi vắng`,
`night → Ban đêm`.

## Mẫu khai báo phần cứng

- `esphome/templates/node-template.yaml`: mẫu có chú thích; copy ra, đổi `substitutions`, chọn module.
- `docs/device-contract.md`: bảng hợp đồng theo khu vực — `entity_id`, loại, `friendly_name` của
  node ESPHome sinh ra đúng id đó, file giả lập tương ứng.
- `docs/hardware-onboarding.md`: các bước thay một khu vực giả lập bằng phần cứng thật và cách kiểm tra.

## Dashboard

`dashboards/truongha.yaml` chỉ còn tiêu đề và danh sách `!include`. Mỗi view một file trong
`dashboards/truongha/`: `overview.yaml`, `rooms.yaml`, `security.yaml`, `energy.yaml`,
`rental_room.yaml`. Nội dung từng view không đổi, trừ phần hiển thị chế độ nhà.

## Hạ tầng

- `.yamllint` và `.github/workflows/validate.yml`: yamllint, `check_config`, `esphome config` cho
  mọi node, và `tools/check_sim_boundary.py`.
- `docker-compose.yml` ghim image `ghcr.io/home-assistant/home-assistant:2026.10.1` thay cho `stable`.
- Cập nhật `README.md` và `CLAUDE.md` theo cấu trúc mới.

## Ngoài phạm vi (để giai đoạn 2)

- Giảm boilerplate khai báo thiết bị ảo; gom bảng công suất và danh sách reset về một nguồn.
- Tách file JS của digital twin (cấu hình của nó sẽ do generator sinh ra). Giai đoạn 1 chỉ sửa
  phần hiển thị chế độ nhà trong file này.
- Đồng hồ kịch bản giữ nguyên.

## Kiểm tra

Sau mỗi commit:

1. `check_config` không báo lỗi.
2. `tools/check_sim_boundary.py` qua (từ commit vá chỗ rò trở đi).
3. Danh sách entity và automation của Home Assistant sau khi khởi động lại khớp với mốc ban đầu;
   khác biệt duy nhất được phép là các nhóm mới và các entity đã nêu trong tài liệu này.

Cuối giai đoạn: chạy lại các cảnh trong `docs/demo-script.md` bằng cách gọi script demo và đối chiếu
trạng thái thiết bị.

## Thứ tự commit

1. `chore:` thêm yamllint, script kiểm tra ranh giới và CI
2. `refactor:` chia `packages/` theo lớp (chỉ di chuyển nội dung)
3. `refactor:` vá các chỗ rò giả lập
4. `refactor:` đổi `home_mode` sang khóa tiếng Anh
5. `fix:` thay `entity_id: all` bằng nhóm tường minh
6. `refactor:` tách dashboard theo view
7. `feat:` mẫu node ESPHome và tài liệu hợp đồng thiết bị
8. `chore:` ghim phiên bản image, cập nhật README và CLAUDE.md
