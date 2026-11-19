"""Sinh cấu hình Home Assistant từ registry/apartment.yaml.

    python tools/generate.py           ghi lại mọi file sinh tự động
    python tools/generate.py --check   chỉ kiểm tra; thoát mã 1 nếu file trên đĩa lệch với registry

Cần PyYAML (pip install pyyaml). Mô tả các trường của registry nằm ở đầu file registry.
"""
import argparse
import pathlib
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "registry" / "apartment.yaml"
HA = ROOT / "homeassistant"
CONTRACT_DOC = ROOT / "docs" / "device-contract.md"

HEADER = (
    "# FILE SINH TỰ ĐỘNG từ registry/apartment.yaml — không sửa tay.\n"
    "# Sửa registry rồi chạy: python tools/generate.py\n"
)
DOC_BEGIN = "<!-- GENERATED:BEGIN (python tools/generate.py) -->"
DOC_END = "<!-- GENERATED:END -->"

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

def load_registry():
    data = yaml.safe_load(REGISTRY.read_text(encoding="utf-8"))
    areas = data["areas"]
    devices = []
    seen = set()
    for raw in data["devices"]:
        dev = dict(raw)
        domain, obj = dev["id"].split(".")
        if dev["id"] in seen:
            sys.exit(f"registry: trùng id {dev['id']}")
        seen.add(dev["id"])
        if domain not in TYPE_VI:
            sys.exit(f"registry: loại '{domain}' của {dev['id']} chưa được hỗ trợ")
        matches = [a for a in areas if obj == a or obj.startswith(a + "_")]
        if not matches:
            sys.exit(f"registry: {dev['id']} không bắt đầu bằng tên khu vực nào trong 'areas'")
        area = max(matches, key=len)
        dev.update(
            domain=domain,
            obj=obj,
            area=area,
            display=f"{areas[area]['name']} · {dev['name']}",
            helper=f"sim_{obj}",
            uid=dev.get("unique_id") or f"truongha_{UID_PREFIX.get(domain, domain)}_{obj}",
            simulated=dev.get("simulated", True),
        )
        devices.append(dev)
    return data.get("settings", {}), areas, devices


# ---------------------------------------------------------------- YAML output

class Dumper(yaml.SafeDumper):
    def increase_indent(self, flow=False, indentless=False):
        return super().increase_indent(flow, False)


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
    package = {
        "homeassistant": {"customize": {
            "light.apartment_lights": {"friendly_name": "Căn hộ · Tất cả đèn"},
            "cover.apartment_curtains": {"friendly_name": "Căn hộ · Tất cả rèm"},
        }},
        "light": [{
            "platform": "group", "name": "Apartment Lights",
            "unique_id": "truongha_light_apartment_lights", "entities": ids("light"),
        }],
        "cover": [{
            "platform": "group", "name": "Apartment Curtains",
            "unique_id": "truongha_cover_apartment_curtains", "entities": ids("cover"),
        }],
        "group": {"apartment_acs": {"name": "Căn hộ · Tất cả điều hòa", "entities": ids("climate")}},
    }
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

def twin_file(areas, devices):
    """Khu vực (sàn trong 3D) và mọi thiết bị, theo thứ tự registry; vị trí 3D nếu thiết bị có mục twin."""
    config = {"areas": [], "devices": []}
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
    note = "Cấu hình căn hộ 3D, nạp qua panel_custom: config: trong configuration.yaml."
    return {HA / "generated" / "digital_twin.yaml": dump(config, note)}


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


# ---------------------------------------------------------------- contract doc

def _entity_name(dev, areas):
    rest = dev["obj"][len(dev["area"]):].strip("_") or dev["obj"]
    words = [ACRONYMS.get(w.capitalize(), w.capitalize()) for w in rest.split("_")]
    return f"`{areas[dev['area']]['en']}` + `{' '.join(words)}`"


def contract_doc(areas, devices):
    if not CONTRACT_DOC.exists():
        return {}
    text = CONTRACT_DOC.read_text(encoding="utf-8")
    if DOC_BEGIN not in text or DOC_END not in text:
        return {}
    rows = [
        "| Khu vực | `entity_id` | Loại | Node + tên entity | Hiện thực |",
        "|---|---|---|---|---|",
    ]
    for dev in devices:
        impl = f"giả lập: `sim_{dev['area']}.yaml`" if dev["simulated"] else "**phần cứng thật**"
        rows.append(
            f"| {areas[dev['area']]['name']} | `{dev['id']}` | {TYPE_VI[dev['domain']]} "
            f"| {_entity_name(dev, areas)} | {impl} |"
        )
    head, rest = text.split(DOC_BEGIN, 1)
    tail = rest.split(DOC_END, 1)[1]
    return {CONTRACT_DOC: head + DOC_BEGIN + "\n" + "\n".join(rows) + "\n" + DOC_END + tail}


# ---------------------------------------------------------------- main

def build():
    settings, areas, devices = load_registry()
    files = {}
    files.update(simulation_files(areas, devices))
    files.update(groups_file(devices))
    files.update(energy_file(settings, devices))
    files.update(reset_file(devices))
    files.update(twin_file(areas, devices))
    files.update(rooms_view_file(areas, devices))
    files.update(contract_doc(areas, devices))
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--check", action="store_true", help="chỉ kiểm tra, không ghi file")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")

    files = build()
    generated_dirs = sorted({p.parent for p in files if p.parent.name == "generated"})
    stale = [p for d in generated_dirs for p in sorted(d.glob("*.yaml")) if p not in files]
    changed = [
        p for p, text in files.items()
        if not p.exists() or p.read_text(encoding="utf-8").replace("\r\n", "\n") != text
    ]

    if args.check:
        for path in changed:
            print(f"LỆCH   {path.relative_to(ROOT).as_posix()}")
        for path in stale:
            print(f"THỪA   {path.relative_to(ROOT).as_posix()}")
        if changed or stale:
            print("File sinh tự động lệch với registry. Chạy: python tools/generate.py")
            return 1
        print(f"OK: {len(files)} file sinh tự động khớp với registry")
        return 0

    for path in changed:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(files[path], encoding="utf-8", newline="\n")
        print(f"ghi    {path.relative_to(ROOT).as_posix()}")
    for path in stale:
        path.unlink()
        print(f"xóa    {path.relative_to(ROOT).as_posix()}")
    print(f"Xong: {len(files)} file, {len(changed)} thay đổi, {len(stale)} file thừa đã xóa")
    return 0


if __name__ == "__main__":
    sys.exit(main())
