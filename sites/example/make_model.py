"""Dựng model.glb mẫu cho nhà example (chỉ để thử tính năng import mô hình; nhà thật xuất từ Blender, SketchUp,
Sweet Home 3D...). Đơn vị mét, trục y hướng lên, cùng hệ tọa độ x, z với areas/devices trong site.yaml.

    python sites/example/make_model.py      ghi sites/example/model.glb

Chỉ dùng thư viện chuẩn của Python.
"""
import json
import pathlib
import struct

OUT = pathlib.Path(__file__).with_name("model.glb")
WALL_H = 1.2   # tường thấp kiểu nhà búp bê để nhìn được vào trong
T = 0.15       # bề dày tường

MATERIALS = {
    "floor_living": (0.82, 0.68, 0.50),
    "floor_bed": (0.90, 0.80, 0.64),
    "wall": (0.93, 0.91, 0.87),
    "wall_top": (0.25, 0.29, 0.28),
    "sofa": (0.30, 0.42, 0.55),
    "wood": (0.55, 0.40, 0.27),
    "bedding": (0.95, 0.95, 0.97),
}

# (vật liệu, x1, y1, z1, x2, y2, z2)
BOXES = [
    ("floor_living", -4, -0.1, -3, 0.5, 0, 3),
    ("floor_bed", 0.5, -0.1, -3, 4, 0, 3),
    # tường bao
    ("wall", -4 - T, 0, -3 - T, 4 + T, WALL_H, -3),
    ("wall", -4 - T, 0, 3, -2.3, WALL_H, 3 + T),          # tường nam, chừa cửa chính -2.3..-1.3
    ("wall", -1.3, 0, 3, 4 + T, WALL_H, 3 + T),
    ("wall", -4 - T, 0, -3, -4, WALL_H, 3),
    ("wall", 4, 0, -3, 4 + T, WALL_H, 3),
    # tường ngăn, chừa cửa phòng ngủ z 0.4..1.3
    ("wall", 0.5 - T / 2, 0, -3, 0.5 + T / 2, WALL_H, 0.4),
    ("wall", 0.5 - T / 2, 0, 1.3, 0.5 + T / 2, WALL_H, 3),
    # nội thất
    ("sofa", -3.6, 0, -2.6, -1.4, 0.45, -1.8),
    ("sofa", -3.6, 0.45, -2.6, -1.4, 0.8, -2.35),
    ("wood", -3.0, 0, -0.9, -2.0, 0.42, -0.3),            # bàn trà
    ("wood", 1.6, 0, -2.9, 3.6, 0.3, -0.7),               # giường
    ("bedding", 1.7, 0.3, -2.8, 3.5, 0.45, -0.8),
    ("wood", 3.6, 0, -2.9, 3.95, 0.55, -2.4),             # tủ đầu giường
]


def box(x1, y1, z1, x2, y2, z2):
    faces = [  # (pháp tuyến, 4 đỉnh theo chiều ngược kim đồng hồ khi nhìn từ ngoài)
        ((1, 0, 0), [(x2, y1, z2), (x2, y1, z1), (x2, y2, z1), (x2, y2, z2)]),
        ((-1, 0, 0), [(x1, y1, z1), (x1, y1, z2), (x1, y2, z2), (x1, y2, z1)]),
        ((0, 1, 0), [(x1, y2, z2), (x2, y2, z2), (x2, y2, z1), (x1, y2, z1)]),
        ((0, -1, 0), [(x1, y1, z1), (x2, y1, z1), (x2, y1, z2), (x1, y1, z2)]),
        ((0, 0, 1), [(x1, y1, z2), (x2, y1, z2), (x2, y2, z2), (x1, y2, z2)]),
        ((0, 0, -1), [(x2, y1, z1), (x1, y1, z1), (x1, y2, z1), (x2, y2, z1)]),
    ]
    positions, normals, indices = [], [], []
    for normal, quad in faces:
        base = len(positions)
        positions += quad
        normals += [normal] * 4
        indices += [base, base + 1, base + 2, base, base + 2, base + 3]
    return positions, normals, indices


def main():
    groups = {}
    for name, *coords in BOXES:
        groups.setdefault(name, []).append(box(*coords))
        if name == "wall":  # viền tối trên đỉnh tường cho rõ nét như mô hình kiến trúc
            x1, _, z1, x2, y2, z2 = coords
            groups.setdefault("wall_top", []).append(box(x1, y2, z1, x2, y2 + 0.02, z2))

    blob = bytearray()
    views, accessors, primitives = [], [], []
    names = list(MATERIALS)

    def add(data, fmt, count, kind, target, minmax=None):
        while len(blob) % 4:
            blob.append(0)
        offset = len(blob)
        blob.extend(struct.pack(f"<{len(data)}{fmt}", *data))
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(blob) - offset, "target": target})
        acc = {"bufferView": len(views) - 1, "componentType": 5126 if fmt == "f" else 5125,
               "count": count, "type": kind}
        if minmax:
            acc["min"], acc["max"] = minmax
        accessors.append(acc)
        return len(accessors) - 1

    for name, boxes in groups.items():
        positions, normals, indices = [], [], []
        for p, n, i in boxes:
            base = len(positions)
            positions += p
            normals += n
            indices += [base + k for k in i]
        flat = [c for v in positions for c in v]
        lo = [min(v[k] for v in positions) for k in range(3)]
        hi = [max(v[k] for v in positions) for k in range(3)]
        pos = add(flat, "f", len(positions), "VEC3", 34962, (lo, hi))
        nor = add([c for v in normals for c in v], "f", len(normals), "VEC3", 34962)
        idx = add(indices, "I", len(indices), "SCALAR", 34963)
        primitives.append({"attributes": {"POSITION": pos, "NORMAL": nor}, "indices": idx,
                           "material": names.index(name)})

    gltf = {
        "asset": {"version": "2.0", "generator": "TruongHA sites/example/make_model.py"},
        "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "Nhà mẫu"}],
        "meshes": [{"primitives": primitives}],
        "materials": [{"name": n, "pbrMetallicRoughness": {"baseColorFactor": [*c, 1], "metallicFactor": 0,
                                                            "roughnessFactor": 0.85}} for n, c in MATERIALS.items()],
        "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": accessors,
    }
    text = json.dumps(gltf, ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    blob.extend(b"\0" * (-len(blob) % 4))
    body = struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    OUT.write_bytes(struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body)
    print(f"ghi {OUT} ({OUT.stat().st_size} byte)")


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    main()
