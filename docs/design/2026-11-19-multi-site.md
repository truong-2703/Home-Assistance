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

## Kiểm tra (giai đoạn 1)

- `python tools/build.py --site demo` và `--site example` chạy được; `check_config` sạch trên cả hai.
- Bản example không có `sim_`, không có script `demo_*`, không có dashboard Điều khiển demo.
- Chạy demo từ `build/demo/`: `tools/test_scenes.py` qua toàn bộ, dashboard và căn hộ 3D như cũ.
- Dữ liệu vận hành của demo (tài khoản, lịch sử) chuyển sang `build/demo/` và vẫn đăng nhập được.
