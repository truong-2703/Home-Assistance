"""Build cấu hình Home Assistant của một nhà: lõi dùng chung (core/) + hồ sơ của nhà (site.yaml).

    python tools/build.py --site demo                  hồ sơ sites/demo/site.yaml -> build/demo/
    python tools/build.py --site D:/khach/kh-0012      hồ sơ nằm ngoài repo -> build/kh-0012/
    python tools/build.py --site demo --out <thư mục>  ghi vào thư mục khác

Thư mục build chính là /config của Home Assistant. Build chỉ quản lý file do nó ghi (danh sách trong
.truongha-build.json) nên dữ liệu vận hành (.storage, database, log...) không bao giờ bị đụng tới.
Cần PyYAML (pip install pyyaml). Mô tả các trường của hồ sơ: sites/README.md.
"""
import argparse
import hashlib
import json
import pathlib
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
CORE = ROOT / "core"
SITES = ROOT / "sites"
MANIFEST = ".truongha-build.json"
HA = None  # thư mục build của nhà đang build; main() đặt trước khi sinh file

HEADER = (
    "# FILE SINH TỰ ĐỘNG từ hồ sơ nhà (site.yaml) — không sửa tay.\n"
    "# Sửa hồ sơ rồi chạy: python tools/build.py --site <nhà>\n"
)
# Phần riêng của nhà demo: không chép sang nhà thật
DEMO_ONLY = ("packages/demo/", "packages/simulation/", "dashboards/demo_control.yaml")
RENTAL_ROOM_ONLY = ("packages/rental_room/", "dashboards/truongha/rental_room.yaml",
                    "packages/simulation/sim_rental_room.yaml")
SITE_FIELDS = {"name", "owner", "demo", "latitude", "longitude", "elevation"}
# Tính năng của hồ sơ nhà và kiểu từng trường (dấu ? = không bắt buộc). None = tính năng bật bằng true.
# entity / entities: entity_id phải có trong devices: của hồ sơ. Mô tả: sites/README.md.
FEATURES = {
    "rental_room": None,
    "temp_code": None,
    "security": {"lock": "entity", "door": "entity", "siren": "entity?", "flash_lights": "entities?",
                 "camera_image": "text?"},
    "safety": {"smoke": "entities?", "gas": "entities?"},
    "water_heater": {"switch": "entity", "at": "time"},
    "morning": {"at": "time", "lights": "entities?", "open_curtains": "bool?", "acs_off": "entities?",
                "outdoor_temperature": "entity?"},
    "leave_home": {"turn_off": "entities?", "ask_before_off": "entities?"},
    "precool": {"ac": "entity", "temperature": "number", "distance_km": "number", "temperature_sensor": "entity?"},
    "arrive_home": {"lights_when_dark": "entities?", "temperature_sensor": "entity?"},
    "movie": {"lights_off": "entities?", "lights_on": "entities?", "curtains": "entities?", "tv": "entity?"},
    "bedtime": {"acs_sleep": "entities?", "tv": "entity?"},
    "night_path": {"motion": "entity", "lights": "entities", "off_after": "duration?"},
}
# Tính năng cần tính năng khác
FEATURE_NEEDS = {"temp_code": "security", "arrive_home": "security"}
ALARM = "alarm_control_panel.apartment_security"

UID_PREFIX = {"binary_sensor": "binary", "media_player": "media"}
TYPE_VI = {
    "light": "Đèn", "switch": "Công tắc / ổ cắm", "cover": "Rèm", "lock": "Khóa",
    "binary_sensor": "Cảm biến nhị phân", "sensor": "Cảm biến", "climate": "Điều hòa",
    "media_player": "TV",
}
ACRONYMS = {"Ac": "AC", "Tv": "TV", "Led": "LED"}
# Trường hợp lệ trong mục twin của thiết bị (xem đầu registry)
TWIN_FIELDS = {"x", "z", "y", "wall", "w", "readonly"}


# ---------------------------------------------------------------- registry

def site_path(arg):
    """--site nhận tên thư mục trong sites/ hoặc đường dẫn tới thư mục / file hồ sơ."""
    path = pathlib.Path(arg)
    if not path.exists() and (SITES / arg).exists():
        path = SITES / arg
    if path.is_dir():
        path = path / "site.yaml"
    if not path.is_file():
        sys.exit(f"Không tìm thấy hồ sơ nhà: {arg} (cần sites/<nhà>/site.yaml hoặc đường dẫn tới site.yaml)")
    return path


def load_site(path):
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    site = data.get("site") or {}
    for key in ("name", "owner"):
        if not site.get(key):
            sys.exit(f"{path}: thiếu site.{key}")
    unknown = set(site) - SITE_FIELDS
    if unknown:
        sys.exit(f"{path}: trường lạ trong site: {', '.join(sorted(unknown))}")
    features = data.get("features") or {}
    demo = site.get("demo") is True
    areas = data["areas"]
    devices = []
    seen = set()
    for raw in data["devices"]:
        dev = dict(raw)
        domain, obj = dev["id"].split(".")
        if dev["id"] in seen:
            sys.exit(f"{path}: trùng id {dev['id']}")
        seen.add(dev["id"])
        if domain not in TYPE_VI:
            sys.exit(f"{path}: loại '{domain}' của {dev['id']} chưa được hỗ trợ")
        matches = [a for a in areas if obj == a or obj.startswith(a + "_")]
        if not matches:
            sys.exit(f"{path}: {dev['id']} không bắt đầu bằng tên khu vực nào trong 'areas'")
        # Nhà demo: mọi thiết bị giả lập trừ khi ghi simulated: false. Nhà thật: không có thiết bị giả lập.
        simulated = dev.get("simulated", demo)
        if simulated and not demo:
            sys.exit(f"{path}: {dev['id']} là thiết bị giả lập nhưng hồ sơ không phải demo (bỏ simulated: true)")
        area = max(matches, key=len)
        dev.update(
            domain=domain,
            obj=obj,
            area=area,
            display=f"{areas[area]['name']} · {dev['name']}",
            helper=f"sim_{obj}",
            uid=dev.get("unique_id") or f"truongha_{UID_PREFIX.get(domain, domain)}_{obj}",
            simulated=simulated,
        )
        devices.append(dev)
    features = check_features(path, features, {d["id"] for d in devices})
    return {"site": site, "demo": demo, "features": features, "settings": data.get("settings") or {},
            "areas": areas, "devices": devices, "model": load_model(path, data.get("model"))}


def load_model(path, model):
    """Mục model: của hồ sơ = mô hình 3D .glb của nhà (đơn vị mét, trục y hướng lên)."""
    if model is None:
        return None
    if isinstance(model, str):
        model = {"file": model}
    unknown = set(model) - {"file", "position", "rotation", "scale"}
    if unknown:
        sys.exit(f"{path}: model có trường lạ: {', '.join(sorted(unknown))}")
    file = path.parent / str(model.get("file", ""))
    if file.suffix.lower() != ".glb" or not file.is_file():
        sys.exit(f"{path}: model.file phải là file .glb cạnh site.yaml (không tìm thấy {file.name or '?'})")
    position = model.get("position", [0, 0, 0])
    if not (isinstance(position, list) and len(position) == 3
            and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in position)):
        sys.exit(f"{path}: model.position cần [x, y, z] (mét)")
    for key in ("rotation", "scale"):
        if key in model and (not isinstance(model[key], (int, float)) or isinstance(model[key], bool)):
            sys.exit(f"{path}: model.{key} cần một số")
    return {"path": file, "position": position, "rotation": model.get("rotation", 0), "scale": model.get("scale", 1)}


