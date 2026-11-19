"""Chạy toàn bộ kịch bản demo trên Home Assistant đang chạy và kiểm tra phản ứng của căn hộ.

Mỗi cảnh: bấm nút demo (gọi script), chờ trạng thái thiết bị khớp với mong đợi, rồi so danh sách
thông báo mới với danh sách mong đợi (thiếu hay thừa đều là lỗi). Cuối cùng chạy "Khôi phục từ đầu".

    python tools/test_scenes.py                 # HA ở http://localhost:8123, tài khoản truongha/truongha123
    HA_URL=... HA_USERNAME=... HA_PASSWORD=... python tools/test_scenes.py
    HA_TOKEN=<long-lived token> python tools/test_scenes.py

Chỉ dùng thư viện chuẩn của Python (có sẵn một websocket client tối giản ở dưới).
Sửa automation hoặc kịch bản demo thì sửa luôn phần SCENES cho khớp.
"""

import base64
import json
import os
import re
import socket
import struct
import sys
import time
import urllib.parse
import urllib.request

HA_URL = os.environ.get("HA_URL", "http://localhost:8123").rstrip("/")
USERNAME = os.environ.get("HA_USERNAME", "truongha")
PASSWORD = os.environ.get("HA_PASSWORD", "truongha123")
TIMEOUT = 20  # giây chờ tối đa để trạng thái khớp

