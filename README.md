# Home Assistance — Home Intelligent cho phòng trọ

Hệ thống nhà thông minh tự làm, chạy local: **ESP32 + ESPHome** cho thiết bị, **Home Assistant** làm bộ não.
Bắt đầu bằng đèn LED hắt sáng tự động, thiết kế dạng module để mở rộng dần (điều hoà, năng lượng, an ninh, trợ lý giọng nói).

- Đánh giá ý tưởng gốc, kiến trúc và lộ trình: [`docs/system-proposal.md`](docs/system-proposal.md)
- Node đầu tiên: [`esphome/rentalroom-bed-led.yaml`](esphome/rentalroom-bed-led.yaml)
- Cấu hình Home Assistant dùng chung: [`core/`](core/); hồ sơ từng nhà: [`sites/`](sites/README.md)

---

## Demo TruongHA: căn hộ thông minh giả lập (không cần phần cứng)

Bản demo căn hộ thông minh 2 phòng ngủ, chạy hoàn toàn bằng **thiết bị giả lập** nên không cần phần cứng.
Kịch bản demo chi tiết nằm ở [docs/demo-script.md](docs/demo-script.md).

### Chạy demo (khoảng 5 phút)

**Cần có:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/macOS) hoặc Docker Engine (Linux).

```bash
git clone <repo này>
cd Home-Assistance
pip install pyyaml                  # một lần
python tools/build.py --site demo   # build căn demo vào build/demo/
docker compose up -d
```

Lần đầu Docker tải image Home Assistant (khoảng 1–2 GB), mất vài phút. Sau đó:

1. Mở **http://localhost:8123**
2. Đăng nhập: **`truongha` / `truongha123`** (tài khoản được tạo tự động)
3. Ở thanh bên trái:
   - **TruongHA**: màn hình cho khách xem (sơ đồ nhà, các phòng, an ninh, năng lượng)
   - **Điều khiển demo**: bảng nút bấm và lời dẫn cho người thuyết trình
   - **Căn hộ 3D**: mô hình 3D của căn hộ, điều khiển được thiết bị (xem [docs/digital-twin.md](docs/digital-twin.md))
4. Bấm **Khôi phục từ đầu** rồi đi lần lượt từng cảnh.

Lệnh hay dùng:

```bash
docker compose logs -f homeassistant   # xem log
docker compose restart homeassistant   # khởi động lại sau khi sửa cấu hình
docker compose down                    # tắt demo
```

Đổi tài khoản mặc định: đặt biến môi trường trước lần chạy đầu tiên, ví dụ
`HA_USERNAME=demo HA_PASSWORD=matkhau docker compose up -d`.

### Cách bố trí khi đi demo

- **Màn hình lớn (máy chiếu/TV):** mở `http://localhost:8123/truongha-home`.
- **Điện thoại hoặc tab khác của bạn:** mở `http://<IP-laptop>:8123/truongha-demo` để bấm chuyển cảnh mà khách không thấy.
  Tìm IP laptop bằng `ipconfig` (Windows) hoặc `ifconfig` (macOS/Linux); điện thoại phải cùng mạng Wi-Fi hoặc 4G phát từ laptop.
- Muốn mở thẳng TruongHA khi vào trang: vào **Cài đặt → Bảng điều khiển**, chọn TruongHA và đặt làm mặc định.

### Nhận thông báo trên điện thoại (tùy chọn)

1. Cài app **Home Assistant** (iOS/Android) và đăng nhập vào `http://<IP-laptop>:8123`.
2. Vào **Cài đặt → Thiết bị & dịch vụ → Mobile App** và xem tên thiết bị, ví dụ `truong_iphone`.
3. Trên dashboard **Điều khiển demo**, ô **Gửi thông báo tới điện thoại** điền `mobile_app_truong_iphone`.

Từ đó mọi cảnh báo (cửa mở, khói, gas, ổ cắm bếp...) sẽ đẩy về điện thoại, có kèm nút "Tắt ngay" và "Khóa cửa".
Thông báo đẩy cần laptop có internet.

### Cấu trúc thư mục