def check_features(path, features, device_ids):
    """Kiểm tra features: theo FEATURES; trả về dict đã chuẩn hóa (true -> {} với tính năng có trường)."""
    out = {}
    for name, value in features.items():
        if name not in FEATURES:
            sys.exit(f"{path}: tính năng chưa hỗ trợ: {name} (xem sites/README.md)")
        schema = FEATURES[name]
        if value is False or value is None:
            continue
        if schema is None:
            if value is not True:
                sys.exit(f"{path}: features.{name} chỉ nhận true")
            out[name] = True
            continue
        value = {} if value is True else value
        if not isinstance(value, dict):
            sys.exit(f"{path}: features.{name} phải là một mục có các trường {', '.join(schema)}")
        unknown = set(value) - set(schema)
        if unknown:
            sys.exit(f"{path}: features.{name} có trường lạ: {', '.join(sorted(unknown))}")
        for field, kind in schema.items():
            optional = kind.endswith("?")
            kind = kind.rstrip("?")
            where = f"{path}: features.{name}.{field}"
            if field not in value:
                if not optional:
                    sys.exit(f"{where}: bắt buộc")
                continue
            v = value[field]
            if kind == "entity":
                if not isinstance(v, str) or v not in device_ids:
                    sys.exit(f"{where}: '{v}' không có trong devices: của hồ sơ")
            elif kind == "entities":
                if not isinstance(v, list) or not v or any(e not in device_ids for e in v):
                    sys.exit(f"{where}: cần danh sách entity_id có trong devices: của hồ sơ")
            elif kind == "time":
                if not (isinstance(v, str) and len(v) == 5 and v[2] == ":"):
                    sys.exit(f"{where}: cần giờ dạng \"HH:MM\" (có dấu ngoặc kép)")
            elif kind == "duration":
                if not (isinstance(v, str) and len(v) == 8 and v[2] == ":" and v[5] == ":"):
                    sys.exit(f"{where}: cần thời lượng dạng \"HH:MM:SS\"")
            elif kind == "number":
                if not isinstance(v, (int, float)) or isinstance(v, bool):
                    sys.exit(f"{where}: cần một số")
            elif kind == "bool":
                if not isinstance(v, bool):
                    sys.exit(f"{where}: cần true hoặc false")
        out[name] = value
    for name, needed in FEATURE_NEEDS.items():
        if name in out and needed not in out:
            sys.exit(f"{path}: features.{name} cần bật cả features.{needed}")
    return out


# ---------------------------------------------------------------- YAML output

class Dumper(yaml.SafeDumper):
    def increase_indent(self, flow=False, indentless=False):
        return super().increase_indent(flow, False)

    def ignore_aliases(self, data):
        # Danh sách dùng lại nhiều chỗ vẫn in đầy đủ, không thành &id001 / *id001
        return True


def _str(dumper, value):
    style = "|" if "\n" in value else None
    return dumper.represent_scalar("tag:yaml.org,2002:str", value, style=style)


def _list(dumper, value):
    # Danh sách toàn số (tọa độ) in trên một dòng: [x1, z1, x2, z2]
    flow = bool(value) and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in value)
    return dumper.represent_sequence("tag:yaml.org,2002:seq", value, flow_style=flow)


Dumper.add_representer(str, _str)
Dumper.add_representer(list, _list)


def dump(data, note=""):
    body = yaml.dump(data, Dumper=Dumper, allow_unicode=True, sort_keys=False, width=1000)
    return HEADER + (f"# {note}\n" if note else "") + "\n" + body


# ---------------------------------------------------------------- simulation

def _toggle(service, helper):
    return [{"action": f"input_boolean.{service}", "target": {"entity_id": f"input_boolean.{helper}"}}]


def _is_on(helper):
    return f"{{{{ is_state('input_boolean.{helper}', 'on') }}}}"


def _either(helper, on, off):
    return f"{{{{ '{on}' if is_state('input_boolean.{helper}', 'on') else '{off}' }}}}"


def _bool_helper(dev, hint=""):
    helper = {"name": f"[Giả lập] {dev['display']}{hint}"}
    if "sim_initial" in dev:
        helper["initial"] = dev["sim_initial"]
    return helper


def _base(dev):
    entity = {"name": dev["display"], "unique_id": dev["uid"], "default_entity_id": dev["id"]}
    if "icon" in dev:
        entity["icon"] = dev["icon"]
    if "device_class" in dev:
        entity["device_class"] = dev["device_class"]
    return entity


def simulation_package(area_devices):
    customize, booleans, numbers = {}, {}, {}
    templates = {k: [] for k in ("light", "switch", "lock", "cover", "binary_sensor", "sensor")}
    climates, media = [], []

    for dev in area_devices:
        domain, helper = dev["domain"], dev["helper"]
        if domain in ("light", "switch"):
            booleans[helper] = _bool_helper(dev)
            templates[domain].append({
                **_base(dev), "state": _is_on(helper),
                "turn_on": _toggle("turn_on", helper), "turn_off": _toggle("turn_off", helper),
            })
        elif domain == "lock":
            booleans[helper] = _bool_helper(dev, " (bật = đã khóa)")
            templates["lock"].append({
                **_base(dev), "state": _either(helper, "locked", "unlocked"),
                "lock": _toggle("turn_on", helper), "unlock": _toggle("turn_off", helper),
            })
        elif domain == "cover":
            booleans[helper] = _bool_helper(dev, " (bật = đang mở)")
            templates["cover"].append({
                **_base(dev), "state": _either(helper, "open", "closed"),
                "open_cover": _toggle("turn_on", helper), "close_cover": _toggle("turn_off", helper),
            })
        elif domain == "binary_sensor":
            booleans[helper] = _bool_helper(dev)
            templates["binary_sensor"].append({**_base(dev), "state": _is_on(helper)})
        elif domain == "sensor":
            numbers[helper] = {
                "name": f"[Giả lập] {dev['display']}",
                "min": dev["min"], "max": dev["max"], "step": dev["step"], "initial": dev["initial"],
                "unit_of_measurement": dev["unit"], "mode": "box",
            }
            convert = "float(0) | round(1)" if dev["step"] < 1 else "int(0)"
            templates["sensor"].append({
                **_base(dev), "state_class": "measurement", "unit_of_measurement": dev["unit"],
                "state": f"{{{{ states('input_number.{helper}') | {convert} }}}}",
            })
        elif domain == "climate":
            # Điều hòa ảo = generic_thermostat điều khiển một công tắc "máy nén" ảo
            compressor = f"{dev['obj']}_compressor"
            area_name = dev["display"].split(" · ")[0]
            booleans[f"sim_{compressor}"] = {"name": f"[Giả lập] {area_name} · Máy nén điều hòa"}
            templates["switch"].append({
                "name": f"{area_name} · Máy nén điều hòa",
                "unique_id": f"truongha_switch_{compressor}",
                "default_entity_id": f"switch.{compressor}",
                "icon": "mdi:hvac",
                "state": _is_on(f"sim_{compressor}"),
                "turn_on": _toggle("turn_on", f"sim_{compressor}"),
                "turn_off": _toggle("turn_off", f"sim_{compressor}"),
            })
            climates.append({
                "platform": "generic_thermostat", "name": dev["en_name"], "unique_id": dev["uid"],
                "heater": f"switch.{compressor}", "target_sensor": dev["temperature_sensor"],
                "ac_mode": True, "min_temp": 16, "max_temp": 30, "target_temp": dev["target_temp"],
                "target_temp_step": 1, "precision": 0.5, "cold_tolerance": 0.3, "hot_tolerance": 0.3,
                "sleep_temp": 26, "initial_hvac_mode": "off",
            })
            customize[dev["id"]] = {"friendly_name": dev["display"]}
        elif domain == "media_player":
            booleans[helper] = _bool_helper(dev)
            media.append({
                "platform": "universal", "name": dev["en_name"], "unique_id": dev["uid"],
                "state_template": _either(helper, "on", "off"),
                "commands": {
                    "turn_on": _toggle("turn_on", helper)[0],
                    "turn_off": _toggle("turn_off", helper)[0],
                },
            })
            customize[dev["id"]] = {"friendly_name": dev["display"]}

    package = {}
    if customize:
        package["homeassistant"] = {"customize": customize}
    if booleans:
        package["input_boolean"] = booleans
    if numbers:
        package["input_number"] = numbers
    blocks = [{kind: items} for kind, items in templates.items() if items]
    if blocks:
        package["template"] = blocks
    if climates:
        package["climate"] = climates
    if media:
        package["media_player"] = media
    return package


