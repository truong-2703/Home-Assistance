// Căn hộ 3D · chữ hiển thị: dịch trạng thái sang tiếng Việt, chọn icon, lệnh và nhãn nút theo loại thiết bị.

const STATE_VI = {
  light: { on: 'Đang bật', off: 'Đang tắt' },
  switch: { on: 'Đang bật', off: 'Đang tắt' },
  media_player: { on: 'Đang bật', off: 'Đang tắt', playing: 'Đang phát', paused: 'Tạm dừng', idle: 'Chờ' },
  cover: { open: 'Đang mở', closed: 'Đã đóng', opening: 'Đang mở…', closing: 'Đang đóng…' },
  lock: { locked: 'Đã khóa', unlocked: 'Đã mở khóa', locking: 'Đang khóa…', unlocking: 'Đang mở khóa…', jammed: 'Bị kẹt', open: 'Đang mở' },
  climate: { off: 'Tắt', cool: 'Làm lạnh', heat: 'Sưởi', auto: 'Tự động', dry: 'Hút ẩm', fan_only: 'Quạt', heat_cool: 'Sưởi/làm lạnh' },
  alarm_control_panel: {
    disarmed: 'Tắt', armed_away: 'Đi vắng', armed_night: 'Ban đêm', armed_home: 'Ở nhà',
    triggered: 'ĐANG BÁO ĐỘNG', arming: 'Đang bật…', pending: 'Đang chờ…',
  },
  input_select: { home: 'Ở nhà', away: 'Đi vắng', night: 'Ban đêm' },
};
const BINARY_VI = {
  door: { on: 'Đang mở', off: 'Đã đóng' },
  motion: { on: 'Có chuyển động', off: 'Không có ai' },
  smoke: { on: 'PHÁT HIỆN KHÓI', off: 'Bình thường' },
  gas: { on: 'RÒ RỈ GAS', off: 'Bình thường' },
};
const COMMON_VI = { unavailable: 'Không khả dụng', unknown: 'Không rõ' };

const ICONS = {
  light: 'mdi:lightbulb',
  switch: 'mdi:power-socket-eu',
  media_player: 'mdi:television',
  cover: 'mdi:curtains',
  lock: 'mdi:lock',
  climate: 'mdi:air-conditioner',
  sensor: 'mdi:gauge',
  binary_sensor: 'mdi:checkbox-blank-circle-outline',
};
const CLASS_ICONS = {
  temperature: 'mdi:thermometer',
  humidity: 'mdi:water-percent',
  smoke: 'mdi:smoke-detector-variant',
  gas: 'mdi:gas-cylinder',
  motion: 'mdi:motion-sensor',
  door: 'mdi:door',
};

export const domainOf = (id) => id.split('.')[0];

export function stateText(id, s, cls) {
  if (!s) return '—';
  if (COMMON_VI[s.state]) return COMMON_VI[s.state];
  const domain = domainOf(id);
  if (domain === 'input_datetime') return s.state.slice(0, 5);
  if (domain === 'binary_sensor') return BINARY_VI[cls]?.[s.state] || (s.state === 'on' ? 'Phát hiện' : 'Bình thường');
  const label = STATE_VI[domain]?.[s.state];
  if (domain === 'climate' && s.state !== 'off') {
    const action = s.attributes?.hvac_action === 'cooling' ? 'Đang làm lạnh' : label || s.state;
    return s.attributes?.temperature != null ? `${action} · đặt ${s.attributes.temperature}°C` : action;
  }
  if (label) return label;
  const num = Number(s.state);
  if (s.state !== '' && Number.isFinite(num)) {
    const unit = s.attributes?.unit_of_measurement;
    return num.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + (unit ? ` ${unit}` : '');
  }
  return s.state;
}

// Trạng thái cần chú ý (tô đỏ)
export function isAlert(id, s, cls) {
  const domain = domainOf(id);
  return (domain === 'binary_sensor' && ['smoke', 'gas'].includes(cls) && s?.state === 'on')
    || (domain === 'alarm_control_panel' && s?.state === 'triggered')
    || (domain === 'lock' && s?.state === 'jammed');
}

// Thiết bị "đang hoạt động" (icon sáng màu)
export function isActive(id, s) {
  const state = s?.state;
  switch (domainOf(id)) {
    case 'cover': return state === 'open' || state === 'opening';
    case 'lock': return state === 'unlocked' || state === 'open';
    case 'climate': return !!state && !['off', 'unavailable', 'unknown'].includes(state);
    case 'media_player': return ['on', 'playing', 'paused', 'idle'].includes(state);
    case 'sensor': return false;
    default: return state === 'on';
  }
}

export function iconFor(dev, s) {
  const domain = domainOf(dev.id);
  const state = s?.state;
  if (domain === 'lock') return state === 'locked' ? 'mdi:lock' : 'mdi:lock-open-variant';
  if (domain === 'cover') return state === 'open' || state === 'opening' ? 'mdi:curtains' : 'mdi:curtains-closed';
  if (domain === 'binary_sensor' && dev.cls === 'door') return state === 'on' ? 'mdi:door-open' : 'mdi:door-closed';
  return dev.icon || CLASS_ICONS[dev.cls] || ICONS[domain] || 'mdi:help-circle-outline';
}

const CONTROLLABLE = new Set(['light', 'switch', 'media_player', 'cover', 'lock', 'climate']);
export const isControllable = (dev) => CONTROLLABLE.has(domainOf(dev.id)) && !dev.readonly;

export function serviceFor(id, state) {
  switch (domainOf(id)) {
    case 'light':
    case 'switch': return state === 'on' ? 'turn_off' : 'turn_on';
    case 'media_player': return state === 'off' || !state ? 'turn_on' : 'turn_off';
    case 'cover': return state === 'open' ? 'close_cover' : 'open_cover';
    case 'lock': return state === 'locked' ? 'unlock' : 'lock';
    case 'climate': return state === 'off' ? 'turn_on' : 'turn_off';
    default: return null;
  }
}

export function buttonText(id, state) {
  switch (domainOf(id)) {
    case 'cover': return state === 'open' ? 'Đóng' : 'Mở';
    case 'lock': return state === 'locked' ? 'Mở khóa' : 'Khóa';
    case 'climate': return state === 'off' ? 'Bật' : 'Tắt';
    case 'media_player': return state === 'off' || !state ? 'Bật' : 'Tắt';
    default: return state === 'on' ? 'Tắt' : 'Bật';
  }
}

// Buổi trong ngày theo giờ kịch bản
export function dayPhase(hour) {
  if (hour < 5) return 'Ban đêm';
  if (hour < 7) return 'Bình minh';
  if (hour < 17) return 'Ban ngày';
  if (hour < 19) return 'Hoàng hôn';
  return 'Ban đêm';
}