# Mỗi cảnh: script cần gọi (hoặc action = (domain, service, entity_id)), trạng thái mong đợi, tiêu đề
# thông báo mong đợi (bỏ phần "HH:MM · "), settle = số giây chờ thêm sau khi trạng thái khớp (cho
# automation chạy xong trước cảnh sau). Trạng thái là chuỗi, hàm kiểm tra, hoặc dict
# {"state": ..., "<thuộc tính>": ...}.
SCENES = [
    {
        "name": "0 · Khôi phục từ đầu",
        "script": "demo_reset",
        "expect": {
            "input_datetime.scenario_time": "05:55:00",
            "input_boolean.scenario_clock_enabled": "on",
            "sensor.home_clock": "05:55",
            "input_select.home_mode": "night",
            "alarm_control_panel.apartment_security": "armed_night",
            "switch.apartment_siren": "off",
            "lock.front_door_lock": "locked",
            "light.apartment_lights": "off",
            "climate.master_bedroom_ac": {"state": "cool", "preset_mode": "sleep"},
        },
        "notify": [],
    },
    {
        "name": "1 · 6:00 → 6:30 Buổi sáng",
        "script": "demo_scene_1_morning",
        "expect": {
            "switch.bathroom_water_heater": "on",
            "alarm_control_panel.apartment_security": "disarmed",
            "input_select.home_mode": "home",
            "light.master_bedroom_ceiling_light": "on",
            "cover.apartment_curtains": "open",
            "climate.master_bedroom_ac": "off",
            "light.kitchen_light": "on",
            "switch.kitchen_kettle_plug": "on",
        },
        "notify": ["Chào buổi sáng nhà anh Minh!"],
    },
    {
        "name": "2 · 7:30 Cả nhà ra khỏi nhà",
        "script": "demo_scene_2_leave_home",
        "expect": {
            "input_select.home_mode": "away",
            "alarm_control_panel.apartment_security": "armed_away",
            "light.apartment_lights": "off",
            "cover.apartment_curtains": "closed",
            "lock.front_door_lock": "locked",
            "switch.bathroom_water_heater": "off",
            "switch.kitchen_kettle_plug": "on",
        },
        "notify": ["Còn thiết bị đang bật"],
    },
    {
        "name": "3a · 9:05 Chị Lan vào bằng mã tạm",
        "script": "demo_scene_3_housekeeper_arrives",
        "expect": {
            "alarm_control_panel.apartment_security": "disarmed",
            "lock.front_door_lock": "unlocked",
            "binary_sensor.front_door_contact": "off",
        },
        "notify": ["Chị Lan đã vào nhà"],
    },
    {
        "name": "3b · 11:00 Chị Lan ra về",
        "script": "demo_scene_3_housekeeper_leaves",
        "expect": {
            "lock.front_door_lock": "locked",
            "alarm_control_panel.apartment_security": "armed_away",
        },
        "notify": ["Chị Lan đã ra về"],
    },
    {
        "name": "3c · 12:30 Thử mã ngoài giờ",
        "script": "demo_scene_3_code_outside_hours",
        "expect": {
            "lock.front_door_lock": "locked",
            "alarm_control_panel.apartment_security": "armed_away",
        },
        "notify": ["Mã tạm bị từ chối"],
    },
    {
        "name": "3d · 14:00 Cửa chính bị mở",
        "script": "demo_scene_3_break_in",
        "expect": {
            "alarm_control_panel.apartment_security": "triggered",
            "switch.apartment_siren": "on",
            "light.living_room_main_light": "on",
            "light.hallway_light": "on",
        },
        "notify": ["CẢNH BÁO: cửa chính bị mở!"],
        "settle": 6,  # đèn còn nháy khoảng 4 giây
    },
    {
        "name": "4a · Có khói trong bếp (ngay sau 3d)",
        "script": "demo_scene_4_smoke",
        "expect": {
            "binary_sensor.kitchen_smoke": "on",
            "switch.apartment_siren": "on",
            "light.kitchen_light": "on",
            "light.master_bedroom_night_light": "on",
            "lock.front_door_lock": "unlocked",
            "climate.living_room_ac": "off",
        },
        "notify": ["KHẨN CẤP: phát hiện khói ở bếp!"],
    },
    {
        "name": "4c · Hết sự cố",
        "script": "demo_scene_4_all_clear",
        "expect": {"binary_sensor.kitchen_smoke": "off", "switch.apartment_siren": "off"},
        "notify": ["Đã hết sự cố"],
    },
    {
        "name": "4b · Rò rỉ gas",
        "script": "demo_scene_4_gas",
        "expect": {
            "binary_sensor.kitchen_gas": "on",
            "switch.apartment_siren": "on",
            "lock.front_door_lock": "unlocked",
            "light.apartment_lights": "off",  # cố ý không bật đèn khi có gas
            "input_select.home_mode": "away",
        },
        "notify": ["KHẨN CẤP: phát hiện rò rỉ gas ở bếp!"],
    },
    {
        "name": "4c · Hết sự cố",
        "script": "demo_scene_4_all_clear",
        "expect": {"binary_sensor.kitchen_gas": "off", "switch.apartment_siren": "off"},
        "notify": ["Đã hết sự cố"],
    },
    {
        "name": "5a · 18:00 Còn 2 km",
        "script": "demo_scene_5_almost_home",
        "expect": {
            "input_select.home_mode": "away",
            "alarm_control_panel.apartment_security": "armed_away",
            "lock.front_door_lock": "locked",
            "climate.living_room_ac": {"state": "cool", "temperature": 25},
        },
        "notify": ["Anh Minh sắp về tới nhà"],
    },
    {
        "name": "5b · 18:15 Mở cửa về nhà",
        "script": "demo_scene_5_arrive_home",
        "expect": {
            "alarm_control_panel.apartment_security": "disarmed",
            "input_select.home_mode": "home",
            "lock.front_door_lock": "unlocked",
            "light.hallway_light": "on",
            "light.living_room_main_light": "on",
            "binary_sensor.front_door_contact": "off",
        },
        "notify": ["Chào mừng về nhà!"],
    },
    {
        "name": "6a · 20:00 Xem phim",
        "script": "demo_scene_6_movie",
        "expect": {
            "light.living_room_main_light": "off",
            "light.living_room_accent_light": "on",
            "cover.living_room_curtain": "closed",
            "media_player.living_room_tv": "on",
        },
        "notify": [],
    },
    {
        "name": "6b · 22:30 Đi ngủ",
        "script": "demo_scene_6_bedtime",
        "expect": {
            "input_select.home_mode": "night",
            "alarm_control_panel.apartment_security": "armed_night",
            "light.apartment_lights": "off",
            "media_player.living_room_tv": "off",
            "climate.master_bedroom_ac": {"state": "cool", "preset_mode": "sleep"},
        },
        "notify": ["Cửa chính chưa khóa"],
    },
    {
        "name": "6c · 2:00 Dậy đi vệ sinh",
        "script": "demo_scene_6_night_walk",
        "expect": {"light.hallway_light": "on", "light.bathroom_light": "on"},
        "notify": [],
    },
    {
        "name": "6c · đèn tự tắt sau 20 giây không có chuyển động",
        "expect": {"light.hallway_light": "off", "light.bathroom_light": "off"},
        "timeout": 35,
        "notify": [],
    },
    # Người thuyết trình bấm lại cảnh 4 khi cả nhà đang ở nhà (chế độ ngủ, chủ nhà cách 0 km):
    # chỉ được có cảnh báo gas, không có "Đã bật chế độ đi vắng" hay "Chào mừng về nhà!".
    {
        "name": "4b · Rò rỉ gas, bấm ngoài thứ tự khi cả nhà đang ở nhà",
        "script": "demo_scene_4_gas",
        "expect": {
            "binary_sensor.kitchen_gas": "on",
            "switch.apartment_siren": "on",
            "lock.front_door_lock": "unlocked",
            "input_select.home_mode": "away",
        },
        "notify": ["KHẨN CẤP: phát hiện rò rỉ gas ở bếp!"],
    },
    {
        "name": "4c · Hết sự cố",
        "script": "demo_scene_4_all_clear",
        "expect": {"binary_sensor.kitchen_gas": "off", "switch.apartment_siren": "off"},
        "notify": ["Đã hết sự cố"],
    },
    # Lắp đặt thật: tắt giờ kịch bản thì đồng hồ căn hộ chạy theo giờ thật
    {
        "name": "Đồng hồ căn hộ theo giờ thật khi tắt giờ kịch bản",
        "action": ("input_boolean", "turn_off", "input_boolean.scenario_clock_enabled"),
        "expect": {"sensor.home_clock": lambda have: re.fullmatch(r"\d\d:\d\d", have or "") and have != "02:00"},
        "notify": [],
    },
]