def simulation_files(areas, devices):
    files = {}
    for area, info in areas.items():
        area_devices = [d for d in devices if d["area"] == area and d["simulated"]]
        if area_devices:
            path = HA / "packages" / "simulation" / "generated" / f"sim_{area}.yaml"
            note = f"[Giả lập] {info['name']} — thiết bị ảo giữ đúng entity_id của thiết bị thật."
            files[path] = dump(simulation_package(area_devices), note)
    return files


# ---------------------------------------------------------------- groups, energy, reset

def groups_file(devices):
    ids = lambda domain: [d["id"] for d in devices if d["domain"] == domain]
    package, customize = {}, {}
    # Chỉ tạo nhóm khi nhà có thiết bị loại đó (nhóm rỗng là cấu hình lỗi)
    if ids("light"):
        customize["light.apartment_lights"] = {"friendly_name": "Căn hộ · Tất cả đèn"}
        package["light"] = [{"platform": "group", "name": "Apartment Lights",
                             "unique_id": "truongha_light_apartment_lights", "entities": ids("light")}]
    if ids("cover"):
        customize["cover.apartment_curtains"] = {"friendly_name": "Căn hộ · Tất cả rèm"}
        package["cover"] = [{"platform": "group", "name": "Apartment Curtains",
                             "unique_id": "truongha_cover_apartment_curtains", "entities": ids("cover")}]
    if ids("climate"):
        package["group"] = {"apartment_acs": {"name": "Căn hộ · Tất cả điều hòa", "entities": ids("climate")}}
    if not package:
        return {}
    if customize:
        package = {"homeassistant": {"customize": customize}, **package}
    note = 'Nhóm thiết bị của CĂN HỘ, dùng thay cho "entity_id: all" để lệnh toàn nhà không lan sang khu vực khác.'
    return {HA / "packages" / "apartment" / "generated" / "groups.yaml": dump(package, note)}


def energy_file(settings, devices):
    on_off = [d for d in devices if d["domain"] in ("light", "switch", "media_player") and d.get("watts")]
    acs = [d for d in devices if d["domain"] == "climate" and d.get("watts")]
    pairs = ", ".join(f"('{d['id']}', {d['watts']})" for d in on_off)
    triples = ", ".join(f"('{d['id']}', {d['watts']}, {d.get('fan_watts', 0)})" for d in acs)
    state = "\n".join([
        f"{{% set w = namespace(total={settings.get('base_load_watts', 0)}) %}}",
        f"{{% for e, watts in [{pairs}] %}}",
        "  {% if is_state(e, 'on') %}{% set w.total = w.total + watts %}{% endif %}",
        "{% endfor %}",
        "{# Điều hòa: đang làm lạnh thì tính máy nén; bật nhưng máy nén nghỉ thì chỉ còn quạt dàn lạnh #}",
        f"{{% for e, cooling, fan in [{triples}] %}}",
        "  {% if is_state_attr(e, 'hvac_action', 'cooling') %}{% set w.total = w.total + cooling %}",
        "  {% elif not is_state(e, 'off') %}{% set w.total = w.total + fan %}{% endif %}",
        "{% endfor %}",
        "{{ w.total }}",
        "",
    ])
    package = {"template": [{"sensor": [{
        "name": "Căn hộ · Công suất", "unique_id": "truongha_apartment_power",
        "default_entity_id": "sensor.apartment_power", "device_class": "power",
        "state_class": "measurement", "unit_of_measurement": "W", "state": state,
    }]}]}
    note = "Công suất tức thời ước tính theo thiết bị đang bật (giả lập đồng hồ điện); số watt lấy từ registry."
    return {HA / "packages" / "apartment" / "generated" / "energy_power.yaml": dump(package, note)}


def reset_file(devices):
    simulated = [d for d in devices if d["simulated"]]
    switchable = [d for d in simulated if d["domain"] not in ("sensor", "climate")]
    off = [f"input_boolean.{d['helper']}" for d in switchable if d.get("sim_initial") is not True]
    on = [f"input_boolean.{d['helper']}" for d in switchable if d.get("sim_initial") is True]
    sequence = []
    if off:
        sequence.append({"action": "input_boolean.turn_off", "target": {"entity_id": off}})
    if on:
        sequence.append({"action": "input_boolean.turn_on", "target": {"entity_id": on}})
    for dev in simulated:
        if dev["domain"] == "sensor":
            sequence.append({
                "action": "input_number.set_value",
                "target": {"entity_id": f"input_number.{dev['helper']}"},
                "data": {"value": dev.get("reset", dev["initial"])},
            })
    package = {"script": {"demo_reset_devices": {
        "alias": "Demo: đưa thiết bị ảo về trạng thái đầu", "icon": "mdi:restore", "sequence": sequence,
    }}}
    note = "Được script.demo_reset gọi. Trạng thái điều hòa, báo động, chế độ nhà đặt trong demo_reset.yaml."
    return {HA / "packages" / "demo" / "generated" / "demo_reset_devices.yaml": dump(package, note)}


# ---------------------------------------------------------------- digital twin

