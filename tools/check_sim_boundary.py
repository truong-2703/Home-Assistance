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
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