# ---------------------------------------------------------------- HTTP + đăng nhập

def http_json(path, data=None, form=False):
    headers, body = {}, None
    if data is not None:
        if form:
            body = urllib.parse.urlencode(data).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        else:
            body = json.dumps(data).encode()
            headers["Content-Type"] = "application/json"
    req = urllib.request.Request(f"{HA_URL}{path}", data=body, headers=headers,
                                 method="POST" if body else "GET")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read())


def login():
    if os.environ.get("HA_TOKEN"):
        return os.environ["HA_TOKEN"]
    client_id = f"{HA_URL}/"
    flow = http_json("/auth/login_flow", {
        "client_id": client_id, "handler": ["homeassistant", None], "redirect_uri": client_id,
    })
    result = http_json(f"/auth/login_flow/{flow['flow_id']}", {
        "client_id": client_id, "username": USERNAME, "password": PASSWORD,
    })
    if result.get("type") != "create_entry":
        sys.exit(f"Đăng nhập thất bại với tài khoản {USERNAME}: {result.get('errors')}")
    return http_json("/auth/token", {
        "grant_type": "authorization_code", "code": result["result"], "client_id": client_id,
    }, form=True)["access_token"]


# ---------------------------------------------------------------- websocket tối giản

class WebSocket:
    def __init__(self, url):
        parts = urllib.parse.urlsplit(url)
        if parts.scheme != "http":
            sys.exit("test_scenes.py chỉ hỗ trợ http:// (Home Assistant trong mạng nội bộ).")
        self.sock = socket.create_connection((parts.hostname, parts.port or 80), timeout=120)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((
            f"GET /api/websocket HTTP/1.1\r\nHost: {parts.netloc}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        ).encode())
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = self.sock.recv(1)
            if not chunk:
                sys.exit("Home Assistant đóng kết nối websocket.")
            head += chunk
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            sys.exit(f"Không mở được websocket: {head.splitlines()[0].decode()}")

    def _read(self, n):
        buf = b""
        while len(buf) < n:
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise ConnectionError("Home Assistant đóng kết nối websocket.")
            buf += chunk
        return buf

    def _send_frame(self, opcode, payload):
        mask = os.urandom(4)
        n = len(payload)
        if n < 126:
            header = struct.pack("!BB", 0x80 | opcode, 0x80 | n)
        elif n < 65536:
            header = struct.pack("!BBH", 0x80 | opcode, 0x80 | 126, n)
        else:
            header = struct.pack("!BBQ", 0x80 | opcode, 0x80 | 127, n)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(header + mask + masked)

    def send(self, message):
        self._send_frame(0x1, json.dumps(message).encode())

    def recv(self):
        data = b""
        while True:
            b1, b2 = self._read(2)
            opcode, n = b1 & 0x0F, b2 & 0x7F
            if n == 126:
                n = struct.unpack("!H", self._read(2))[0]
            elif n == 127:
                n = struct.unpack("!Q", self._read(8))[0]
            payload = self._read(n)
            if opcode == 0x9:  # ping
                self._send_frame(0xA, payload)
                continue
            if opcode == 0x8:
                raise ConnectionError("Home Assistant đóng kết nối websocket.")
            data += payload
            if b1 & 0x80:
                return json.loads(data)


class HomeAssistant:
    def __init__(self, token):
        self.ws = WebSocket(HA_URL)
        self.next_id = 1
        if self.ws.recv().get("type") != "auth_required":
            sys.exit("Websocket không yêu cầu đăng nhập như mong đợi.")
        self.ws.send({"type": "auth", "access_token": token})
        if self.ws.recv().get("type") != "auth_ok":
            sys.exit("Token không hợp lệ.")

    def call(self, msg_type, **fields):
        msg_id = self.next_id
        self.next_id += 1
        self.ws.send({"id": msg_id, "type": msg_type, **fields})
        while True:
            reply = self.ws.recv()
            if reply.get("id") == msg_id:
                if not reply.get("success"):
                    raise RuntimeError(f"{msg_type} lỗi: {reply.get('error')}")
                return reply.get("result")

    def states(self):
        return {s["entity_id"]: s for s in self.call("get_states")}

    def notifications(self):
        return {n["notification_id"]: n["title"] or "" for n in self.call("persistent_notification/get")}

    def run_script(self, name):
        # Gọi script trực tiếp: lệnh chỉ trả về khi script chạy xong.
        self.call("call_service", domain="script", service=name)


# ---------------------------------------------------------------- kiểm tra

def mismatches(states, expect):
    problems = []
    for entity_id, want in expect.items():
        state = states.get(entity_id)
        if state is None:
            problems.append(f"{entity_id}: không tồn tại")
            continue
        want = want if isinstance(want, dict) else {"state": want}
        for key, value in want.items():
            have = state["state"] if key == "state" else state["attributes"].get(key)
            if callable(value):
                ok = bool(value(have))
                value = "<điều kiện>"
            elif isinstance(value, (int, float)) and isinstance(have, (int, float)):
                ok = abs(have - value) < 0.01
            else:
                ok = str(have) == str(value)
            if not ok:
                problems.append(f"{entity_id}{'' if key == 'state' else '.' + key}: {have!r}, mong đợi {value!r}")
    return problems


def strip_time(title):
    return title.split(" · ", 1)[1] if " · " in title else title


def run_scene(ha, scene):
    seen = ha.notifications()
    if scene.get("script"):
        ha.run_script(scene["script"])
    if scene.get("action"):
        domain, service, entity_id = scene["action"]
        ha.call("call_service", domain=domain, service=service, target={"entity_id": entity_id})
    deadline = time.time() + scene.get("timeout", TIMEOUT)
    while True:
        problems = mismatches(ha.states(), scene["expect"])
        if not problems or time.time() > deadline:
            break
        time.sleep(0.5)
    time.sleep(scene.get("settle", 2))
    titles = sorted(strip_time(t) for i, t in ha.notifications().items() if i not in seen)
    want = sorted(scene["notify"])
    if titles != want:
        missing = [t for t in want if t not in titles]
        extra = [t for t in titles if t not in want]
        if missing:
            problems.append(f"thiếu thông báo: {missing}")
        if extra:
            problems.append(f"thông báo thừa: {extra}")
    return problems


def wait_until_loaded(ha):
    # Vừa khởi động xong thì Home Assistant có thể chưa nạp hết package
    for _ in range(90):
        if "script.demo_reset" in ha.states():
            return
        time.sleep(2)
    sys.exit("Home Assistant chưa nạp script.demo_reset sau 3 phút.")


def main():
    ha = HomeAssistant(login())
    wait_until_loaded(ha)
    failed = 0
    try:
        for scene in SCENES:
            problems = run_scene(ha, scene)
            print(("✗ " if problems else "✓ ") + scene["name"], flush=True)
            for problem in problems:
                print(f"    {problem}")
            failed += bool(problems)
    finally:
        ha.run_script("demo_reset")
    if failed:
        sys.exit(f"\n{failed}/{len(SCENES)} cảnh sai.")
    print(f"\nOK: {len(SCENES)} cảnh đúng như kịch bản.")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    main()
