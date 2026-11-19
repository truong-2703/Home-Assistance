# Hồ sơ nhà (`sites/<nhà>/site.yaml`)

Mỗi nhà (căn demo, mỗi khách hàng) là một thư mục chứa `site.yaml`. Build ra cấu hình Home Assistant của nhà đó:

```bash
pip install pyyaml                                  # một lần
python tools/build.py --site demo                   # sites/demo/site.yaml -> build/demo/
python tools/build.py --site kh-0012                # sites/kh-0012/site.yaml -> build/kh-0012/
python tools/build.py --site D:/khach/kh-0012       # hồ sơ để trên ổ cứng, ngoài repo -> build/kh-0012/
```

`build/<nhà>/` chính là thư mục `/config` của Home Assistant. Chạy trên máy này:
`TRUONGHA_SITE=<nhà> docker compose up -d` (mặc định là `demo`). Build lại sau mỗi lần sửa hồ sơ hoặc lõi,
rồi `docker compose restart homeassistant`. Build không đụng tới dữ liệu vận hành (tài khoản, lịch sử…).

- `demo/`: căn demo nhà anh Minh, dùng khi gặp khách (`demo: true`, thiết bị giả lập, nút demo).
- `example/`: nhà mẫu cho khách thật. **Khách mới: copy `example/` thành `sites/<mã-khách>/`** (hoặc một thư
  mục trên ổ cứng) rồi sửa. Đặt tên thư mục theo mã nếu không muốn có tên khách trong repo.
- Mật khẩu, khóa ESPHome, WiFi của nhà: `secrets.yaml` cạnh `site.yaml`, không bao giờ commit (đã có trong `.gitignore`).

## `site:` thông tin nhà

| Trường | Ý nghĩa |
|---|---|
| `name` | Tên nhà trong Home Assistant (bắt buộc) |
| `owner` | Cách gọi chủ nhà trong thông báo và dashboard, ví dụ `"chị Hoa"` (bắt buộc) |
| `demo` | `true` chỉ cho căn demo: thêm thiết bị giả lập, nút demo, dashboard Điều khiển demo. Nhà thật bỏ trống |
| `latitude`, `longitude`, `elevation` | Vị trí nhà (mặc định TP.HCM) |

## `features:` tính năng

| Tính năng | Ý nghĩa |
|---|---|
| `rental_room: true` | Đèn LED tự động phòng trọ (node ESPHome `rentalroom-bed-led`) và tab Phòng trọ |

Giai đoạn tiếp theo thêm các tính năng buổi sáng, đi vắng, về nhà, đi ngủ… (xem `docs/design/2026-11-19-multi-site.md`).

## `settings:`

| Trường | Ý nghĩa |
|---|---|
| `base_load_watts` | Công suất nền luôn có (tủ lạnh, router…), cộng vào công suất ước tính |

## `areas:` khu vực

Mỗi khu vực: `<id>: {...}`. `id` tiếng Anh, là tiền tố của entity_id thiết bị trong khu (`kitchen_`, `living_room_`…).

| Trường | Ý nghĩa |
|---|---|
| `name` | Tên tiếng Việt |
| `en` | Tên tiếng Anh, dùng cho tên entity của node ESPHome |
| `icon` | Icon tiêu đề trên tab Phòng |
| `rooms_view: false` | Không có section trên tab Phòng (cửa chính, toàn căn hộ, ngoài trời) |
| `twin: {floor, rects}` | Sàn trên căn hộ 3D và sơ đồ 2D. `floor`: `wood`, `wood_light`, `tile`, `tile_small`, `stone`. `rects`: các hình chữ nhật `[x1, z1, x2, z2]` (mét) tạo nên sàn |

## `devices:` thiết bị

| Trường | Ý nghĩa |
|---|---|
| `id` | entity_id hợp đồng, dạng `<loại>.<khu vực>_<chức năng>` (bắt buộc). Loại: `light`, `switch`, `cover`, `lock`, `binary_sensor`, `sensor`, `climate`, `media_player` |
| `name` | Tên tiếng Việt, phần sau dấu "·" (tên đầy đủ = "<Khu vực> · <name>") (bắt buộc) |
| `icon` | Icon `mdi:...` |
| `watts` | Công suất khi bật, cho công suất ước tính |
| `twin` | Vị trí (mét) trên căn hộ 3D và sơ đồ 2D: `x`, `z`; `y` (độ cao); `wall: n\|s\|e\|w` (gắn trên bức tường nào, x/z là điểm trên đường tim tường); `w` (bề rộng rèm, cửa, TV, dải LED); `readonly: true` (chỉ hiển thị). Không có `twin`: chỉ hiện ở cột bên phải của căn hộ 3D |
| `simulated` | Chỉ trong nhà demo: `false` khi thiết bị đó đã có phần cứng thật. Nhà thật không có thiết bị giả lập |
| `sim_initial` | Nhà demo: trạng thái thiết bị ảo khi Home Assistant khởi động (bỏ trống = nhớ trạng thái cũ) |

Riêng từng loại:

| Loại | Trường |
|---|---|
| `cover`, `binary_sensor` | `device_class` |
| `sensor` | `device_class`, `unit`; nhà demo thêm `min`, `max`, `step`, `initial`, `reset` (giá trị khi bấm Khôi phục) |
| `climate` | `en_name`, `unique_id`, `fan_watts`; nhà demo thêm `target_temp`, `temperature_sensor` |
| `media_player` | `en_name`, `unique_id` |

Sau khi build, `build/<nhà>/DEVICES.md` liệt kê mọi thiết bị kèm tên node ESPHome cần đặt để ra đúng entity_id.
