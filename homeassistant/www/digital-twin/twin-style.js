// Căn hộ 3D · CSS của panel (nằm trong shadow DOM nên không ảnh hưởng giao diện Home Assistant).

export const STYLE = `
:host{display:block;height:100vh;color-scheme:dark;font-family:Inter,system-ui,sans-serif;background:#081321;color:#e7f2ff}
*{box-sizing:border-box}
header{display:flex;align-items:center;gap:8px;padding:10px 18px;border-bottom:1px solid #253b50;background:#101f30;height:64px}
header .title{flex:1;min-width:0}
h1{font-size:18px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
small{color:#9bb1c7}
ha-menu-button{color:#e7f2ff}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;height:calc(100% - 64px)}
#scene{min-height:420px;position:relative;overflow:hidden}
aside{overflow:auto;background:#101f30;border-left:1px solid #253b50;padding:16px}
section{background:#172a3d;border:1px solid #2b455c;border-radius:12px;padding:13px;margin-bottom:14px}
h2{font-size:15px;margin:0 0 10px}
button{cursor:pointer;border:1px solid #3c6078;border-radius:7px;background:#23445b;color:white;padding:8px 12px;font:inherit;font-size:13px}
button:hover{background:#316783}
button:disabled{opacity:.4;cursor:not-allowed}
button.confirm{background:#8a3b1f;border-color:#d9773f}
.item{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #2d4459;padding:8px 0;font-size:13px}
.item:first-of-type{border-top:0}
.item .state{color:#a9bed0}
.item .state.alert{color:#ff8a7a;font-weight:600}
.item button{min-width:84px}
.dot{width:9px;height:9px;border-radius:50%;background:#e99a56;display:inline-block;margin-right:7px}
.dot.online{background:#55d9a1}
#hint{position:absolute;bottom:14px;left:16px;background:#081321bb;border-radius:8px;padding:9px;font-size:12px;pointer-events:none}
#notice{min-height:0;font-size:12px;overflow-wrap:anywhere;margin:0 0 12px;padding:9px 11px;border-radius:8px;display:none}
#notice.error{display:block;background:#4a1d1d;border:1px solid #a14b4b;color:#ffd2c9}
#notice.info{display:block;background:#1d3a2f;border:1px solid #3f8a68;color:#cdf3e0}
@media(max-width:800px){:host{height:auto;min-height:100vh}.layout{display:flex;flex-direction:column;height:auto}#scene{height:56vh;min-height:320px}aside{border-left:0}}
`;