def twin_file(site, demo, model, areas, devices):
    """Khu vực (sàn trong 3D) và mọi thiết bị, theo thứ tự hồ sơ; vị trí 3D nếu thiết bị có mục twin.
    Mặt bằng: căn demo dùng mặt bằng minh họa viết tay (twin-plan.js); nhà có model: dùng file .glb của nhà;
    còn lại chỉ vẽ sàn từng khu."""
    config = {"title": site["name"]}
    files = {}
    if model:
        data = model["path"].read_bytes()
        name = f"{hashlib.sha1(data).hexdigest()[:12]}.glb"
        files[HA / "www" / "digital-twin" / "models" / name] = data
        config["model"] = {"url": f"/local/digital-twin/models/{name}", "position": model["position"],
                           "rotation": model["rotation"], "scale": model["scale"]}
    elif demo:
        config["plan"] = "demo"
    config.update(areas=[], devices=[])
    for area_id, info in areas.items():
        if not any(d["area"] == area_id for d in devices) and "twin" not in info:
            continue
        config["areas"].append({"id": area_id, "name": info["name"], **info.get("twin", {})})
    for dev in devices:
        item = {"id": dev["id"], "name": dev["name"], "area": dev["area"]}
        if "icon" in dev:
            item["icon"] = dev["icon"]
        if "device_class" in dev:
            item["cls"] = dev["device_class"]
        twin = dev.get("twin", {})
        unknown = set(twin) - TWIN_FIELDS
        if unknown:
            sys.exit(f"registry: {dev['id']} có trường twin lạ: {', '.join(sorted(unknown))}")
        item.update(twin)
        config["devices"].append(item)
    # ?v= là mã băm của các module JS: sửa JS mà quên chạy generator thì --check (và CI) báo lệch,
    # trình duyệt không bao giờ dùng bản cũ trong bộ nhớ đệm.
    digest = hashlib.sha1()
    for js in sorted((CORE / "www" / "digital-twin").glob("*.js")):
        digest.update(js.name.encode() + js.read_bytes().replace(b"\r\n", b"\n"))
    package = {"panel_custom": [{
        "name": "truongha-digital-twin", "url_path": "digital-twin",
        "sidebar_title": "Căn hộ 3D", "sidebar_icon": "mdi:cube-outline",
        "module_url": f"/local/digital-twin/truongha-digital-twin.js?v={digest.hexdigest()[:8]}",
        "config": config,
    }]}
    note = ("Panel Căn hộ 3D (web component trong www/digital-twin, dùng phiên đăng nhập của Home Assistant). "
            "?v= đổi theo nội dung file JS.")
    files[HA / "packages" / "core" / "generated" / "digital_twin_panel.yaml"] = dump(package, note)
    return files


# ---------------------------------------------------------------- dashboard: tab Phòng

# Thứ tự thẻ trong một phòng: thiết bị điều khiển trước, cảm biến sau
ROOM_CARD_ORDER = ["light", "switch", "media_player", "cover", "lock", "climate", "sensor", "binary_sensor"]


def _room_card(dev):
    card = {"type": "tile", "entity": dev["id"], "name": dev["name"]}
    if dev["domain"] == "cover":
        card["features"] = [{"type": "cover-open-close"}]
    elif dev["domain"] == "climate":
        card["grid_options"] = {"columns": "full"}
        card["features"] = [
            {"type": "climate-hvac-modes", "hvac_modes": ["off", "cool"]},
            {"type": "target-temperature"},
        ]
    return card


def rooms_view_file(areas, devices):
    """Tab Phòng của dashboard TruongHA: mỗi khu vực một section, mỗi thiết bị một thẻ."""
    sections = []
    for area_id, info in areas.items():
        area_devices = [d for d in devices if d["area"] == area_id]
        if not area_devices or info.get("rooms_view", True) is False:
            continue
        area_devices.sort(key=lambda d: ROOM_CARD_ORDER.index(d["domain"]))
        heading = {"type": "heading", "heading": info["name"]}
        if "icon" in info:
            heading["icon"] = info["icon"]
        sections.append({"type": "grid", "cards": [heading] + [_room_card(d) for d in area_devices]})
    view = {"title": "Phòng", "path": "rooms", "icon": "mdi:floor-plan", "type": "sections",
            "max_columns": 3, "sections": sections}
    note = "Tab Phòng, được dashboards/truongha.yaml include."
    return {HA / "dashboards" / "truongha" / "generated" / "rooms.yaml": dump(view, note)}


# ---------------------------------------------------------------- dashboard: sơ đồ 2D ở tab Tổng quan

PLAN_SCALE = 80    # px / mét
PLAN_MARGIN = 24   # px quanh mặt bằng
FLOOR_COLORS = {"wood": "#F3E6D3", "wood_light": "#F8EEDF", "tile": "#EAF0F3", "tile_small": "#E3EEF4",
                "stone": "#EFECE6"}
WALL_COLOR = "#3C4A47"
TOGGLE_DOMAINS = {"light", "switch", "media_player", "cover", "lock"}
# Điểm "wall" của thiết bị nằm trên đường tim tường; đẩy icon vào trong phòng một đoạn
WALL_INWARD = {"n": (0, 1), "s": (0, -1), "e": (-1, 0), "w": (1, 0)}
ICON_STYLE = {"background": "rgba(255, 255, 255, 0.9)", "border-radius": "50%",
              "box-shadow": "0 1px 4px rgba(0, 0, 0, 0.25)", "--mdc-icon-size": "18px"}


def _plan_geometry(areas):
    rects = [r for info in areas.values() for r in info.get("twin", {}).get("rects", [])]
    if not rects:
        return None
    x0, z0 = min(r[0] for r in rects), min(r[1] for r in rects)
    x1, z1 = max(r[2] for r in rects), max(r[3] for r in rects)
    width = round((x1 - x0) * PLAN_SCALE + 2 * PLAN_MARGIN)
    height = round((z1 - z0) * PLAN_SCALE + 2 * PLAN_MARGIN)
    px = lambda x: PLAN_MARGIN + (x - x0) * PLAN_SCALE
    pz = lambda z: PLAN_MARGIN + (z - z0) * PLAN_SCALE
    pct = lambda x, z: (f"{px(x) / width * 100:.1f}%", f"{pz(z) / height * 100:.1f}%")
    return {"bounds": (x0, z0, x1, z1), "width": width, "height": height, "px": px, "pz": pz, "pct": pct}


