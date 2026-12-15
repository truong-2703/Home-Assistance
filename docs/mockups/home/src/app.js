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

function toast(message,duration=2100){
  const el=$('.toast');
  el.textContent=message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('show'),duration);
}
function ask(title,detail,choices,cancel='Đóng'){
  const dialog=$('dialog');
  $('#snapshot').hidden=true;
  $('#question').textContent=title;
  $('#detail').textContent=detail;
  $('#options').replaceChildren();
  for(const [label,action] of choices){
    const btn=document.createElement('button');
    btn.textContent=label;
    if(['Tắt ngay','Khóa cửa'].includes(label))btn.className='recommended';
    btn.onclick=()=>{dialog.close();action()};
    $('#options').append(btn);
  }
  $('#cancel').textContent=cancel;
  $('#cancel').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
  if(cancel==='Đóng')$('#options button').focus();
  else $('#cancel').focus();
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
let timer;
function syncTimer(){
  clearTimeout(timer);
  const alarm=state[securityId]==='triggered';
  if(!alarm)$('#snapshot').hidden=true;
  const next=nextEvent();
  if(!next)return;
  timer=setTimeout(()=>{
    const previous=state[securityId];
    const ended=next[0];
    advance();
    syncUI();
    if(ended==='walk'&&events.has('path'))toast('Hết chuyển động · Chờ '+pathSeconds+' giây mô phỏng',3200);
    if(ended==='path'&&!events.has('path'))toast('Đã tắt đèn lối đi tự động');
    if(ended==='empty'&&!state[ledId])toast('Phòng vắng 3 phút · LED tắt');
    if(previous==='triggered'&&armed())toast('An ninh trở lại '+security[state[securityId]]);
  },Math.max(0,next[1].due-simNow()));
}
function disarm(){
  if(state[securityId]!=='triggered'){toast('Báo động an ninh đã kết thúc');return}
  setState({[securityId]:'disarmed'});
  toast(state[sirenId]?'Đã tắt an ninh · Còi vẫn kêu do khói hoặc gas':'Đã tắt báo động an ninh');
}
function runTest(name){
  const message=simulate(name);
  if(current()===hallway)ui.tab=name==='door'?'entry':'sensors';
  if(current()===overview)$('#dashboard').scrollTop=0;
  syncLayout();syncUI();toast(message,3900);
}
function testSituation(){
  const alarm=state[securityId]==='triggered';
  const actions=[
    ['Có khói',()=>setState({[smokeId]:true,[gasId]:false})],
    ['Rò rỉ gas',()=>setState({[smokeId]:false,[gasId]:true})],
    ['Hết sự cố',()=>setState({[smokeId]:false,[gasId]:false})],
    ['Cửa bị mở khi đi vắng hoặc ban đêm',()=>runTest('door')],
    ['Đi lại ban đêm',()=>runTest('walk')]
  ];
  const hints=['Chỉ mô phỏng. Chọn Đi vắng hoặc Đi ngủ trước khi thử cửa. Chọn Đi ngủ trước khi thử đi lại.'];
  if(hazards().length)hints.push('Hết sự cố chỉ xóa khói và gas.');
  if(alarm){
    actions.unshift(['Tắt báo động an ninh',disarm]);
    hints[0]='Ảnh giả lập có người ở cửa. Cửa đóng lại sau 4 giây. Sau 10 phút, an ninh tự trở về chế độ cũ nếu chưa tắt.';
  }
  if(current()===rental){
    actions.unshift(['Có người vào phòng trọ khi trời tối',()=>runTest('enter')],
      ['Đang ngồi thì trời tối dần',()=>runTest('dusk')],['Người rời phòng',()=>runTest('leave')]);
    hints.push('LED dùng giờ máy. Từ 22:30 đến trước 06:00, đèn tự bật ở 10%.');
  }
  const wait=[...events].filter(([id])=>['walk','path','empty','dark','alarm','dusk'].includes(id))
    .sort((a,b)=>a[1].due-b[1].due)[0];
  if(wait){
    const event=wait[1],seconds=Math.max(0,Math.ceil((event.due-simNow())/1000));
    actions.unshift(['Mô phỏng thêm '+seconds+' giây · '+event.label,()=>{
      if(events.get(wait[0])!==event){toast('Đã qua mốc chờ');return}
      const delta=Math.max(0,event.due-simNow());
      advance(delta);syncUI();
      toast('Mô phỏng thêm '+Math.ceil(delta/1000)+' giây · '+event.label);
    }]);
  }
  ask('Thử tình huống',hints.join(' '),actions);
  $('#snapshot').hidden=!alarm;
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
  $('#tabs').hidden=web||home||ui.page!=='nha';
  if(home||ui.page!=='nha')return;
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
    if(key==='sensors')panel.tabIndex=web?-1:0;
    btn.tabIndex=!web&&active?0:-1;
  }
}
function syncUI(){
  syncTimer();
  const room=current();
  document.body.dataset.theme=ui.theme;
  $('meta[name="theme-color"]').content=ui.theme==='brand'?'#102420':'#211b19';
  for(const el of all('.palettes button'))pressed(el,ui.theme===el.dataset.theme);
  $('#theme').setAttribute('aria-label',ui.theme==='brand'?'Đổi sang bảng màu Ấm':'Đổi sang bảng màu TruongHA');
  const alert=alertActive(),label=hazardLabel()||'Cửa chính';
  $('#test').classList.toggle('danger',alert);
  $('#test span').textContent=alert?'Cảnh báo · '+label:'Thử tình huống';
  $('#test').title=$('#test span').textContent;
  $('#test').setAttribute('aria-label',$('#test').title+(alert?' · Thử tình huống':''));
  updateBadge();
  if(ui.page!=='nha'){
    updatePage();
    return;
  }
  if(room===overview)updateDashboard();
  else updateControls(room);
  const v=local();
  const cooling=!!(v.ac&&v.target<v.temperature);
  if(cooling&&!flowing){airStart=performance.now();airUntil=airStart+1680}
  flowing=cooling;
  schedule();
}
function schedule(){
  if(ui.page==='nha'&&!raf&&!document.hidden)raf=requestAnimationFrame(draw);
}
function draw(time){
  raf=0;
  if(document.hidden||ui.page!=='nha')return;
  let busy=false;
  const dt=lastTime?clamp(time-lastTime,1,54):16;
  lastTime=time;
  function ease(value,end,ms,precision=.0009){
    if(reduced.matches||value===undefined||Math.abs(value-end)<precision)return end;
    busy=true;
    return end+(value-end)*Math.exp(-dt/ms);
  }
  for(const [k,v] of Object.entries(levels())){
    if(k==='led'&&ledRate&&frame[k]!==undefined&&!reduced.matches){
      const step=dt*ledRate;
      frame[k]=Math.abs(v-frame[k])<=step?v:frame[k]+Math.sign(v-frame[k])*step;
      if(frame[k]!==v)busy=true;
    }else frame[k]=ease(frame[k],v,dragging?35:k==='curtain'?182:96);
  }
  motion.turn=ease(motion.turn,motion.x,dragging?45:140,.00015);
  motion.tilt=ease(motion.tilt,motion.y,dragging?45:140,.00015);
  const room=current();
  if(room!==overview){
    for(const key of [...room.lamps,...(room.plugs||[])]){
      const el=$('#'+key);
      el.style.setProperty('--level',frame[key]);
      if(room.lamps.includes(key))el.querySelector('b').textContent=Math.round(frame[key]*100)+'%';
    }
    if(room.bindings.curtain){
      $('.window').style.setProperty('--open',frame.curtain);
      $('.handle b').textContent=room===living?Math.round(frame.curtain*100)+'%':state[room.bindings.curtain]?'Mở':'Đóng';
    }
  }
  const warmth=room===overview? .045+lights.reduce((n,id)=>n+frame[id],0)*.193:
    room===rental? .06+frame.led*.18:
    room===living? 0.06+frame.main*.67+frame.accent*.29+frame.curtain*.16:
    room===master? 0.12+frame.main*.51+frame.night*.31+frame.curtain*.13:.075+frame.main*.835;
  $('main').style.setProperty('--radiance',frame.led||0);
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
  renderer?.dispose();renderer=null;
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
  const action=Object.hasOwn(homeScenes,patch.homeScene)&&!alertActive()?patch.homeScene:null;
  if(patch.homeScene&&alertActive())toast(alertMessage);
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
  if(before!==hazardLabel())toast(hazards().length?'Cảnh báo '+hazardLabel()+' ở bếp · Còi đang bật':state[sirenId]?'Bếp bình thường · An ninh vẫn báo động':'Đã hết sự cố');
  return getState();
}
function setLocal(patch){
  if(current()===overview)return;
  applyLocal(current(),patch);syncUI();
}
function toggle(key){
  const value=local()[key];
  setLocal({[key]:!value});
}
function mount(room,initial=false,page='nha'){
  if(!initial&&room===current()&&ui.page===page)return;
  if(current().groups)lastTab[ui.room]=ui.tab;
  ui.page=page;
  ui.room=room.id;ui.tab=lastTab[room.id]||'lights';
  showRooms(false);
  if($('dialog').open)$('dialog').close();
  $('.toast').classList.remove('show');
  frame={};flowing=false;dragging=false;
  Object.assign(motion,{turn:0,tilt:0,x:0,y:0});
  const model=page==='nha';
  clearTimeout(clockTimer);
  refreshPage=null;
  $('#sheet').replaceChildren();
  $('#page').hidden=model;
  $('.hero').hidden=$('.hint').hidden=!model;
  document.body.dataset.page=page;
  selectNav(page);
  if(model){
    setupControls(room);
    if(renderer===undefined)enableRenderer();
  }else{
    if(raf)cancelAnimationFrame(raf);
    raf=lastTime=0;
    delete document.body.dataset.room;
    $('header').hidden=$('.panels').hidden=$('#dashboard').hidden=true;
    setupPage(page);
  }
  syncLayout();syncUI();
  if(!model){
    $('#scroll').scrollTop=0;
    $('#pageTitle').focus({preventScroll:true});
  }else if(!initial){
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
  const {room,page}=destination(id);
  if(room===current()&&page===ui.page){
    if(page!=='nha')$('#scroll').scrollTop=0;
    else if(room===overview)$('#dashboard').scrollTop=0;
    return;
  }
  location.hash=page==='nha'?room.id:page;
  mount(room,false,page);
}
function route(initial=false){
  const {room,page}=destination(location.hash);
  mount(room,initial,page);
}

for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
for(const [page,{key,label}] of Object.entries(navigation)){
  $('nav').insertAdjacentHTML('beforeend',`<button id="${key}" aria-label="${label}">${icon(key)}${label}</button>`);
  $('#'+key).onclick=()=>openRoom(page);
}
$('#me').insertAdjacentHTML('beforeend','<b id="badge" hidden></b>');
$('#warning').onclick=()=>openRoom('nha');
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
$('#test').onclick=testSituation;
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
canvas.addEventListener('webglcontextrestored',()=>{
  renderer=undefined;
  if(ui.page==='nha')enableRenderer();
});
window.addEventListener('hashchange',()=>route());
window.addEventListener('resize',schedule);
document.addEventListener('visibilitychange',()=>{
  if(ui.page==='nha')schedule();
  else if(!document.hidden)syncUI();
});
for(const media of [tablet,wide,sideways])media.addEventListener('change',()=>{syncLayout();schedule()});
quietMotion=reduced.matches;
reduced.addEventListener('change',()=>{quietMotion=reduced.matches;schedule()});
new ResizeObserver(schedule).observe($('.hero'));
startEvening();
setupDashboard();
route(true);
window.__home={getState,setState,open:openRoom,
  renderInfo:()=>({...renderer?.info()||{webgl:false,frames:0},room:ui.room,page:ui.page,idle:!raf,reducedMotion:reduced.matches})};
