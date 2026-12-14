"""Build the offline prototype from the local r170 ES modules."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENDOR = "../../../core/www/digital-twin/vendor/"  # the same Three.js build as the 3D twin


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def bundle(path, name):
    source = read(path).strip()
    source = source.replace("export function ", "function ")
    source = re.sub(r"^import\s*(\{[^}]*\})\s*from '\./three.module.min.js';",
                    r"const \1 = THREE;", source)
    exports = re.search(r"export\s*\{([^}]+)\};?$", source)
    if not exports:
        raise ValueError(f"Unexpected module format in {path}")
    names = []
    for item in exports[1].split(","):
        parts = item.strip().split(" as ")
        if parts[0]:
            names.append(f"{parts[-1]}:{parts[0]}")
    return (f"const {name} = (() => {{\n" + source[:exports.start()]
            + "\nreturn {" + ",".join(names) + "};\n})();")


def refresh():
    import yaml
    site = yaml.safe_load(read("../../../sites/demo/site.yaml"))
    energy = read("../../../core/dashboards/truongha/energy.yaml")
    data = {
        "name": site["site"]["name"],
        "owner": site["site"]["owner"],
        "tiers": json.loads(re.search(r"set tiers = (\[.*\])", energy)[1]),
        "base": site["settings"]["base_load_watts"],
        "areas": {key: {"name": area["name"], **area["twin"]}
                  for key, area in site["areas"].items() if "twin" in area},
        "features": {k: site["features"][k] for k in (
            "movie", "leave_home", "bedtime", "security", "night_path", "water_heater",
            "morning", "precool", "arrive_home", "temp_code", "safety")},
        "devices": {d["id"]: {k: d[k] for k in (
            "name", "watts", "fan_watts", "temperature_sensor", "target_temp",
            "initial", "sim_initial", "twin") if k in d} for d in site["devices"]}
    }
    data["features"]["security"].pop("camera_image", None)
    (ROOT / "demo.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n",
                                   encoding="utf-8", newline="\n")


def plan_builders():
    """Reuse the local demo's furniture without its renderer or ground plane."""
    source = read(VENDOR + "../twin-build.js")
    return ("const furniture = (() => {\n"
            + source[source.index("const DEG"):source.index("const shade")]
            + source[source.index("function mesh("):source.index("const WALL_MATS")]
            + "return {BUILDERS, MAT};})();")


def build():
    data = json.loads(read("demo.json"))
    plan = read(VENDOR + "../twin-plan.js").replace("export const ", "const ")
    js = [
        "'use strict';\n/* " + read(VENDOR + "LICENSE-three.txt") + " */",
        bundle(VENDOR + "three.module.min.js", "THREE"),
        bundle(VENDOR + "BufferGeometryUtils.js", "GeometryUtils"),
        plan, plan_builders(),
        "const MODEL = " + json.dumps(data, ensure_ascii=False) + ";"
    ]
    js.extend(read(f"src/{file}.js") for file in
              ("icons", "state", "textures", "builders", "renderer",
               "living", "master", "kitchen", "kids", "bathroom", "hallway",
               "rental", "overview", "controls", "energy", "schedule", "me", "pages", "app"))
    code = "\n".join(js)
    assert "</script" not in code.lower()
    css = "\n".join(read(f"src/{file}.css") for file in ("style", "home", "pages"))
    page = read("src/page.html").replace("/* styles */", css)
    page = page.replace("/* app */", "(() => {\n" + code + "\n})();")
    out = ROOT / "index.html"
    out.write_text(page, encoding="utf-8", newline="\n")
    print(f"Built {out.name} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    import sys
    if "--refresh" in sys.argv:
        refresh()
    build()
