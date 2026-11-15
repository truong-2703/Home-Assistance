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
