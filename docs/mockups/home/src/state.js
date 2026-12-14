const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const {devices,areas,features}=MODEL;
const modeId='input_select.home_mode', securityId='alarm_control_panel.apartment_security';
const lockId='lock.front_door_lock', sirenId='switch.apartment_siren';
const smokeId='binary_sensor.kitchen_smoke', gasId='binary_sensor.kitchen_gas';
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
const state={
  [modeId]:'home',[securityId]:'disarmed',
  'light.rental_room_bed_led_strip':false,'binary_sensor.rental_room_bed_presence':false,
  'sensor.rental_room_bed_illuminance':200
};
const ui={room:'nha',tab:'lights',theme:'warm',view:'web',scene:'evening'};
const remembered={main:80,accent:55};
const domain=type=>Object.keys(devices).filter(id=>id.startsWith(type+'.'));
const lights=domain('light'), acs=domain('climate'), covers=domain('cover');
for(const [id,d] of Object.entries(devices)){
  state[id]=d.target_temp?{on:false,target:d.target_temp,sleep:false}:d.initial??d.sim_initial??false;
}
function estimate(){
  return Object.entries(devices).reduce((sum,[id,d])=>{
    if(!d.watts)return sum;
    const v=state[id];
    if(d.temperature_sensor){
      const cooling=state[d.temperature_sensor]>v.target;
      return sum+(v.on?(cooling?d.watts:d.fan_watts):0);
    }
    return sum+(v?d.watts:0);
  },MODEL.base);
}
const hazards=()=>[smokeId,gasId].filter(id=>state[id]);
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
function assign(id,value){
  if(!Object.hasOwn(state,id))return;
  if(id===modeId){if(Object.hasOwn(modes,value))state[id]=value;return}
  if(id===securityId){if(Object.hasOwn(security,value))state[id]=value;return}
  if(acs.includes(id)){
    const old=state[id],v=typeof value==='object'&&value?value:{on:value};
    state[id]={on:v.on===undefined?old.on:!!v.on,
      target:Number.isFinite(v.target)?clamp(Math.round(v.target),16,30):old.target,
      sleep:v.sleep??(v.target!==undefined||v.on===false?false:old.sleep)};
  }else if(id===living.bindings.main||id===living.bindings.accent||id===living.bindings.curtain){
    const key=id===living.bindings.main?'main':id===living.bindings.accent?'accent':'curtain';
    if(typeof value==='boolean')value=value?(remembered[key]||100):0;
    if(!Number.isFinite(value))return;
    state[id]=clamp(Math.round(value),0,100);
    if(state[id]&&key!=='curtain')remembered[key]=state[id];
  }else if(id.startsWith('sensor.')){
    if(Number.isFinite(value))state[id]=value;
  }else state[id]=!!value;
}
function applyLocal(room,patch){
  for(const [key,value] of Object.entries(patch)){
    if(key==='target')assign(room.bindings.ac,{target:value});
    else if(room.bindings[key])assign(room.bindings[key],value);
  }
  if(room===living)ui.scene=null;
}
function livingScene(name){
  applyLocal(living,presets[name]);
  ui.scene=name;
}
const bulk=(ids,value)=>ids.forEach(id=>assign(id,value));
function homeScene(name){
  const movie=features.movie,bed=features.bedtime;
  if(name==='home'){
    state[modeId]='home';
    state[securityId]='disarmed';
    if(!hazards().length)state[sirenId]=false;
    return;
  }
  ui.scene=null;
  if(name==='movie'){
    bulk(movie.lights_off,false);
    bulk(movie.lights_on,true);
    bulk(movie.curtains,false);
    assign(movie.tv,true);
    return;
  }
  bulk(lights,false);
  bulk(covers,false);
  bulk(acs,false);
  if(name==='away'){
    state[modeId]='away';
    state[securityId]='armed_away';
    bulk(features.leave_home.turn_off,false);
    state[lockId]=true;
  }else{
    state[modeId]='night';
    state[securityId]='armed_night';
    assign(bed.tv,false);
    bulk(bed.acs_sleep,{on:true,sleep:true,target:26});
  }
}
function patchEntities(patch){
  const smokeBefore=state[smokeId],gasBefore=state[gasId];
  for(const [id,value] of Object.entries(patch)){
    if(Object.values(living.bindings).includes(id)&&state[id]!==value)ui.scene=null;
    assign(id,value);
  }
  if((!smokeBefore&&state[smokeId])||(!gasBefore&&state[gasId])){
    state[sirenId]=true;
    state[lockId]=false;
    if(!smokeBefore&&state[smokeId]){
      bulk(lights,true);
      bulk(acs,false);
      ui.scene=null;
    }
  }else if((smokeBefore||gasBefore)&&!hazards().length&&state[securityId]!=='triggered'){
    state[sirenId]=false;
  }
}
function getState(){
  return JSON.parse(JSON.stringify({...state,[powerId]:estimate(),...ui}));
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
    out[k]=current()===living&&['main','accent','curtain'].includes(k)?v/100:+v;
  }
  return out;
}
