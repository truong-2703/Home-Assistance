// TruongHA · Digital Twin 3D — custom panel của Home Assistant (khai báo ở panel_custom trong configuration.yaml).
// Home Assistant truyền sẵn `hass` (trạng thái + phiên đăng nhập, không cần token) và `panel.config`:
// danh sách phòng, thiết bị, cảm biến sinh từ registry/apartment.yaml (homeassistant/generated/digital_twin.yaml).
//
// Các module con được nạp với cùng tham số ?v= của file này, nên chỉ cần tăng ?v= ở configuration.yaml
// là trình duyệt tải lại toàn bộ.
const version = new URL(import.meta.url).search;
const [{ STYLE }, { domainOf, stateText, isAlert, serviceFor, buttonText }, { buildScene }] = await Promise.all([
  import(`./twin-style.js${version}`),
  import(`./twin-text.js${version}`),
  import(`./twin-scene.js${version}`),
]);

// Tình trạng chung của căn hộ: entity cấp căn hộ, không thuộc thiết bị nào trong registry
const OVERVIEW = [
  { id: 'input_datetime.scenario_time', name: 'Giờ kịch bản' },
  { id: 'input_select.home_mode', name: 'Chế độ nhà' },
  { id: 'alarm_control_panel.apartment_security', name: 'An ninh' },
  { id: 'sensor.apartment_power', name: 'Công suất' },
];
const UNLOCK_CONFIRM_MS = 4000;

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

  _build() {
    if (this._built || !this._hass || !this._config) return;
    this._built = true;
    const { rooms = [], devices = [], sensors = [] } = this._config;
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>
      <header>
        <ha-menu-button></ha-menu-button>
        <div class="title"><h1>TruongHA · Căn hộ 3D</h1><small>Căn hộ 2 phòng ngủ · Bố cục minh họa</small></div>
        <span id="status"></span>
      </header>
      <div class="layout">
        <main id="scene"><div id="hint">Kéo để xoay · Cuộn để zoom · Chạm bóng đèn để bật/tắt</div></main>
        <aside>
          <p id="notice"></p>
          <section><h2>Tình trạng căn hộ</h2><div id="overview"></div></section>
          <section><h2>Thiết bị</h2><div id="devices"></div></section>
          <section><h2>Cảm biến</h2><div id="sensors"></div></section>
        </aside>
      </div>`;
    this._menu = root.querySelector('ha-menu-button');
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    this._status = root.getElementById('status');
    this._notice = root.getElementById('notice');

    const addRows = (containerId, items, withButton) => {
      const container = root.getElementById(containerId);
      for (const { id, name } of items) {
        const row = document.createElement('div');
        row.className = 'item';
        const label = document.createElement('span');
        label.textContent = name;
        const state = document.createElement('span');
        state.className = 'state';
        const left = document.createElement('div');
        left.append(label, document.createElement('br'), state);
        row.append(left);
        let btn = null;
        if (withButton) {
          btn = document.createElement('button');
          btn.addEventListener('click', () => this._act(id));
          row.append(btn);
        }
        container.append(row);
        this._rows.set(id, { state, btn, name });
      }
    };
    addRows('overview', OVERVIEW, false);
    addRows('devices', devices, true);
    addRows('sensors', sensors, false);

    const lights = devices.filter((d) => domainOf(d.id) === 'light' && d.x != null);
    this._scene = buildScene(root.getElementById('scene'), rooms, lights, (id) => this._act(id));
    if (this.isConnected) this._scene.start();
  }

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
    for (const [id, row] of this._rows) {
      const s = hass.states[id];
      // Chỉ vẽ lại khi trạng thái của entity đó thay đổi (khóa cửa vẽ lại luôn vì có đếm giờ xác nhận)
      if (this._seen.get(id) === s && domainOf(id) !== 'lock') continue;
      this._seen.set(id, s);
      row.state.textContent = stateText(id, s);
      row.state.classList.toggle('alert', isAlert(id, s));
      if (row.btn) {
        const usable = online && s && !['unavailable', 'unknown'].includes(s.state);
        const confirming = domainOf(id) === 'lock' && Date.now() < this._confirmUntil;
        row.btn.textContent = confirming ? 'Bấm lần nữa' : buttonText(id, s?.state);
        row.btn.classList.toggle('confirm', confirming);
        row.btn.disabled = !usable || this._pending.has(id);
      }
      this._scene.setBulb(id, s?.state === 'on');
    }
  }

  _showNotice(kind, text) {
    clearTimeout(this._noticeTimer);
    this._notice.className = kind;
    this._notice.textContent = text;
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
      this._showNotice('info', 'Bấm "Bấm lần nữa" trong 4 giây để mở khóa cửa chính.');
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
