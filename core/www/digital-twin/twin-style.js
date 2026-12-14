// Căn hộ 3D · CSS của panel (nằm trong shadow DOM nên không ảnh hưởng giao diện Home Assistant).

export const STYLE = `
:host{
  --bg:#0a1220;--panel:#0f1a2b;--card:#15233a;--line:#22344d;--text:#e8f1fb;--muted:#93a7bf;
  --accent:#5cc8ff;--warm:#ffc36b;--ok:#4fd69c;--danger:#ff6b5e;
  display:block;height:100vh;color-scheme:dark;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--text)
}
*{box-sizing:border-box}
ha-icon{--mdc-icon-size:20px;display:inline-flex}
header{display:flex;align-items:center;gap:8px;padding:10px 18px;border-bottom:1px solid var(--line);background:var(--panel);height:64px}
header .title{flex:1;min-width:0}
h1{font-size:18px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.2px}
small{color:var(--muted)}
ha-menu-button{color:var(--text)}
.dot{width:9px;height:9px;border-radius:50%;background:#e99a56;display:inline-block;margin-right:7px}
.dot.online{background:var(--ok);box-shadow:0 0 8px var(--ok)}
#status{font-size:13px;color:var(--muted);white-space:nowrap}

.layout{display:grid;grid-template-columns:minmax(0,1fr) 340px;height:calc(100% - 64px)}
#scene{min-height:420px;position:relative;overflow:hidden;background:linear-gradient(#0b1531,#1c2a4a);transition:box-shadow .3s}
#scene canvas{display:block;touch-action:none}
#scene.alarm{animation:alarm 1s ease-in-out infinite}
@keyframes alarm{0%,100%{box-shadow:inset 0 0 0 3px #ff3b3088,inset 0 0 60px #ff3b3044}50%{box-shadow:inset 0 0 0 3px #ff3b30,inset 0 0 120px #ff3b3088}}

.hud{position:absolute;left:16px;right:16px;display:flex;gap:12px;pointer-events:none;z-index:2}
.hud.top{top:14px;align-items:flex-start;justify-content:space-between}
.hud.bottom{bottom:14px;align-items:flex-end;justify-content:space-between}
.hud > *{pointer-events:auto}
#clock,#hint,#alert,.actions button{background:#0a1220b8;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid #ffffff1c;border-radius:12px}
#clock{padding:8px 14px;display:flex;align-items:baseline;gap:10px}
#clock b{font-size:26px;font-variant-numeric:tabular-nums;letter-spacing:.5px}
#clock span{color:var(--muted);font-size:13px}
#alert{padding:10px 14px;font-size:13px;font-weight:600;color:#ffe1dc;background:#5a1a17d9;border-color:#ff6b5e;max-width:60%}
#hint{padding:8px 12px;font-size:12px;color:var(--muted);pointer-events:none}
.actions{display:flex;gap:8px}
.actions button{display:flex;align-items:center;gap:6px;padding:8px 12px;color:var(--text);cursor:pointer;font:inherit;font-size:13px}
.actions button:hover{border-color:var(--accent)}
.actions button.on{border-color:var(--accent);color:var(--accent)}

.labels{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
.room-label{position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:1px;
  padding:5px 10px;border-radius:10px;border:1px solid #ffffff26;background:#0a1220a6;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  color:var(--text);font:inherit;white-space:nowrap;transition:border-color .2s,background .2s}
.room-label b{font-size:12px;font-weight:600}
.room-label span{font-size:11px;color:#bcd0e6}
.room-label span:empty{display:none}
.room-label:hover,.room-label.active{border-color:var(--accent);background:#0d2236cc}

#tip{position:absolute;left:0;top:0;z-index:3;pointer-events:none;display:flex;flex-direction:column;gap:2px;max-width:280px;
  padding:8px 11px;border-radius:10px;background:#0a1220e6;border:1px solid var(--accent);font-size:12px;box-shadow:0 6px 24px #0008}
#tip[hidden]{display:none}
#pick{position:absolute;left:16px;top:70px;z-index:3;display:flex;flex-direction:column;gap:6px;max-width:330px;padding:10px 12px;
  background:#0a1220e0;border:1px solid var(--accent);border-radius:12px;font-size:12px}
#pick[hidden]{display:none}
#pick code{font:600 13px/1.4 ui-monospace,Consolas,monospace;color:#ffd27a;user-select:all}
#pick div{display:flex;align-items:center;gap:8px;color:#9fb0c6}
#pick button{cursor:pointer;border:1px solid #33506e;border-radius:999px;background:#1c3550;color:#fff;padding:4px 12px;font:inherit}
#pick button:disabled{opacity:.4;cursor:not-allowed}
#tip b{font-size:13px}
#tip span{color:#c9d8ea}
#tip .alert{color:var(--danger);font-weight:600}

aside{overflow:auto;background:var(--panel);border-left:1px solid var(--line);padding:14px}
section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:12px}
h2{font-size:14px;margin:0;font-weight:600}
.overview h2{margin-bottom:10px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tile{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:8px;align-items:center;padding:9px 10px;border-radius:10px;background:#0f1b2e;border:1px solid #1f3149}
.tile ha-icon{grid-row:span 2;color:var(--accent)}
.tile .label{font-size:11px;color:var(--muted)}
.tile .state{font-size:14px}
.tile .state.alert{color:var(--danger)}

.room-head{all:unset;cursor:pointer;display:flex;align-items:baseline;justify-content:space-between;gap:8px;width:100%;padding-bottom:6px}
.room-head:disabled{cursor:default}
.room-head:not(:disabled):hover h2{color:var(--accent)}
.room-head .summary{font-size:12px;color:var(--muted)}
.item{display:flex;align-items:center;gap:10px;border-top:1px solid #1f3149;padding:8px 0;font-size:13px}
.item.linked:hover{background:linear-gradient(90deg,#5cc8ff14,transparent);margin:0 -12px;padding:8px 12px}
.ico{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#1d2c44;color:#8aa0bb;transition:background .25s,color .25s,box-shadow .25s}
.item.active .ico{background:#ffc36b26;color:var(--warm);box-shadow:0 0 12px #ffc36b33}
.item.alert .ico{background:#ff6b5e2e;color:var(--danger);box-shadow:0 0 12px #ff6b5e55}
.text{flex:1;min-width:0;display:flex;flex-direction:column}
.text .name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.text .state{color:var(--muted);font-size:12px}
.text .state.alert{color:var(--danger);font-weight:600}
.item button{flex:none;min-width:76px;cursor:pointer;border:1px solid #33506e;border-radius:999px;background:#1c3550;color:#fff;padding:6px 12px;font:inherit;font-size:12px}
.item button:hover{background:#25486b;border-color:var(--accent)}
.item.active button{border-color:#ffc36b88}
.item button:disabled{opacity:.4;cursor:not-allowed}
.item button.confirm{background:#8a3b1f;border-color:#d9773f}

#notice{min-height:0;font-size:12px;overflow-wrap:anywhere;margin:0 0 12px;padding:9px 11px;border-radius:10px;display:none}
#notice.error{display:block;background:#4a1d1d;border:1px solid #a14b4b;color:#ffd2c9}
#notice.info{display:block;background:#1d3a2f;border:1px solid #3f8a68;color:#cdf3e0}

@media(max-width:800px){
  :host{height:auto;min-height:100vh}
  .layout{display:flex;flex-direction:column;height:auto}
  #scene{height:60vh;min-height:340px}
  aside{border-left:0}
  #hint{display:none}
  #clock b{font-size:20px}
  #alert{max-width:100%}
}
`;