```
docker-compose.yml          Home Assistant (mount build/<nhà>/, mặc định demo) + bước tạo tài khoản tự động
setup/onboard.py            Tạo tài khoản, bỏ qua màn hình cài đặt ban đầu
esphome/                    Firmware node ESP32 thật (phòng trọ: LED, mmWave, lux, nút bấm)
sites/                      HỒ SƠ TỪNG NHÀ: demo/ (căn demo), example/ (mẫu cho khách mới); xem sites/README.md
build/<nhà>/                Cấu hình đã build = /config của Home Assistant, kèm dữ liệu vận hành (không vào git)
core/                       Cấu hình Home Assistant DÙNG CHUNG cho mọi nhà (build chép sang build/<nhà>/)
  configuration.yaml        Cấu hình chính (tiếng Việt, VND, nạp mọi package; tên nhà điền khi build)
  packages/
    core/                   Dùng chung: thông báo, chế độ nhà, đồng hồ kịch bản, theme
    apartment/              Chế độ nhà, hệ thống an ninh, năng lượng
    rental_room/            Đèn LED tự động phòng trọ (chạy với node thật hoặc giả lập)
    simulation/             Phần giả lập viết tay: phòng trọ, camera cửa chính, vật lý nhiệt độ (chỉ build demo)
    demo/                   Nút bấm chuyển cảnh và khôi phục cho người thuyết trình (chỉ build demo)
  blueprints/               Automation/script mẫu: buổi sáng, đi vắng, về nhà, đi ngủ, khói/gas, đột nhập...
                            (build sinh theo features: của hồ sơ nhà, xem sites/README.md)
  dashboards/
    truongha/               Các tab của dashboard khách hàng (tab Phòng, sơ đồ 2D sinh khi build)
    demo_control.yaml       Dashboard người thuyết trình (chỉ build demo)
  themes/truongha.yaml      Màu thương hiệu TruongHA
  www/                      Sơ đồ căn hộ, ảnh camera giả lập
  www/digital-twin/         Panel Căn hộ 3D (Three.js đóng gói sẵn trong vendor/)
esphome/templates/          Mẫu khai báo node phần cứng chuẩn
tools/build.py              Build cấu hình một nhà từ lõi + hồ sơ (cần: pip install pyyaml)
tools/                      Script kiểm tra: ranh giới giả lập, danh sách định danh, test chạy cả kịch bản demo
docs/demo-script.md         Kịch bản demo đã chốt
docs/device-contract.md     Quy tắc entity_id; danh sách thiết bị của từng nhà ở build/<nhà>/DEVICES.md
docs/hardware-onboarding.md Cách thêm thiết bị và nối phần cứng thật
docs/digital-twin.md        Căn hộ 3D: cách chạy, phạm vi, an toàn
docs/demo-wiring-diagram.html  Sơ đồ đấu dây node LED (mở bằng trình duyệt)
docs/design/                Tài liệu thiết kế các đợt refactor
```

### Thêm hoặc sửa thiết bị

Thiết bị của mỗi nhà khai báo một lần trong hồ sơ của nhà đó, ví dụ căn demo:
[`sites/demo/site.yaml`](sites/demo/site.yaml) (mô tả các trường: [sites/README.md](sites/README.md)).

```bash
python tools/build.py --site demo     # sau mỗi lần sửa hồ sơ hoặc lõi
docker compose restart homeassistant
```

Khách mới: copy `sites/example/` thành `sites/<mã-khách>/` (hoặc để trên ổ cứng), sửa, rồi
`python tools/build.py --site <mã-khách>`. Bản build của nhà thật không có nút demo, thiết bị giả lập hay
dashboard Điều khiển demo.

Thiết bị mới tự có mặt trong thiết bị ảo, nhóm toàn nhà, công suất ước tính, "Khôi phục từ đầu", căn hộ 3D,
tab Phòng và sơ đồ 2D của dashboard, và danh sách thiết bị; không còn file nào phải sửa tay. Trong căn demo, khi thiết bị
có phần cứng thật, thêm `simulated: false` vào mục của nó rồi build lại. Chi tiết: [docs/hardware-onboarding.md](docs/hardware-onboarding.md).

