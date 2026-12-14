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


def build():
    data = json.loads(read("living-room.json"))
    js = [
        "'use strict';\n/* " + read(VENDOR + "LICENSE-three.txt") + " */",
        bundle(VENDOR + "three.module.min.js", "THREE"),
        bundle(VENDOR + "BufferGeometryUtils.js", "GeometryUtils"),
        "const MODEL = " + json.dumps(data, ensure_ascii=False) + ";"
    ]
    js.extend(read(f"src/{file}.js") for file in
              ("icons", "textures", "interior", "room", "state", "app"))
    code = "\n".join(js)
    assert "</script" not in code.lower()
    page = read("src/page.html").replace("/* styles */", read("src/style.css"))
    page = page.replace("/* app */", "(() => {\n" + code + "\n})();")
    out = ROOT / "index.html"
    out.write_text(page, encoding="utf-8", newline="\n")
    print(f"Built {out.name} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
