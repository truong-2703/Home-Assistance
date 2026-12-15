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

Mỗi tính năng là một automation/script mẫu (blueprint trong `core/blueprints/`); build sinh nó với đúng thiết bị
của nhà. Không khai báo thì nhà không có tính năng đó (và không có nút, thẻ dashboard tương ứng). Mọi entity_id
phải có trong `devices:`; build báo lỗi nếu gõ sai. "Toàn nhà" (mọi đèn, điều hòa, rèm) lấy từ `devices:`.
Gói Cơ bản / Nâng cao = danh sách tính năng khai báo. Trường có dấu `?` không bắt buộc.

| Tính năng | Trường | Làm gì |
|---|---|---|
| `security` | `lock`, `door`, `siren?`, `flash_lights?`, `camera_image?` | Khi bật an ninh Đi vắng hoặc Ban đêm, mở cửa sẽ báo động và gửi thông báo khẩn. Nếu có, còi kêu, đèn đảo trạng thái 6 lần rồi sáng. Tắt báo động giữa chừng thì khôi phục trạng thái bật/tắt cũ. Khi có khói hoặc gas, bỏ qua cửa mở, dừng nháy và giữ còi cho sự cố. Nếu mất tín hiệu khói/gas, vẫn báo đột nhập nhưng không điều khiển đèn. |
| `temp_code: true` | | Mã mở cửa tạm cho người giúp việc (cần `security`) |
| `safety` | `smoke?`, `gas?` (danh sách) | Có khói hoặc gas thì báo khẩn ngay, đồng thời yêu cầu bật còi và mở khóa nếu đã khai báo trong `security`. Khi có khói, chỉ bật toàn bộ đèn và tắt điều hòa nếu không có gas. Nếu gas xuất hiện sau, giữ nguyên những gì đã thay đổi. Hết sự cố thì tắt còi trừ khi đang báo động cửa. |
| `water_heater` | `switch`, `at` | Bật bình nóng lạnh lúc `at` (ví dụ `"06:00"`). Bỏ qua khi đi vắng hoặc có khói hay gas. Không chạy bù. |
| `morning` | `at`, `lights?`, `open_curtains?`, `acs_off?`, `outdoor_temperature?` | Chỉ chạy khi nhà ở chế độ Ở nhà hoặc Ban đêm và an ninh (nếu có) đang tắt hoặc bật Ban đêm. Bỏ qua thì không chạy bù. Tắt an ninh đêm và chuyển về Ở nhà. Chỉ bật đèn, mở rèm, tắt điều hòa và gửi lời chào khi mọi cảm biến khói và gas đã cấu hình đều báo bình thường. |
| `leave_home` | `turn_off?`, `ask_before_off?` | Chế độ Đi vắng: tắt mọi đèn, điều hòa và `turn_off`, đóng rèm, khóa cửa, bật an ninh. Thiết bị `ask_before_off` (nồi cơm hẹn giờ…) không tự tắt: hỏi chủ nhà |
| `precool` | `ac`, `temperature`, `distance_km`, `temperature_sensor?` | Khi đi vắng, chủ nhà về tới ngưỡng `distance_km` thì bật trước điều hòa. Có khói hoặc gas thì bỏ qua, không gửi thông báo. |
| `arrive_home` | `lights_when_dark?`, `temperature_sensor?` | Chủ nhà mở khóa khi về thì tắt an ninh, chuyển sang Ở nhà, trời tối thì bật đèn (cần `security`). Bỏ qua khi có khói hoặc gas, kiểm tra lại trước khi bật đèn. |
| `movie` | `lights_off?`, `lights_on?`, `curtains?`, `tv?` | Nút Xem phim |
| `bedtime` | `acs_sleep?`, `tv?` | Nút Đi ngủ: chế độ Ban đêm, tắt đèn, TV, đóng rèm, điều hòa phòng ngủ chế độ ngủ, tắt điều hòa khác, an ninh đêm, nhắc khóa cửa |
| `night_path` | `motion`, `lights`, `off_after?` | Ban đêm có người đi lại thì bật đèn lối đi, tắt sau `off_after` (mặc định `"00:02:00"`) kể từ khi hết chuyển động. Có khói hoặc gas thì không bật hay tắt đèn và hủy lượt chờ tắt cũ. |
| `rental_room: true` | | Đèn LED tự động phòng trọ (node ESPHome `rentalroom-bed-led`) và tab Phòng trọ |

Build lấy cảm biến từ `features.safety`. Có thể bỏ từng loại hoặc cả hai. Với đèn lối đi, bình nóng lạnh,
điều hòa bật trước và đèn khi về nhà, chỉ trạng thái `on` mới chặn lệnh. Cảm biến gas mất tín hiệu
(`unknown`, `unavailable`) cũng không chặn phản ứng với khói. Đèn báo đột nhập và lịch chào buổi sáng
vẫn cần mọi cảm biến đã cấu hình ở trạng thái `off` mới điều khiển đèn, rèm hay điều hòa.

Quy tắc này áp dụng cho các phản ứng tự động của căn hộ. Các nút điều khiển của chủ nhà
(kể cả Đi vắng, Xem phim, Đi ngủ) và đèn tự động phòng trọ hoạt động riêng.

Ví dụ đầy đủ: `sites/demo/site.yaml`; gói cơ bản: `sites/example/site.yaml`.

## `model:` mô hình 3D của nhà

| Trường | Ý nghĩa |
|---|---|
| `file` | File `.glb` cạnh `site.yaml` (đơn vị mét, trục y hướng lên); lưu bằng Git LFS |
| `position` | `[x, y, z]` dịch mô hình (mét), mặc định `[0, 0, 0]` |
| `rotation` | Xoay quanh trục đứng (độ), mặc định `0` |
| `scale` | Phóng to / thu nhỏ, mặc định `1` |

Không có `model:` thì căn hộ 3D chỉ vẽ sàn từng khu. Cách dựng mô hình và lấy tọa độ thiết bị bằng nút
**Lấy tọa độ**: `docs/digital-twin.md`, mục "Mô hình 3D của từng nhà".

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
