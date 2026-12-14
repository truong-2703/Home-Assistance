// TruongHA · Digital Twin 3D — custom panel của Home Assistant (panel_custom sinh bởi tools/build.py).
// Home Assistant truyền sẵn `hass` (trạng thái + phiên đăng nhập, không cần token) và `panel.config`:
// khu vực và thiết bị sinh từ hồ sơ nhà sites/<nhà>/site.yaml (packages/core/generated/digital_twin_panel.yaml).
//
// Các module con được nạp với cùng tham số ?v= của file này. ?v= là mã băm các file JS, do
// tools/build.py tính: sửa JS xong build lại là trình duyệt tải lại toàn bộ.
const version = new URL(import.meta.url).search;
const [{ STYLE }, text, { buildScene }] = await Promise.all([
  import(`./twin-style.js${version}`),
  import(`./twin-text.js${version}`),
  import(`./twin-scene.js${version}`),
]);
const { domainOf, stateText, isAlert, isActive, iconFor, isControllable, serviceFor, buttonText, dayPhase } = text;

// Tình trạng chung của căn hộ: entity cấp căn hộ, không thuộc thiết bị nào trong registry
const OVERVIEW = [
  { id: 'sensor.home_clock', name: 'Giờ', icon: 'mdi:clock-outline' },
  { id: 'input_select.home_mode', name: 'Chế độ nhà', icon: 'mdi:home-account' },
  { id: 'alarm_control_panel.apartment_security', name: 'An ninh', icon: 'mdi:shield-home' },
  { id: 'sensor.apartment_power', name: 'Công suất', icon: 'mdi:flash' },
];
const CLOCK_ID = 'sensor.home_clock';
const ALARM_ID = 'alarm_control_panel.apartment_security';
const UNLOCK_CONFIRM_MS = 4000;

const el = (tag, className, textContent) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent != null) node.textContent = textContent;
  return node;
};
const icon = (name) => {
  const node = document.createElement('ha-icon');
  node.setAttribute('icon', name);
  return node;
};
const fmt = (n, digits = 1) => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: digits });

