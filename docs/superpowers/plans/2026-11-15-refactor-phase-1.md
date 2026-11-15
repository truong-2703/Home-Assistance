# Refactor giai đoạn 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tách sạch lớp giả lập khỏi automation thật, chia `packages/` theo vai trò và chốt mẫu khai báo phần cứng chuẩn, không đổi hành vi demo.

**Architecture:** Mỗi thiết bị là một "hợp đồng" `entity_id`; `packages/simulation/` và node ESPHome là hai cách hiện thực. `core/`, `apartment/`, `rental_room/` chỉ dùng hợp đồng. Quy tắc "chỉ `simulation/` và `demo/` được chứa `sim_`" được kiểm tra bằng script và CI.

**Tech Stack:** Home Assistant 2026.10.1 (YAML packages, Lovelace YAML), ESPHome, Docker Compose, Python 3 (stdlib + PyYAML trong container HA), GitHub Actions, yamllint.

Thiết kế: `docs/superpowers/specs/2026-11-15-refactor-phase-1-design.md`

## Global Constraints

- Làm việc trên nhánh `feature/refactor`. Không commit lên `develop`, không push khi chưa được yêu cầu.
- Commit message: **một dòng**, có tiền tố (`chore:`, `refactor:`, `fix:`, `feat:`, `docs:`), không thân, không trailer.
- Không đổi `entity_id` thiết bị, id automation, tên script. Ngoại lệ duy nhất: giá trị `input_select.home_mode` thành `home` / `away` / `night`.
- Tên file package không trùng nhau giữa các thư mục con (`!include_dir_named` duyệt đệ quy, khóa là tên file).
- Chuỗi `sim_` chỉ được xuất hiện trong `homeassistant/packages/simulation/`, `homeassistant/packages/demo/`, `homeassistant/dashboards/demo_control.yaml`.
- Chỉ dùng card Lovelace có sẵn; không thêm integration mới.
- Tên kỹ thuật tiếng Anh, tên hiển thị và chú thích tiếng Việt (`Khu vực · Chức năng`).
- Số dòng trong kế hoạch tính theo commit `0ec7527`. Nếu lệch, xác định khối theo tên khóa/`id` ghi kèm.

## Lệnh kiểm tra dùng chung

Chạy từ thư mục gốc repo, trong Git Bash. `MSYS_NO_PATHCONV=1` ngăn Git Bash đổi `/config` thành đường dẫn Windows.

```bash
# CHECK_CONFIG — kỳ vọng: chỉ in "Testing configuration at /config", không có "Failed config"
MSYS_NO_PATHCONV=1 docker exec truongha-homeassistant python -m homeassistant --script check_config -c /config

# INVENTORY — kỳ vọng: không in gì (không khác biệt so với mốc)
MSYS_NO_PATHCONV=1 docker exec -i truongha-homeassistant python3 - /config/packages < tools/inventory.py > .git/inventory-after.txt
diff .git/inventory-before.txt .git/inventory-after.txt

# BOUNDARY — kỳ vọng từ Task 3 trở đi: "OK: sim_ chỉ nằm trong lớp giả lập và demo"
python tools/check_sim_boundary.py

# RUNTIME — khởi động lại và xem log; kỳ vọng: in "CLEAN"
docker compose restart homeassistant
until [ "$(docker inspect -f '{{.State.Health.Status}}' truongha-homeassistant)" = "healthy" ]; do sleep 3; done
MSYS_NO_PATHCONV=1 docker exec truongha-homeassistant sh -c "grep -E 'ERROR|Invalid config|could not be found' /config/home-assistant.log || echo CLEAN"
```

---

### Task 1: Công cụ kiểm tra và CI

**Files:**
- Create: `tools/check_sim_boundary.py`, `tools/inventory.py`, `.yamllint`, `.github/workflows/validate.yml`

**Interfaces:**
- Produces: `python tools/check_sim_boundary.py` (exit 0/1); `tools/inventory.py <thư mục packages>` in danh sách định danh đã sắp xếp; mốc `.git/inventory-before.txt`.

- [ ] **Step 1: Tạo `tools/check_sim_boundary.py`**

```python
"""Kiểm tra ranh giới giả lập: chuỗi sim_ chỉ được nằm trong lớp giả lập và demo."""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "homeassistant"
SCAN = ("configuration.yaml", "packages", "dashboards", "www/digital-twin")
ALLOWED = (
    "packages/simulation/",
    "packages/demo/",
    "dashboards/demo_control.yaml",
    "www/digital-twin/vendor/",
)
SUFFIXES = {".yaml", ".js"}


def main() -> int:
    hits = []
    for entry in SCAN:
        base = ROOT / entry
        files = [base] if base.is_file() else sorted(base.rglob("*"))
        for path in files:
            rel = path.relative_to(ROOT).as_posix()
            if not path.is_file() or path.suffix not in SUFFIXES or rel.startswith(ALLOWED):
                continue
            for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                if "sim_" in line:
                    hits.append(f"{rel}:{number}: {line.strip()}")
    if hits:
        print("Vi phạm ranh giới giả lập (sim_ nằm ngoài simulation/ và demo/):")
        print("\n".join(hits))
        return 1
    print("OK: sim_ chỉ nằm trong lớp giả lập và demo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 2: Chạy, xác nhận nó bắt được vi phạm hiện tại**

Run: `python tools/check_sim_boundary.py; echo "exit=$?"`
Expected: liệt kê nhiều dòng trong `packages/devices.yaml`, `packages/scenarios.yaml`, `packages/security.yaml`…, kết thúc `exit=1`.

- [ ] **Step 3: Tạo `tools/inventory.py`**

```python
"""In danh sách định danh ổn định của mọi package để so sánh trước/sau refactor."""
import pathlib
import sys

import yaml

KEYED = ("input_boolean", "input_number", "input_text", "input_datetime", "input_select", "script")


class Loader(yaml.SafeLoader):
    """Bỏ qua các tag riêng của Home Assistant (!include, !secret...)."""


Loader.add_multi_constructor("!", lambda loader, suffix, node: None)


def walk(node, out):
    if isinstance(node, dict):
        for key, value in node.items():
            if key in ("unique_id", "default_entity_id") and isinstance(value, str):
                out.add(f"{key}:{value}")
            walk(value, out)
    elif isinstance(node, list):
        for item in node:
            walk(item, out)


def main(root):
    out = set()
    for path in sorted(pathlib.Path(root).rglob("*.yaml")):
        data = yaml.load(path.read_text(encoding="utf-8"), Loader=Loader) or {}
        for domain in KEYED:
            for key in data.get(domain) or {}:
                out.add(f"{domain}:{key}")
        for automation in data.get("automation") or []:
            out.add(f"automation:{automation['id']}")
        for entity in (data.get("homeassistant") or {}).get("customize") or {}:
            out.add(f"customize:{entity}")
        walk(data, out)
    print("\n".join(sorted(out)))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "homeassistant/packages")
