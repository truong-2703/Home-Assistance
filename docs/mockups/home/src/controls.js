// Capture just one pointer. Keep native keyboard clicks but discard the click
// synthesized after a horizontal drag, including when it ends outside the tile.
function gesture(el,move,finish=()=>{}) {
  let start=null,skip=false;
  el.addEventListener('pointerdown',e=>{
    if(el.classList.contains('window')&&current()!==living)return;
    if(start||!e.isPrimary||e.button!==0)return;
    const box=el.getBoundingClientRect();
    start={id:e.pointerId,x:e.clientX,y:e.clientY,box,moved:false,origin:local()};
    skip=false;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{
    if(!start||start.id!==e.pointerId)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!start.moved && (el===canvas?Math.hypot(dx,dy):Math.abs(dx))<4)return;
    start.moved=dragging=skip=true;
    move(start,dx,dy,e.clientX);
  });
  function end(e){
    if(!start||start.id!==e.pointerId)return;
    if(start.moved) {
      dragging=false;
      finish();
      schedule();
    }
    start=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,end);
  el.addEventListener('click',e=>{
    if(skip&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
    skip=false;
  },true);
}
function keyboardSlider(el,key,id) {
  el.onkeydown=e=>{
    if(key==='curtain'&&current()!==living)return;
    const value=id?state[id]:local()[key];
    const n={ArrowLeft:value-1,ArrowRight:value+1,ArrowDown:value-1,ArrowUp:value+1,
      PageDown:value-10,PageUp:value+10,Home:0,End:100}[e.key];
    const next=e.key===' '||e.key==='Enter'?!value:n;
    if(next===undefined)return;
    e.preventDefault();
    if(id)setState({[id]:next});
    else if(typeof next==='boolean')toggle(key);
    else setLocal({[key]:next});
  };
}


const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on));
const isSensor=key=>['smoke','gas','contact','motion','siren','presence','lux'].includes(key);
const sensorKeys=room=>Object.keys(room.bindings).filter(key=>isSensor(key)&&key!=='siren');
function reading(key,value){
  switch(key){
    case 'siren':return value?'Đang kêu':'Tắt';
    case 'contact':return value?'Đang mở':'Đã đóng';
    case 'lock':return value?'Đã khóa':'Chưa khóa';
    case 'motion':return value?'Có chuyển động':'Không phát hiện';
    case 'presence':return value?'Có người':'Vắng';
    case 'lux':return value===null?'Chưa có số đo':value+' lx';
    default:return value?'Cảnh báo':'Bình thường';
  }
}
function markLevel(pin,value){
  pin.classList.toggle('dimmable',!!value);
  pin.classList.toggle('faint',!!value&&value<17&&current()!==rental);
  pin.style.setProperty('--brightness',Math.round(37+.63*value)+'%');
}
const swatches=[
  ['Nến',[255,120,30]],['Mật ong',[255,200,140]],['Ngọc bích',[69,244,186]],
  ['Biển',[70,166,255]],['Tử đinh hương',[186,122,255]]
];
function chooseColor(rgb){
  setState({ledColor:rgb,[ledId]:state[ledId]||true});
}
function setupRental(){
  const palette=$('#swatches');
  palette.replaceChildren();
  for(const [name,rgb] of swatches){
    const btn=document.createElement('button');
    btn.title=name;
    btn.setAttribute('aria-label',name);
    btn.style.setProperty('--sample','rgb('+rgb+')');
    btn.onclick=()=>chooseColor(rgb);
    palette.append(btn);
  }
  $('#hue').oninput=e=>{
    const color=new THREE.Color().setHSL(+e.target.value/360,1,.62,THREE.SRGBColorSpace);
    chooseColor(color.convertLinearToSRGB().toArray().map(n=>Math.round(n*255)));
  };
  $('#threshold').oninput=e=>setState({[thresholdId]:+e.target.value});
  $('#automatic').onclick=()=>toggle('autoLight');
}
function updateRental(v){
  const rgb=state.ledColor;
  const hue=new THREE.Color().setRGB(...rgb.map(n=>n/255),THREE.SRGBColorSpace).getHSL({},THREE.SRGBColorSpace).h;
  const angle=Math.round(360*hue)%360;
  $('#hue').value=angle;
  $('#hue').setAttribute('aria-valuetext',angle+' độ');
  $('#threshold').value=v.threshold;
  $('#threshold').style.setProperty('--pct',v.threshold/2+'%');
  $('#threshold').setAttribute('aria-valuetext',v.threshold+' lx');
  $('#auto b').textContent=v.threshold+' lx';
  pressed($('#automatic'),v.autoLight);
  all('#swatches button').forEach((btn,i)=>pressed(btn,rgb.join()===swatches[i][1].join()));
  $('main').style.setProperty('--led','rgb('+rgb+')');
}
const deviceName=(room,key)=>devices[room.bindings[key]]?.name||rentalNames[room.bindings[key]];
const degrees=value=>String(value).replace('.',',')+'°C';
const hazardLabel=()=>hazards().map(id=>devices[id].name).join(' và ');
function sceneButtons(labels,group){
  return Object.entries(labels).map(([key,label])=>
    `<button class="glass" data-${group}="${key}"><i class="disc">${icon(key==='off'?'power':key)}</i>
     <strong>${label}</strong><i class="check">${icon('check')}</i></button>`).join('');
}
function dimmerControl(name){
  return `<div class="dimmer" role="slider" aria-label="Độ sáng ${name}" tabindex="0"
    aria-valuemin="0" aria-valuemax="100"><i class="track"><i></i></i><b></b></div>`;
}
function tile(room,key){
  const name=deviceName(room,key),dimmer=room.lamps.includes(key);
  const label=room.plugs?.includes(key)?name.replace('Ổ cắm ấm','Ấm').replace('Ổ cắm nồi','Nồi'):name;
  return `<div class="tile glass ${dimmer?'':'binary'}" id="${key}">
    <button aria-label="${name}"><i class="disc">${icon(key)}</i><i class="switch"></i>
    <strong>${label}</strong>${dimmer?'':'<small></small>'}</button>
    ${dimmer?dimmerControl(name):''}</div>`;
}
function bindTile(key){
  const el=$('#'+key);
  if(current().lamps.includes(key)){
    keyboardSlider(el.querySelector('.dimmer'),key);
    gesture(el,(s,dx,dy,x)=>{
      const t=el.querySelector('.track').getBoundingClientRect();
      setLocal({[key]:s.y>t.top-22?(x-t.left)/t.width*100:s.origin[key]+dx/(s.box.width*.72)*100});
    });
    el.onclick=()=>toggle(key);
  }else el.querySelector('button').onclick=()=>toggle(key);
}
function setupControls(room){
  const home=room===overview;
  $('header').hidden=$('.panels').hidden=home;
  $('#dashboard').hidden=!home;
  $('.hero').setAttribute('aria-label','Mô hình '+room.name);
  document.body.dataset.room=room.id;
  document.title='TruongHA · '+room.name;
  $('#tv').hidden=$('#tvFallback').hidden=room!==living;
  $('#pins').replaceChildren();
  pins={};
  for(const key of room.markers){
    const el=document.createElement(isSensor(key)?'span':'button');
    el.className='pin';
    el.innerHTML='<span>'+icon(home?byId[key].icon:key)+'</span>';
    if(isSensor(key))el.setAttribute('role','img');
    else el.onclick=()=>home?openRoom(key):toggle(key);
    $('#pins').append(el);
    pins[key]=el;
  }
  if(home){$('#dashboard').scrollTop=0;return}
  $('header h1 span').textContent=room.name;
  $('#switcher').innerHTML=room.name+icon('down');
  $('#rooms').innerHTML=[overview,...rooms].map(r=>
    `<button data-room-id="${r.id}" ${room===r?'aria-current="true"':''}>${r===overview?'Nhà':r.name}${room===r?icon('check'):''}</button>`).join('');
  for(const btn of all('#rooms button'))btn.onclick=()=>{
    showRooms(false);$('#switcher').focus();openRoom(btn.dataset.roomId);
  };
  $('#sceneTitle').hidden=room!==living;
  $('#plugTitle').hidden=room!==kitchen;
  $('#sensorTitle').hidden=!room.groups.includes('sensors');
  for(const title of all('[data-title]'))title.hidden=!room.groups.includes(title.dataset.title);
  $('#tabs').style.gridTemplateColumns='repeat('+room.groups.length+',minmax(0,1fr))';
  $('#deviceTitle').textContent=room.lamps.length===1?'Ánh sáng':'Thiết bị';
  $('#tabs').innerHTML=room.groups.map(key=>
    `<button role="tab" id="tab-${key}" aria-controls="${key}">${icon(key)}${tabLabels[key]}</button>`).join('');
  for(const btn of all('#tabs button')){
    btn.onclick=()=>setState({tab:btn.getAttribute('aria-controls')});
    btn.onkeydown=e=>{
      const list=room.groups,i=list.indexOf(ui.tab),n=list.length;
      const idx={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(idx===undefined)return;
      e.preventDefault();setState({tab:list[idx]});$('#tab-'+ui.tab).focus();
    };
  }
  $('#lights').innerHTML=room.lamps.map(key=>tile(room,key)).join('');
  $('#plugs').replaceChildren();$('#heat').replaceChildren();
  $(room===bathroom?'#heat':'#plugs').innerHTML=(room.plugs||[]).map(key=>tile(room,key)).join('');
  if(room===rental)setupRental();
  if(room===hallway)$('#bolt').onclick=()=>toggle('lock');
  [...room.lamps,...(room.plugs||[])].forEach(bindTile);
  $('#scenes').innerHTML=sceneButtons(room.scenes||{},'scene');
  for(const el of all('[data-scene]'))el.onclick=()=>setState({scene:el.dataset.scene});
  $('#sensors').innerHTML=sensorKeys(room).map(key=>
    `<div class="glass detector" id="${key}"><i class="disc">${icon(key)}</i>
    <strong>${deviceName(room,key)}</strong><small></small></div>`).join('');
  const continuous=room===living;
  $('.window').tabIndex=continuous?0:-1;
  $('.window').setAttribute('role',continuous?'slider':'img');
  for(const [name,val] of [['min',0],['max',100]]){
    if(continuous)$('.window').setAttribute('aria-value'+name,val);
    else $('.window').removeAttribute('aria-value'+name);
  }
  $('[data-open="50"]').hidden=!continuous;
  $('.panels').scrollTop=0;
}

function updateControls(room){
  const v=local(room);
  for(const [key,pin] of Object.entries(pins)){
    const detail=isSensor(key)||key==='lock'?reading(key,v[key]):
      room.lamps.includes(key)?v[key]+'%':
      key==='curtain'?(room===living?'Mở '+v.curtain+'%':v.curtain?'Mở':'Đóng'):v[key]?'Bật':'Tắt';
    if(isSensor(key))pin.classList.toggle('danger',['smoke','gas','siren'].includes(key)&&!!v[key]);
    else pressed(pin,v[key]);
    if(room.lamps.includes(key))markLevel(pin,v[key]);
    if(key==='lock')pin.firstElementChild.innerHTML=icon(v.lock?'lock':'unlock');
    pin.title=deviceName(room,key)+' · '+detail;
    pin.setAttribute('aria-label',key==='lock'?'Khóa cửa chính':pin.title);
  }
  const measure=(key,text)=>'<span>'+icon(key)+text+'</span>';
  $('.weather').innerHTML=room===bathroom?measure('heater',v.heater?'Đang bật · 2.500 W':'Bình nóng lạnh tắt'):
    room===hallway?measure(v.siren?'alert':'door',v.siren?'Còi đang kêu':'Cửa '+(v.contact?'mở':'đóng'))+measure(v.lock?'lock':'unlock',reading('lock',v.lock)):
    room===rental?measure('presence',reading('presence',v.presence))+measure('lux',reading('lux',v.lux)):
    room===kitchen?
    measure(hazards().length?'alert':'sensors',hazards().length?'Cảnh báo · '+hazardLabel():'Bình thường'):
    measure('temp',degrees(v.temperature))+(room===living?measure('drop',v.humidity+'%'):'');
  $('.weather').classList.toggle('danger',room===kitchen&&!!hazards().length||!!v.siren);
  $('#off').classList.toggle('quiet',![...room.lamps,...(room.plugs||[]),'tv','ac'].some(key=>v[key]));
  for(const key of [...room.lamps,...(room.plugs||[])]){
    const el=$('#'+key);
    el.classList.toggle('on',!!v[key]);
    pressed(el.querySelector('button'),v[key]);
    if(room.lamps.includes(key)){
      const slider=el.querySelector('.dimmer');
      slider.setAttribute('aria-valuenow',v[key]);
      slider.setAttribute('aria-valuetext',v[key]+'%');
    }else{
      const watts=devices[room.bindings[key]].watts;
      el.querySelector('small').textContent=v[key]?'Đang bật · '+watts.toLocaleString('vi-VN')+' W':'Đã tắt';
    }
  }
  for(const key of sensorKeys(room)){
    $('#'+key).classList.toggle('danger',room===kitchen&&!!v[key]);
    $('#'+key+' small').textContent=reading(key,v[key]);
  }
  if(room===hallway){
    $('#bolt .disc').innerHTML=icon(v.lock?'lock':'unlock');
    $('#bolt strong').textContent='Cửa chính';
    $('#bolt small').textContent=reading('lock',v.lock)+' · '+(v.contact?'Cửa mở':'Cửa đóng');
    $('#bolt b').textContent=v.lock?'Mở khóa':'Khóa cửa';
    $('#bolt').setAttribute('aria-label',(v.lock?'Mở khóa':'Khóa')+' cửa chính · '+reading('lock',v.lock));
    $('#alarmStatus').textContent=reading('siren',v.siren);
    $('.entry-status').classList.toggle('danger',v.siren);
  }
  if(room===rental)updateRental(v);
  if(!room.bindings.ac)return;
  if(room===living){
    $('#tvFallback').textContent='TV · '+(v.tv?'Bật':'Tắt');
    pressed($('#tvFallback'),v.tv);pressed($('#tv'),v.tv);
    for(const el of all('[data-scene]'))pressed(el,ui.scene===el.dataset.scene);
    $('.window').setAttribute('aria-label','Độ mở rèm');
    $('.window').setAttribute('aria-valuenow',v.curtain);
    $('.window').setAttribute('aria-valuetext','Mở '+v.curtain+'%');
  }else{
    $('.window').removeAttribute('aria-valuenow');
    $('.window').removeAttribute('aria-valuetext');
    $('.window').setAttribute('aria-label',v.curtain?'Rèm mở':'Rèm đóng');
  }
  for(const el of all('[data-open]'))pressed(el,+el.dataset.open===(room===living?v.curtain:100*v.curtain));
  pressed($('#acPower'),v.ac);
  $('#acPower span').textContent=v.ac?(v.sleep?'Chế độ ngủ':v.target<v.temperature?'Đang làm mát':'Đã đạt nhiệt độ'):'Điều hòa đang tắt';
  $('output').innerHTML=v.target+'<small>°C</small>';
  for(const el of all('[data-step]'))el.disabled=+el.dataset.step===1?v.target>=30:v.target<=16;
}
function describe(room,v){
  const text=[];
  if(room===rental)return [v.led?'LED bật':'LED tắt',v.presence?'Có người':'Vắng',reading('lux',v.lux)].join(' · ');
  if(room===kitchen&&hazards().length)text.push('Cảnh báo '+hazardLabel().toLowerCase());
  if(room===hallway){
    if(v.siren)text.push('Còi báo');
    text.push(v.contact?'Cửa mở':v.lock?'Đã khóa':'Chưa khóa');
    if(v.motion)text.push('Chuyển động');
  }
  const count=[v.main,v.accent,v.night].filter(Boolean).length;
  if(count)text.push(count===2?'2 đèn':v.night?'Đèn ngủ':v.accent?'Đèn trang trí':room===living?'Đèn chính':'Đèn');
  if(v.curtain)text.push(room===living&&v.curtain<100?'Rèm '+v.curtain+'%':'Rèm mở');
  for(const [key,name] of Object.entries({tv:'TV',ac:'Điều hòa',heater:'Bình nóng lạnh',rice:'Nồi cơm',kettle:'Ấm siêu tốc'})){
    if(v[key])text.push(name);
  }
  return text.join(' · ')||'Đã tắt hết';
}
function setupDashboard(){
  $('#dashboard h1').textContent=MODEL.name;
  $('#actions').innerHTML=sceneButtons(homeScenes,'action');
  for(const el of all('[data-action]'))el.onclick=()=>setState({homeScene:el.dataset.action});
  for(const room of rooms){
    const btn=document.createElement('button');
    btn.className='row';
    btn.innerHTML=`<i class="disc">${icon(room.icon)}</i><span><strong>${room.name}</strong><small></small></span>
      <b></b>${icon('right')}`;
    btn.id='go-'+room.id;
    btn.onclick=()=>openRoom(room.id);
    $(room===rental?'#separate':'#list').append(btn);
  }
}
function updateDashboard(){
  $('#mode').textContent=modes[state[modeId]];
  const stats=[['sensors','An ninh',security[state[securityId]]],['temp','Ngoài trời',degrees(state[outdoorId])],
    ['energy','Ước tính',estimate().toLocaleString('vi-VN')+' W']];
  $('#stats').innerHTML=stats.map(([key,label,value])=>
    `<div><small>${icon(key)}${label}</small><strong>${value}</strong></div>`).join('');
  const alert=hazards().length>0,intruder=state[securityId]==='triggered';
  const away=state[modeId]==='away'&&leftOn().length;
  const unlocked=state[modeId]==='night'&&!state[lockId];
  const notice=$('#notice');
  notice.hidden=!(alert||intruder||away||unlocked);
  notice.classList.toggle('danger',alert||intruder);
  const kitchenAlert=alert?'Bếp · Cảnh báo '+hazardLabel().toLowerCase()+(state[lockId]?' · Đã khóa':' · Đã mở khóa'):'';
  const message=intruder?'<button>'+(alert?kitchenAlert+' · ':'')+'Cửa chính · Tắt báo động an ninh'+icon('right')+'</button>':
    alert?icon('alert')+kitchenAlert:
    away||unlocked?'<button>'+(away?'Ổ cắm bếp vẫn bật':'Cửa chính chưa khóa')+icon('right')+'</button>':'';
  // Keep keyboard focus on the action during flash and sensor updates.
  if(notice.dataset.message!==message){
    notice.dataset.message=message;
    notice.innerHTML=message;
    if(notice.querySelector('button'))notice.querySelector('button').onclick=intruder?disarm:promptPending;
  }
  for(const room of rooms){
    const row=$('#go-'+room.id),v=local(room);
    const on=!!(v.main||v.accent||v.night||v.led);
    const danger=(room===kitchen&&alert)||(room===hallway&&v.siren);
    const summary=describe(room,v);
    row.classList.toggle('on',on);row.classList.toggle('danger',danger);
    row.querySelector('small').textContent=summary;
    row.querySelector('b').textContent=v.temperature!=null?degrees(v.temperature):room===rental?'Ngoài căn hộ' :'';
    if(pins[room.id]){
      const pin=pins[room.id];
      const detail=room.lamps.filter(key=>v[key]).map(key=>deviceName(room,key)+' '+v[key]+'%');
      pin.title=[room.name,summary,...detail].join(' · ');
      pin.setAttribute('aria-label',pin.title);
      const lit=room.lamps.map(key=>v[key]);
      markLevel(pin,Math.hypot(...lit)/Math.sqrt(lit.length));
      pin.classList.toggle('lit',on);pin.classList.toggle('danger',danger);
    }
  }
  const watching=state[features.movie.tv]&&!state[living.bindings.main]&&
    state[living.bindings.accent]&&!state[living.bindings.curtain];
  const selected=watching?'movie':state[modeId]==='night'?'sleep':state[modeId];
  for(const btn of all('[data-action]'))pressed(btn,selected===btn.dataset.action);
}