class TruongHADigitalTwin extends HTMLElement {
  constructor() {
    super();
    this._hass = null;
    this._config = null;
    this._built = false;
    this._scene = null;
    this._seen = new Map();
    this._rows = new Map();
    this._pending = new Set();
    this._confirmUntil = 0;
    // File này đăng ký phần tử sau khi nạp xong module con, nên Home Assistant có thể đã gán
    // hass/panel/narrow lên phần tử trước đó. Gán lại để các giá trị ấy đi qua setter.
    for (const prop of ['panel', 'narrow', 'hass']) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const value = this[prop];
        delete this[prop];
        this[prop] = value;
      }
    }
  }

  set hass(hass) {
    this._hass = hass;
    this._build();
    if (this._menu) this._menu.hass = hass;
    this._update();
  }

  set narrow(narrow) {
    this._narrow = narrow;
    if (this._menu) this._menu.narrow = narrow;
  }

  set panel(panel) {
    this._config = panel?.config || null;
    this._build();
    this._update();
  }

  connectedCallback() {
    this._scene?.start();
  }

  disconnectedCallback() {
    this._scene?.stop();
  }

  // ---------------------------------------------------------------- dựng giao diện

  _build() {
    if (this._built || !this._hass || !this._config) return;
    this._built = true;
    const { areas = [], devices = [] } = this._config;
    this._devices = new Map(devices.map((d) => [d.id, d]));
    this._areaNames = new Map(areas.map((a) => [a.id, a.name]));

    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>
      <header>
        <ha-menu-button></ha-menu-button>
        <div class="title"><h1>TruongHA · Căn hộ 3D</h1><small id="subtitle"></small></div>
        <span id="status"></span>
      </header>
      <div class="layout">
        <main id="scene">
          <div class="hud top">
            <div id="clock"><b id="time">--:--</b><span id="phase"></span></div>
            <div id="alert" hidden></div>
          </div>
          <div id="tip" hidden></div>
          <div id="pick" hidden>
            <b>Chạm vào sàn hoặc tường của mô hình</b>
            <code id="pick-out">twin: {x: …, z: …}</code>
            <div><button id="pick-copy" disabled>Chép</button><small>dán vào thiết bị trong hồ sơ nhà (site.yaml)</small></div>
          </div>
          <div class="hud bottom">
            <span id="hint">Kéo để xoay · Cuộn để phóng to · Chạm thiết bị để bật/tắt · Chạm sàn để vào phòng</span>
            <div class="actions">
              <button id="pickmode" class="ghost" hidden><ha-icon icon="mdi:crosshairs-gps"></ha-icon><span>Lấy tọa độ</span></button>
              <button id="home" class="ghost"><ha-icon icon="mdi:home-outline"></ha-icon><span>Toàn cảnh</span></button>
              <button id="spin" class="ghost on"><ha-icon icon="mdi:rotate-3d-variant"></ha-icon><span>Tự xoay</span></button>
            </div>
          </div>
        </main>
        <aside>
          <p id="notice"></p>
          <section class="overview"><h2>Tình trạng căn hộ</h2><div id="overview" class="tiles"></div></section>
          <div id="rooms"></div>
        </aside>
      </div>`;
    this._menu = root.querySelector('ha-menu-button');
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    const $ = (id) => root.getElementById(id);
    Object.assign(this, {
      _status: $('status'), _notice: $('notice'), _time: $('time'), _phase: $('phase'),
      _alert: $('alert'), _tip: $('tip'), _mount: $('scene'),
    });

    // Tình trạng căn hộ: ô nhỏ có icon
    for (const item of OVERVIEW) {
      const tile = el('div', 'tile');
      const value = el('b', 'state');
      tile.append(icon(item.icon), el('span', 'label', item.name), value);
      $('overview').append(tile);
      this._rows.set(item.id, { state: value, row: tile, dev: item, name: item.name });
    }

    // Thiết bị nhóm theo khu vực
    this._roomSummaries = new Map();
    for (const area of areas) {
      const list = devices.filter((d) => d.area === area.id);
      if (!list.length) continue;
      const section = el('section', 'room');
      const head = el('button', 'room-head');
      const summary = el('span', 'summary');
      head.append(el('h2', null, area.name), summary);
      if (area.rects) head.addEventListener('click', () => this._scene?.focusArea(area.id));
      else head.disabled = true;
      section.append(head);
      this._roomSummaries.set(area.id, summary);
      for (const dev of list) section.append(this._deviceRow(dev));
      $('rooms').append(section);
    }

    const cfg = this._config;
    $('subtitle').textContent = [cfg.title, cfg.model ? 'Mô hình 3D của nhà' : cfg.plan === 'demo' ? 'Mặt bằng minh họa' : 'Sơ đồ sàn']
      .filter(Boolean).join(' · ');

    this._scene = buildScene(this._mount, this._config, {
      onPick: (id) => this._pick(id),
      onHover: (id, x, y) => this._hover(id, x, y),
      onFocus: (areaId) => $('home').classList.toggle('on', !areaId),
      onPoint: (p) => this._point(p),
      onModel: ({ ok, error }) => { if (!ok) this._showNotice('error', `Không tải được mô hình 3D: ${error}`); },
    });

    // Lấy tọa độ (chỉ quản trị viên, dùng khi lắp đặt): chạm mô hình -> đoạn twin: để dán vào hồ sơ nhà
    this._pickBox = $('pick');
    this._pickOut = $('pick-out');
    this._pickCopy = $('pick-copy');
    const pickBtn = $('pickmode');
    // Căn demo (gặp khách) không cần nút này
    pickBtn.hidden = !this._hass?.user?.is_admin || cfg.plan === 'demo';
    pickBtn.addEventListener('click', () => {
      const on = !pickBtn.classList.contains('on');
      pickBtn.classList.toggle('on', on);
      this._pickBox.hidden = !on;
      this._tip.hidden = true;
      this._scene.setPickMode(on);
    });
    this._pickCopy.addEventListener('click', async () => {
      const textValue = this._pickOut.textContent;
      try {
        await navigator.clipboard.writeText(textValue);
        this._pickCopy.textContent = 'Đã chép';
      } catch {
        // http:// ngoài localhost không có clipboard: bôi đen để người dùng tự chép
        const range = document.createRange();
        range.selectNodeContents(this._pickOut);
        const sel = this.shadowRoot.getSelection?.() || window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        this._pickCopy.textContent = 'Ctrl+C để chép';
      }
    });
    $('home').classList.add('on');
    $('home').addEventListener('click', () => this._scene.focusArea(null));
    $('spin').addEventListener('click', (e) => {
      const on = !e.currentTarget.classList.contains('on');
      e.currentTarget.classList.toggle('on', on);
      this._scene.setAutoRotate(on);
    });
    if (this.isConnected) this._scene.start();
  }

  _point({ x, z, wall }) {
    const r = (v) => Math.round(v * 20) / 20;  // làm tròn 5 cm
    this._pickOut.textContent = wall
      ? `twin: {wall: ${wall}, x: ${r(x)}, z: ${r(z)}}`
      : `twin: {x: ${r(x)}, z: ${r(z)}}`;
    this._pickCopy.disabled = false;
    this._pickCopy.textContent = 'Chép';
  }

  _deviceRow(dev) {
    const row = el('div', 'item');
    const ico = el('span', 'ico');
    ico.append(icon(iconFor(dev)));
    const label = el('div', 'text');
    const state = el('span', 'state');
    label.append(el('span', 'name', dev.name), state);
    row.append(ico, label);
    let btn = null;
    if (isControllable(dev)) {
      btn = el('button');
      btn.addEventListener('click', () => this._act(dev.id));
      row.append(btn);
    }
    if (dev.x != null) {
      row.classList.add('linked');
      row.addEventListener('mouseenter', () => this._scene?.highlight(dev.id));
      row.addEventListener('mouseleave', () => this._scene?.highlight(null));
    }
    this._rows.set(dev.id, { state, btn, row, ico, dev, name: dev.name });
    return row;
  }

  // ---------------------------------------------------------------- cập nhật trạng thái

  _update() {
    const hass = this._hass;
    if (!hass || !this._built) return;
    const online = hass.connected !== false;
    const statusKey = online ? 'on' : 'off';
    if (this._statusKey !== statusKey) {
      this._statusKey = statusKey;
      this._seen.clear();
      this._status.innerHTML = `<span class="dot ${online ? 'online' : ''}"></span>${online ? 'Đã kết nối' : 'Mất kết nối'}`;
    }
    let changed = false;
    for (const [id, row] of this._rows) {
      const s = hass.states[id];
      // Chỉ vẽ lại khi trạng thái của entity đó thay đổi (khóa cửa vẽ lại luôn vì có đếm giờ xác nhận)
      if (this._seen.get(id) === s && domainOf(id) !== 'lock') continue;
      this._seen.set(id, s);
      changed = true;
      const cls = row.dev.cls;
      row.state.textContent = stateText(id, s, cls);
      row.state.classList.toggle('alert', isAlert(id, s, cls));
      row.row.classList.toggle('active', isActive(id, s));
      row.row.classList.toggle('alert', isAlert(id, s, cls));
      if (row.ico) row.ico.firstChild.setAttribute('icon', iconFor(row.dev, s));
      if (row.btn) {
        const usable = online && s && !['unavailable', 'unknown'].includes(s.state);
        const confirming = domainOf(id) === 'lock' && Date.now() < this._confirmUntil;
        row.btn.textContent = confirming ? 'Bấm lần nữa' : buttonText(id, s?.state);
        row.btn.classList.toggle('confirm', confirming);
        row.btn.disabled = !usable || this._pending.has(id);
      }
      this._scene.setState(id, s);
    }
    if (changed) {
      this._updateSummaries();
      // Tooltip đang mở thì cập nhật luôn trạng thái (ví dụ vừa chạm để bật đèn)
      if (this._tipAt) this._hover(...this._tipAt);
    }
  }

  _updateSummaries() {
    const states = this._hass.states;
    const clock = states[CLOCK_ID]?.state;
    if (clock) {
      const [hh, mm] = clock.split(':').map(Number);
      this._time.textContent = clock.slice(0, 5);
      this._phase.textContent = dayPhase(hh + mm / 60);
      this._scene.setTime(clock);
    }

    const byArea = new Map();
    for (const dev of this._devices.values()) {
      if (!byArea.has(dev.area)) byArea.set(dev.area, []);
      byArea.get(dev.area).push(dev);
    }
    const alerts = [];
    for (const [area, list] of byArea) {
      const parts = [];
      const temp = list.find((d) => d.cls === 'temperature');
      const humid = list.find((d) => d.cls === 'humidity');
      const ac = list.find((d) => domainOf(d.id) === 'climate');
      const t = Number(states[temp?.id]?.state);
      const h = Number(states[humid?.id]?.state);
      if (temp && Number.isFinite(t)) parts.push(`${fmt(t)}°C`);
      if (humid && Number.isFinite(h)) parts.push(`${fmt(h, 0)}%`);
      const acState = states[ac?.id];
      if (acState && isActive(ac.id, acState)) parts.push(`❄ ${acState.attributes?.temperature ?? ''}°`);
      this._scene.setAreaInfo(area, parts.join(' · '));

      const active = list.filter((d) => !['sensor', 'binary_sensor'].includes(domainOf(d.id)) && isActive(d.id, states[d.id])).length;
      const summary = this._roomSummaries.get(area);
      if (summary) summary.textContent = [parts[0], active ? `${active} đang bật` : ''].filter(Boolean).join(' · ');

      for (const d of list) {
        const s = states[d.id];
        if (isAlert(d.id, s, d.cls) || ((d.icon || '').includes('alarm') && s?.state === 'on')) {
          alerts.push(`${this._areaNames.get(area)} · ${d.name}: ${stateText(d.id, s, d.cls)}`);
        }
      }
    }
    if (states[ALARM_ID]?.state === 'triggered') alerts.unshift('Hệ thống an ninh đang báo động');
    this._alert.hidden = !alerts.length;
    this._alert.textContent = alerts.length ? `⚠ ${alerts.join(' — ')}` : '';
    this._mount.classList.toggle('alarm', alerts.length > 0);
  }

  // ---------------------------------------------------------------- tương tác

  _hover(id, x, y) {
    this._scene.highlight(id);
    const dev = id && this._devices.get(id);
    this._tipAt = dev ? [id, x, y] : null;
    if (!dev) {
      this._tip.hidden = true;
      return;
    }
    const s = this._hass.states[id];
    const hint = isControllable(dev) ? ` · chạm để ${buttonText(id, s?.state).toLowerCase()}` : '';
    this._tip.innerHTML = '';
    this._tip.append(
      el('b', null, `${this._areaNames.get(dev.area) || ''} · ${dev.name}`),
      el('span', isAlert(id, s, dev.cls) ? 'alert' : null, stateText(id, s, dev.cls) + hint),
    );
    const rect = this._mount.getBoundingClientRect();
    this._tip.hidden = false;
    const left = Math.min(x - rect.left + 16, rect.width - this._tip.offsetWidth - 8);
    this._tip.style.transform = `translate(${left}px, ${y - rect.top + 16}px)`;
  }

  _pick(id) {
    const dev = this._devices.get(id);
    if (dev && isControllable(dev)) this._act(id);
    else if (dev) this._scene.focusArea(dev.area);
  }

  _showNotice(kind, message) {
    clearTimeout(this._noticeTimer);
    this._notice.className = kind;
    this._notice.textContent = message;
    this._noticeTimer = setTimeout(() => { this._notice.className = ''; }, kind === 'error' ? 8000 : 4000);
  }

  async _act(id) {
    const hass = this._hass;
    const row = this._rows.get(id);
    const s = hass?.states[id];
    if (!row?.btn || !s || hass.connected === false || this._pending.has(id)) return;
    const service = serviceFor(id, s.state);
    if (!service) return;

    // Mở khóa cửa là thao tác an ninh: phải bấm lần thứ hai trong 4 giây để xác nhận
    if (service === 'unlock' && Date.now() >= this._confirmUntil) {
      this._confirmUntil = Date.now() + UNLOCK_CONFIRM_MS;
      this._showNotice('info', 'Bấm "Bấm lần nữa" hoặc chạm cửa chính lần nữa trong 4 giây để mở khóa.');
      this._update();
      setTimeout(() => this._update(), UNLOCK_CONFIRM_MS + 50);
      return;
    }
    this._confirmUntil = 0;

    this._pending.add(id);
    this._seen.delete(id);
    this._update();
    try {
      await hass.callService(domainOf(id), service, { entity_id: id });
    } catch (err) {
      this._showNotice('error', `Không thực hiện được "${row.name}": ${err?.message || err?.code || err}`);
    } finally {
      this._pending.delete(id);
      this._seen.delete(id);
      this._update();
    }
  }
}

if (!customElements.get('truongha-digital-twin')) {
  customElements.define('truongha-digital-twin', TruongHADigitalTwin);
}
