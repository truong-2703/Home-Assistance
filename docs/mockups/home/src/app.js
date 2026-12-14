const $=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const canvas=$('canvas');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tablet=matchMedia('(min-width: 700px)');
const wide=matchMedia('(min-width: 1024px)');
const sideways=matchMedia('(min-width: 568px) and (max-width: 1023px) and (max-height: 500px)');
const motion={turn:0,tilt:0,x:0,y:0};
let pins={},renderer,frame={},raf=0,lastTime=0,dragging=false,toastTimer;
let airStart=0,airUntil=0,flowing=false;
const lastTab={};

function toast(message='Chưa có trong bản mẫu'){
  const el=$('.toast');
  el.textContent=message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('show'),2100);
}
function ask(title,detail,choices,cancel='Đóng'){
  const dialog=$('dialog');
  $('#question').textContent=title;
  $('#detail').textContent=detail;
  $('#options').replaceChildren();
  for(const [label,action] of choices){
    const btn=document.createElement('button');
    btn.textContent=label;
    btn.onclick=()=>{dialog.close();action()};
    $('#options').append(btn);
  }
  $('#cancel').textContent=cancel;
  $('#cancel').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
  $('#cancel').focus();
}
function promptPending(){
  if(hazards().length)return;
  if(state[modeId]==='away'&&leftOn().length){
    const ids=leftOn();
    const names=ids.map(id=>devices[id].name.replace('Ổ cắm ','')).join(' và ');
    ask('Ổ cắm bếp vẫn bật','Bạn có muốn tắt ổ cắm '+names+' không?',
      [['Tắt ngay',()=>{setState(Object.fromEntries(ids.map(id=>[id,false])));toast('Đã tắt ổ cắm')}]],'Giữ nguyên');
  }else if(state[modeId]==='night'&&!state[lockId]){
    ask('Cửa chính chưa khóa','Bạn có muốn khóa cửa không?',[['Khóa cửa',()=>setState({[lockId]:true})]],'Để sau');
  }
}
function testHazard(){
  ask('Thử cảnh báo','Chỉ mô phỏng trong bản mẫu. Kết thúc thử sẽ giữ nguyên trạng thái đèn, điều hòa và khóa.',[
    ['Có khói',()=>setState({[smokeId]:true,[gasId]:false})],
    ['Rò rỉ gas',()=>setState({[smokeId]:false,[gasId]:true})],
    ['Hết sự cố',()=>setState({[smokeId]:false,[gasId]:false})]
  ]);
}
function showRooms(open){
  $('#switcher').setAttribute('aria-expanded',String(open));
  $('#rooms').hidden=!open;
}
function syncLayout(){
  const room=current(),home=room===overview;
  const web=!sideways.matches&&tablet.matches&&(!wide.matches||ui.view==='web');
  document.body.classList.toggle('sideways',sideways.matches);
  for(const el of all('[data-view]'))pressed(el,ui.view===el.dataset.view);
  if(document.body.classList.contains('web')!==web){
    showRooms(false);
    document.body.classList.toggle('web',web);
    $(web?'header':'.toast').before($('nav'));
  }
  const target=web?$('.tools'):$('.hero');
  if($('#test').parentElement!==target)target.prepend($('#test'));
  $('#tabs').hidden=web||home;
  if(home)return;
  for(const [key,label] of Object.entries(tabLabels)){
    const panel=$('#'+key),btn=$('#tab-'+key),active=ui.tab===key;
    panel.hidden=!btn||(!web&&!active);
    if(!btn)continue;
    if(web){
      panel.removeAttribute('role');panel.removeAttribute('aria-labelledby');
      panel.setAttribute('aria-label',label);btn.removeAttribute('aria-selected');
    }else{
      panel.setAttribute('role','tabpanel');panel.removeAttribute('aria-label');
      panel.setAttribute('aria-labelledby',btn.id);
      btn.setAttribute('aria-selected',String(active));
    }
    btn.tabIndex=!web&&active?0:-1;
  }
}
function syncUI(){
  const room=current();
  document.body.dataset.theme=ui.theme;
  $('meta[name="theme-color"]').content=ui.theme==='brand'?'#102420':'#211b19';
  for(const el of all('.palettes button'))pressed(el,ui.theme===el.dataset.theme);
  $('#theme').setAttribute('aria-label',ui.theme==='brand'?'Đổi sang bảng màu Ấm':'Đổi sang bảng màu TruongHA');
  const alert=hazards().length>0;
  $('#test').classList.toggle('danger',alert);
  $('#test span').textContent=alert?'Cảnh báo · '+hazardLabel():'Thử cảnh báo';
  $('#test').title=$('#test span').textContent;
  $('#test').setAttribute('aria-label',alert?'Thử cảnh báo · '+hazardLabel():'Thử cảnh báo');
  if(room===overview)updateDashboard();
  else updateControls(room);
  const v=local();
  const cooling=!!(v.ac&&v.target<v.temperature);
  if(cooling&&!flowing){airStart=performance.now();airUntil=airStart+1680}
  flowing=cooling;
  schedule();
}
function schedule(){
  if(!raf&&!document.hidden)raf=requestAnimationFrame(draw);
}
function draw(time){
  raf=0;
  if(document.hidden)return;
  let busy=false;
  const dt=lastTime?clamp(time-lastTime,1,54):16;
  lastTime=time;
  function ease(value,end,ms,precision=.0009){
    if(reduced.matches||value===undefined||Math.abs(value-end)<precision)return end;
    busy=true;
    return end+(value-end)*Math.exp(-dt/ms);
  }
  for(const [k,v] of Object.entries(levels()))frame[k]=ease(frame[k],v,dragging?35:k==='curtain'?182:96);
  motion.turn=ease(motion.turn,motion.x,dragging?45:140,.00015);
  motion.tilt=ease(motion.tilt,motion.y,dragging?45:140,.00015);
  const room=current();
  if(room!==overview){
    for(const key of [...room.lamps,...(room.plugs||[])]){
      const el=$('#'+key);
      el.style.setProperty('--level',frame[key]);
      if(room===living)el.querySelector('b').textContent=Math.round(frame[key]*100)+'%';
    }
    if(room!==kitchen){
      $('.window').style.setProperty('--open',frame.curtain);
      $('.handle b').textContent=room===living?Math.round(frame.curtain*100)+'%':state[room.bindings.curtain]?'Mở':'Đóng';
    }
  }
  const warmth=room===overview? 0.35+lights.reduce((n,id)=>n+frame[id],0)*.122:
    room===living? 0.06+frame.main*.67+frame.accent*.29+frame.curtain*.16:
    room===master? 0.12+frame.main*.51+frame.night*.31+frame.curtain*.13:.24+frame.main*.67;
  $('main').style.setProperty('--warmth',Math.min(1,warmth));
  $('main').style.setProperty('--movie',(frame.tv||frame[living.bindings.tv]||0)*.58);
  const air=renderer&&flowing&&!reduced.matches&&time<airUntil;
  if(renderer){
    try{renderer.draw(frame,motion.turn,motion.tilt,air?time-airStart:1680,reduced.matches)}
    catch(err){unavailable(err)}
  }
  if(busy||air)schedule();
  else lastTime=0;
}
function unavailable(error){
  console.warn('Không hiển thị được mô hình 3D',error);
  renderer=null;
  canvas.hidden=$('#pins').hidden=true;
  $('.fallback').hidden=false;
}
function enableRenderer(){
  try{
    renderer=createRenderer(canvas);
    canvas.hidden=$('#pins').hidden=false;
    $('.fallback').hidden=true;
    schedule();
  }catch(error){unavailable(error)}
}

