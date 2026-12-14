const $=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const devices=roomModel();
const lights=['main','accent'];
const canvas=$('canvas');
const pins={};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tablet=matchMedia('(min-width: 700px)');
const wide=matchMedia('(min-width: 1024px)');
const sideways=matchMedia('(min-width: 568px) and (max-width: 1023px) and (max-height: 500px)');

for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
for(const [key,{name}] of Object.entries(devices)) {
  const pin=document.createElement('button');
  pin.innerHTML='<span>'+icon(key)+'</span>';
  pin.className='pin';
  pin.title=name;
  pin.setAttribute('aria-label',name);
  pin.onclick=()=>toggle(key);
  pins[key]=pin;
  $('#pins').append(pin);
}
for(const [key,label] of Object.entries(tabs)){
  $('#tabs').insertAdjacentHTML('beforeend',
    `<button role="tab" id="tab-${key}" aria-controls="${key}">${icon(key)}${label}</button>`);
}
for(const key of lights){
  const name=devices[key].name;
  $('#lights').insertAdjacentHTML('beforeend',`
    <div class="tile glass" id="${key}">
      <button aria-label="${name}"><i class="disc">${icon(key)}</i><i class="switch"></i>
        <strong>${name}</strong>
      </button>
      <div class="dimmer" role="slider" aria-label="Độ sáng ${name}" tabindex="0"
           aria-valuemin="0" aria-valuemax="100">
        <i class="track"><i></i></i><b></b>
      </div>
    </div>`);
}
for(const [key,label] of Object.entries(scenes)) {
  $('#scenes').insertAdjacentHTML('beforeend',
    `<button class="glass" data-scene="${key}"><i class="disc">${icon(key==='off'?'power':key)}</i>
    <strong>${label}</strong><i class="check">${icon('check')}</i></button>`);
}
for(const [key,label] of Object.entries({home:'Nhà',devices:'Thiết bị',energy:'Năng lượng',calendar:'Lịch',me:'Tôi'})){
  $('nav').insertAdjacentHTML('beforeend',`<button id="${key}" aria-label="${label}">${icon(key)}${label}</button>`);
}
$('#home').setAttribute('aria-current','page');

function unavailable(){
  $('canvas').hidden=true;
  $('#pins').hidden=true;
  $('.fallback').hidden=false;
  return null;
}
let room;
try {room=createRoom(canvas,pins,devices)}
catch(error) {
  console.warn('Không khởi tạo được phòng 3D',error);
  room=unavailable();
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  room=unavailable();
});
canvas.addEventListener('webglcontextrestored',()=>{
  try {
    room=createRoom(canvas,pins,devices);
    canvas.hidden=false;
    $('#pins').hidden=false;
    $('.fallback').hidden=true;
    schedule();
  }catch{room=unavailable()}
});

const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on));
function showRooms(open){
  $('#switcher').setAttribute('aria-expanded',String(open));
  $('#rooms').hidden=!open;
}
function syncLayout(){
  const web=!sideways.matches&&tablet.matches&&(!wide.matches||state.view==='web');
  document.body.classList.toggle('sideways',sideways.matches);
  for(const el of all('[data-view]'))pressed(el,state.view===el.dataset.view);
  if(document.body.classList.contains('web')!==web){
    showRooms(false);
    document.body.classList.toggle('web',web);
    // Keep keyboard order in step with the position of the navigation.
    $(web?'header':'.toast').before($('nav'));
  }
  $('#tabs').hidden=web;
  for(const [key,label] of Object.entries(tabs)){
    const panel=$('#'+key), btn=$('#tab-'+key), active=state.tab===key;
    panel.hidden=!web&&!active;
    if(web){
      panel.removeAttribute('role');
      panel.removeAttribute('aria-labelledby');
      panel.setAttribute('aria-label',label);
      btn.removeAttribute('aria-selected');
    }else{
      panel.setAttribute('role','tabpanel');
      panel.removeAttribute('aria-label');
      panel.setAttribute('aria-labelledby',btn.id);
      btn.setAttribute('aria-selected',String(active));
    }
    btn.tabIndex=!web&&active?0:-1;
  }
}
function syncUI() {
  document.body.dataset.theme=state.theme;
  $('meta[name="theme-color"]').content=state.theme==='brand'?'#102420':'#211b19';
  for(const el of all('[data-theme]:not(body)'))pressed(el,state.theme===el.dataset.theme);
  $('#theme').setAttribute('aria-label',state.theme==='brand'?'Đổi sang bảng màu Ấm':'Đổi sang bảng màu TruongHA');
  for(const [key,pin] of Object.entries(pins)){
    pressed(pin,state[key]);
    const detail=lights.includes(key)?state[key]+'%':key==='curtain'?'mở '+state.curtain+'%':state[key]?'bật':'tắt';
    pin.title=devices[key].name+' · '+detail;
    pin.setAttribute('aria-label',pin.title);
  }
  $('#tvFallback').textContent='TV · '+(state.tv?'Bật':'Tắt');
  pressed($('#tvFallback'),state.tv);
  pressed($('#tv'),state.tv);
  $('#off').classList.toggle('quiet',!state.ac&&!state.main&&!state.tv&&!state.accent);
  for(const key of lights) {
    const el=$('#'+key);
    el.classList.toggle('on',!!state[key]);
    pressed(el.querySelector('button'),state[key]);
    const slider=el.querySelector('.dimmer');
    slider.setAttribute('aria-valuenow',state[key]);
    slider.setAttribute('aria-valuetext',state[key]+'%');
  }
  $('.window').setAttribute('aria-valuenow',state.curtain);
  $('.window').setAttribute('aria-valuetext','Mở '+state.curtain+'%');
  for(const el of all('[data-open]'))pressed(el,+el.dataset.open===state.curtain);
  pressed($('#acPower'),state.ac);
  $('#acPower span').textContent=state.ac?(state.target<state.temperature?'Đang làm mát':'Đã đạt nhiệt độ'):'Điều hòa đang tắt';
  $('output').innerHTML=state.target+'<small>°C</small>';
  for(const el of all('[data-step]'))el.disabled=+el.dataset.step===1?state.target>=30:state.target<=16;
  for(const el of all('[data-scene]'))pressed(el,state.scene===el.dataset.scene);
}