```

- [ ] **Step 4: Ghi mốc ban đầu**

```bash
MSYS_NO_PATHCONV=1 docker exec -i truongha-homeassistant python3 - /config/packages < tools/inventory.py > .git/inventory-before.txt
wc -l .git/inventory-before.txt
```
Expected: khoảng 150–200 dòng, có `automation:truongha_break_in`, `script:demo_reset`, `default_entity_id:light.kitchen_light`.

- [ ] **Step 5: Tạo `.yamllint`**

```yaml
extends: relaxed
ignore: |
  homeassistant/.storage/
  homeassistant/blueprints/
  homeassistant/www/
  esphome/.esphome/
rules:
  line-length: disable
  truthy: disable
```

- [ ] **Step 6: Chạy yamllint**

Run: `docker run --rm -v "$(pwd -W):/data" cytopia/yamllint .`
Expected: không có dòng `error`. Nếu có lỗi cú pháp thật trong file sẵn có, sửa đúng lỗi đó; cảnh báo (`warning`) thì bỏ qua.

- [ ] **Step 7: Tạo `.github/workflows/validate.yml`**

```yaml
name: Validate

on:
  push:
    branches: [develop, main]
  pull_request:

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install yamllint
      - run: yamllint .
      - run: python tools/check_sim_boundary.py

  homeassistant:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: check_config
        run: |
          docker run --rm -v "$PWD/homeassistant:/config" \
            ghcr.io/home-assistant/home-assistant:2026.10.1 \
            python -m homeassistant --script check_config -c /config | tee check.log
          ! grep -q "Failed config" check.log

  esphome:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install esphome
      - run: cp esphome/secrets.yaml.example esphome/secrets.yaml
      - name: esphome config
        run: |
          for node in esphome/*.yaml; do
            [ "$(basename "$node")" = "secrets.yaml" ] && continue
            esphome config "$node"
          done
```

- [ ] **Step 8: Kiểm tra bước ESPHome chạy được với secrets mẫu**

```bash
cp esphome/secrets.yaml.example esphome/secrets.yaml
docker run --rm -v "$(pwd -W)/esphome:/config" ghcr.io/esphome/esphome config rentalroom-bed-led.yaml | tail -3
rm esphome/secrets.yaml
```
Expected: `INFO Configuration is valid!`. Nếu `esphome/secrets.yaml` đã tồn tại từ trước thì bỏ lệnh `cp` và `rm`.

- [ ] **Step 9: Commit**

```bash
git add tools/check_sim_boundary.py tools/inventory.py .yamllint .github/workflows/validate.yml
git commit -m "chore: add yamllint, sim boundary check and validation workflow"
```

---

### Task 2: Chia `packages/` theo lớp (chỉ di chuyển)

Không sửa nội dung khối nào trong task này, trừ chú thích đầu file. Sau task, hành vi giống hệt.

**Files:**
- Create: 4 file `core/`, 4 file `apartment/` (trừ `groups.yaml`, để Task 5), `rental_room/auto_light.yaml`, 10 file `simulation/`, 2 file `demo/` — tất cả dưới `homeassistant/packages/`
- Delete: `devices.yaml`, `scenarios.yaml`, `security.yaml`, `demo.yaml`, `energy.yaml`, `rental_room_auto_light.yaml`, `rental_room_simulation.yaml` (ở gốc `packages/`)

**Interfaces:**
- Consumes: `tools/inventory.py`, mốc `.git/inventory-before.txt` (Task 1).
- Produces: bố cục thư mục mà Task 3–5 chỉnh sửa.

- [ ] **Step 1: Di chuyển nguyên file bằng `git mv`**

```bash
cd homeassistant/packages
mkdir -p core apartment rental_room simulation demo
git mv energy.yaml apartment/energy.yaml
git mv rental_room_auto_light.yaml rental_room/auto_light.yaml
git mv rental_room_simulation.yaml simulation/sim_rental_room.yaml
cd ../..
```

Trong `rental_room/auto_light.yaml`, sửa chú thích đầu file (dòng 1–6) thành:

```yaml
# Đèn LED phòng trọ tự động theo người + độ sáng + giờ trong ngày.
# Entity id sinh ra từ friendly_name "Rental Room Bed" của node esphome/rentalroom-bed-led.yaml.
# Chạy được với cả node thật lẫn bản giả lập packages/simulation/sim_rental_room.yaml.
```

Trong `simulation/sim_rental_room.yaml` dòng 2, đổi `rental_room_auto_light.yaml` thành `rental_room/auto_light.yaml`.

- [ ] **Step 2: Tách `scenarios.yaml`**

Mỗi file đích bắt đầu bằng một dòng chú thích tiếng Việt nêu vai trò, rồi các khối sao chép nguyên văn dưới đúng khóa cấp cao nhất (`input_datetime:`, `template:`, `script:`, `automation:`…).

| File đích | Khối lấy từ `scenarios.yaml` |
|---|---|
| `core/scenario_clock.yaml` | `input_datetime.scenario_time` (7–13); `template` binary_sensor `outdoor_is_dark` (58–66) |
| `core/home_mode.yaml` | `input_select.home_mode` (15–23); `input_number.distance_to_home` (25–34) |
| `core/notify.yaml` | `input_boolean.notification_visible` (36–38); `input_text` 4 mục (40–56); script `truongha_notify` (69–129), `hide_notification` (131–137) |
| `core/theme.yaml` | automation `truongha_apply_theme` (534–548) |
| `apartment/daily_scenes.yaml` | script `mode_away`, `mode_home`, `mode_movie`, `mode_sleep`, `turn_off_kitchen_plugs`, `lock_front_door_remotely` (139–266); automation `truongha_water_heater_6am`, `truongha_good_morning`, `truongha_leave_home`, `truongha_notification_actions`, `truongha_precool_before_arrival`, `truongha_arrive_home`, `truongha_night_path_light` (269–500) |
| `simulation/sim_climate_physics.yaml` | automation `truongha_simulate_temperature` (502–532) |

Chú thích đầu file `scenarios.yaml` (1–5) chuyển sang đầu `apartment/daily_scenes.yaml`, bỏ dòng nói về script `demo_*`. Sau đó `git rm homeassistant/packages/scenarios.yaml`.

- [ ] **Step 3: Tách `security.yaml`**

| File đích | Khối lấy từ `security.yaml` |
|---|---|
| `apartment/security.yaml` | `homeassistant.customize` (5–8); `alarm_control_panel` (10–18); `input_text` housekeeper (35–45); `input_datetime` temp_code (47–57); automation `truongha_break_in` (109–150), `truongha_alarm_disarmed` (152–173) |
| `apartment/safety.yaml` | automation `truongha_smoke_alert` (175–202), `truongha_gas_alert` (204–223), `truongha_hazard_cleared` (225–254) |
| `simulation/sim_front_door.yaml` | `input_boolean.sim_front_door_camera_person` (20–23); `template` image camera kèm chú thích (25–33); script `unlock_with_temp_code` (60–93), `open_close_front_door` (95–106) |

Cách làm: `git mv homeassistant/packages/security.yaml homeassistant/packages/apartment/security.yaml`, rồi cắt các khối của `safety.yaml` và `sim_front_door.yaml` ra file mới.

- [ ] **Step 4: Tách `devices.yaml` theo khu vực**

Mỗi file `simulation/sim_<area>.yaml` gom các helper `sim_*` và thiết bị ảo của khu vực đó. Các khối `template:` cùng loại gộp dưới một `template:` duy nhất trong file.

| File đích | Helper (`input_boolean` / `input_number`) | Thiết bị ảo |
|---|---|---|
| `sim_living_room.yaml` | `sim_living_room_main_light`, `sim_living_room_accent_light`, `sim_living_room_ac_compressor`, `sim_living_room_curtain`, `sim_living_room_tv`; `sim_living_room_temperature`, `sim_living_room_humidity` | light ×2 (115–140); switch compressor (272–284); cover (325–337); sensor nhiệt độ (373–379), độ ẩm (401–407); climate `Living Room AC` (410–424); media_player (456–469); customize `climate.living_room_ac`, `media_player.living_room_tv` |
| `sim_master_bedroom.yaml` | `sim_master_bedroom_ceiling_light`, `sim_master_bedroom_night_light`, `sim_master_bedroom_ac_compressor`, `sim_master_bedroom_curtain`; `sim_master_bedroom_temperature` | light ×2 (141–166); switch (285–297); cover (338–350); sensor (380–386); climate `Master Bedroom AC` (425–439); customize `climate.master_bedroom_ac` |
| `sim_kids_room.yaml` | `sim_kids_room_light`, `sim_kids_room_ac_compressor`; `sim_kids_room_temperature` | light (167–179); switch (298–310); sensor (387–393); climate `Kids Room AC` (440–454); customize `climate.kids_room_ac` |
| `sim_kitchen.yaml` | `sim_kitchen_light`, `sim_kitchen_kettle_plug`, `sim_kitchen_rice_cooker_plug`, `sim_kitchen_smoke`, `sim_kitchen_gas` | light (180–192); switch ×2 (220–245); binary_sensor khói, gas (362–371) |
| `sim_bathroom.yaml` | `sim_bathroom_light`, `sim_bathroom_water_heater` | light (193–205); switch (246–258) |
| `sim_hallway.yaml` | `sim_hallway_light`, `sim_hallway_motion` | light (206–218); binary_sensor (357–361) |
| `sim_front_door.yaml` (thêm vào file ở Step 3) | `sim_front_door_lock`, `sim_front_door_contact` | lock (312–323); binary_sensor cửa (352–356) |
| `sim_apartment.yaml` | `sim_apartment_siren`; `sim_outdoor_temperature` | switch còi (259–271); sensor ngoài trời (394–400) |

Mỗi file bắt đầu bằng:

```yaml
# [Giả lập] <Tên khu vực> — thiết bị ảo giữ đúng entity_id của thiết bị thật.
# KHI CÓ PHẦN CỨNG THẬT cho khu vực này: xóa file, xem docs/hardware-onboarding.md.
```

Sau đó `git rm homeassistant/packages/devices.yaml`.

- [ ] **Step 5: Tách `demo.yaml`**

| File đích | Khối lấy từ `demo.yaml` |
|---|---|
| `demo/demo_reset.yaml` | script `demo_set_time` (6–17), `demo_reset` (19–122) |
| `demo/demo_scenes.yaml` | mọi script `demo_scene_*` (124–360) |

Chú thích đầu file (1–3) giữ ở cả hai, đổi `scenarios.yaml và security.yaml` thành `packages/apartment/`. Sau đó `git rm homeassistant/packages/demo.yaml`.

- [ ] **Step 6: Kiểm tra không mất, không thừa định danh nào**

Run: lệnh **INVENTORY**
Expected: `diff` không in gì.

Run: `ls homeassistant/packages/*.yaml 2>/dev/null | wc -l`
Expected: `0`.

Run: `find homeassistant/packages -name '*.yaml' -printf '%f\n' | sort | uniq -d`
Expected: không in gì (không trùng tên file).

- [ ] **Step 7: Kiểm tra cấu hình và chạy thật**

Run: lệnh **CHECK_CONFIG**, rồi **RUNTIME**
Expected: không có `Failed config`; **RUNTIME** in `CLEAN`.

- [ ] **Step 8: Commit**

```bash
git add -A homeassistant/packages
git commit -m "refactor: split packages into core, apartment, rental_room, simulation and demo"
```

---

### Task 3: Vá các chỗ rò giả lập

**Files:**
- Modify: `homeassistant/packages/apartment/security.yaml` (automation `truongha_break_in`, `truongha_alarm_disarmed`)
- Modify: `homeassistant/packages/simulation/sim_front_door.yaml`

**Interfaces:**
- Consumes: bố cục Task 2.
- Produces: automation `sim_front_door_camera_follow_alarm`; **BOUNDARY** qua.

- [ ] **Step 1: Xác nhận kiểm tra ranh giới đang fail đúng chỗ**

Run: `python tools/check_sim_boundary.py`
Expected: đúng 2 vi phạm, đều trong `packages/apartment/security.yaml`, đều nhắc `input_boolean.sim_front_door_camera_person`.

- [ ] **Step 2: Gỡ tham chiếu `sim_` khỏi `apartment/security.yaml`**

Trong `truongha_break_in`, xóa khối:

```yaml
      - action: input_boolean.turn_on
        target:
          entity_id: input_boolean.sim_front_door_camera_person
```

Trong `truongha_alarm_disarmed`, xóa khối:

```yaml
      - action: input_boolean.turn_off
        target:
          entity_id: input_boolean.sim_front_door_camera_person
```

- [ ] **Step 3: Thêm automation camera giả vào `simulation/sim_front_door.yaml`**

```yaml
automation:
  - id: sim_front_door_camera_follow_alarm
    alias: "Sim front door camera follow alarm"
    description: "Giả lập: camera 'thấy người' khi báo động kích hoạt, trở lại bình thường khi báo động tắt"
    triggers:
      - trigger: state
        entity_id: alarm_control_panel.apartment_security
        to: triggered
        id: "on"
      - trigger: state
        entity_id: alarm_control_panel.apartment_security
        from: triggered
        id: "off"
    actions:
      - action: "input_boolean.turn_{{ trigger.id }}"
        target:
          entity_id: input_boolean.sim_front_door_camera_person
```

- [ ] **Step 4: Thử URL camera tương đối**

Trong `sim_front_door.yaml`, tạm đổi `http://127.0.0.1:8123/local/camera/` thành `/local/camera/`, chạy **CHECK_CONFIG** và **RUNTIME**, rồi mở `http://localhost:8123/truongha-home/security` xem ảnh camera.
- Ảnh hiện và log `CLEAN`: giữ đường dẫn tương đối.
- Ngược lại: trả về URL cũ và thêm chú thích ngay trên dòng `url:`:

```yaml
        # Home Assistant tải ảnh từ phía máy chủ nên cần URL đầy đủ; đổi cổng ở đây nếu đổi cổng HA.
```

- [ ] **Step 5: Kiểm tra**

Run: **BOUNDARY** → `OK: sim_ chỉ nằm trong lớp giả lập và demo`
Run: **CHECK_CONFIG**, **RUNTIME** → không lỗi, `CLEAN`

Kiểm tra hành vi đột nhập (thay `TOKEN` bằng long-lived token tạo ở Hồ sơ người dùng, hoặc bấm trên dashboard `/truongha-demo`): chạy "Cảnh 2 · 7:30", rồi "Cảnh 3 · 14:00 Cửa chính bị mở".
Expected: báo động `triggered`, còi bật, tab An ninh hiện ảnh `person_detected`. Bấm "Ở nhà": ảnh trở lại `hallway_empty`, còi tắt.

- [ ] **Step 6: Cập nhật mốc và commit**

Automation mới là thay đổi có chủ ý của mốc:

```bash
MSYS_NO_PATHCONV=1 docker exec -i truongha-homeassistant python3 - /config/packages < tools/inventory.py > .git/inventory-after.txt
diff .git/inventory-before.txt .git/inventory-after.txt
```
Expected: đúng 1 dòng thêm, `> automation:sim_front_door_camera_follow_alarm`.

```bash
cp .git/inventory-after.txt .git/inventory-before.txt
git add homeassistant/packages
git commit -m "refactor: keep simulated camera logic inside the simulation layer"
```

---

### Task 4: `home_mode` dùng khóa tiếng Anh

**Files:**
- Modify: `homeassistant/packages/core/home_mode.yaml`, `apartment/daily_scenes.yaml`, `demo/demo_reset.yaml`, `demo/demo_scenes.yaml`
- Modify: `homeassistant/dashboards/truongha.yaml`, `homeassistant/dashboards/demo_control.yaml`
- Modify: `homeassistant/www/digital-twin/truongha-digital-twin.js`, `homeassistant/configuration.yaml`

**Interfaces:**
- Produces: `input_select.home_mode` ∈ {`home`, `away`, `night`}; bảng dịch `home → Ở nhà`, `away → Đi vắng`, `night → Ban đêm`.

- [ ] **Step 1: Đổi danh sách lựa chọn trong `core/home_mode.yaml`**

```yaml
input_select:
  home_mode:
    name: "Chế độ nhà"
    icon: mdi:home-switch
    # Khóa tiếng Anh để automation không phụ thuộc chữ hiển thị; dashboard tự dịch sang tiếng Việt.
    options:
      - home
      - away
      - night
    initial: night
```

- [ ] **Step 2: Đổi mọi chỗ so sánh/gán trong packages**

Chỉ đổi các dòng `option:`, `to:`, `state:` đi ngay sau `entity_id: input_select.home_mode`. **Không** đổi `alias:`, `description:`, `title:`, `message:`.

| Giá trị cũ | Giá trị mới | Số chỗ |
|---|---|---|
| `"Ở nhà"` | `home` | `daily_scenes.yaml` ×3 (`mode_home`, `truongha_good_morning`, `truongha_arrive_home`) |
| `"Đi vắng"` | `away` | `daily_scenes.yaml` ×4 (`mode_away`, trigger `truongha_leave_home`, điều kiện `truongha_precool_before_arrival`, `truongha_arrive_home`); `demo_scenes.yaml` ×1 (`demo_scene_5_almost_home`) |
| `"Ban đêm"` | `night` | `daily_scenes.yaml` ×2 (`mode_sleep`, điều kiện `truongha_night_path_light`); `demo_reset.yaml` ×1 |

Run: `grep -rnE -A2 'entity_id: input_select.home_mode' homeassistant/packages | grep -E 'option:|to:|state:'`
Expected: 11 dòng, giá trị chỉ gồm `home`, `away`, `night`.

- [ ] **Step 3: Dashboard khách hàng `dashboards/truongha.yaml`**

Dòng hiển thị chế độ (khoảng dòng 23) thành:

```yaml
              🏠 Chế độ: **{{ {'home': 'Ở nhà', 'away': 'Đi vắng', 'night': 'Ban đêm'}.get(states('input_select.home_mode'), '…') }}**  ·
```

Hai điều kiện `conditional`: `state: "Đi vắng"` → `state: away` (thẻ ổ cắm bếp), `state: "Ban đêm"` → `state: night` (thẻ cửa chưa khóa).

- [ ] **Step 4: Dashboard thuyết trình `dashboards/demo_control.yaml`**

Dòng khoảng 21 thành:

```yaml
              🏠 **{{ {'home': 'Ở nhà', 'away': 'Đi vắng', 'night': 'Ban đêm'}.get(states('input_select.home_mode'), '…') }}** ·
```

Hàng `- entity: input_select.home_mode` trong thẻ `entities` giữ nguyên; người thuyết trình sẽ thấy `home`/`away`/`night` trong ô chọn.

- [ ] **Step 5: Digital twin**

Trong `truongha-digital-twin.js`, thêm vào `STATE_VI` (sau mục `alarm_control_panel`):

```js
  input_select: { home: 'Ở nhà', away: 'Đi vắng', night: 'Ban đêm' },
```

Trong `configuration.yaml`, đổi `truongha-digital-twin.js?v=2` thành `?v=3`.

- [ ] **Step 6: Kiểm tra**

Run: `grep -rnE 'state: "(Ở nhà|Đi vắng|Ban đêm)"|option: "(Ở nhà|Đi vắng|Ban đêm)"|to: "(Ở nhà|Đi vắng|Ban đêm)"' homeassistant/packages homeassistant/dashboards`
Expected: không in gì.

Run: **CHECK_CONFIG**, **INVENTORY**, **BOUNDARY**, **RUNTIME** → không lỗi, không khác biệt, OK, `CLEAN`.

Trên `/truongha-demo`: bấm "Khôi phục từ đầu", rồi "Cảnh 2 · 7:30".
Expected: dashboard khách hàng ghi "Chế độ: **Đi vắng**", đèn tắt, cửa khóa, an ninh "Đi vắng". Trang `/digital-twin` (tải lại bằng Ctrl+F5) ghi "Chế độ nhà: Đi vắng".

- [ ] **Step 7: Commit**

```bash
git add homeassistant
git commit -m "refactor: use English keys for home mode and translate on display"
```

---

### Task 5: Thay `entity_id: all` bằng nhóm tường minh

**Files:**
- Create: `homeassistant/packages/apartment/groups.yaml`
- Modify: `apartment/daily_scenes.yaml`, `apartment/safety.yaml`, `demo/demo_scenes.yaml`

**Interfaces:**
- Produces: `light.apartment_lights`, `cover.apartment_curtains`.

- [ ] **Step 1: Xác nhận lỗi hiện tại**

Trên `/truongha-home` tab Phòng trọ, bật "Phòng trọ · Đèn LED". Trên tab Tổng quan bấm "Đi ngủ".
Expected (lỗi): đèn LED phòng trọ bị tắt theo.

- [ ] **Step 2: Tạo `apartment/groups.yaml`**

```yaml
# Nhóm thiết bị của CĂN HỘ. Dùng thay cho "entity_id: all" để lệnh toàn nhà
# không lan sang khu vực khác (ví dụ phòng trọ). Thêm đèn/rèm mới thì thêm vào đây.

homeassistant:
  customize:
    light.apartment_lights:
      friendly_name: "Căn hộ · Tất cả đèn"
    cover.apartment_curtains:
      friendly_name: "Căn hộ · Tất cả rèm"

light:
  - platform: group
    name: "Apartment Lights"
    unique_id: truongha_light_apartment_lights
    entities:
      - light.living_room_main_light
      - light.living_room_accent_light
      - light.master_bedroom_ceiling_light
      - light.master_bedroom_night_light
      - light.kids_room_light
      - light.kitchen_light
      - light.bathroom_light
      - light.hallway_light

cover:
  - platform: group
    name: "Apartment Curtains"
    unique_id: truongha_cover_apartment_curtains
    entities:
      - cover.living_room_curtain
      - cover.master_bedroom_curtain
```

- [ ] **Step 3: Thay 10 chỗ `entity_id: all`**

| Action đứng ngay trước | Thay `entity_id: all` bằng | Vị trí |
|---|---|---|
| `light.turn_off` / `light.turn_on` | `entity_id: light.apartment_lights` | `daily_scenes.yaml`: `mode_sleep`, `truongha_leave_home`; `safety.yaml`: `truongha_smoke_alert`; `demo_scenes.yaml`: `demo_scene_5_almost_home` |
| `cover.close_cover` / `cover.open_cover` | `entity_id: cover.apartment_curtains` | `daily_scenes.yaml`: `mode_sleep`, `truongha_good_morning`, `truongha_leave_home` |
| `climate.set_hvac_mode` | danh sách bên dưới | `daily_scenes.yaml`: `truongha_leave_home`; `safety.yaml`: `truongha_smoke_alert`; `demo_scenes.yaml`: `demo_scene_5_almost_home` |

```yaml
          entity_id:
            - climate.living_room_ac
            - climate.master_bedroom_ac
            - climate.kids_room_ac
```

- [ ] **Step 4: Kiểm tra**

Run: `grep -rn 'entity_id: all' homeassistant/packages`
Expected: không in gì.

Run: **CHECK_CONFIG**, **BOUNDARY**, **RUNTIME** → không lỗi, OK, `CLEAN`.

Lặp lại Step 1.
Expected (đã sửa): "Đi ngủ" tắt đèn căn hộ, đèn LED phòng trọ vẫn bật.

- [ ] **Step 5: Cập nhật mốc và commit**

Run: **INVENTORY**
Expected: đúng 4 dòng thêm — `customize:cover.apartment_curtains`, `customize:light.apartment_lights`, `unique_id:truongha_cover_apartment_curtains`, `unique_id:truongha_light_apartment_lights`.

```bash
cp .git/inventory-after.txt .git/inventory-before.txt
git add homeassistant/packages
git commit -m "fix: scope whole-home actions to apartment groups instead of all entities"
```

---

### Task 6: Tách dashboard khách hàng theo view

**Files:**
- Create: `homeassistant/dashboards/truongha/overview.yaml`, `rooms.yaml`, `security.yaml`, `energy.yaml`, `rental_room.yaml`
- Modify: `homeassistant/dashboards/truongha.yaml`

- [ ] **Step 1: Lưu bản gốc để so sánh**

```bash
git show HEAD:homeassistant/dashboards/truongha.yaml > homeassistant/dashboards/.truongha_before.yaml
```

- [ ] **Step 2: Tách bằng script một lần**

```bash
python - <<'EOF'
import pathlib, re
base = pathlib.Path("homeassistant/dashboards")
lines = (base / "truongha.yaml").read_text(encoding="utf-8").splitlines()
starts = [i for i, l in enumerate(lines) if l.startswith("  - title:")]
names = ["overview", "rooms", "security", "energy", "rental_room"]
assert len(starts) == len(names), starts
(base / "truongha").mkdir(exist_ok=True)
for name, start, end in zip(names, starts, starts[1:] + [len(lines)]):
    block = lines[start:end]
    block[0] = "    " + block[0][4:]            # "  - title:" -> "    title:"
    body = [re.sub(r"^    ", "", l) for l in block]
    (base / "truongha" / f"{name}.yaml").write_text("\n".join(body).rstrip() + "\n", encoding="utf-8")
head = lines[:starts[0]]
head += [f"  - !include truongha/{n}.yaml" for n in names]
(base / "truongha.yaml").write_text("\n".join(head) + "\n", encoding="utf-8")
EOF
```

- [ ] **Step 3: Xác nhận nội dung sau khi nạp giống hệt bản gốc**

```bash
MSYS_NO_PATHCONV=1 docker exec truongha-homeassistant python3 -c "
from homeassistant.util.yaml import load_yaml
a = load_yaml('/config/dashboards/.truongha_before.yaml')
b = load_yaml('/config/dashboards/truongha.yaml')
print('IDENTICAL' if a == b else 'DIFFERENT', len(b['views']), 'views')
"
rm homeassistant/dashboards/.truongha_before.yaml
```
Expected: `IDENTICAL 5 views`.

- [ ] **Step 4: Kiểm tra ranh giới và giao diện**

Run: **BOUNDARY** → OK. `wc -l homeassistant/dashboards/truongha.yaml` → dưới 12 dòng.
Mở `http://localhost:8123/truongha-home`, tải lại, đi qua 5 tab: mọi tab hiển thị như trước.

- [ ] **Step 5: Commit**

```bash
git add homeassistant/dashboards
git commit -m "refactor: split client dashboard into one file per view"
```

---

### Task 7: Mẫu node ESPHome và tài liệu hợp đồng thiết bị

**Files:**
- Create: `esphome/templates/node-template.yaml`, `docs/device-contract.md`, `docs/hardware-onboarding.md`

- [ ] **Step 1: Tạo `esphome/templates/node-template.yaml`**

```yaml
# MẪU KHAI BÁO NODE ESPHome CHUẨN CỦA TRUONGHA
#
# Cách dùng:
#   1. Copy file này thành esphome/<area>-<function>.yaml (ví dụ esphome/kitchen-light.yaml).
#   2. Điền substitutions. friendly_name QUYẾT ĐỊNH entity_id trong Home Assistant:
#        entity_id = <loại>.<friendly_name viết thường, cách bằng _>_<tên entity trong module>
#      Ví dụ friendly_name "Kitchen" + đèn tên "Light" -> light.kitchen_light
#      Tra entity_id cần khớp trong docs/device-contract.md.
#   3. Giữ các package cần dùng, xóa package không dùng và substitutions của nó.
#   4. esphome config esphome/<tên file>.yaml   rồi   esphome run esphome/<tên file>.yaml
#   5. Làm theo docs/hardware-onboarding.md để thay bản giả lập.

substitutions:
  # --- Bắt buộc ---
  device_name: area-function        # chữ thường, gạch ngang: <area>-<function>
  friendly_name: Area Function      # tiếng Anh, viết hoa chữ đầu; sinh ra entity_id
  area: Area                        # khu vực trong Home Assistant

  # --- Module led-strip (xóa nếu không dùng) ---
  led_pin: GPIO10
  num_leds: "120"
  led_chipset: WS2812
  led_rgb_order: GRB
  led_max_brightness: 60%

  # --- Module presence-ld2410 (xóa nếu không dùng) ---
  ld2410_tx_pin: GPIO21
  ld2410_rx_pin: GPIO20

  # --- Module lux-bh1750 (xóa nếu không dùng) ---
  i2c_sda_pin: GPIO6
  i2c_scl_pin: GPIO7

  # --- Module local-button (xóa nếu không dùng) ---
  button_pin: GPIO3

packages:
  base: !include common/base.yaml                         # bắt buộc: WiFi, API, OTA, web server
  board: !include common/boards/esp32-c3-supermini.yaml   # bắt buộc: chọn đúng board
  led: !include common/led-strip.yaml
  presence: !include common/presence-ld2410.yaml
  lux: !include common/lux-bh1750.yaml
  button: !include common/local-button.yaml
```

- [ ] **Step 2: Xác nhận mẫu hợp lệ khi đặt đúng chỗ**

```bash
cp esphome/templates/node-template.yaml esphome/zz-template-check.yaml
cp -n esphome/secrets.yaml.example esphome/secrets.yaml
docker run --rm -v "$(pwd -W)/esphome:/config" ghcr.io/esphome/esphome config zz-template-check.yaml | tail -2
rm esphome/zz-template-check.yaml
```
Expected: `INFO Configuration is valid!`. Nếu `esphome/secrets.yaml` do lệnh `cp -n` vừa tạo (trước đó chưa có) thì xóa nó.

- [ ] **Step 3: Tạo `docs/device-contract.md`**

````markdown
# Hợp đồng thiết bị

Mỗi thiết bị trong căn hộ có một `entity_id` cố định. Automation, dashboard và căn hộ 3D chỉ dùng
`entity_id` này. Bản giả lập và phần cứng thật là hai cách hiện thực của cùng một hợp đồng, nên thay
giả lập bằng phần cứng không phải sửa automation.

## Quy tắc sinh `entity_id` từ node ESPHome

`entity_id = <loại>.<friendly_name của node>_<tên entity>` (viết thường, dấu cách thành `_`).

Ví dụ: node có `friendly_name: Kitchen`, khai báo đèn `name: "Light"` → `light.kitchen_light`.

Tên hiển thị tiếng Việt đặt bằng `homeassistant: customize:` trong package, không đặt ở node.

## Bảng hợp đồng

| Khu vực | `entity_id` | Loại | `friendly_name` node + tên entity | File giả lập |
|---|---|---|---|---|
| Phòng khách | `light.living_room_main_light` | Đèn | `Living Room` + `Main Light` | `sim_living_room.yaml` |
| Phòng khách | `light.living_room_accent_light` | Đèn | `Living Room` + `Accent Light` | `sim_living_room.yaml` |
| Phòng khách | `cover.living_room_curtain` | Rèm | `Living Room` + `Curtain` | `sim_living_room.yaml` |
| Phòng khách | `climate.living_room_ac` | Điều hòa | `Living Room` + `AC` | `sim_living_room.yaml` |
| Phòng khách | `media_player.living_room_tv` | TV | tích hợp TV, đặt tên `Living Room TV` | `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_temperature` | Nhiệt độ | `Living Room` + `Temperature` | `sim_living_room.yaml` |
| Phòng khách | `sensor.living_room_humidity` | Độ ẩm | `Living Room` + `Humidity` | `sim_living_room.yaml` |
| Phòng ngủ master | `light.master_bedroom_ceiling_light` | Đèn | `Master Bedroom` + `Ceiling Light` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `light.master_bedroom_night_light` | Đèn | `Master Bedroom` + `Night Light` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `cover.master_bedroom_curtain` | Rèm | `Master Bedroom` + `Curtain` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `climate.master_bedroom_ac` | Điều hòa | `Master Bedroom` + `AC` | `sim_master_bedroom.yaml` |
| Phòng ngủ master | `sensor.master_bedroom_temperature` | Nhiệt độ | `Master Bedroom` + `Temperature` | `sim_master_bedroom.yaml` |
| Phòng bé | `light.kids_room_light` | Đèn | `Kids Room` + `Light` | `sim_kids_room.yaml` |
| Phòng bé | `climate.kids_room_ac` | Điều hòa | `Kids Room` + `AC` | `sim_kids_room.yaml` |
| Phòng bé | `sensor.kids_room_temperature` | Nhiệt độ | `Kids Room` + `Temperature` | `sim_kids_room.yaml` |
| Bếp | `light.kitchen_light` | Đèn | `Kitchen` + `Light` | `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_kettle_plug` | Ổ cắm | `Kitchen` + `Kettle Plug` | `sim_kitchen.yaml` |
| Bếp | `switch.kitchen_rice_cooker_plug` | Ổ cắm | `Kitchen` + `Rice Cooker Plug` | `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_smoke` | Khói | `Kitchen` + `Smoke` | `sim_kitchen.yaml` |
| Bếp | `binary_sensor.kitchen_gas` | Gas | `Kitchen` + `Gas` | `sim_kitchen.yaml` |
| Nhà tắm | `light.bathroom_light` | Đèn | `Bathroom` + `Light` | `sim_bathroom.yaml` |
| Nhà tắm | `switch.bathroom_water_heater` | Bình nóng lạnh | `Bathroom` + `Water Heater` | `sim_bathroom.yaml` |
| Hành lang | `light.hallway_light` | Đèn | `Hallway` + `Light` | `sim_hallway.yaml` |
| Hành lang | `binary_sensor.hallway_motion` | Chuyển động | `Hallway` + `Motion` | `sim_hallway.yaml` |
| Cửa chính | `lock.front_door_lock` | Khóa | `Front Door` + `Lock` | `sim_front_door.yaml` |
| Cửa chính | `binary_sensor.front_door_contact` | Cảm biến cửa | `Front Door` + `Contact` | `sim_front_door.yaml` |
| Cửa chính | `image.front_door_camera` | Ảnh camera | camera thật, xem ghi chú | `sim_front_door.yaml` |
| Căn hộ | `switch.apartment_siren` | Còi | `Apartment` + `Siren` | `sim_apartment.yaml` |
| Ngoài trời | `sensor.outdoor_temperature` | Nhiệt độ | `Outdoor` + `Temperature` | `sim_apartment.yaml` |
| Phòng trọ | `light.rental_room_bed_led_strip` | Dải LED | `Rental Room Bed` + `LED Strip` | `sim_rental_room.yaml` |
| Phòng trọ | `binary_sensor.rental_room_bed_presence` | Hiện diện | `Rental Room Bed` + `Presence` | `sim_rental_room.yaml` |
| Phòng trọ | `sensor.rental_room_bed_illuminance` | Độ sáng | `Rental Room Bed` + `Illuminance` | `sim_rental_room.yaml` |

File giả lập nằm trong `homeassistant/packages/simulation/`.

## Ghi chú

- **Điều hòa giả lập** dùng `generic_thermostat` với một công tắc "máy nén" ảo
  (`switch.<area>_ac_compressor`). Công tắc này chỉ phục vụ giả lập và bảng công suất, không thuộc
  hợp đồng; điều hòa thật chỉ cần cung cấp `climate.<area>_ac`.
- **Camera cửa chính**: dashboard dùng `image.front_door_camera`. Camera thật thường tạo entity
  `camera.*`; khi lắp cần thêm một `template: image` chụp từ camera đó, hoặc đổi thẻ trên dashboard.
- **`input_number.distance_to_home`** đóng vai vị trí điện thoại chủ nhà. Khi dùng thật, thay bằng
  cảm biến khoảng cách của ứng dụng Home Assistant trên điện thoại.
- **Giờ kịch bản** (`input_datetime.scenario_time`) là công cụ demo; lắp đặt thật thì các trigger
  theo giờ đổi sang `trigger: time`.
````

- [ ] **Step 4: Đối chiếu bảng với cấu hình**

```bash
grep -oE '`[a-z_]+\.[a-z_]+`' docs/device-contract.md | tr -d '`' | grep -vE '^input_|\.yaml$' | sort -u > .git/contract-ids.txt
grep -E '^default_entity_id:' .git/inventory-before.txt | cut -d: -f2 | sort -u > .git/config-ids.txt
comm -23 .git/contract-ids.txt .git/config-ids.txt
```
Expected: chỉ in `climate.living_room_ac`, `climate.master_bedroom_ac`, `climate.kids_room_ac`, `media_player.living_room_tv` (4 entity lấy id từ `name`, không có `default_entity_id`). Dòng nào khác là lỗi gõ trong bảng, phải sửa.

- [ ] **Step 5: Tạo `docs/hardware-onboarding.md`**

````markdown
# Thay một khu vực giả lập bằng phần cứng thật

Ví dụ xuyên suốt: lắp node thật cho **Bếp**.

## Trước khi bắt đầu

- Mở `docs/device-contract.md`, ghi lại các `entity_id` của khu vực và cột `friendly_name` + tên entity.
- Node phải cung cấp **đủ** các entity mà `sim_<area>.yaml` đang giả lập. Nếu phần cứng mới chỉ có
  một phần (ví dụ có đèn, chưa có cảm biến khói), giữ phần còn lại trong file giả lập và chỉ xóa
  các khối đã có phần cứng.

## Các bước

1. **Tạo node.** Copy `esphome/templates/node-template.yaml` thành `esphome/kitchen-light.yaml`,
   đặt `friendly_name: Kitchen`, chọn module. Tên entity trong module phải khớp cột trong bảng hợp đồng.
2. **Kiểm tra và nạp.** `esphome config esphome/kitchen-light.yaml`, rồi `esphome run esphome/kitchen-light.yaml`.
3. **Gỡ giả lập.** Xóa `homeassistant/packages/simulation/sim_kitchen.yaml` (hoặc các khối tương ứng),
   xóa các dòng `input_boolean.sim_kitchen_*` trong `packages/demo/demo_reset.yaml` và các nút demo
   dùng chúng, rồi khởi động lại Home Assistant.
4. **Dọn entity cũ.** Vào Cài đặt → Thiết bị & dịch vụ → Thực thể, xóa các thực thể giả lập cũ của
   khu vực (đang ở trạng thái "không khả dụng"). Bỏ bước này thì node thật sẽ nhận id có đuôi `_2`.
5. **Thêm node.** Home Assistant tự phát hiện node ESPHome; bấm Cấu hình và nhập khóa API.

## Kiểm tra

- Trong Công cụ nhà phát triển → Trạng thái, `light.kitchen_light` tồn tại và **không** có `light.kitchen_light_2`.
- `python tools/check_sim_boundary.py` in `OK`.
- `check_config` không báo lỗi; log không có dòng "could not be found".
- Bật/tắt đèn bếp từ dashboard và từ căn hộ 3D: đèn thật phản hồi.
- Chạy lại cảnh có dùng khu vực đó (ví dụ "Đi vắng"): thiết bị thật phản ứng như bản giả lập.

## Tên hiển thị tiếng Việt

Node ESPHome đặt tên tiếng Anh. Thêm tên tiếng Việt trong một package của khu vực:

```yaml
homeassistant:
  customize:
    light.kitchen_light:
      friendly_name: "Bếp · Đèn"
```
````

- [ ] **Step 6: Commit**

```bash
git add esphome/templates docs/device-contract.md docs/hardware-onboarding.md
git commit -m "feat: add standard ESPHome node template and device contract docs"
```

---

### Task 8: Ghim phiên bản image và cập nhật tài liệu

**Files:**
- Modify: `docker-compose.yml`, `README.md`, `CLAUDE.md`

- [ ] **Step 1: Ghim image**

Trong `docker-compose.yml`, cả hai dịch vụ `homeassistant` và `setup`:

```yaml
    image: ghcr.io/home-assistant/home-assistant:2026.10.1
```

Thêm chú thích trên dòng `image:` của `homeassistant`:

```yaml
    # Ghim phiên bản để demo không vỡ khi có bản mới; nâng cấp có chủ đích rồi chạy lại check_config.
```

Run: `docker compose up -d`, rồi **RUNTIME**
Expected: container chạy lại với tag `2026.10.1`, log `CLEAN`.

- [ ] **Step 2: Cập nhật mục cấu trúc trong `README.md`**

Thay phần cây thư mục `homeassistant/` (từ dòng `homeassistant/   Thư mục cấu hình…` tới `docs/digital-twin.md…`) bằng:

```
homeassistant/              Thư mục cấu hình Home Assistant DUY NHẤT của repo
  configuration.yaml        Cấu hình chính (múi giờ VN, tiếng Việt, VND, nạp mọi package)
  packages/
    core/                   Dùng chung: thông báo, chế độ nhà, đồng hồ kịch bản, theme
    apartment/              Automation thật của căn hộ: cảnh trong ngày, an ninh, khói/gas, năng lượng, nhóm thiết bị
    rental_room/            Đèn LED tự động phòng trọ (chạy với node thật hoặc giả lập)
    simulation/             Thiết bị ảo theo khu vực (sim_<area>.yaml) - XÓA từng file khi có phần cứng thật
    demo/                   Nút bấm chuyển cảnh và khôi phục cho người thuyết trình
  dashboards/
    truongha.yaml           Dashboard khách hàng; mỗi tab là một file trong truongha/
    demo_control.yaml       Dashboard người thuyết trình
  themes/truongha.yaml      Màu thương hiệu TruongHA
  www/                      Sơ đồ căn hộ, ảnh camera giả lập
  www/digital-twin/         Panel Căn hộ 3D (Three.js đóng gói sẵn trong vendor/)
esphome/templates/          Mẫu khai báo node phần cứng chuẩn
tools/                      Script kiểm tra: ranh giới giả lập, danh sách định danh
docs/demo-script.md         Kịch bản demo đã chốt
docs/device-contract.md     Bảng entity_id chuẩn của từng thiết bị
docs/hardware-onboarding.md Cách thay một khu vực giả lập bằng phần cứng thật
docs/digital-twin.md        Căn hộ 3D: cách chạy, phạm vi, an toàn
```

Run: `grep -nE 'devices\.yaml|scenarios\.yaml|rental_room_simulation|rental_room_auto_light|demo\.yaml' README.md docs/*.md`
Expected: không in gì. Dòng nào còn thì sửa sang đường dẫn mới.

- [ ] **Step 3: Cập nhật `CLAUDE.md`**

Trong mục **Commands**, thêm sau dòng `check_config`:

```bash
python tools/check_sim_boundary.py        # sim_ chỉ được nằm trong packages/simulation, packages/demo
```

Thay đoạn **HA packages.** bằng:

```markdown
**HA packages.** `configuration.yaml` loads every file under `homeassistant/packages/` recursively via `!include_dir_named`; the file name is the package key, so file names must be unique across subfolders. Layers: `core/` (notifications, home mode, scenario clock, theme), `apartment/` (real automations, device groups), `rental_room/`, `simulation/` (virtual devices, one `sim_<area>.yaml` per area), `demo/` (presenter scripts). Dashboards are YAML-mode Lovelace (`dashboards/truongha.yaml` = client view at `/truongha-home`, one file per view under `dashboards/truongha/`; `dashboards/demo_control.yaml` = presenter view at `/truongha-demo`), stock cards only. Runtime files (`.storage/`, db, logs…) are gitignored.
```

Trong đoạn **Simulation pattern**, thêm câu cuối:

```markdown
The string `sim_` may only appear in `packages/simulation/`, `packages/demo/` and `dashboards/demo_control.yaml`; `tools/check_sim_boundary.py` and CI enforce this. `docs/device-contract.md` lists every contract entity_id; `docs/hardware-onboarding.md` describes swapping an area to real hardware.
```

Trong đoạn **Rental room bridge**, đổi `rental_room_simulation.yaml` → `simulation/sim_rental_room.yaml` và `rental_room_auto_light.yaml` → `rental_room/auto_light.yaml`.

Trong đoạn **Demo scripts vs. reactions**, đổi `demo.yaml` → `packages/demo/` và `scenarios.yaml` / `security.yaml` → `packages/apartment/`.

Thêm vào mục **Naming conventions**:

```markdown
- `input_select.home_mode` holds English keys (`home`, `away`, `night`); translate to Vietnamese only where displayed.
- Whole-home actions target `light.apartment_lights` / `cover.apartment_curtains`, never `entity_id: all`.
```

Thêm vào mục **Commands**, sau khối lệnh:

```markdown
New ESPHome node = copy `esphome/templates/node-template.yaml`.
```

- [ ] **Step 4: Kiểm tra cuối giai đoạn**

Run: **CHECK_CONFIG**, **INVENTORY**, **BOUNDARY** → không lỗi, không khác biệt, OK.
Run: `docker run --rm -v "$(pwd -W):/data" cytopia/yamllint .` → không có `error`.

Chạy toàn bộ kịch bản trên `/truongha-demo` theo `docs/demo-script.md`: "Khôi phục từ đầu", rồi lần lượt Cảnh 1 → Cảnh 6, và các nút Phòng trọ. Đối chiếu từng cảnh với mô tả trong tài liệu.
Expected: mọi cảnh diễn ra đúng mô tả; không có thông báo lỗi trong log (**RUNTIME** in `CLEAN`).

- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml README.md CLAUDE.md
git commit -m "chore: pin Home Assistant image and document the new layout"
```

---

## Sau khi xong

Nhánh `feature/refactor` có 8 commit mã nguồn cùng 2 commit tài liệu thiết kế/kế hoạch. Bước tiếp theo do chủ repo quyết định: push nhánh và mở Pull Request vào `develop` (chọn "Create a merge commit").