def _plan_svg(areas, geo):
    px, pz = geo["px"], geo["pz"]
    x0, z0, x1, z1 = geo["bounds"]
    w, h = geo["width"], geo["height"]
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
        'font-family="Segoe UI, Roboto, Helvetica, Arial, sans-serif">',
        "  <!-- FILE SINH TỰ ĐỘNG từ hồ sơ nhà (python tools/build.py) — không sửa tay -->",
        f'  <rect width="{w}" height="{h}" fill="#E9EEEC"/>',
    ]
    walls, labels = [], []
    for info in areas.values():
        twin = info.get("twin", {})
        color = FLOOR_COLORS.get(twin.get("floor"), "#F4F4F2")
        for x_a, z_a, x_b, z_b in twin.get("rects", []):
            box = (f'x="{px(x_a):.0f}" y="{pz(z_a):.0f}" width="{(x_b - x_a) * PLAN_SCALE:.0f}" '
                   f'height="{(z_b - z_a) * PLAN_SCALE:.0f}"')
            lines.append(f'  <rect {box} fill="{color}"/>')
            walls.append(f'  <rect {box} fill="none" stroke="{WALL_COLOR}" stroke-width="5"/>')
        if twin.get("rects"):
            x_a, z_a = twin["rects"][0][:2]
            labels.append(f'  <text x="{px(x_a) + 14:.0f}" y="{pz(z_a) + 32:.0f}" font-size="22" '
                          f'font-weight="600" fill="{WALL_COLOR}">{info["name"]}</text>')
    lines += walls
    lines.append(f'  <rect x="{px(x0):.0f}" y="{pz(z0):.0f}" width="{(x1 - x0) * PLAN_SCALE:.0f}" '
                 f'height="{(z1 - z0) * PLAN_SCALE:.0f}" fill="none" stroke="{WALL_COLOR}" stroke-width="10"/>')
    lines += labels
    lines.append("</svg>")
    return "\n".join(lines) + "\n"


def _label_box(info):
    """Vùng tên phòng + nhiệt độ ở góc trên trái của khu (mét), để icon không đè lên chữ."""
    x_a, z_a = info["twin"]["rects"][0][:2]
    return (x_a, z_a, x_a + 0.35 + 0.17 * len(info["name"]), z_a + 1.0)


def _icon_position(dev, rects, placed, label_boxes):
    twin = dev["twin"]
    x, z = twin["x"], twin["z"]
    wall = twin.get("wall")
    if wall:
        dx, dz = WALL_INWARD[wall]
        x, z = x + dx * 0.4, z + dz * 0.4
    # Không để icon dính vào tường: giữ cách mép sàn của phòng ít nhất 0.3 m
    home = next((r for r in rects if r[0] <= x <= r[2] and r[1] <= z <= r[3]), rects[0] if rects else None)
    if home:
        x = min(max(x, home[0] + 0.3), home[2] - 0.3)
        z = min(max(z, home[1] + 0.3), home[3] - 0.3)
    # Hai thiết bị cùng chỗ (TV và dải LED trên cùng bức tường) hoặc icon đè tên phòng:
    # dịch icon dọc theo tường (hoặc sang phải) tới chỗ trống
    step = (0, 0.5) if wall in ("e", "w") else (0.5, 0)

    def blocked(x, z):
        return (any(abs(x - px) < 0.45 and abs(z - pz) < 0.45 for px, pz in placed)
                or any(b[0] - 0.25 <= x <= b[2] + 0.25 and b[1] <= z <= b[3] + 0.25 for b in label_boxes))

    for _ in range(20):
        if not blocked(x, z):
            break
        x, z = x + step[0], z + step[1]
    placed.append((x, z))
    return x, z


def _glow_svg(dev, rects, geo):
    """Vùng sáng của một đèn: cùng khung với cả mặt bằng nên tự khớp vị trí, cắt theo sàn của phòng."""
    px, pz, twin = geo["px"], geo["pz"], dev["twin"]
    # Đèn trần sáng rộng; đèn ngủ, dải LED sáng hẹp
    radius = (2.6 if dev.get("icon") in (None, "mdi:ceiling-light", "mdi:light-recessed") else 1.5) * PLAN_SCALE
    clip = "".join(
        f'<rect x="{px(a):.0f}" y="{pz(b):.0f}" width="{(c - a) * PLAN_SCALE:.0f}" '
        f'height="{(d - b) * PLAN_SCALE:.0f}"/>'
        for a, b, c, d in rects)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {geo["width"]} {geo["height"]}">\n'
        f"  <!-- FILE SINH TỰ ĐỘNG từ hồ sơ nhà — vùng sáng của {dev['id']} -->\n"
        '  <defs><radialGradient id="g">'
        '<stop offset="0" stop-color="#FFD54A" stop-opacity="0.7"/>'
        '<stop offset="0.55" stop-color="#FFC107" stop-opacity="0.3"/>'
        '<stop offset="1" stop-color="#FFC107" stop-opacity="0"/></radialGradient>'
        f'<clipPath id="room">{clip}</clipPath></defs>\n'
        f'  <circle cx="{px(twin["x"]):.0f}" cy="{pz(twin["z"]):.0f}" r="{radius:.0f}" fill="url(#g)" '
        'clip-path="url(#room)"/>\n</svg>\n'
    )


def floorplan_files(areas, devices):
    """Sơ đồ 2D: ảnh SVG mặt bằng + thẻ picture-elements đặt icon thiết bị theo vị trí twin."""
    geo = _plan_geometry(areas)
    if geo is None:
        return {}
    out_dir = HA / "www" / "floorplan" / "generated"
    files = {out_dir / "apartment.svg": _plan_svg(areas, geo)}

    def url(path):
        return f"/local/floorplan/generated/{path.name}?v={hashlib.sha1(files[path].encode()).hexdigest()[:8]}"

    pct = geo["pct"]
    glows, icons, labels = [], [], []
    placed = []
    label_boxes = [_label_box(info) for info in areas.values() if info.get("twin", {}).get("rects")]
    # Ảnh vùng sáng phủ cả mặt bằng; không nhận chạm để icon bên dưới vẫn bấm được
    overlay = {"left": "50%", "top": "50%", "width": "100%", "pointer-events": "none"}
    for dev in devices:
        twin = dev.get("twin")
        if not twin or "x" not in twin:
            continue
        rects = areas[dev["area"]].get("twin", {}).get("rects")
        if dev["domain"] == "light" and rects:
            glow = out_dir / f"glow_{dev['obj']}.svg"
            files[glow] = _glow_svg(dev, rects, geo)
            glows.append({
                "type": "image", "entity": dev["id"], "image": "/local/floorplan/transparent.svg",
                "state_image": {"on": url(glow), "off": "/local/floorplan/transparent.svg"},
                "style": overlay,
            })
        left, top = pct(*_icon_position(dev, rects or [], placed, label_boxes))
        toggle = dev["domain"] in TOGGLE_DOMAINS and not twin.get("readonly")
        icons.append({
            "type": "state-icon", "entity": dev["id"],
            "tap_action": {"action": "toggle" if toggle else "more-info"},
            "hold_action": {"action": "more-info"},
            "style": {"left": left, "top": top, **ICON_STYLE},
        })
    for area_id, info in areas.items():
        rects = info.get("twin", {}).get("rects")
        temps = [d for d in devices if d["area"] == area_id and d.get("device_class") == "temperature"]
        if not rects or not temps:
            continue
        x_a, z_a = rects[0][:2]
        left, top = pct(x_a + 0.2, z_a + 0.75)
        labels.append({
            "type": "state-label", "entity": temps[0]["id"],
            "style": {"left": left, "top": top, "transform": "translate(0, -50%)", "color": "#0E7C66",
                      "font-size": "15px", "font-weight": "600", "background": "rgba(255, 255, 255, 0.85)",
                      "padding": "0 6px", "border-radius": "8px"},
        })
    card = {"type": "picture-elements", "grid_options": {"columns": "full"},
            "image": url(out_dir / "apartment.svg"), "elements": glows + icons + labels}
    note = "Sơ đồ 2D ở tab Tổng quan (overview.yaml include); vị trí icon lấy từ mục twin của thiết bị."
    files[HA / "dashboards" / "truongha" / "generated" / "floorplan.yaml"] = dump(card, note)
    return files


