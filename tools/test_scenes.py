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
import socket
import struct
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter

HA_URL = os.environ.get("HA_URL", "http://localhost:8123").rstrip("/")
USERNAME = os.environ.get("HA_USERNAME", "truongha")
PASSWORD = os.environ.get("HA_PASSWORD", "truongha123")
TIMEOUT = 20  # giây chờ tối đa để trạng thái khớp

# Mỗi cảnh: script cần gọi hoặc actions gồm các bộ (domain, service, entity_id hoặc dữ liệu),
# trạng thái mong đợi (hold = số giây phải giữ liên tục sau khi khớp), tiêu đề
# thông báo mong đợi (bỏ phần "HH:MM · "), settle = số giây chờ thêm sau khi trạng thái khớp (cho
# automation chạy xong trước cảnh sau). Trạng thái là chuỗi, hàm kiểm tra, hoặc dict
# {"state": ..., "<thuộc tính>": ...}.
ALARM = "alarm_control_panel.apartment_security"
MAIN = "light.living_room_main_light"
HALL = "light.hallway_light"
BREAK_IN = "automation.truongha_break_in"
MODE = "input_select.home_mode"
NO_MORNING_ACTIONS = ("alarm_control_panel.", "input_select.", "light.", "cover.", "climate.")
OPEN_DOOR = ("input_boolean", "turn_on", "input_boolean.sim_front_door_contact")
CLOSE_DOOR = ("input_boolean", "turn_off", "input_boolean.sim_front_door_contact")
GAS = ("input_boolean", "turn_on", "input_boolean.sim_kitchen_gas")
GAS_OFF = ("input_boolean", "turn_off", "input_boolean.sim_kitchen_gas")
SMOKE = ("input_boolean", "turn_on", "input_boolean.sim_kitchen_smoke")
MOTION = ("input_boolean", "turn_on", "input_boolean.sim_hallway_motion")
STILL = ("input_boolean", "turn_off", "input_boolean.sim_hallway_motion")
AWAY = ("script", "demo_back_to_away", {})
SIX = ("script", "demo_set_time", {"at_time": "06:00"})
HEATER = "switch.bathroom_water_heater"
BATH = "light.bathroom_light"
SIREN = "switch.apartment_siren"
BED_AC = "climate.master_bedroom_ac"
PATH = "automation.truongha_night_path_light"
MORNING = ("script", "demo_set_time", {"at_time": "06:30"})
DOOR_ALERT = "CẢNH BÁO: cửa chính bị mở!"
GAS_ALERT = "KHẨN CẤP: phát hiện rò rỉ gas ở bếp!"
SMOKE_ALERT = "KHẨN CẤP: phát hiện khói ở bếp!"
ALERT_CALLS = ("homeassistant.turn_on", "lock.unlock", "script.truongha_notify")