// The only mutable device state is "state". This cache contains interpolated
// samples for one frame, shared by screen controls, lighting and fabric.
const frame=levels();
const shown={};
const motion={turn:0,tilt:0,x:0,y:0};
let raf=0,lastTime=0,airTimer=0,dragging=false;
function schedule(){
  clearTimeout(airTimer);
  if(!raf)raf=requestAnimationFrame(draw);
}
function draw(time) {
  raf=0;
  let busy=false;
  const dt=lastTime?clamp(time-lastTime,1,54):16;
  lastTime=time;
  function ease(value,end,ms,precision=.0009) {
    if(reduced.matches||Math.abs(value-end)<precision)return end;
    busy=true;
    return end+(value-end)*Math.exp(-dt/ms);
  }
  for(const [k,v] of Object.entries(levels())){
    frame[k]=ease(frame[k],v,dragging?35:k==='curtain'?182:96);
  }
  motion.turn=ease(motion.turn,motion.x,dragging?45:140,.00015);
  motion.tilt=ease(motion.tilt,motion.y,dragging?45:140,.00015);
  for(const key of lights) {
    if(shown[key]===frame[key])continue;
    const el=$('#'+key);
    el.style.setProperty('--level',frame[key]);
    el.querySelector('b').textContent=Math.round(frame[key]*100)+'%';
  }
  if(shown.curtain!==frame.curtain) {
    $('.window').style.setProperty('--open',frame.curtain);
    $('.handle b').textContent=Math.round(frame.curtain*100)+'%';
  }
  if(['curtain','main','accent'].some(k=>shown[k]!==frame[k]))
    $('main').style.setProperty('--warmth',.06+frame.main*.67+frame.accent*.29+frame.curtain*.16);
  if(shown.tv!==frame.tv)$('main').style.setProperty('--movie',frame.tv*.58);
  Object.assign(shown,frame);
  if(room) {
    try {room.draw(frame,motion.turn,motion.tilt,time,reduced.matches)}
    catch(error) {
      console.warn('Không hiển thị được mô hình',error);
      room=unavailable();
    }
  }
  if(busy) schedule();
  else {
    lastTime=0;
    if(room&&state.ac&&state.target<state.temperature&&!reduced.matches)
      airTimer=setTimeout(schedule,38);
  }
}
function setState(partial) {
  if(partial&&change(partial)) {
    if(partial.view||partial.tab)syncLayout();
    syncUI();
    schedule();
  }
  return {...state};
}
function toggle(key) {
  const next=lights.includes(key)?(state[key]?0:remembered[key]):
    key==='curtain'?(state.curtain?0:100):!state[key];
  setState({[key]:next});
}