# ---------------------------------------------------------------- contract doc

def _entity_name(dev, areas):
    rest = dev["obj"][len(dev["area"]):].strip("_") or dev["obj"]
    words = [ACRONYMS.get(w.capitalize(), w.capitalize()) for w in rest.split("_")]
    return f"`{areas[dev['area']]['en']}` + `{' '.join(words)}`"


def devices_doc(site, areas, devices):
    """Danh sách thiết bị của nhà: entity_id hợp đồng và tên node ESPHome tương ứng (xem docs/device-contract.md)."""
    rows = [
        f"# {site['name']} · danh sách thiết bị",
        "",
        "FILE SINH TỰ ĐỘNG bởi tools/build.py từ hồ sơ nhà — không sửa tay.",
        "",
        "| Khu vực | `entity_id` | Loại | Node + tên entity | Hiện thực |",
        "|---|---|---|---|---|",
    ]
    for dev in devices:
        impl = f"giả lập: `sim_{dev['area']}.yaml`" if dev["simulated"] else "**phần cứng thật**"
        rows.append(
            f"| {areas[dev['area']]['name']} | `{dev['id']}` | {TYPE_VI[dev['domain']]} "
            f"| {_entity_name(dev, areas)} | {impl} |"
        )
    return {HA / "DEVICES.md": "\n".join(rows) + "\n"}


# ---------------------------------------------------------------- thông tin nhà, configuration, dashboard

def homeassistant_file(site):
    """Mục homeassistant: của configuration.yaml (tên nhà, vị trí, múi giờ, package)."""
    text = "\n".join([
        HEADER.rstrip("\n"),
        "# Được configuration.yaml include làm mục homeassistant:.",
        "",
        f"name: {json.dumps(site['name'], ensure_ascii=False)}",
        f"latitude: {site.get('latitude', 10.7769)}",
        f"longitude: {site.get('longitude', 106.7009)}",
        f"elevation: {site.get('elevation', 10)}",
        "unit_system: metric",
        "currency: VND",
        "country: VN",
        "language: vi",
        "time_zone: Asia/Ho_Chi_Minh",
        "packages: !include_dir_named packages",
        "",
    ])
    return {HA / "homeassistant.yaml": text}


def site_info_file(site):
    package = {"input_text": {"owner_name": {
        "name": "Cách gọi chủ nhà", "icon": "mdi:account", "initial": site["owner"], "max": 40,
    }}}
    note = "Cách gọi chủ nhà trong thông báo và dashboard, lấy từ site.owner của hồ sơ."
    return {HA / "packages" / "core" / "generated" / "site_info.yaml": dump(package, note)}


def device_names_file(devices):
    """Thiết bị thật (node ESPHome đặt tên tiếng Anh): tên hiển thị tiếng Việt lấy từ hồ sơ."""
    real = {d["id"]: {"friendly_name": d["display"]} for d in devices if not d["simulated"]}
    if not real:
        return {}
    package = {"homeassistant": {"customize": real}}
    note = 'Tên hiển thị tiếng Việt "<Khu vực> · <name>" cho thiết bị thật trong hồ sơ.'
    return {HA / "packages" / "core" / "generated" / "device_names.yaml": dump(package, note)}


# ---------------------------------------------------------------- tính năng -> automation / script từ blueprint

def _one(value):
    return [value] if value else []