Sau khi sửa cấu hình, kiểm tra trước khi commit:

```bash
python tools/build.py --site demo
docker compose exec homeassistant python -m homeassistant --script check_config -c /config
python tools/check_sim_boundary.py
python tools/test_scenes.py        # chạy cả kịch bản demo trên HA đang bật, kiểm tra trạng thái và thông báo
```

### Quy ước đặt tên

Theo nguyên tắc trong `docs/system-proposal.md`: khu vực trước, chức năng sau. **Mọi tên kỹ thuật dùng tiếng Anh**
(entity id, helper, script, automation, tên file, node ESPHome); **tên hiển thị cho người dùng giữ tiếng Việt**.

- **Node ESPHome:** `<area>-<function>`, ví dụ `rentalroom-bed-led` (friendly_name `Rental Room Bed`).
- **Entity Home Assistant** (không dùng được dấu gạch ngang): `<area>_<function>`, tên hiển thị `Khu vực · Chức năng`.
  Ví dụ `light.kitchen_light` (Bếp · Đèn), `climate.living_room_ac`, `lock.front_door_lock`, `switch.apartment_siren`.
- **Khu vực:** `living_room`, `master_bedroom`, `kids_room`, `kitchen`, `bathroom`, `hallway`, `front_door`,
  `apartment` (toàn căn hộ), `outdoor`, `rental_room`.
- **Helper giả lập:** `sim_<entity>`, ví dụ `input_boolean.sim_kitchen_light` giữ trạng thái của `light.kitchen_light`.
- Entity do node ESPHome tạo ra lấy theo `friendly_name` của node, ví dụ `light.rental_room_bed_led_strip`.
  Entity nào lấy id từ tên (node ESPHome, điều hòa, TV, báo động) thì đặt tên tiếng Anh và đổi tên hiển thị
  sang tiếng Việt bằng `homeassistant: customize:` trong package.

### Cách giả lập hoạt động

- Mỗi thiết bị (ví dụ `light.kitchen_light`) là một thiết bị template, lưu trạng thái trong helper ẩn `input_boolean.sim_*`.
  Các thiết bị template này được sinh từ hồ sơ căn demo vào `packages/simulation/generated/` khi build.
  Automation và dashboard chỉ dùng entity thiết bị, không dùng helper, nên khi có phần cứng thật
  chỉ cần thay thiết bị ảo bằng thiết bị thật **cùng entity_id**. Bảng entity_id chuẩn: [docs/device-contract.md](docs/device-contract.md);
  các bước nối phần cứng: [docs/hardware-onboarding.md](docs/hardware-onboarding.md).
- Chuỗi `sim_` chỉ được xuất hiện trong `packages/simulation/`, `packages/demo/` và dashboard thuyết trình;
  `tools/check_sim_boundary.py` và CI kiểm tra quy tắc này.
- **Phòng trọ:** `packages/simulation/sim_rental_room.yaml` giả lập node `esphome/rentalroom-bed-led.yaml` với đúng entity id node thật
  sẽ tạo, nên automation thật `packages/rental_room/auto_light.yaml` chạy được ngay trong demo. Khi flash ESP32 thật:
  xóa file giả lập, khởi động lại Home Assistant, xóa 3 thực thể giả lập cũ trong **Cài đặt → Thực thể**,
  rồi thêm node ESPHome. Automation giữ nguyên.
- **Đồng hồ căn hộ** (`sensor.home_clock`): trong demo chạy theo giờ kịch bản để tua tới 6:30, 14:00, 22:30...
  mà không phải chờ; nhà thật chạy theo giờ thật, không phải sửa automation.
- Điều hòa dùng `generic_thermostat`: nhiệt độ phòng giảm khi máy nén chạy và tăng dần về nhiệt độ ngoài trời khi tắt.
- Công suất điện được ước tính theo thiết bị đang bật. Số liệu tiền điện tháng là **minh họa**.

### Thương hiệu

TruongHA là giải pháp **dựa trên Home Assistant** (mã nguồn mở, giấy phép Apache 2.0).
Không dùng tên hay logo "Home Assistant" làm thương hiệu sản phẩm.
