# Một repo cho nhiều khách hàng

## Vấn đề

Repo hiện chỉ biết một căn hộ (căn demo nhà anh Minh):

- Registry, mặt bằng 3D, tên chủ nhà nằm lẫn trong source chung.
- Automation "thật" trỏ thẳng vào thiết bị của căn demo (`light.master_bedroom_ceiling_light`,
  `switch.kitchen_kettle_plug`, `climate.kids_room_ac`...). Nhà khác có thiết bị khác thì các automation đó hỏng.
- Phần demo (nút demo, thiết bị giả lập, dashboard Điều khiển demo) luôn được cài kèm.

Mục tiêu: một repo dùng chung cho mọi khách. Mỗi khách là một hồ sơ; build ra đúng cấu hình Home Assistant
của nhà đó, không có phần demo. Demo chỉ dùng khi đi gặp khách.

## Dữ liệu nằm ở đâu

| Loại | Ví dụ | Nằm ở |
|---|---|---|
| Lõi dùng chung | automation mẫu, generator, mô hình 3D, dashboard, test | repo: `core/`, `tools/` |
| Hồ sơ của một nhà | phòng, thiết bị, tính năng, tên gọi chủ nhà, file `.glb` | `sites/<mã-khách>/` trong repo, hoặc một thư mục bất kỳ trên máy (`--site <đường dẫn>`) |
| Bí mật của một nhà | mật khẩu, khóa ESPHome, WiFi | `secrets.yaml` trong thư mục hồ sơ, không vào git |
| Dữ liệu vận hành | lịch sử, tài khoản, thiết bị đã ghép, sao lưu | chỉ trên máy biên (Raspberry Pi) tại nhà khách |

Hồ sơ phải có bản ở phía người lắp đặt (repo hoặc ổ cứng) vì mỗi lần cập nhật lõi đều build lại từ hồ sơ.
Thư mục hồ sơ đặt theo mã (`sites/kh-0012/`) nếu không muốn có tên khách trong repo.

## Cấu trúc

```
core/                      cấu hình Home Assistant dùng chung (trước đây là homeassistant/)
  configuration.yaml       có chỗ trống cho tên nhà và khối dashboard demo
  packages/core/           thông báo, đồng hồ, chế độ nhà, theme
  packages/apartment/      automation của căn hộ (giai đoạn 2: thành blueprint theo tính năng)
  packages/rental_room/    phòng trọ (tính năng rental_room)
  packages/demo/, packages/simulation/   chỉ có trong build demo
  dashboards/, themes/, www/
sites/
  demo/site.yaml           căn demo (demo: true)
  example/site.yaml        mẫu cho khách thật, copy khi có khách mới
tools/build.py             build một nhà: python tools/build.py --site demo
build/<site>/              cấu hình đã build = thư mục /config của Home Assistant (không vào git)
```

## site.yaml

```yaml
site:
  name: "Căn hộ nhà anh Minh"   # homeassistant.name
  owner: "anh Minh"             # cách gọi chủ nhà trong thông báo, dashboard
  demo: true                    # chỉ căn demo; nhà thật bỏ trống
features:
  rental_room: true             # giai đoạn 2 thêm: morning, leave_home, precool, bedtime, night_path...
settings: {...}                 # như registry cũ
areas: {...}
devices: [...]
```

`simulated` của thiết bị mặc định bằng `site.demo`. Nhà thật khai báo `simulated: true` thì build báo lỗi.

## Build

`tools/build.py --site <tên hoặc đường dẫn>` ghi vào `build/<site>/` (hoặc `--out`):

1. Chép lõi, bỏ `packages/demo/`, `packages/simulation/`, `dashboards/demo_control.yaml`, ảnh camera giả lập
   khi không phải demo; bỏ phòng trọ khi không bật `rental_room`.
2. Điền tên nhà vào `configuration.yaml`, bỏ khối dashboard demo khi không phải demo.
3. Sinh các file từ hồ sơ như generator hiện tại (thiết bị ảo nếu demo, nhóm, công suất, reset demo, panel 3D,
   tab Phòng, sơ đồ 2D, thông tin nhà, danh sách thiết bị `DEVICES.md`) và `dashboards/truongha.yaml`.
4. Chỉ quản lý file do chính nó ghi (danh sách trong `.truongha-build.json`): xóa file cũ không còn dùng,
   không bao giờ đụng tới dữ liệu vận hành (`.storage/`, database, log, `deps/`...).

File build không commit. CI build mọi site trong `sites/`, chạy `check_config` cho từng bản, và chạy
`tools/test_scenes.py` trên bản demo. `docker compose` mount `build/${TRUONGHA_SITE:-demo}`.

## Lộ trình

1. **Tách site** (tài liệu này): `core/`, `sites/demo/`, `sites/example/`, `tools/build.py`, demo chỉ có khi
   `demo: true`. Căn demo chạy y như cũ, `test_scenes.py` qua toàn bộ.