def features_file(features, devices):
    ids = lambda domain: [d["id"] for d in devices if d["domain"] == domain]
    lights, acs, covers = ids("light"), ids("climate"), ids("cover")
    f = features
    sec = f.get("security")
    alarm = [ALARM] if sec else []
    locks = _one(sec and sec["lock"])
    siren = _one(sec and sec.get("siren"))
    safety = f.get("safety")
    hazards = (safety.get("smoke", []) + safety.get("gas", [])) if safety else []
    automations, scripts = [], {}

    def automation(auto_id, alias, description, blueprint, inputs):
        automations.append({"id": auto_id, "alias": alias, "description": description,
                            "use_blueprint": {"path": f"truongha/{blueprint}.yaml", "input": inputs}})

    if sec:
        automation("truongha_break_in", "TruongHA break in",
                   "Cửa mở khi đi vắng hoặc ban đêm sẽ báo động, trừ khi có khói hoặc gas", "break_in", {
                       "door": [sec["door"]], "alarm": ALARM, "siren": siren, "hazards": hazards,
                       "flash_lights": sec.get("flash_lights", []), "camera_image": sec.get("camera_image", "")})
        if siren:
            automation("truongha_alarm_disarmed", "TruongHA alarm disarmed",
                       "An ninh: tắt còi khi chủ nhà tắt báo động", "alarm_disarmed",
                       {"alarm": ALARM, "siren": siren, "hazards": hazards})
        scripts["lock_front_door_remotely"] = {
            "alias": "Khóa cửa từ xa", "icon": "mdi:lock",
            "sequence": [
                {"action": "lock.lock", "target": {"entity_id": sec["lock"]}},
                {"action": "script.truongha_notify", "data": {
                    "title": "Đã khóa cửa chính", "message": "Cửa chính đã được khóa từ xa. Chúc cả nhà ngủ ngon.",
                    "level": "success"}},
            ]}
    if safety:
        if safety.get("smoke"):
            automation("truongha_smoke_alert", "TruongHA smoke alert",
                       "Có khói thì báo khẩn, bật còi và mở khóa nếu có. Chỉ bật đèn và tắt điều hòa khi không có gas",
                       "smoke_alert", {
                           "smoke": safety["smoke"], "gas": safety.get("gas", []),
                           "siren": siren, "lights": lights, "locks": locks, "acs": acs})
        if safety.get("gas"):
            automation("truongha_gas_alert", "TruongHA gas alert", "An toàn: phát hiện rò rỉ gas", "gas_alert", {
                "gas": safety["gas"], "siren": siren, "locks": locks})
        if hazards:
            automation("truongha_hazard_cleared", "TruongHA hazard cleared", "An toàn: hết khói và gas thì tắt còi",
                       "hazard_cleared", {"hazards": hazards, "siren": siren, "alarm": alarm})
    if "water_heater" in f:
        wh = f["water_heater"]
        automation("truongha_water_heater_schedule", "TruongHA water heater schedule",
                   f"Bật bình nóng lạnh lúc {wh['at']}, trừ khi đi vắng hoặc có khói hay gas", "turn_on_at",
                   {"at": wh["at"], "targets": [wh["switch"]], "hazards": hazards, "skip_when_away": True})
    if "morning" in f:
        m = f["morning"]
        extra = ""
        if "water_heater" in f:
            heater = f["water_heater"]["switch"]
            extra = f"{{{{ 'Bình nóng lạnh đang bật.' if is_state('{heater}', 'on') else '' }}}}"
        automation("truongha_good_morning", "TruongHA good morning",
                   f"Chào buổi sáng lúc {m['at']} trừ khi đi vắng hoặc đang báo động cửa. "
                   "Nếu có khói hoặc gas, chỉ tắt an ninh đêm và chuyển về Ở nhà",
                   "morning", {
                       "at": m["at"], "alarm": alarm, "hazards": hazards, "lights": m.get("lights", []),
                       "curtains": covers if m.get("open_curtains") else [], "acs_off": m.get("acs_off", []),
                       "outdoor_temperature": _one(m.get("outdoor_temperature")), "extra_message": extra})
    if "leave_home" in f:
        lh = f["leave_home"]
        ask = lh.get("ask_before_off", [])
        automation("truongha_leave_home", "TruongHA leave home", "Đi vắng: tắt hết, khóa cửa, bật an ninh",
                   "leave_home", {
                       "lights": lights, "acs": acs, "turn_off": lh.get("turn_off", []), "curtains": covers,
                       "locks": locks, "alarm": alarm, "ask_before_off": ask})
        scripts["turn_off_left_on_devices"] = {
            "alias": "Tắt thiết bị còn bật", "icon": "mdi:power-plug-off",
            "sequence": ([{"action": "homeassistant.turn_off", "target": {"entity_id": ask}}] if ask else []) + [
                {"action": "script.truongha_notify", "data": {
                    "title": "Đã tắt thiết bị còn bật", "message": "Các thiết bị còn bật đã được tắt từ xa.",
                    "level": "success"}}]}
    if "precool" in f:
        p = f["precool"]
        automation("truongha_precool_before_arrival", "TruongHA precool before arrival",
                   "Sắp về thì bật trước điều hòa nếu không có khói hoặc gas", "precool", {
                       "ac": [p["ac"]], "temperature": p["temperature"], "distance_km": p["distance_km"],
                       "hazards": hazards, "temperature_sensor": _one(p.get("temperature_sensor"))})
    if "arrive_home" in f:
        a = f["arrive_home"]
        automation("truongha_arrive_home", "TruongHA arrive home",
                   "Về nhà: mở khóa cửa thì tắt an ninh, trời tối thì bật đèn. Bỏ qua khi có khói hoặc gas", "arrive_home", {
                       "locks": locks, "alarm": alarm, "lights_when_dark": a.get("lights_when_dark", []),
                       "hazards": hazards, "temperature_sensor": _one(a.get("temperature_sensor"))})
    if "night_path" in f:
        n = f["night_path"]
        automation("truongha_night_path_light", "TruongHA night path light",
                   "Ban đêm: đi lại thì bật đèn lối đi. Có khói hoặc gas thì bỏ qua và hủy lượt chờ tắt", "night_path", {
                       "motion": [n["motion"]], "lights": n["lights"], "hazards": hazards,
                       "off_after": n.get("off_after", "00:02:00")})
    if "movie" in f:
        mv = f["movie"]
        scripts["mode_movie"] = {"alias": "Xem phim", "icon": "mdi:movie-open", "use_blueprint": {
            "path": "truongha/movie.yaml", "input": {
                "lights_off": mv.get("lights_off", []), "lights_on": mv.get("lights_on", []),
                "curtains": mv.get("curtains", []), "tv": _one(mv.get("tv"))}}}
    if "bedtime" in f:
        b = f["bedtime"]
        sleep = b.get("acs_sleep", [])
        scripts["mode_sleep"] = {"alias": "Đi ngủ", "icon": "mdi:bed", "use_blueprint": {
            "path": "truongha/bedtime.yaml", "input": {
                "lights": lights, "tv": _one(b.get("tv")), "curtains": covers, "acs_sleep": sleep,
                "acs_off": [a for a in acs if a not in sleep], "alarm": alarm, "locks": locks}}}

    # Nút bấm trên thông báo điện thoại
    branches = []
    if "leave_home" in f:
        branches.append(("TURN_OFF_LEFT_ON", "script.turn_off_left_on_devices"))
    if sec:
        branches.append(("LOCK_FRONT_DOOR", "script.lock_front_door_remotely"))
    if branches:
        automations.append({
            "id": "truongha_notification_actions", "alias": "TruongHA notification actions",
            "description": "Điện thoại: xử lý nút bấm trên thông báo",
            "triggers": [{"trigger": "event", "event_type": "mobile_app_notification_action",
                          "event_data": {"action": action}, "id": action} for action, _ in branches],
            "actions": [{"choose": [{"conditions": [{"condition": "trigger", "id": action}],
                                     "sequence": [{"action": script}]} for action, script in branches]}],
        })

    # Cảm biến tổng hợp cho thẻ cảnh báo trên dashboard
    sensors = []
    if "leave_home" in f:
        ask = f["leave_home"].get("ask_before_off", [])
        sensors.append({"name": "Căn hộ · Còn thiết bị đang bật", "unique_id": "truongha_left_on_devices",
                        "default_entity_id": "binary_sensor.left_on_devices", "icon": "mdi:power-plug",
                        "state": f"{{{{ {ask!r} | select('is_state', 'on') | list | count > 0 }}}}"})
    if sec:
        sensors.append({"name": "Cửa chính · Chưa khóa", "unique_id": "truongha_front_door_unlocked",
                        "default_entity_id": "binary_sensor.front_door_unlocked", "icon": "mdi:lock-open-alert",
                        "state": f"{{{{ is_state('{sec['lock']}', 'unlocked') }}}}"})

    package = {}
    if automations:
        package["automation"] = automations
    if scripts:
        package["script"] = scripts
    if sensors:
        package["template"] = [{"binary_sensor": sensors}]
    if not package:
        return {}
    note = "Automation và script của căn hộ theo features: của hồ sơ (blueprint trong blueprints/*/truongha/)."
    return {HA / "packages" / "apartment" / "generated" / "features.yaml": dump(package, note)}


