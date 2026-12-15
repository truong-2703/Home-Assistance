const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const {devices,areas,features}=MODEL;
const modeId='input_select.home_mode', securityId='alarm_control_panel.apartment_security';
const lockId='lock.front_door_lock', sirenId='switch.apartment_siren';
const [smokeId]=features.safety.smoke, [gasId]=features.safety.gas;
const distanceId='input_number.distance_to_home',cameraId='image.front_door_camera';
const powerId='sensor.apartment_power', outdoorId='sensor.outdoor_temperature';
const livingId='phong-khach', masterId='phong-ngu-master';
const presets={
  evening:{main:80,accent:55,curtain:100,tv:false,ac:false,target:25},
  movie:{main:0,accent:24,curtain:0,tv:true,ac:true,target:25},
  sleep:{main:0,accent:0,curtain:0,tv:false,ac:true,target:27},
  off:{main:0,accent:0,curtain:0,tv:false,ac:false}
};
const homeScenes={home:'Ở nhà',away:'Đi vắng',movie:'Xem phim',sleep:'Đi ngủ'};
const tabLabels={lights:'Đèn',curtain:'Rèm',ac:'Điều hòa',scenes:'Ngữ cảnh',plugs:'Ổ cắm',sensors:'Cảm biến'};
const modes={home:'Ở nhà',away:'Đi vắng',night:'Ban đêm'};
const security={disarmed:'Tắt',armed_away:'Đi vắng',armed_night:'Ban đêm',triggered:'Báo động'};
const ledId='light.rental_room_bed_led_strip',presenceId='binary_sensor.rental_room_bed_presence';
const luxId='sensor.rental_room_bed_illuminance',autoId='input_boolean.rental_room_auto_light';
const thresholdId='input_number.rental_room_lux_threshold',contactId=features.security.door;
const pathMotion=features.night_path.motion,flashLights=features.security.flash_lights;
const rentalNames={[ledId]:'Đèn LED',[presenceId]:'Hiện diện',[luxId]:'Độ sáng phòng',[autoId]:'Đèn tự động',[thresholdId]:'Ngưỡng sáng'};
Object.assign(tabLabels,{heat:'Bình nóng lạnh',entry:'Cửa chính',color:'Màu sắc',auto:'Tự động'});
const state={
  [modeId]:'home',[securityId]:'disarmed',[distanceId]:0,
  [ledId]:80,[presenceId]:true,[luxId]:8,[autoId]:true,[thresholdId]:30,ledColor:[255,200,140]
};
const ui={page:'nha',room:'nha',tab:'lights',theme:'warm',view:'web',scene:'evening'};
const remembered={[ledId]:80};
const domain=type=>Object.keys(devices).filter(id=>id.startsWith(type+'.'));
const lights=domain('light'), acs=domain('climate'), covers=domain('cover');
for(const [id,d] of Object.entries(devices)){
  state[id]=lights.includes(id)?0:d.target_temp?{on:false,target:d.target_temp,sleep:false}:d.initial??d.sim_initial??false;
}
function watts(id){
  const d=devices[id],v=state[id];
  if(!d.watts)return 0;
  if(!d.temperature_sensor)return v?d.watts:0;
  return !v.on?0:state[d.temperature_sensor]>v.target?d.watts:d.fan_watts;
}
function estimate(){
  return Object.keys(devices).reduce((sum,id)=>sum+watts(id),MODEL.base);
}
const hazards=()=>[smokeId,gasId].filter(id=>state[id]);
const alertActive=()=>hazards().length>0||state[securityId]==='triggered';
const alertMessage='Đang có cảnh báo. Hãy kiểm tra mục Nhà trước khi thử.';
const leftOn=()=>features.leave_home.ask_before_off.filter(id=>state[id]);
function roomData(area,id,bindings,config={}){
  const info=areas[area];
  const [x,z,X,Z]=info.rects[0],x0=(x+X)/2,z0=(z+Z)/2;
  const points={};
  for(const [name,entity] of Object.entries(bindings)){
    const {twin}=devices[entity];
    if(twin)points[name]={...twin,x:twin.x-x0,z:twin.z-z0};
  }
  return {...info,id,area,bindings,points,...config};
}
function local(room=current()){
  const out={};
  for(const [key,id] of Object.entries(room.bindings||{})){
    const value=state[id];
    if(key==='ac')Object.assign(out,{ac:value.on,target:value.target,sleep:value.sleep});
    else out[key]=value;
  }
  return out;
}
function assign(id,value,flashing=false){
  if(!Object.hasOwn(state,id)||(!id.includes('.')&&id!=='ledColor'))return;
  if(id===distanceId){
    if(Number.isFinite(value)&&value>=0)state[id]=value;
    return;
  }
  if(id===modeId){
    if(Object.hasOwn(modes,value)){
      if(state.guest){
        state.guest=null;
        if(events.delete('guestDoor'))state[contactId]=false;
      }
      state[id]=value;
      if(value!=='night'){
        pathLights.clear();cancelEvent('path');
        if(events.delete('walk'))state[pathMotion]=false;
      }
    }
    return;
  }
  if(id===securityId){
    if(Object.hasOwn(security,value)){
      state[id]=value;
      if(value==='triggered')state[sirenId]=true;
      else{
        cancelEvent('alarm');
        stopFlash(!hazards().length);
        if(!hazards().length)state[sirenId]=false;
      }
    }
    return;
  }
  if(id===sirenId)return;
  if(id==='ledColor'){
    if(Array.isArray(value)&&value.length===3&&value.every(Number.isFinite))
      state[id]=value.map(n=>clamp(Math.round(n),0,255));
    return;
  }
  if(id===thresholdId||id===luxId){
    if(id===luxId&&value===null)state[id]=null;
    else if(Number.isFinite(value))state[id]=id===luxId?clamp(value,0,1000):clamp(Math.round(value/5)*5,0,200);
    return;
  }
  if(acs.includes(id)){
    const old=state[id],v=typeof value==='object'&&value?value:{on:value};
    state[id]={on:v.on===undefined?old.on:!!v.on,
      target:Number.isFinite(v.target)?clamp(Math.round(v.target),16,30):old.target,
      sleep:v.sleep??(v.target!==undefined||v.on===false?false:old.sleep)};
  }else if(lights.includes(id)||id===ledId||id===living.bindings.curtain){
    if(typeof value==='boolean')value=value?(remembered[id]||100):0;
    if(!Number.isFinite(value))return;
    // A newer command supersedes pending changes to this lamp only.
    if(pathLights.delete(id)&&!pathLights.size)cancelEvent('path');
    if(!flashing&&flashingLights.delete(id)&&!flashingLights.size)cancelEvent('flash');
    state[id]=clamp(Math.round(value),0,100);
    if(id===ledId)ledRate=0;
    if(!flashing&&state[id]&&id!==living.bindings.curtain)remembered[id]=state[id];
  }else if(id.startsWith('sensor.')){
    if(Number.isFinite(value))state[id]=value;
  }else state[id]=!!value;
}
function applyLocal(room,patch){
  for(const [key,value] of Object.entries(patch)){
    if(key==='target')assign(room.bindings.ac,{target:value});
    else if(key==='lock')patchEntities({[lockId]:value});
    else if(room.bindings[key])assign(room.bindings[key],value);
  }
  if(room===living)ui.scene=null;
}
function livingScene(name){
  applyLocal(living,presets[name]);
  ui.scene=name;
}
function startEvening(){
  livingScene('evening');
  applyLocal(master,{main:true,night:true,curtain:true});
  applyLocal(kitchen,{main:true});
  applyLocal(kids,{main:70});
  applyLocal(hallway,{main:60});
  applyLocal(bathroom,{main:70});
}
const bulk=(ids,value)=>ids.forEach(id=>assign(id,value));
function homeScene(name){
  const previous=state[modeId];
  const movie=features.movie,bed=features.bedtime;
  if(name!=='movie')assign(securityId,{home:'disarmed',away:'armed_away',sleep:'armed_night'}[name]);
  if(name==='home'){
    assign(modeId,'home');
    return;
  }
  ui.scene=null;
  if(name==='movie'){
    bulk(movie.lights_off,false);
    bulk(movie.lights_on,24);
    bulk(movie.curtains,false);
    assign(movie.tv,true);
    return;
  }
  bulk(lights,false);
  bulk(covers,false);
  bulk(acs,false);
  if(name==='away'){
    assign(modeId,'away');
    state[distanceId]=8;
    bulk(features.leave_home.turn_off,false);
    state[lockId]=true;
    if(previous!=='away')notifyDeparture();
  }else{
    assign(modeId,'night');
    if(events.delete('walk'))state[pathMotion]=false;
    assign(bed.tv,false);
    bulk(bed.acs_sleep,{on:true,sleep:true,target:26});
    if(previous!=='night')notifyBedtime();
  }
}
// Queue simulation events independently of animation frames. A time jump
// advances all pending waits in order, including events created by callbacks.
const events=new Map();
const pathLights=new Set(),flashingLights=new Map();
let ledRate=0,offsetMs=0,atEvent=null,quietMotion=false;
const simNow=()=>atEvent??Date.now()+offsetMs;
function later(key,ms,label,run){
  events.set(key,{due:simNow()+ms,label,run});
}
function cancelEvent(key){events.delete(key)}
function nextEvent(){
  return [...events].sort((a,b)=>a[1].due-b[1].due)[0];
}
function advance(ms=0){
  offsetMs+=ms;
  const until=simNow();
  while(events.size){
    const [key,event]=nextEvent();
    if(event.due>until)break;
    events.delete(key);
    atEvent=event.due;
    try{event.run()}finally{atEvent=null}
  }
}
const pathSeconds=features.night_path.off_after.split(':').reduce((sum,n)=>60*sum+Number(n),0);
const dark=()=>state[luxId]===null||state[luxId]<state[thresholdId];
function autoLed(date=new Date()){
  if(!state[autoId]||!state[presenceId]||!dark()||state[ledId])return;
  // The rental automation uses local wall time, independent of apartment scenes.
  const minutes=date.getHours()*60+date.getMinutes(),night=minutes>=1350||minutes<360;
  state.ledColor=night?[255,120,30]:[255,200,140];
  assign(ledId,night?10:80);
  ledRate=state[ledId]/100/(night?2000:1000);
}
const armed=()=>['armed_away','armed_night'].includes(state[securityId]);
function stopFlash(restore){
  cancelEvent('flash');
  if(restore)for(const [id,level] of flashingLights)assign(id,level,true);
  flashingLights.clear();
}
function intrusion(time){
  const previous=state[securityId],when=previous==='armed_night'?'đang ngủ':'đi vắng';
  assign(securityId,'triggered');
  notify('Cảnh báo cửa chính bị mở!', 'Cửa chính bị mở lúc '+time+' khi cả nhà '+when+'. Đã bật còi và cảnh báo bằng đèn. Có ảnh camera giả lập.', 'critical');
  ui.scene=null;
  later('alarm',600000,'Trở lại an ninh '+security[previous],()=>assign(securityId,previous));
  for(const id of flashLights)flashingLights.set(id,state[id]);
  function flash(i){
    if(i===6||quietMotion){
      for(const id of flashingLights.keys())assign(id,100);
      return;
    }
    for(const id of flashingLights.keys())assign(id,state[id]?0:100,true);
    later('flash',700,'Nháy đèn',()=>flash(i+1));
  }
  flash(0);
}
function patchEntities(patch,source='owner'){
  const locked=state[lockId],distance=state[distanceId];
  const opened=state[contactId],moving=state[pathMotion],occupied=state[presenceId],low=state[luxId]!==null&&dark();
  const smokeBefore=state[smokeId],gasBefore=state[gasId];
  if(patch[smokeId]||patch[gasId]){
    stopFlash(false);
    pathLights.clear();
    cancelEvent('path');
  }
  if(Object.hasOwn(patch,luxId))cancelEvent('dusk');
  if(Object.hasOwn(patch,pathMotion))cancelEvent('walk');
  if(Object.hasOwn(patch,contactId)){cancelEvent('door');cancelEvent('guestDoor')}
  for(const [id,value] of Object.entries(patch)){
    if(Object.values(living.bindings).includes(id)&&state[id]!==value)ui.scene=null;
    assign(id,value);
  }
  if(distance>features.precool.distance_km&&state[distanceId]<=features.precool.distance_km)precool();
  if(locked&&!state[lockId]&&source==='owner')arriveHome();
  if(!opened&&state[contactId]&&armed()&&!hazards().length){
    intrusion(source==='door'?(state[securityId]==='armed_night'?'02:00':'14:00'):localTime());
  }
  if(moving!==state[pathMotion]){
    cancelEvent('path');
    if(state[pathMotion]&&state[modeId]==='night'&&state.schedules.night_path.enabled&&!alertActive()){
      bulk(features.night_path.lights,35);
      for(const id of features.night_path.lights)pathLights.add(id);
    }else if(!state[pathMotion]&&pathLights.size){
      later('path',pathSeconds*1000,'Tắt đèn lối đi',()=>{
        if(!hazards().length)bulk(pathLights,false);
      });
    }
  }
  if(occupied!==state[presenceId]){
    cancelEvent('empty');
    if(state[presenceId])autoLed();
    else later('empty',180000,'Kiểm tra phòng vắng',()=>{
      if(!state[autoId])return;
      const from=state[ledId];
      assign(ledId,false);
      ledRate=from/100/3000;
    });
  }
  if(Object.hasOwn(patch,luxId)){
    if(!dark()||state[luxId]===null)cancelEvent('dark');
    // A new crossing starts a fresh one-minute wait.
    else if(!low)later('dark',60000,'Kiểm tra trời tối',()=>autoLed());
  }
  if((!smokeBefore&&state[smokeId])||(!gasBefore&&state[gasId])){
    state[sirenId]=true;
    state[lockId]=false;
    const gasMessage='Đã bật còi và mở khóa cửa. Có gas nên giữ nguyên đèn và điều hòa.';
    if(!smokeBefore&&state[smokeId]){
      if(!state[gasId]){
        bulk(lights,100);
        bulk(acs,false);
        ui.scene=null;
      }
      notify('Khẩn cấp · Có khói ở bếp!',state[gasId]?gasMessage:
        'Đã bật còi và toàn bộ đèn, mở khóa cửa và tắt điều hòa.','critical');
    }
    if(!gasBefore&&state[gasId])notify('Khẩn cấp · Rò rỉ gas ở bếp!',gasMessage,'critical');
  }else if((smokeBefore||gasBefore)&&!hazards().length&&state[securityId]!=='triggered'){
    state[sirenId]=false;
    notify('Đã hết sự cố','Cảm biến khói và gas đã trở lại bình thường. Còi báo động đã tắt.','success');
  }
}
function simulate(name){
  if(name==='door'){
    if(state[securityId]==='triggered')return 'Cửa đã báo động';
    if(!armed())return 'Chọn Đi vắng hoặc Đi ngủ để bật an ninh trước khi thử';
    if(state[contactId])return 'Cửa chính đang mở';
    const night=state[securityId]==='armed_night';
    patchEntities(night?{[contactId]:true}:{[outdoorId]:34,[contactId]:true},'door');
    later('door',4000,'Đóng cửa',()=>patchEntities({[contactId]:false}));
    if(hazards().length)return 'Mở cửa thoát hiểm · Không báo động đột nhập';
    return (night?'02:00':'14:00')+' · Cửa bị mở 4 giây · Báo động 10 phút hoặc đến khi tắt';
  }
  if(name==='walk'){
    if(hazards().length)return 'Có khói hoặc gas. Giữ nguyên đèn lối đi.';
    if(alertActive())return alertMessage;
    if(!state.schedules.night_path.enabled)return 'Đang tắt chế độ tự bật đèn lối đi. Bạn có thể bật lại trong Lịch.';
    if(state[modeId]!=='night')return 'Chọn Đi ngủ để bật chế độ Ban đêm trước khi thử';
    patchEntities({[pathMotion]:true});
    later('walk',4000,'Hết chuyển động',()=>patchEntities({[pathMotion]:false}));
    return '02:00 · Đi lại 4 giây · Mô phỏng '+pathSeconds+' giây chờ tắt';
  }
  if(name==='enter'){
    const wasOn=state[ledId];
    patchEntities({[luxId]:8,[presenceId]:true});
    return !state[autoId]?'Đèn tự động đang tắt':!dark()?'8 lx chưa thấp hơn ngưỡng':
      wasOn?'Giữ nguyên đèn đang bật':state[ledId]?'Đã bật LED '+state[ledId]+'%':'Đang có người trong phòng';
  }
  if(name==='dusk'){
    patchEntities({[ledId]:false,[luxId]:250,[presenceId]:true});
    later('dusk',2000,'Giảm còn 15 lx',()=>patchEntities({[luxId]:15}));
    return '250 → 15 lx · Chờ 1 phút nếu dưới ngưỡng';
  }
  if(name==='leave'){
    cancelEvent('dusk');
    patchEntities({[presenceId]:false});
    return 'Vắng 3 phút sẽ tắt nếu bật tự động';
  }
}
function getState(){
  return JSON.parse(JSON.stringify({...state,[powerId]:estimate(),...ui,
    tempCode:{...state.tempCode,code:maskedCode()},
    [cameraId]:state[securityId]==='triggered'?'person_detected':'hallway_empty'}));
}
// Convert the active room to animation targets, leaving device values intact.
function levels(){
  if(current()===overview){
    const out={};
    for(const id of Object.keys(devices)){
      if(id.startsWith('sensor.'))continue;
      const v=state[id];
      out[id]=acs.includes(id)?+v.on:typeof v==='number'?v/100:+v;
    }
    return out;
  }
  const out={};
  for(const [k,v] of Object.entries(local())){
    out[k]=current().lamps.includes(k)||(current()===living&&k==='curtain')?v/100:+v;
  }
  if(current()===rental)state.ledColor.forEach((n,i)=>out['rgb'+i]=n/255);
  return out;
}
