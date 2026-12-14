state.notifications=[];
state.unread=0;
state.tempCode={name:'Chị Lan',code:'4826',from:'09:00',to:'11:00'};
state.guest=null;
const maskedCode=()=>'•'.repeat(state.tempCode.code.length);
function notify(title,message,level='info'){
  state.notifications.unshift({title,message,level,time:localTime()});
  if(state.notifications.length>30)state.notifications.pop();
  state.unread=Math.min(state.notifications.length,state.unread+1);
}
function notifyDeparture(){
  const names=leftOn().map(id=>devices[id].name.replace('Ổ cắm ','')).join(' và ');
  if(names)notify('Còn thiết bị đang bật','Cả nhà đã ra khỏi nhà nhưng '+names+' vẫn đang bật. Bạn có muốn tắt không?','warning');
  else notify('Đã bật chế độ đi vắng','Đã tắt đèn, điều hòa, TV và bình nóng lạnh, đóng rèm, khóa cửa và bật an ninh.','success');
}
function notifyBedtime(){
  if(!state[lockId])notify('Cửa chính chưa khóa','Cả nhà đã đi ngủ nhưng cửa chính vẫn chưa khóa. Bạn có thể khóa cửa ở mục Nhà.','warning');
  else notify('Chúc cả nhà ngủ ngon','Đã tắt đèn, đóng rèm và chuyển điều hòa phòng ngủ sang chế độ ngủ. Cửa đã khóa, an ninh ban đêm đã bật.','success');
}
function updateBadge(){
  if(ui.page==='toi'&&!document.hidden)state.unread=0;
  const badge=$('#badge');
  badge.hidden=!state.unread;
  badge.textContent=state.unread||'';
  $('#me').setAttribute('aria-label',state.unread?'Tôi · '+state.unread+' thông báo chưa đọc':'Tôi');
}
function saveCode({name,code,from,to}){
  if(!name.trim()||name.trim().length>48)return 'Nhập tên từ 1 đến 48 ký tự.';
  if(!/^\d{4,8}$/.test(code))return 'Mã cần có từ 4 đến 8 chữ số.';
  if(!validTime(from)||!validTime(to)||from>=to)return 'Giờ bắt đầu phải sớm hơn giờ kết thúc.';
  state.tempCode={name:name.trim(),code,from,to};
  return '';
}
function testCode(at){
  if(alertActive())return false;
  const {name,from,to}=state.tempCode;
  if(!validTime(at)||at<from||at>to){
    notify('Mã tạm bị từ chối',`Có người nhập mã tạm lúc ${at}, ngoài khung giờ ${from}–${to}. `+
      (state[lockId]?'Cửa vẫn khóa.':'Trạng thái khóa không đổi.'),'warning');
    return false;
  }
  // Disarm before the rising contact edge. This is never an owner arrival.
  assign(securityId,'disarmed');
  patchEntities({[lockId]:false,[contactId]:true},'guest');
  state.guest={name,to};
  later('guestDoor',3000,'Đóng cửa',()=>patchEntities({[contactId]:false}));
  notify(name+' đã vào nhà',`${name} mở cửa bằng mã tạm lúc ${at} (mã chỉ có hiệu lực ${from}–${to}). Hệ thống an ninh tạm tắt.`);
  return true;
}
function guestLeaves(){
  if(!state.guest||alertActive())return;
  const {name,to}=state.guest;
  const securityMode={home:'disarmed',away:'armed_away',night:'armed_night'}[state[modeId]];
  patchEntities({[contactId]:false,[lockId]:true,[securityId]:securityMode},'guest');
  notify(name+' đã ra về','Cửa chính đã tự khóa lúc '+to+'. An ninh · '+security[securityMode]+'.');
  state.guest=null;
}
const levelIcons={info:['info','Thông tin'],warning:['alert','Lưu ý'],critical:['siren','Khẩn cấp'],success:['check','Thành công']};
function renderLog(){
  const log=$('#log');
  log.replaceChildren();
  for(const {level,title,message,time} of state.notifications){
    const [symbol,label]=levelIcons[level],el=document.createElement('li');
    el.className='row '+level;
    el.innerHTML=`${disc(symbol)}<span><small>${time} · ${label}</small><strong></strong><small></small></span>`;
    el.querySelector('strong').textContent=title;
    el.querySelector('span').lastElementChild.textContent=message;
    log.append(el);
  }
  $('#noMessages').hidden=!!state.notifications.length;
  $('[data-do="clear"]').hidden=!state.notifications.length;
}
function codeCard(){
  return `<section class="glass card">
    <div class="between"><h2>Mã cửa tạm</h2>${actionButton('Chỉnh sửa','editCode','Chỉnh sửa mã cửa tạm')}</div>
    <div id="pass">
      <div class="between"><strong id="person"></strong><span id="window"></span></div>
      <div class="between"><b id="digits"></b><button class="action" id="reveal"></button></div>
      <small id="doorState"></small>
      <div class="actions">${actionButton('Thử trong giờ','inside')}${actionButton('Thử ngoài giờ','outside')}</div>
      <button id="depart" class="action" hidden></button>
    </div>
    <form id="editPass" hidden autocomplete="off" novalidate>
      <label>Người được cấp mã<input name="person" maxlength="48" required></label>
      <label>Mã gồm 4–8 chữ số<input name="pin" type="password" autocomplete="new-password" inputmode="numeric" maxlength="8" required></label>
      <div class="actions"><label>Từ<input type="time" name="from" required></label>
        <label>Đến<input type="time" name="to" required></label></div>
      <small role="alert"></small><div class="actions"><button class="action">Lưu</button><button type="button">Hủy</button></div>
    </form></section>`;
}
function bindPass(){
  const form=$('#editPass'),fields=form.elements,edit=$('[data-do="editCode"]'),error=form.querySelector('small');
  const inside=$('[data-do="inside"]'),outside=$('[data-do="outside"]'),depart=$('#depart');
  let shown=false;
  function close(){
    form.hidden=true;$('#pass').hidden=edit.hidden=false;
    fields.pin.value='';shown=false;
    syncUI();edit.focus({preventScroll:true});
  }
  edit.onclick=()=>{
    const {name,from,to,code}=state.tempCode;
    error.textContent='';
    fields.person.value=name;fields.pin.value=code;fields.from.value=from;fields.to.value=to;
    $('#pass').hidden=edit.hidden=true;form.hidden=false;fields.person.focus();
  };
  form.querySelector('button[type="button"]').onclick=close;
  form.onkeydown=e=>{if(e.key==='Escape')close()};
  form.onsubmit=e=>{
    e.preventDefault();
    const message=saveCode({name:fields.person.value,code:fields.pin.value,from:fields.from.value,to:fields.to.value});
    if(message){error.textContent=message;return}
    close();toast('Đã lưu mã cửa tạm');
  };
  $('#reveal').onclick=()=>{shown=!shown;syncUI()};
  function test(at){
    if(alertActive()){toast(alertMessage);return}
    testCode(at);syncUI();toast(state.notifications[0].title);
  }
  inside.onclick=()=>{
    const {from,to}=state.tempCode;
    test(from<='09:05'&&'09:05'<=to?'09:05':from);
  };
  outside.onclick=()=>{
    if(alertActive()){toast(alertMessage);return}
    const {from,to}=state.tempCode;
    const at=to<'12:30'||from>'12:30'?'12:30':to<'23:59'?'23:59':from>'00:00'?'00:00':null;
    if(!at){toast('Mã có hiệu lực cả ngày');return}
    if(!state[lockId]&&!state[contactId])
      ask('Khóa cửa để thử?', 'Cửa đang mở khóa. Thử mã ngoài giờ khi cửa đã khóa.',
        [['Khóa và thử',()=>{if(!alertActive())assign(lockId,true);test(at)}]],'Hủy');
    else test(at);
  };
  depart.onclick=()=>{
    if(alertActive()){toast(alertMessage);return}
    guestLeaves();syncUI();inside.focus();toast(state.notifications[0].title);
  };
  return ()=>{
    const {name,code,from,to}=state.tempCode;
    $('#person').textContent=name;
    $('#window').textContent=from+'–'+to;
    $('#digits').textContent=shown?code:maskedCode();
    $('#reveal').textContent=shown?'Ẩn mã':'Hiện mã';
    $('#doorState').textContent='Cửa '+(state[contactId]?'mở':'đóng')+' · '+reading('lock',state[lockId])+' · An ninh '+security[state[securityId]].toLowerCase();
    depart.hidden=!state.guest;
    depart.textContent=state.guest?state.guest.name+' ra về':'';
  };
}
function setupMe(sheet){
  sheet.innerHTML=`<div class="columns"><div class="stack">
    <section class="glass card featured"><div class="between">${disc('home')}<h2 id="house"></h2></div>
      <p id="owner"></p><strong>${rooms.length} khu vực · ${inventory.length} thiết bị</strong>
      <p>Chạy trong nhà, không phụ thuộc cloud</p></section>
    ${features.temp_code?codeCard():''}
    <section class="glass card"><h2>Giao diện</h2><div id="colors" class="palettes actions" role="group" aria-label="Bảng màu">
      <button data-theme="warm">Ấm</button><button data-theme="brand">TruongHA</button></div></section>
    </div><div class="stack">
    <section class="glass card"><div class="between"><h2>Thông báo</h2>${actionButton('Xóa hết','clear','Xóa hết thông báo')}</div>
    <p id="noMessages" tabindex="-1">Chưa có thông báo.</p><ol id="log"></ol>
    <p class="muted">Nhận trên điện thoại: cài khi lắp đặt</p></section>
    <small>TruongHA · dựa trên Home Assistant<br>Bản mẫu, không điều khiển thiết bị thật</small>
    </div></div>`;
  $('#house').textContent=MODEL.name;
  $('#owner').textContent='Chủ nhà · '+MODEL.owner;
  const updatePass=features.temp_code?bindPass():null;
  for(const button of all('#colors button'))button.onclick=()=>setState({theme:button.dataset.theme});
  $('[data-do="clear"]').onclick=()=>{
    state.notifications.length=state.unread=0;syncUI();$('#noMessages').focus();
  };
  let latest=null;
  return ()=>{
    updatePass?.();
    if(latest!==state.notifications[0]){renderLog();latest=state.notifications[0]}
  };
}
