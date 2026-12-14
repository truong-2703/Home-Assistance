const navigation={
  nha:{key:'home',label:'Nhà'},
  'thiet-bi':{key:'devices',label:'Thiết bị',setup:setupDevices},
  'nang-luong':{key:'energy',label:'Năng lượng',setup:setupEnergy},
  lich:{key:'calendar',label:'Lịch',setup:setupSchedule},
  toi:{key:'me',label:'Tôi',setup:setupMe}
};
function destination(id){
  const key=String(id).replace(/^#/,'');
  return {room:resolveRoom(key),page:Object.hasOwn(navigation,key)?key:'nha'};
}
function selectNav(page){
  for(const [id,{key}] of Object.entries(navigation)){
    const button=$('#'+key);
    if(page===id)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
}
// Mount controls once per visit. Timers only update values in place.
let refreshPage,clockTimer;
function setupPage(page){
  const {label,setup}=navigation[page];
  document.title='TruongHA · '+label;
  $('#pageTitle').textContent=label;
  refreshPage=setup($('#sheet'));
}
function updatePage(){
  const warnings=hazards().map(id=>id===gasId?'Rò rỉ gas':'Có khói');
  if(state[securityId]==='triggered')warnings.push('Báo động cửa chính');
  $('#warning').hidden=!warnings.length;
  const label=warnings.length?[...warnings,'Mở Nhà'].join(' · '):'';
  if($('#warning span').textContent!==label)$('#warning span').textContent=label;
  refreshPage();
}
const disc=key=>'<i class="disc">'+icon(key)+'</i>';
const switchButton=name=>`<button class="toggle" aria-label="${name}"><i class="switch"></i></button>`;
const actionButton=(name,action,label=name)=>`<button class="action" data-do="${action}" aria-label="${label}">${name}</button>`;
const deviceFilters={all:'Tất cả',on:'Đang bật',lights:'Đèn',ac:'Điều hòa',curtain:'Rèm',plugs:'Ổ cắm & TV',sensors:'An ninh & cảm biến'};
function deviceGroup(room,bindings=room.bindings){
  const icons={temperature:'temp',humidity:'drop',autoLight:'auto',threshold:'lux',security:'sensors'};
  const entries=Object.entries(bindings).map(([key,id])=>{
    const name=({[cameraId]:'Camera cửa chính',[securityId]:'An ninh',[outdoorId]:'Nhiệt độ ngoài trời',
      [lockId]:'Khóa cửa chính'})[id]||deviceName(room,key);
    const category=lights.includes(id)||id===ledId?'lights':acs.includes(id)?'ac':covers.includes(id)?'curtain':
      devices[id]?.watts?'plugs':'sensors';
    return {room,key,id,name,category,symbol:icons[key]||key};
  });
  return {room,entries};
}
const deviceGroups=[
  ...apartment.map(room=>room===hallway?deviceGroup(room,{...room.bindings,camera:cameraId}):deviceGroup(room)),
  deviceGroup(overview,{security:securityId,temperature:outdoorId}),deviceGroup(rental)
];
const inventory=deviceGroups.flatMap(g=>g.entries);
function powered({id,category}){
  return category==='ac'?state[id].on:['lights','plugs'].includes(category)&&!!state[id];
}
function matchesFilter(entry,filter){
  return filter==='all'||(filter==='on'?powered(entry):entry.category===filter);
}
function deviceStatus({key,id,category}){
  const v=state[id];
  if(category==='lights')return v?'Đang bật · '+v+'%':'Đã tắt';
  if(category==='ac')return (v.on?v.sleep?'Ngủ ':'Làm mát ':'Tắt · Đặt ')+degrees(v.target);
  if(category==='curtain')return !v?'Đã đóng':v===true||v===100?'Đã mở':'Mở '+v+'%';
  if(category==='plugs')return v?'Đang bật':'Đã tắt';
  if(id===autoId)return v?'Tự động':'Thủ công';
  if(id===securityId)return security[v];
  if(id===cameraId)return state[securityId]==='triggered'?'Ảnh giả lập · Có người':'Ảnh giả lập · Vắng';
  if(key==='temperature')return degrees(v);
  if(key==='humidity')return v+'%';
  if(id===thresholdId)return v+' lx';
  return reading(key,v);
}
function deviceRow({name,id,room,category,symbol}){
  const label=name+' · '+room.name;
  let controls='';
  if(category==='ac')controls=`<button aria-label="Giảm một độ · ${label}">${icon('minus')}</button>
    <button aria-label="Tăng một độ · ${label}">${icon('plus')}</button>`;
  if(id===lockId||category==='curtain')controls='<button class="action"></button>';
  else if(category!=='sensors'||id===autoId)controls+=switchButton(label);
  else if(id===thresholdId)controls=`<input type="range" min="0" max="200" step="5" aria-label="${label}">`;
  return `<div class="row device" data-entity="${id}">
    ${disc(symbol)}<span><strong>${name}</strong><small></small></span>
    ${controls?'<div class="adjust">'+controls+'</div>':''}
    ${category==='lights'?dimmerControl(label):''}</div>`;
}
function bindDevice(row,entry){
  const {id,key,category,room}=entry;
  const toggle=row.querySelector('.toggle'),action=row.querySelector('.action');
  const slider=row.querySelector('.dimmer'),range=row.querySelector('input');
  const change=value=>setState({[id]:value});
  if(toggle)toggle.onclick=()=>change(id===autoId?!state[id]:!powered(entry));
  if(action)action.onclick=()=>{
    if(id===lockId&&state[id])ask('Mở khóa cửa chính?','Cửa sẽ được mở khóa trong bản mẫu.',[['Mở khóa',()=>change(false)]],'Hủy');
    else change(!state[id]);
  };
  const steps=category==='ac'?[...row.querySelectorAll('button:not(.toggle)')]:[];
  steps.forEach((btn,i)=>btn.onclick=()=>change({target:state[id].target+(i?1:-1)}));
  if(slider){
    keyboardSlider(slider,key,id);
    gesture(slider,(s,dx,dy,x)=>{
      const track=slider.querySelector('.track').getBoundingClientRect();
      change((x-track.left)/track.width*100);
    },syncUI);
    slider.onclick=()=>change(!state[id]);
  }
  if(range)range.oninput=()=>change(+range.value);
  return filter=>{
    const v=state[id],active=powered(entry)||id===autoId&&v;
    if(!dragging)row.hidden=!matchesFilter(entry,filter);
    if(row.hidden)return false;
    row.classList.toggle('on',!!active);
    row.classList.toggle('danger',!!v&&[smokeId,gasId,sirenId].includes(id)||id===securityId&&v==='triggered');
    row.querySelector('small').textContent=deviceStatus(entry);
    if(toggle)pressed(toggle,active);
    if(action){
      action.textContent=id===lockId?v?'Mở khóa':'Khóa cửa':v?'Đóng':'Mở';
      action.setAttribute('aria-label',id===lockId?action.textContent+' · Cửa chính':action.textContent+' rèm · '+room.name);
    }
    steps.forEach((btn,i)=>btn.disabled=v.target===(i?30:16));
    if(slider){
      slider.style.setProperty('--level',v/100);
      slider.setAttribute('aria-valuenow',v);
      slider.setAttribute('aria-valuetext',v+'%');
      slider.querySelector('b').textContent=v+'%';
    }
    if(range){
      if(+range.value!==v)range.value=v;
      range.setAttribute('aria-valuetext',v+' lx');
    }
    return true;
  };
}
function setupDevices(sheet){
  let filter='all';
  sheet.innerHTML=`<div class="between"><span id="count"></span>${actionButton('Tắt đèn căn hộ','off')}</div>
    <div class="filters" role="group" aria-label="Lọc thiết bị">${Object.entries(deviceFilters).map(([key,label])=>
      `<button class="glass" data-filter="${key}">${label}</button>`).join('')}</div>
    <div id="groups">${deviceGroups.map(({room,entries})=>`<section class="glass">
      <h2><button>${icon(room.icon||'home')}${room===overview?'Căn hộ':room.name}
        ${room===rental?'<small>Ngoài căn hộ</small>':''}${icon('right')}</button></h2>
      ${entries.map(deviceRow).join('')}</section>`).join('')}</div>
    <p class="glass card" id="emptyDevices" hidden>Không có thiết bị nào đang bật.</p>`;
  const off=$('[data-do="off"]');
  off.onclick=()=>{setState(Object.fromEntries(lights.map(id=>[id,false])));toast('Đã tắt hết đèn căn hộ')};
  const filters=all('[data-filter]');
  for(const button of filters)button.onclick=()=>{
    filter=button.dataset.filter;
    $('#scroll').scrollTop=0;
    syncUI();
    button.scrollIntoView({inline:'nearest',block:'nearest'});
  };
  const groups=all('#groups section').map((el,i)=>{
    const {room,entries}=deviceGroups[i];
    el.querySelector('button').onclick=()=>openRoom(room.id);
    const update=[...el.querySelectorAll('.device')].map((row,j)=>bindDevice(row,entries[j]));
    return ()=>{
      el.hidden=!update.map(fn=>fn(filter)).some(Boolean);
    };
  });
  return ()=>{
    const focused=document.activeElement;
    $('#count').textContent=inventory.length+' thiết bị · '+inventory.filter(powered).length+' đang bật';
    off.hidden=!lights.some(id=>state[id]);
    for(const button of filters)pressed(button,button.dataset.filter===filter);
    groups.forEach(update=>update());
    $('#emptyDevices').hidden=!!$('#groups section:not([hidden])');
    if(focused?.closest('#sheet [hidden]'))filters.find(btn=>btn.dataset.filter===filter).focus({preventScroll:true});
  };
}
