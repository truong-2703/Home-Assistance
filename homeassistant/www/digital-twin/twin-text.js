// Căn hộ 3D · chữ hiển thị: dịch trạng thái sang tiếng Việt và chọn lệnh/nhãn nút theo loại thiết bị.

const STATE_VI = {
  light: { on: 'Đang bật', off: 'Đang tắt' },
  cover: { open: 'Đang mở', closed: 'Đã đóng', opening: 'Đang mở…', closing: 'Đang đóng…' },
  lock: { locked: 'Đã khóa', unlocked: 'Đã mở khóa', locking: 'Đang khóa…', unlocking: 'Đang mở khóa…', jammed: 'Bị kẹt', open: 'Đang mở' },
  climate: { off: 'Tắt', cool: 'Làm lạnh', heat: 'Sưởi', auto: 'Tự động', dry: 'Hút ẩm', fan_only: 'Quạt', heat_cool: 'Sưởi/làm lạnh' },
  binary_sensor: { off: 'Bình thường', on: 'PHÁT HIỆN' },
  alarm_control_panel: {
    disarmed: 'Tắt', armed_away: 'Đi vắng', armed_night: 'Ban đêm', armed_home: 'Ở nhà',
    triggered: 'ĐANG BÁO ĐỘNG', arming: 'Đang bật…', pending: 'Đang chờ…',
  },
  input_select: { home: 'Ở nhà', away: 'Đi vắng', night: 'Ban đêm' },
};
const COMMON_VI = { unavailable: 'Không khả dụng', unknown: 'Không rõ' };

export const domainOf = (id) => id.split('.')[0];

export function stateText(id, s) {
  if (!s) return '—';
  if (COMMON_VI[s.state]) return COMMON_VI[s.state];
  const domain = domainOf(id);
  if (domain === 'input_datetime') return s.state.slice(0, 5);
  const label = STATE_VI[domain]?.[s.state];
  if (domain === 'climate' && s.state !== 'off' && s.attributes?.temperature != null) {
    return `${label || s.state} · ${s.attributes.temperature}°C`;
  }
  if (label) return label;
  const num = Number(s.state);
  if (s.state !== '' && Number.isFinite(num)) {
    const unit = s.attributes?.unit_of_measurement;
    return num.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + (unit ? ` ${unit}` : '');
  }
  return s.state;
}

export function isAlert(id, s) {
  const domain = domainOf(id);
  return (domain === 'binary_sensor' && s?.state === 'on')
    || (domain === 'alarm_control_panel' && s?.state === 'triggered');
}

export function serviceFor(id, state) {
  switch (domainOf(id)) {
    case 'light': return state === 'on' ? 'turn_off' : 'turn_on';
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
    default: return state === 'on' ? 'Tắt' : 'Bật';
  }
}