NIGHT_GAS = {
    "actions": [GAS],
    "expect": {MODE: "night", "binary_sensor.kitchen_gas": "on", SIREN: "on",
               "light.apartment_lights": "off", BED_AC: "cool", "lock.front_door_lock": "unlocked"},
    "notify": [GAS_ALERT],
    "forbid": ("light.", "climate."),
}
NIGHT_SMOKE = {
    "actions": [SMOKE],
    "expect": {MODE: "night", "binary_sensor.kitchen_smoke": "on", SIREN: "on",
               MAIN: "on", HALL: "on", BATH: "on", BED_AC: "off", "lock.front_door_lock": "unlocked"},
    "notify": [SMOKE_ALERT],
}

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
        "actions": [("script", "demo_scene_3_break_in", {})],
        "expect": {
            BREAK_IN: {"current": 0},
            "alarm_control_panel.apartment_security": "triggered",
            "switch.apartment_siren": "on",
            "light.living_room_main_light": "on",
            "light.hallway_light": "on",
            "input_text.notification_message": lambda msg: "khi cả nhà đi vắng" in msg,
        },
        "notify": [DOOR_ALERT],
        "toggles": 6,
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
        "name": "Có khói khi đi vắng, mở cửa không báo đột nhập",
        "actions": [OPEN_DOOR],
        "expect": {"binary_sensor.kitchen_smoke": "on", "binary_sensor.front_door_contact": "on",
                   ALARM: "armed_away", "switch.apartment_siren": "on", MAIN: "on", HALL: "on"},
        "notify": [],
        "forbid": ("light.", "alarm_control_panel.alarm_trigger"),
        "hold": 2,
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
        "actions": [("input_boolean", "turn_off", "input_boolean.scenario_clock_enabled")],
        # Giờ Việt Nam như trong build.py, cho phép lệch một phút khi qua phút mới.
        "expect": {"input_boolean.scenario_clock_enabled": "off",
                   "sensor.home_clock": lambda have: have in {
                       time.strftime("%H:%M", time.gmtime(time.time() + 7 * 3600 + offset))
                       for offset in (-60, 0, 60)}},
        "notify": [],
    },
    {
        "name": "Đi ngủ khi cửa đã khóa",
        "script": "demo_reset",
        "actions": [("script", "mode_home", {}), ("script", "demo_scene_6_bedtime", {})],
        "expect": {ALARM: "armed_night", "lock.front_door_lock": "locked",
                   "input_select.home_mode": "night", "light.apartment_lights": "off"},
        "notify": ["Chúc cả nhà ngủ ngon"],
    },
    {
        "name": "Mở cửa ban đêm, nhận một thông báo khẩn",
        "actions": [("light", "turn_on", MAIN), OPEN_DOOR],
        "expect": {ALARM: "triggered", "switch.apartment_siren": "on", BREAK_IN: {"current": 1},
                   "input_text.notification_level": "critical",
                   "input_text.notification_message": lambda msg: "khi cả nhà đang ngủ" in msg,
                   "script.truongha_notify": "off"},
        "notify": [DOOR_ALERT],
        "settle": 0,
    },
    {
        "name": "Mở lại cửa lúc báo động không báo lần hai",
        "actions": [CLOSE_DOOR, OPEN_DOOR],
        "expect": {ALARM: "triggered", "binary_sensor.front_door_contact": "on", "switch.apartment_siren": "on"},
        "notify": [],
        "settle": 0,
    },
    {
        "name": "Tắt báo động giữa lúc nháy, hai đèn trở lại như cũ và giữ nguyên",
        "during_flash": True,
        "actions": [("alarm_control_panel", "alarm_disarm", ALARM)],
        "expect": {ALARM: "disarmed", "switch.apartment_siren": "off", MAIN: "on", HALL: "off",
                   BREAK_IN: {"current": 0}},
        "notify": [],
        "forbid": ("light.toggle",),
        "hold": 5,
    },
    {
        "name": "Mở cửa khi đã bật lại an ninh đêm",
        "actions": [CLOSE_DOOR, ("alarm_control_panel", "alarm_arm_night", ALARM), OPEN_DOOR],
        "expect": {ALARM: "triggered", "switch.apartment_siren": "on", BREAK_IN: {"current": 0},
                   MAIN: "on", HALL: "on"},
        "notify": [DOOR_ALERT],
    },
    {
        "name": "06:30 không tắt báo động đang kêu",
        "actions": [MORNING],
        "expect": {"sensor.home_clock": "06:30", ALARM: "triggered", "switch.apartment_siren": "on",
                   "input_select.home_mode": "night"},
        "notify": [],
        "forbid": NO_MORNING_ACTIONS,
        "hold": 2,
    },
    {
        "name": "Tắt báo động sau 06:30 không chạy bù lịch sáng",
        "actions": [("alarm_control_panel", "alarm_disarm", ALARM)],
        "expect": {ALARM: "disarmed", MODE: "night", "switch.apartment_siren": "off",
                   "cover.apartment_curtains": "closed", "climate.master_bedroom_ac": "cool"},
        "notify": [],
        "hold": 2,
    },
    {
        "name": "06:30 bỏ qua khi chỉ an ninh ở chế độ Đi vắng",
        "script": "demo_reset",
        "actions": [("alarm_control_panel", "alarm_arm_away", ALARM), MORNING],
        "expect": {"sensor.home_clock": "06:30", ALARM: "armed_away", MODE: "night",
                   "light.apartment_lights": "off", "cover.apartment_curtains": "closed"},
        "forbid": ("alarm_control_panel.alarm_disarm", "input_select.", "light.", "cover.", "climate."),
        "notify": [],
        "hold": 2,
    },
    {
        "name": "Chuẩn bị nhà đi vắng, an ninh đang tắt",
        "script": "demo_reset",
        "actions": [("script", "demo_back_to_away", {}), ("alarm_control_panel", "alarm_disarm", ALARM)],
        "expect": {ALARM: "disarmed", MODE: "away", "sensor.home_clock": "05:55"},
        "notify": [],
    },
    {
        "name": "06:30 không đổi chế độ nhà khi đi vắng",
        "actions": [MORNING],
        "expect": {"sensor.home_clock": "06:30", ALARM: "disarmed", MODE: "away",
                   "light.apartment_lights": "off", "cover.apartment_curtains": "closed"},
        "forbid": NO_MORNING_ACTIONS,
        "notify": [],
        "hold": 2,
    },
    {
        "name": "Có gas ban đêm, mở cửa thoát hiểm",
        "script": "demo_reset",
        "actions": [GAS, OPEN_DOOR],
        "expect": {"binary_sensor.kitchen_gas": "on", "binary_sensor.front_door_contact": "on",
                   ALARM: "armed_night", "switch.apartment_siren": "on", "light.apartment_lights": "off"},
        "notify": [GAS_ALERT],
        "forbid": ("light.", "alarm_control_panel.alarm_trigger"),
        "hold": 2,
    },
    {
        "name": "06:30 còn gas, chỉ tắt an ninh đêm và chuyển về Ở nhà",
        "actions": [MORNING],
        "expect": {"sensor.home_clock": "06:30", ALARM: "disarmed", MODE: "home", "switch.apartment_siren": "on",
                   "switch.bathroom_water_heater": "off", "switch.kitchen_kettle_plug": "off",
                   "light.apartment_lights": "off", "cover.apartment_curtains": "closed",
                   "climate.master_bedroom_ac": "cool", "climate.kids_room_ac": "cool"},
        "notify": [],
        "forbid": ("light.", "cover.", "climate.", "homeassistant.turn_on"),
        "hold": 2,
    },
    {
        "name": "Báo động cửa trước khi có gas",
        "script": "demo_reset",
        "actions": [("light", "turn_on", MAIN), OPEN_DOOR],
        "expect": {ALARM: "triggered", "input_boolean.notification_visible": "on",
                   "input_text.notification_level": "critical",
                   "script.truongha_notify": "off", BREAK_IN: {"current": 1}},
        "notify": [DOOR_ALERT],
        "settle": 0,
    },
    {
        "name": "Có gas giữa lúc nháy, giữ nguyên cả hai đèn",
        "during_flash": True,
        "actions": [GAS],
        "expect": {"binary_sensor.kitchen_gas": "on", ALARM: "triggered", BREAK_IN: {"current": 0},
                   "switch.apartment_siren": "on", MAIN: "off", HALL: "on"},
        "notify": [GAS_ALERT],
        "forbid": ("light.",),
        "hold": 5,
    },
    {
        "name": "Tắt báo động cửa khi còn gas, còi vẫn kêu và đèn giữ nguyên",
        "actions": [("alarm_control_panel", "alarm_disarm", ALARM)],
        "expect": {ALARM: "disarmed", "switch.apartment_siren": "on", MAIN: "off", HALL: "on"},
        "forbid": ("light.",),
        "notify": [],
        "hold": 2,
    },
    {
        "name": "Báo động cửa trước khi dọn cảnh demo",
        "script": "demo_reset",
        "actions": [("light", "turn_on", MAIN), OPEN_DOOR],
        "expect": {ALARM: "triggered", "input_boolean.notification_visible": "on",
                   "script.truongha_notify": "off", BREAK_IN: {"current": 1}},
        "notify": [DOOR_ALERT],
        "settle": 0,
    },
    {
        "name": "Dọn cảnh giữa lúc nháy, không bật lại đèn cũ",
        "during_flash": True,
        "actions": [("script", "demo_back_to_away", {})],
        "expect": {ALARM: "armed_away", "switch.apartment_siren": "off", MAIN: "off", HALL: "off",
                   BREAK_IN: {"state": "on", "current": 0}},
        "forbid": ("light.turn_on", "light.toggle"),
        "notify": [],
        "hold": 5,
    },
    {
        "name": "Ban đêm có gas, chuyển động không bật đèn",
        "setup": NIGHT_GAS,
        "actions": [MOTION],
        "expect": {HALL: "off", BATH: "off", PATH: {"current": 0}, "binary_sensor.kitchen_gas": "on",
                   "binary_sensor.hallway_motion": "on"},
        "notify": [],
        "forbid": ("light.",),
        "hold": 2,
    },
    {
        "name": "Có gas khi đang đi lại, hết chuyển động hơn 20 giây vẫn giữ đèn",
        "setup": {"actions": [MOTION], "expect": {HALL: "on", BATH: "on", PATH: {"current": 1}}, "notify": []},
        "actions": [GAS, STILL],
        "expect": {"binary_sensor.kitchen_gas": "on", "binary_sensor.hallway_motion": "off",
                   HALL: "on", BATH: "on", PATH: {"current": 0}},
        "notify": [GAS_ALERT],
        "forbid": ("light.",),
        "hold": 22,
    },
    {
        "name": "Hết gas lần đầu, còi tắt",
        "setup": NIGHT_GAS,
        "actions": [GAS_OFF],
        "expect": {"binary_sensor.kitchen_gas": "off", SIREN: "off", HALL: "off", BATH: "off"},
        "notify": ["Đã hết sự cố"],
    },
    {
        "name": "Hết gas, đèn lối đi hoạt động lại",
        "actions": [MOTION],
        "expect": {"binary_sensor.hallway_motion": "on", HALL: "on", BATH: "on", PATH: {"current": 1}},
        "notify": [],
    },
    {
        "name": "Hết chuyển động, bắt đầu chờ tắt đèn",
        "actions": [STILL],
        "expect": {"binary_sensor.hallway_motion": "off", HALL: "on", BATH: "on", PATH: {"current": 1}},
        "notify": [],
        "hold": 1,
    },
    {
        "name": "Báo gas lần hai hủy hẹn tắt đang đếm",
        "actions": [GAS],
        "expect": {"binary_sensor.kitchen_gas": "on", "binary_sensor.hallway_motion": "off",
                   SIREN: "on", HALL: "on", BATH: "on", PATH: {"current": 0}},
        "notify": [GAS_ALERT],
        "forbid": ("light.",),
        "timeout": 5,
        "hold": 2,
    },
    {
        "name": "Hết gas trước hạn, đèn không tự tắt theo hẹn cũ",
        "actions": [GAS_OFF],
        "expect": {"binary_sensor.kitchen_gas": "off", "binary_sensor.hallway_motion": "off",
                   SIREN: "off", HALL: "on", BATH: "on", PATH: {"current": 0}},
        "notify": ["Đã hết sự cố"],
        "forbid": ("light.",),
        "hold": 22,
    },
    {
        "name": "Có khói, chuyển động không điều khiển đèn thoát hiểm",
        "setup": NIGHT_SMOKE,
        "actions": [MOTION],
        "expect": {"binary_sensor.kitchen_smoke": "on", "binary_sensor.hallway_motion": "on",
                   HALL: "on", BATH: "on", PATH: {"current": 0}},
        "notify": [],
        "forbid": ("light.",),
        "hold": 1,
    },
    {
        "name": "Có khói, dừng hơn 20 giây không tắt đèn thoát hiểm",
        "actions": [STILL],
        "expect": {"binary_sensor.kitchen_smoke": "on", "binary_sensor.hallway_motion": "off",
                   HALL: "on", BATH: "on", PATH: {"current": 0}},
        "notify": [],
        "forbid": ("light.",),
        "hold": 22,
    },
    {
        "name": "Có gas rồi có khói, báo khẩn và giữ nguyên đèn, điều hòa",
        "setup": NIGHT_GAS,
        "actions": [SMOKE],
        "expect": {"binary_sensor.kitchen_smoke": "on", "binary_sensor.kitchen_gas": "on",
                   "light.apartment_lights": "off", BED_AC: "cool", "climate.kids_room_ac": "cool",
                   "climate.living_room_ac": "off", SIREN: "on", "lock.front_door_lock": "unlocked",
                   "input_text.notification_level": "critical",
                   "input_text.notification_title": lambda title: title.endswith(SMOKE_ALERT),
                   "input_text.notification_message": lambda msg: "Có gas nên giữ nguyên đèn và điều hòa" in msg},
        "notify": [SMOKE_ALERT],
        "require": ALERT_CALLS,
        "forbid": ("light.", "climate."),
        "hold": 2,
    },
    {
        "name": "Có khói rồi có gas, không đảo ngược lệnh trước đó",
        "setup": NIGHT_SMOKE,
        "actions": [GAS],
        "expect": {"binary_sensor.kitchen_smoke": "on", "binary_sensor.kitchen_gas": "on",
                   MAIN: "on", HALL: "on", BATH: "on", BED_AC: "off", "climate.kids_room_ac": "off",
                   "climate.living_room_ac": "off", SIREN: "on", "lock.front_door_lock": "unlocked",
                   "input_text.notification_level": "critical",
                   "input_text.notification_title": lambda title: title.endswith(GAS_ALERT)},
        "notify": [GAS_ALERT],
        "require": ALERT_CALLS,
        "forbid": ("light.", "climate."),
        "hold": 2,
    },
    {
        "name": "Đi vắng có gas, còn 2 km không bật trước điều hòa",
        "setup": {"actions": [AWAY, GAS], "notify": [GAS_ALERT],
                  "expect": {MODE: "away", "binary_sensor.kitchen_gas": "on", "climate.living_room_ac": "off",
                             "input_number.distance_to_home": lambda km: float(km) == 8}},
        "actions": [("input_number", "set_value", {"entity_id": "input_number.distance_to_home", "value": 2})],
        "expect": {MODE: "away", "climate.living_room_ac": "off", "input_number.distance_to_home": lambda km: float(km) == 2},
        "notify": [],
        "forbid": ("climate.", "script.truongha_notify"),
        "hold": 2,
    },
    {
        "name": "06:00 đi vắng, không bật bình nóng lạnh",
        "setup": {"actions": [AWAY], "expect": {MODE: "away", HEATER: "off", "sensor.home_clock": "05:55"}, "notify": []},
        "actions": [SIX],
        "expect": {MODE: "away", "sensor.home_clock": "06:00", HEATER: "off"},
        "notify": [],
        "forbid": ("homeassistant.turn_on", "switch.turn_on"),
        "hold": 2,
    },
    {
        "name": "06:00 ở nhà có gas, không bật bình nóng lạnh",
        # Tắt điều hòa qua AWAY trước khi về nhà để máy nén giả lập không phát switch.turn_on.
        "setup": {"actions": [AWAY, ("script", "mode_home", {}), GAS], "notify": [GAS_ALERT],
                  "expect": {MODE: "home", HEATER: "off", "binary_sensor.kitchen_gas": "on", "sensor.home_clock": "05:55"}},
        "actions": [SIX],
        "expect": {MODE: "home", "sensor.home_clock": "06:00", HEATER: "off", SIREN: "on"},
        "notify": [],
        "forbid": ("homeassistant.turn_on", "switch.turn_on"),
        "hold": 2,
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
        # Chỉ lưu tên lệnh. Trạng thái không đổi vẫn có thể có lệnh bật/tắt.
        self.services = []
        self.call("subscribe_events", event_type="call_service")

    def call(self, msg_type, **fields):
        msg_id = self.next_id
        self.next_id += 1
        self.ws.send({"id": msg_id, "type": msg_type, **fields})
        while True:
            reply = self.ws.recv()
            if reply.get("type") == "event":
                data = reply["event"]["data"]
                self.services.append(f"{data['domain']}.{data['service']}")
                continue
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
    if scene.get("during_flash"):
        # Đồng bộ ngay trước thao tác, tránh phụ thuộc vào nhịp 700 ms của cảnh trước.
        deadline = time.monotonic() + TIMEOUT
        while mismatches(ha.states(), {BREAK_IN: {"current": 1}, MAIN: "off", HALL: "on"}):
            if time.monotonic() >= deadline:
                return ["không thấy hai đèn đảo trạng thái khi automation đang chạy"]
            time.sleep(0.05)
    ha.services.clear()
    for domain, service, data in scene.get("actions", []):
        if isinstance(data, str):
            data = {"entity_id": data}
        ha.call("call_service", domain=domain, service=service, service_data=data)
    deadline = time.monotonic() + scene.get("timeout", TIMEOUT)
    while True:
        problems = mismatches(ha.states(), scene["expect"])
        if not problems or time.monotonic() > deadline:
            break
        time.sleep(0.1)
    if "hold" in scene:
        until = time.monotonic() + scene["hold"]
        while not problems and time.monotonic() < until:
            time.sleep(0.1)
            problems = mismatches(ha.states(), scene["expect"])
    else:
        time.sleep(scene.get("settle", 2))
    titles = Counter(strip_time(t) for i, t in ha.notifications().items() if i not in seen)
    if "toggles" in scene and ha.services.count("light.toggle") != scene["toggles"]:
        problems.append(f"số lần đảo đèn: {ha.services.count('light.toggle')}, mong đợi {scene['toggles']}")
    # Còi có thể đã kêu và cửa đã mở từ sự cố trước.
    for service in scene.get("require", ()):
        if service not in ha.services:
            problems.append(f"thiếu lệnh: {service}")
    for service in ha.services:
        if service.startswith(scene.get("forbid", ())):
            problems.append(f"lệnh không được phép: {service}")
    want = Counter(scene["notify"])
    if want - titles:
        problems.append(f"thiếu thông báo: {list((want - titles).elements())}")
    if titles - want:
        problems.append(f"thông báo thừa: {list((titles - want).elements())}")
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
            # Tách lệnh chuẩn bị (ví dụ bật còi) khỏi các lệnh bị cấm trong cảnh.
            if "setup" in scene:
                ha.run_script("demo_reset")
                problems = [f"chuẩn bị: {p}" for p in run_scene(ha, scene["setup"])]
                if not problems:
                    problems = run_scene(ha, scene)
            else:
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