def security_view_file(demo, features, devices):
    """Tab An ninh: chỉ những phần nhà có (báo động, cửa chính, mã tạm, khói/gas)."""
    names = {d["id"]: d["display"] for d in devices}
    sec, safety = features.get("security"), features.get("safety")
    sections = []
    if sec:
        cards = [{"type": "heading", "heading": "Báo động", "icon": "mdi:shield-home"},
                 {"type": "alarm-panel", "entity": ALARM, "name": "An ninh căn hộ",
                  "states": ["arm_away", "arm_night"]}]
        if sec.get("siren"):
            cards.append({"type": "tile", "entity": sec["siren"], "name": "Còi báo động"})
        sections.append({"type": "grid", "cards": cards})
        cards = [{"type": "heading", "heading": "Cửa chính", "icon": "mdi:door-closed-lock"}]
        if demo:
            cards.append({"type": "picture-entity", "entity": "image.front_door_camera",
                          "name": "Camera cửa chính", "show_state": False})
        cards += [{"type": "tile", "entity": sec["lock"], "name": "Khóa cửa",
                   "features": [{"type": "lock-commands"}]},
                  {"type": "tile", "entity": sec["door"], "name": "Cảm biến cửa"}]
        sections.append({"type": "grid", "cards": cards})
    cards = []
    if features.get("temp_code"):
        cards += [
            {"type": "heading", "heading": "Mã mở cửa tạm", "icon": "mdi:account-key"},
            {"type": "markdown", "text_only": True,
             "content": "Cấp mã riêng cho người giúp việc, chỉ mở được cửa trong khung giờ cho phép. "
                        "Mỗi lần mở cửa, chủ nhà nhận thông báo ngay."},
            {"type": "entities", "entities": [
                {"entity": "input_text.housekeeper_name", "name": "Người được cấp mã"},
                {"entity": "input_text.housekeeper_temp_code", "name": "Mã"},
                {"entity": "input_datetime.temp_code_valid_from", "name": "Hiệu lực từ"},
                {"entity": "input_datetime.temp_code_valid_to", "name": "Đến"}]},
        ]
    hazards = (safety.get("smoke", []) + safety.get("gas", [])) if safety else []
    if hazards:
        cards.append({"type": "heading", "heading": "Cảnh báo khói & gas", "icon": "mdi:fire-alert"})
        cards += [{"type": "tile", "entity": e, "name": names[e]} for e in hazards]
    if cards:
        sections.append({"type": "grid", "cards": cards})
    if not sections:
        return {}
    view = {"title": "An ninh", "path": "security", "icon": "mdi:shield-home", "type": "sections",
            "max_columns": 3, "sections": sections}
    note = "Tab An ninh, theo features.security / temp_code / safety của hồ sơ."
    return {HA / "dashboards" / "truongha" / "generated" / "security.yaml": dump(view, note)}


def dashboard_file(features, has_security_view):
    views = ["truongha/overview.yaml", "truongha/generated/rooms.yaml"]
    if has_security_view:
        views.append("truongha/generated/security.yaml")
    views.append("truongha/energy.yaml")
    if features.get("rental_room"):
        views.append("truongha/rental_room.yaml")
    text = "\n".join([
        HEADER.rstrip("\n"),
        "# Dashboard khách hàng TruongHA; mỗi tab là một file trong truongha/.",
        "",
        "title: TruongHA",
        "views:",
        *[f"  - !include {view}" for view in views],
        "",
    ])
    return {HA / "dashboards" / "truongha.yaml": text}


def _keep_blocks(text, rel, demo, features):
    """Giữ / bỏ các đoạn "# >>> demo" và "# >>> feature:<tên>" ... "# <<< ..." theo hồ sơ nhà."""
    out, stack = [], []
    for number, line in enumerate(text.splitlines(keepends=True), 1):
        mark = line.strip()
        if mark.startswith("# >>> "):
            tag = mark[6:].split()[0]
            if tag == "demo":
                keep = demo
            elif tag.startswith("feature:") and tag[8:] in FEATURES:
                keep = tag[8:] in features
            else:
                sys.exit(f"core/{rel}:{number}: khối lạ '{tag}' (chỉ có demo hoặc feature:<tên>)")
            stack.append((tag, keep))
            continue
        if mark.startswith("# <<< "):
            tag = mark[6:].split()[0]
            if not stack or stack[-1][0] != tag:
                sys.exit(f"core/{rel}:{number}: '# <<< {tag}' không khớp với khối đang mở")
            stack.pop()
            continue
        if all(keep for _, keep in stack):
            out.append(line)
    if stack:
        sys.exit(f"core/{rel}: khối '{stack[-1][0]}' chưa đóng")
    return "".join(out)


def core_files(demo, features):
    """Chép lõi: bỏ phần demo khi không phải nhà demo, bỏ phòng trọ khi không bật tính năng, lọc các khối
    demo / feature trong file YAML; file YAML chỉ còn chú thích thì bỏ hẳn."""
    files = {}
    for path in sorted(CORE.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(CORE).as_posix()
        if not demo and rel.startswith(DEMO_ONLY):
            continue
        if not features.get("rental_room") and rel.startswith(RENTAL_ROOM_ONLY):
            continue
        if path.suffix == ".yaml":
            text = _keep_blocks(path.read_text(encoding="utf-8"), rel, demo, features)
            if not any(line.strip() and not line.lstrip().startswith("#") for line in text.splitlines()):
                continue
            files[HA / rel] = text
        else:
            files[HA / rel] = path.read_bytes()
    return files


# ---------------------------------------------------------------- main

def build(profile):
    site, demo, features = profile["site"], profile["demo"], profile["features"]
    settings, areas, devices = profile["settings"], profile["areas"], profile["devices"]
    files = core_files(demo, features)
    files.update(homeassistant_file(site))
    files.update(site_info_file(site))
    files.update(device_names_file(devices))
    files.update(features_file(features, devices))
    security_view = security_view_file(demo, features, devices)
    files.update(security_view)
    files.update(dashboard_file(features, bool(security_view)))
    files.update(groups_file(devices))
    files.update(energy_file(settings, devices))
    files.update(twin_file(site, demo, profile["model"], areas, devices))
    files.update(rooms_view_file(areas, devices))
    files.update(floorplan_files(areas, devices))
    files.update(devices_doc(site, areas, devices))
    if demo:
        files.update(simulation_files(areas, devices))
        files.update(reset_file(devices))
    return files


def _same(path, content):
    if not path.exists():
        return False
    if isinstance(content, bytes):
        return path.read_bytes() == content
    return path.read_text(encoding="utf-8").replace("\r\n", "\n") == content


def main():
    global HA
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--site", required=True, help="tên thư mục trong sites/ hoặc đường dẫn tới hồ sơ nhà")
    parser.add_argument("--out", help="thư mục build (mặc định build/<tên thư mục hồ sơ>)")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")

    path = site_path(args.site)
    HA = pathlib.Path(args.out).resolve() if args.out else ROOT / "build" / path.parent.name
    files = build(load_site(path))

    manifest = HA / MANIFEST
    previous = set(json.loads(manifest.read_text(encoding="utf-8"))) if manifest.exists() else set()
    current = {p.relative_to(HA).as_posix() for p in files}
    changed = [p for p, content in files.items() if not _same(p, content)]
    for p in changed:
        p.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(files[p], bytes):
            p.write_bytes(files[p])
        else:
            p.write_text(files[p], encoding="utf-8", newline="\n")
    # Chỉ xóa file do lần build trước ghi mà lần này không còn; dữ liệu vận hành không có trong danh sách
    stale = sorted(previous - current)
    for rel in stale:
        (HA / rel).unlink(missing_ok=True)
    manifest.write_text(json.dumps(sorted(current), ensure_ascii=False, indent=0), encoding="utf-8")
    shown = HA.relative_to(ROOT).as_posix() if HA.is_relative_to(ROOT) else str(HA)
    print(f"Build {path.parent.name} -> {shown}: {len(files)} file, {len(changed)} thay đổi, {len(stale)} file cũ đã xóa")
    return 0


if __name__ == "__main__":
    sys.exit(main())