function setState(patch={}){
  if(!patch||typeof patch!=='object')return getState();
  const before=hazardLabel();
  patchEntities(patch);
  if(Object.hasOwn(presets,patch.scene))livingScene(patch.scene);
  if(patch.scene===null)ui.scene=null;
  const action=Object.hasOwn(homeScenes,patch.homeScene)?patch.homeScene:null;
  if(action)homeScene(action);
  if(['warm','brand'].includes(patch.theme))ui.theme=patch.theme;
  if(['phone','web'].includes(patch.view))ui.view=patch.view;
  if(current().groups?.includes(patch.tab))ui.tab=patch.tab;
  if(before!==hazardLabel()){
    if(current()===kitchen)ui.tab='sensors';
    if(current()===overview)$('#dashboard').scrollTop=0;
  }
  if(patch.tab||patch.view||before!==hazardLabel())syncLayout();
  syncUI();
  if(action==='away'||action==='sleep')promptPending();
  if(before!==hazardLabel())toast(hazards().length?'Cảnh báo '+hazardLabel()+' ở bếp · Còi đang bật':'Đã hết sự cố');
  return getState();
}
function setLocal(patch){
  if(current()===overview)return;
  applyLocal(current(),patch);syncUI();
}
function toggle(key){
  const value=local()[key];
  const next=current()===living&&remembered[key]?(value?0:remembered[key]):!value;
  setLocal({[key]:next});
}
function mount(room,initial=false){
  if(!initial&&room===current())return;
  if(current().groups)lastTab[ui.room]=ui.tab;
  ui.room=room.id;ui.tab=lastTab[room.id]||'lights';
  showRooms(false);
  if($('dialog').open)$('dialog').close();
  $('.toast').classList.remove('show');
  frame={};flowing=false;dragging=false;
  Object.assign(motion,{turn:0,tilt:0,x:0,y:0});
  setupControls(room);syncLayout();syncUI();
  if(!initial){
    const title=room===overview?$('#dashboard h1'):document.body.classList.contains('web')?$('#switcher'):$('header h1');
    title.focus({preventScroll:true});
    if(!reduced.matches&&$('.hero').animate)
      $('.hero').animate([{opacity:.38,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:245,easing:'ease-out'});
  }
}
function resolveRoom(id){
  const key=String(id).replace(/^#/,'');
  return Object.hasOwn(byId,key)?byId[key]:rooms.find(r=>r.area===key)||
    (key==='phong-master'||key==='master'?master:overview);
}
function openRoom(id){
  const room=resolveRoom(id);
  if(!room.build){toast('Sẽ dựng ở đợt 2');return}
  if(room===current()){
    if(room===overview)$('#dashboard').scrollTop=0;
    return;
  }
  location.hash=room.id;
  mount(room);
}
function route(initial=false){
  const room=resolveRoom(location.hash);
  mount(room.build?room:overview,initial);
  if(!room.build)toast('Sẽ dựng ở đợt 2');
}

for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
for(const [key,label] of Object.entries({home:'Nhà',devices:'Thiết bị',energy:'Năng lượng',calendar:'Lịch',me:'Tôi'})){
  $('nav').insertAdjacentHTML('beforeend',`<button id="${key}" aria-label="${label}">${icon(key)}${label}</button>`);
}
$('#home').setAttribute('aria-current','page');
for(const el of all('nav button'))el.onclick=()=>el.id==='home'?openRoom('nha'):toast();
$('#switcher').onclick=()=>showRooms($('#rooms').hidden);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#rooms').hidden){showRooms(false);$('#switcher').focus()}
});
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
  if(!$('#rooms').hidden&&!$('.room').contains(e.target))showRooms(false);
});
for(const el of all('[data-view]'))el.onclick=()=>setState({view:el.dataset.view});
$('#back').onclick=()=>openRoom('nha');
$('#off').onclick=()=>{
  if(current()===living)livingScene('off');
  else applyLocal(current(),Object.fromEntries([...current().lamps,...(current().plugs||[]),'ac','curtain'].map(k=>[k,false])));
  syncUI();toast('Đã tắt thiết bị trong phòng');
};
for(const el of all('.palettes button'))el.onclick=()=>setState({theme:el.dataset.theme});
$('#theme').onclick=()=>{
  setState({theme:ui.theme==='warm'?'brand':'warm'});
  toast(ui.theme==='warm'?'Ấm':'TruongHA');
};
$('#test').onclick=testHazard;
for(const el of all('[data-open]'))el.onclick=()=>setLocal({curtain:+el.dataset.open});
for(const el of all('[data-step]'))el.onclick=()=>setLocal({target:local().target+Number(el.dataset.step)});
$('#acPower').onclick=()=>toggle('ac');
$('#tv').onclick=$('#tvFallback').onclick=()=>toggle('tv');
keyboardSlider($('.window'),'curtain');
gesture($('.window'),(s,dx)=>{
  if(current()!==living)return;
  const offset=s.x-s.box.left-s.box.width/2;
  if(!s.side)s.side=Math.abs(offset)<36&&s.origin.curtain===0?Math.sign(dx):Math.sign(offset)||1;
  setLocal({curtain:s.origin.curtain+s.side*dx*200/(s.box.width-38)});
});
gesture(canvas,(s,dx,dy)=>{
  motion.x=clamp(dx*.0021,-.18,.18);motion.y=clamp(dy*.0012,-.075,.075);schedule();
},()=>{motion.x=motion.y=0});
canvas.onclick=e=>{
  if(current()===overview){
    const room=renderer?.pick(e.clientX,e.clientY);
    if(room)openRoom(room.id);
  }
};
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();unavailable('WebGL')});
canvas.addEventListener('webglcontextrestored',enableRenderer);
window.addEventListener('hashchange',()=>route());
window.addEventListener('resize',schedule);
document.addEventListener('visibilitychange',schedule);
for(const media of [tablet,wide,sideways])media.addEventListener('change',()=>{syncLayout();schedule()});
reduced.addEventListener('change',schedule);
new ResizeObserver(schedule).observe($('.hero'));
livingScene('evening');
applyLocal(master,{main:true,night:true,curtain:true});
applyLocal(kitchen,{main:true});
setupDashboard();
route(true);
enableRenderer();
window.__home={getState,setState,open:openRoom,
  renderInfo:()=>({...renderer?.info()||{webgl:false,frames:0},room:ui.room,idle:!raf,reducedMotion:reduced.matches})};