2. **Blueprint và tính năng**: automation của căn hộ thành blueprint trong `core/blueprints/`, mỗi site khai báo
   tính năng dùng thiết bị nào; build sinh automation và thẻ dashboard theo tính năng. Khói/gas, đột nhập tự bật
   khi registry có thiết bị tương ứng. Gói Cơ bản / Nâng cao = danh sách tính năng.
3. **Mô hình 3D import**: `sites/<nhà>/model.glb` (đơn vị mét) thay cho mặt bằng viết tay; hiệu ứng thiết bị
   vẽ đè lên mô hình; chế độ "chọn vị trí" bấm vào mô hình để lấy tọa độ cho registry. Git LFS cho `*.glb`.
   Căn demo giữ mặt bằng viết tay cho tới khi có file `.glb`.
4. **(Để sau) Triển khai lên Pi**: `tools/deploy.py --site <nhà> --host <pi>` build trên laptop, `check_config`,
   gửi qua SSH, giữ dữ liệu vận hành, khởi động lại; secrets theo nhà; sao lưu tự động.

## Giai đoạn 2: tính năng

Mỗi automation hoặc script của căn hộ là một blueprint trong `core/blueprints/{automation,script}/truongha/`.
Build đọc `features:` của hồ sơ, kiểm tra mọi entity_id có trong `devices:`, rồi sinh
`packages/apartment/generated/features.yaml` gồm các automation/script `use_blueprint` với đúng thiết bị của nhà.
Nhà không khai báo tính năng thì không có automation đó. "Toàn nhà" (mọi đèn, điều hòa, rèm) lấy từ `devices:`.

| Tính năng | Trường | Sinh ra |
|---|---|---|
| `security` | `lock`, `door`, `siren`?, `flash_lights`?, `camera_image`? | báo động `alarm_control_panel.apartment_security`, đột nhập, tắt còi khi tắt báo động, khóa cửa từ xa |
| `temp_code` | `true` | helper mã mở cửa tạm, thẻ trên tab An ninh |
| `safety` | `smoke`?, `gas`? (danh sách cảm biến) | cảnh báo khói (còi, bật đèn, mở khóa, tắt điều hòa), gas (còi, mở khóa, không đụng công tắc điện), hết sự cố |
| `water_heater` | `switch`, `at` | bật bình nóng lạnh theo giờ |
| `morning` | `at`, `lights`?, `open_curtains`?, `acs_off`?, `outdoor_temperature`? | chào buổi sáng |
| `leave_home` | `turn_off`?, `ask_before_off`? | chế độ đi vắng; hỏi chủ nhà khi còn thiết bị trong `ask_before_off` đang bật |
| `precool` | `ac`, `temperature`, `distance_km`, `temperature_sensor`? | bật trước điều hòa khi chủ nhà sắp về |
| `arrive_home` | `lights_when_dark`?, `temperature_sensor`? | mở khóa khi về: tắt an ninh, trời tối thì bật đèn |
| `movie` | `lights_off`?, `lights_on`?, `curtains`?, `tv`? | script Xem phim |
| `bedtime` | `acs_sleep`?, `tv`? | script Đi ngủ, nhắc khóa cửa |
| `night_path` | `motion`, `lights`, `off_after` | đèn lối đi ban đêm |
| `rental_room` | `true` | phòng trọ |

Core YAML có thể bọc một đoạn trong `# >>> feature:<tên>` … `# <<< feature:<tên>` (hoặc `# >>> demo`): build chỉ giữ
đoạn đó khi nhà có tính năng (hoặc là demo). Tab An ninh sinh theo tính năng. Số liệu tiền điện minh họa chỉ có ở demo.

## Giai đoạn 3: mô hình 3D

`model: {file, position, rotation, scale}` trong hồ sơ; build chép `.glb` vào `www/digital-twin/models/<mã băm>.glb`
và truyền `model` cho panel. Panel nạp bằng `GLTFLoader` (đóng gói trong `vendor/`), sàn từng khu thành mặt phẳng vô hình
để chạm vào phòng, góc nhìn tính theo kích thước nhà. Nhà không có mô hình chỉ vẽ sàn; mặt bằng viết tay chỉ dành cho
căn demo (`plan: demo`). Nút **Lấy tọa độ** (quản trị viên, nhà thật) cho đoạn `twin:` để dán vào hồ sơ. `.glb` lưu bằng
Git LFS.

## Kiểm tra (giai đoạn 1)

- `python tools/build.py --site demo` và `--site example` chạy được; `check_config` sạch trên cả hai.
- Bản example không có `sim_`, không có script `demo_*`, không có dashboard Điều khiển demo.
- Chạy demo từ `build/demo/`: `tools/test_scenes.py` qua toàn bộ, dashboard và căn hộ 3D như cũ.
- Dữ liệu vận hành của demo (tài khoản, lịch sử) chuyển sang `build/demo/` và vẫn đăng nhập được.