let toastTimer;
function toast(message='Chưa có trong bản mẫu') {
  const el=$('.toast');
  el.textContent=message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('show'),1800);
}
for(const el of all('nav button'))el.onclick=()=>{
  if(el.id!=='home')toast();
  else if(!$('#tabs').hidden)setState({tab:'lights'});
};
$('#switcher').onclick=()=>showRooms($('#rooms').hidden);
for(const el of all('#rooms button'))el.onclick=()=>{
  showRooms(false);
  $('#switcher').focus();
  if(!el.hasAttribute('aria-current'))toast();
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#rooms').hidden){
    showRooms(false);
    $('#switcher').focus();
  }
});
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
  if(!$('#rooms').hidden&&!$('.room').contains(e.target))showRooms(false);
});
for(const el of all('[data-view]'))el.onclick=()=>setState({view:el.dataset.view});
$('#back').onclick=()=>state.tab==='lights'?toast():setState({tab:'lights'});
$('#off').onclick=()=>{setState({scene:'off'});toast('Đã tắt hết thiết bị')};
for(const el of all('.palettes button'))el.onclick=()=>setState({theme:el.dataset.theme});
$('#theme').onclick=()=>{
  setState({theme:state.theme==='warm'?'brand':'warm'});
  toast(state.theme==='warm'?'Ấm':'TruongHA');
};
for(const btn of all('[role=tab]')) {
  btn.onclick=()=>setState({tab:btn.getAttribute('aria-controls')});
  btn.onkeydown=e=>{
    const list=Object.keys(tabs), i=list.indexOf(state.tab);
    const idx={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key];
    if(idx===undefined)return;
    e.preventDefault();
    setState({tab:list[idx]});
    $('#tab-'+state.tab).focus();
  };
}
for(const el of all('[data-scene]'))el.onclick=()=>setState({scene:el.dataset.scene});
for(const el of all('[data-open]'))el.onclick=()=>setState({curtain:+el.dataset.open});
for(const el of all('[data-step]'))el.onclick=()=>setState({target:state.target+Number(el.dataset.step)});
$('#acPower').onclick=()=>toggle('ac');
$('#tv').onclick=$('#tvFallback').onclick=()=>toggle('tv');

// Capture just one pointer. Keep native keyboard clicks but discard the click
// synthesized after a horizontal drag, including when it ends outside the tile.
function gesture(el,move,finish=()=>{}) {
  let start=null,skip=false;
  el.addEventListener('pointerdown',e=>{
    if(start||!e.isPrimary||e.button!==0)return;
    const box=el.getBoundingClientRect();
    start={id:e.pointerId,x:e.clientX,y:e.clientY,box,moved:false,origin:{...state}};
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
function keyboardSlider(el,key) {
  el.onkeydown=e=>{
    const value=state[key];
    const n={ArrowLeft:value-1,ArrowRight:value+1,ArrowDown:value-1,ArrowUp:value+1,
      PageDown:value-10,PageUp:value+10,Home:0,End:100}[e.key];
    if(n!==undefined){e.preventDefault();setState({[key]:n})}
    else if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle(key)}
  };
}
for(const key of lights) {
  const tile=$('#'+key);
  keyboardSlider(tile.querySelector('.dimmer'),key);
  gesture(tile,(s,dx,dy,x)=>{
    const track=tile.querySelector('.track').getBoundingClientRect();
    const value=s.y>track.top-22?(x-track.left)/track.width*100:
      s.origin[key]+dx/(s.box.width*.72)*100;
    setState({[key]:value});
  });
  tile.onclick=()=>toggle(key);
}
keyboardSlider($('.window'),'curtain');
gesture($('.window'),(s,dx)=>{
  const offset=s.x-s.box.left-s.box.width/2;
  if(!s.side) {
    s.side=Math.abs(offset)<36 && s.origin.curtain===0 ? Math.sign(dx) : Math.sign(offset)||1;
  }
  setState({curtain:s.origin.curtain+s.side*dx*200/(s.box.width-38)});
});
gesture(canvas,(s,dx,dy)=>{
  motion.x=clamp(dx*.0021,-.18,.18);
  motion.y=clamp(dy*.0012,-.075,.075);
  schedule();
},()=>{motion.x=motion.y=0});

window.__room={
  getState:()=>({...state}),setState,
  renderInfo:()=>({...room?.info()||{webgl:false,frames:0},reducedMotion:reduced.matches})
};
new ResizeObserver(schedule).observe($('.hero'));
window.addEventListener('resize',schedule);
for(const media of [tablet,wide,sideways])media.addEventListener('change',()=>{syncLayout();schedule()});
reduced.addEventListener('change',schedule);
syncLayout();
syncUI();
schedule();
