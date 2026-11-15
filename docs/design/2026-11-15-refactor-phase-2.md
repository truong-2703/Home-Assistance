# Refactor giai đoạn 2 — Registry thiết bị và script sinh cấu hình

Ngày: 2026-11-15 · Nhánh: `feature/device-registry` · Trạng thái: đang thực hiện

## Mục tiêu

Thêm, sửa hoặc chuyển một thiết bị từ giả lập sang thật chỉ cần sửa một chỗ. Trước giai đoạn này,
thêm một đèn phải sửa 6 nơi: file giả lập, nhóm thiết bị, bảng công suất, `demo_reset`, căn hộ 3D
và bảng hợp đồng thiết bị.

## Cách hoạt động

`registry/apartment.yaml` khai báo mỗi thiết bị một lần. `tools/generate.py` đọc registry và sinh ra:

| File sinh ra | Nội dung |
|---|---|
| `homeassistant/packages/simulation/generated/sim_<area>.yaml` | Helper `sim_*` và thiết bị ảo của từng khu vực |
| `homeassistant/packages/apartment/generated/groups.yaml` | Nhóm đèn, rèm, điều hòa của căn hộ |
| `homeassistant/packages/apartment/generated/energy_power.yaml` | Cảm biến công suất ước tính |
| `homeassistant/packages/demo/generated/demo_reset_devices.yaml` | Script đưa mọi thiết bị ảo về trạng thái đầu |
| `homeassistant/generated/digital_twin.yaml` | Cấu hình phòng, thiết bị, cảm biến cho căn hộ 3D |
| Bảng trong `docs/device-contract.md` | Phần nằm giữa hai dấu `GENERATED` |

File sinh ra được commit vào git và có dòng đầu "FILE SINH TỰ ĐỘNG". Home Assistant chạy không cần
bước build. `python tools/generate.py --check` (chạy trong CI) báo lỗi nếu file sinh ra lệch registry.

## Registry

- `areas`: tên tiếng Việt, tên tiếng Anh, hình khối phòng trong căn hộ 3D (nếu có).
- `devices`: mỗi mục có `id` (chính là `entity_id` hợp đồng), `name` (phần sau dấu `·`), và tùy loại:
  `icon`, `device_class`, `watts`, `twin` (vị trí và nhãn trong căn hộ 3D), `sim_initial`, `reset`,
  `simulated` (mặc định `true`).
- Khu vực lấy từ `entity_id` theo quy ước `<area>_<function>`.
- `unique_id` theo quy tắc `truongha_<loại>_<object_id>`; ghi đè được bằng `unique_id` để giữ nguyên
  id của các entity đã tồn tại.

`simulated: false` nghĩa là thiết bị đã có phần cứng thật: generator không sinh helper và thiết bị
ảo cho nó, nhưng vẫn đưa nó vào nhóm, bảng công suất, căn hộ 3D và bảng hợp đồng.

## Phạm vi generator

Sinh tự động cho các loại chuẩn: `light`, `switch`, `cover`, `lock`, `binary_sensor`, `sensor`,
`climate` (generic_thermostat + công tắc máy nén ảo), `media_player`.

Vẫn viết tay trong `packages/simulation/`: đèn LED phòng trọ (độ sáng, màu), camera giả và các script
mô phỏng cửa chính, vật lý nhiệt độ. Dashboard (tab Phòng, sơ đồ mặt bằng) chưa sinh tự động trong
đợt này.

## Thay đổi đi kèm

- **Công suất** đọc `hvac_action` của entity điều hòa (`cooling` → công suất làm lạnh, bật nhưng
  không làm lạnh → công suất quạt) thay cho công tắc máy nén ảo, để lớp thật không phụ thuộc giả lập.
- **Điều hòa toàn nhà** dùng `group.apartment_acs` thay cho danh sách ghi tay ở từng automation.
- **Căn hộ 3D** nhận cấu hình qua `panel_custom: config:` và file JS tách thành module: phần tử
  chính, cảnh 3D, văn bản/trạng thái, style. Module con được nạp với cùng tham số `?v=` của file chính.
- **Module ESPHome** nhận tên entity qua substitutions (mặc định giữ tên hiện tại), để node của mọi
  khu vực sinh ra đúng `entity_id` hợp đồng.

## Ràng buộc

- Mọi `entity_id`, `unique_id`, id automation và tên script hiện có giữ nguyên.
- Khác biệt được phép so với file viết tay: tên hiển thị của hai helper ẩn (khóa cửa, TV) được chuẩn
  hóa theo mẫu `[Giả lập] <tên thiết bị>`; `demo_reset` đặt lại thêm độ ẩm phòng khách.
- Quy tắc ranh giới `sim_` của giai đoạn 1 vẫn áp dụng.

## Kiểm tra

1. Nội dung sinh ra khớp từng khối với file viết tay hiện tại (so sánh sau khi parse), trừ các khác
   biệt được phép ở trên.
2. `check_config`, `tools/check_sim_boundary.py`, `tools/generate.py --check`, yamllint.
3. Chạy các cảnh demo qua API và xem dashboard, căn hộ 3D trên trình duyệt.
