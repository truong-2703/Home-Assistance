// Run with Node after build.py. Use the bundled Three.js math, without WebGL.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const page = fs.readFileSync(__dirname + '/index.html', 'utf8');
const script = page.split('<script>')[1].split('</script>')[0];
new vm.Script(script);
assert.doesNotMatch(page, /<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)=/i);

// Canvas textures need dimensions and pixel buffers only for this geometric test.
const context = new Proxy({}, {
  get(_, method) {
    if (method === 'getImageData') return (x,y,w,h) => ({data:new Uint8ClampedArray(w*h*4)});
    if (method.startsWith('create')) return () => ({addColorStop(){}});
    return () => {};
  }
});
const document = {createElement:() => ({getContext:() => context})};
const cut = script.indexOf('const $=selector');
assert.equal((page.match(/<canvas\b/g)||[]).length,1);
assert.doesNotMatch(page,/Thử cảnh báo|Sẽ dựng ở đợt 2/);
assert.match(page,/Thử tình huống/);
assert.equal((page.match(/Cửa bị mở khi đi vắng hoặc ban đêm/g)||[]).length,2);
assert.ok(cut > 0);
assert.match(page,/:is\(h1,h2\)\[tabindex="-1"\]:focus\s*{\s*outline:none/);
assert.match(page,/:focus-visible\s*{\s*outline: 3px solid/);
assert.match(page,/body:not\(\.web\) #scroll,#page \.filters { scrollbar-width:none/);
assert.match(page,/#groups { display:block; column-count:2/);
assert.match(page,/#groups section { break-inside:avoid/);
assert.match(page,/body:not\(\.web\) #badge { left:calc\(50% \+ 12px\)/);
assert.match(page,/actionButton\('Tắt đèn căn hộ','off'\)/);
const model = script.slice(0,cut) + `
  const $=selector=>document.querySelector(selector),all=()=>[],pins={};
  const sideways={matches:false},tablet={matches:false};
  ${script.slice(script.indexOf('function disarm()'),script.indexOf('function runTest('))}
  ${script.slice(script.indexOf('function promptPending()'),script.indexOf('let timer;\nfunction syncTimer()'))}
  ${script.slice(script.indexOf('function setState(patch='),script.indexOf('function setLocal('))}
  ${script.slice(script.indexOf('function syncLayout()'),script.indexOf('function syncUI()'))}
  ${script.slice(script.indexOf('function syncUI()'),script.indexOf('function schedule()'))}
  function syncTimer(){}
  function schedule(){}
  let flowing=false;
  function toast(){}
  function setLocal(patch){applyLocal(current(),patch)}
  function toggle(key){setLocal({[key]:!local()[key]})}
  return {getState,keyboardSlider,tile,describe,local,isSensor,rooms,hallway,bathroom,rental,kids,simulate,autoLed,advance,events,pathMotion,contactId,ledId,presenceId,luxId,thresholdId,autoId,features,disposeScene,THREE,makeTextures,finishes,levels,pinPositions,overview,living,master,kitchen,apartment,
    state,ui,devices,applyLocal,patchEntities,livingScene,homeScene,startEvening,estimate,lights,acs,
    disarm,syncUI,syncLayout,inventory,matchesFilter,deviceRow,deviceStatus,loads,bill,hourly,dayChart,bindRule,
    editTime,timeline,runSchedule,saveCode,testCode,guestLeaves,distanceId,arriveHome,updateBadge,
    leftOn,lockId,sirenId,smokeId,gasId,securityId,modeId};
})();`;
class TestDate extends Date {
  constructor(){super(2026,11,14,18,0)}
  static now(){return 0}
}
const api = vm.runInNewContext(model, {console,document,Date:TestDate});
const {THREE:T,overview,living,master,kitchen,apartment,state,ui,devices,
  applyLocal,patchEntities,livingScene,homeScene,estimate,lights,acs,leftOn,
  lockId,sirenId,smokeId,gasId,securityId,modeId} = api;

const ids = apartment.flatMap(r => Object.values(r.bindings));
assert.deepEqual([...ids,'sensor.outdoor_temperature'].sort(),Object.keys(devices).sort());
api.startEvening();
assert.equal(estimate(),246);
assert.deepEqual([api.kids,api.hallway,api.bathroom].map(r=>api.local(r).main),[70,60,70]);
assert.deepEqual({...api.local(api.rental)},{led:80,presence:true,lux:8,autoLight:true,threshold:30});
const maps = api.makeTextures(T);
Object.assign(maps,api.finishes(maps));
const sizes = [[780,675,true],[380,360,false],[320,226,false],[239,308,false],[190,300,false],
  [272,258,false],[510,180,true],[307,277,false],[415,448,false],[900,790,true]];
let cases = 0;
const disposed=new WeakSet();
for (const room of [overview,...api.rooms]) {
  ui.room=room.id;
  const scene=new T.Scene();
  const rig=room.build(T,scene,maps,room.points);
  const initial=api.levels();
  assert.ok(Object.values(initial).every(Number.isFinite));
  rig.update(initial,0,false);
  if(room===api.hallway)rig.update({...initial,contact:1,siren:1,lock:0,motion:1},0,false);
  if(room===api.rental)rig.update({...initial,led:1,rgb0:0,rgb1:.4,rgb2:1},0,false);
  scene.updateMatrixWorld(true);
  // Ray test critical details against opaque meshes at the default phone angle.
  function visible(point,tolerance=.12) {
    rig.fit(380,360,0,0,false);
    const p=new T.Vector3(...point),ray=new T.Raycaster();
    ray.setFromCamera(p.clone().project(rig.camera),rig.camera);
    const hit=ray.intersectObjects(scene.children).find(h=>h.object.isMesh&&h.object.visible&&!h.object.material.transparent);
    assert.ok(hit&&hit.point.distanceTo(p)<tolerance,room.id+' occlusion '+point);
  }
  if(room===api.hallway){
    visible([1.61,1.22,2.04]);
    rig.update(initial,0,false);
    scene.updateMatrixWorld(true);
    for(const p of [[2.292,1.21,1.42],[1.35,2.1,1.16],[-1.85,.01,1.7],[-1.85,.01,-.8],[1.97,.01,1.7]])visible(p);
  }
  if(room===api.kids)visible([-.86,.56,-1.05],.24);
  if(room===api.bathroom){
    visible([-1.415,2.36,-.62]);visible([-.768,1.859,-.935]);visible([1.59,1.8,.54]);
  }
  if(room===api.rental){
    visible([.7,.35,.06]);
    const colored=scene.children.filter(o=>o.isPointLight&&o.intensity&&o.color.r===0);
    assert.equal(colored.length,4);
    assert.ok(colored.every(o=>Math.abs(o.color.g-.132868)<.00001));
    rig.update({...initial,led:0},0,false);
    assert.ok(colored.every(o=>!o.intensity));
    rig.update(initial,0,false);
  }
  const vertices=[];
  scene.traverse(obj=>{
    if (!obj.isMesh || !obj.visible) return;
    const {position}=obj.geometry.attributes;
    for(let i=0;i<position.count;i++)
      vertices.push(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld));
  });
  for (const [w,h,web] of sizes) for (const turn of [-.18,0,.18]) for (const tilt of [-.075,0,.075]) {
    const pos=rig.fit(w,h,turn,tilt,web,h<w&&w<300);
    const taken=web?[]:[[w-22,22],[22,22]];
    const points=api.pinPositions(pos,w,h,taken);
    for (const key of room.markers) {
      const [x,y]=points[key];
      assert.ok(x>=22 && x<=w-22 && y>=22 && y<=h-22,room.id+' '+key);
      assert.ok(taken.every(([u,v])=>Math.abs(x-u)>=43.999 || Math.abs(y-v)>=43.999),room.id+' '+key);
      taken.push([x,y]);
    }
    const m=new T.Matrix4().multiplyMatrices(rig.camera.projectionMatrix,rig.camera.matrixWorldInverse);
    const v=new T.Vector3();
    let max=0;
    for(const point of vertices){
      v.copy(point).applyMatrix4(m);
      max=Math.max(max,Math.abs(v.x),Math.abs(v.y),Math.abs(v.z));
    }
    assert.ok(max<=1,room.id+' '+w+'×'+h+' '+max);
    cases++;
  }
  // Daylight should not wash out the night scene after all lights are off.
  const intensity=()=>scene.children.reduce((v,o)=>v+(o.isLight?o.intensity:0),0);
  const dark=Object.fromEntries(Object.keys(initial).map(k=>[k,0]));
  rig.update(dark,1680,true);
  const night=intensity();
  assert.ok(night>0&&night<1,room.id+' ambient '+night);
  const key=room===overview?living.bindings.main:room.lamps[0];
  rig.update({...dark,[key]:.25},1680,true);
  const dim=intensity();
  rig.update({...dark,[key]:1},1680,true);
  assert.ok(night<dim&&dim<intensity(),room.id+' light ramp');
  if (rig.pick) for (const area of apartment) {
    const [x,,z]=area.anchor, ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector3(x,.4,z).project(rig.camera),rig.camera);
    assert.equal(rig.pick(ray)?.id,area.id);
  }
  const shared=new Set(Object.values(maps)),owned=new Set(),released=new Set();
  const observe=o=>{
    assert.ok(!disposed.has(o),room.id+' reuses a disposed resource');
    owned.add(o);
    o.addEventListener('dispose',()=>{released.add(o);disposed.add(o)});
  };
  scene.traverse(o=>{
    if(o.isMesh)observe(o.geometry);
    if(o.shadow){
      o.shadow.map={dispose(){released.add(o.shadow)}};
      owned.add(o.shadow);
    }
    if(o.material){
      observe(o.material);
      for(const v of Object.values(o.material))if(v?.isTexture&&!shared.has(v))observe(v);
    }
  });
  let sharedFreed=false;
  for(const map of shared)if(map.isTexture)map.addEventListener('dispose',()=>{sharedFreed=true});
  api.disposeScene(scene,maps);
  assert.equal(scene.children.length,0);
  assert.equal(owned.size,released.size,room.id+' resource disposal');
  assert.ok(!sharedFreed);
}
console.log('PASS',cases,'camera and marker combinations, six room picks');
livingScene('movie');
assert.equal(state[living.bindings.ac].target,25);
assert.ok(state[living.bindings.ac].on);
livingScene('sleep');
assert.equal(state[living.bindings.ac].target,27);
applyLocal(kitchen,{rice:true,kettle:true});
homeScene('away');
assert.equal(leftOn().length,2);
assert.equal(estimate(),2600);
assert.ok(state[lockId]);
assert.equal(state[securityId],'armed_away');
applyLocal(kitchen,{rice:false,kettle:false});
assert.equal(estimate(),150);
homeScene('home');
assert.equal(state[securityId],'disarmed');
homeScene('movie');
assert.ok(!state[living.bindings.ac].on);
assert.equal(estimate(),282);
homeScene('sleep');
assert.equal(state[modeId],'night');
assert.equal(estimate(),1750);
assert.ok(state[master.bindings.ac].sleep);
applyLocal(master,{target:27});
assert.equal(estimate(),990);
applyLocal(living,{main:51});
applyLocal(kitchen,{rice:true});
const before=JSON.stringify([...lights,...acs,kitchen.bindings.rice].map(id=>state[id]));
patchEntities({[gasId]:true});
assert.equal(JSON.stringify([...lights,...acs,kitchen.bindings.rice].map(id=>state[id])),before);
assert.ok(state[sirenId]&&!state[lockId]);
patchEntities({[smokeId]:true});
assert.equal(JSON.stringify([...lights,...acs,kitchen.bindings.rice].map(id=>state[id])),before);
assert.ok(state[sirenId]&&!state[lockId]);
assert.match(state.notifications[0].title,/Có khói/);
assert.equal(state.notifications[0].level,'critical');
assert.match(state.notifications[0].message,/Có gas nên giữ nguyên đèn và điều hòa/);
patchEntities({[gasId]:false,[smokeId]:false});
assert.ok(!state[sirenId]);
patchEntities({[smokeId]:true});
assert.ok(lights.every(id=>state[id]) && acs.every(id=>!state[id].on));
assert.ok(state[sirenId]&&!state[lockId]);
assert.equal(estimate(),896);
patchEntities({[gasId]:true});
assert.ok(lights.every(id=>state[id]===100)&&acs.every(id=>!state[id].on));
assert.ok(state[sirenId]&&!state[lockId]);
assert.match(state.notifications[0].title,/Rò rỉ gas/);
patchEntities({[gasId]:false});
patchEntities({[smokeId]:false,[securityId]:'triggered'});
assert.ok(state[sirenId]);
console.log('PASS entity coverage, scenes, loads, smoke, gas and siren');
const {hallway,bathroom,rental,ledId,autoId,luxId,presenceId,thresholdId,features,simulate,advance,events,contactId,pathMotion}=api;
const hall=hallway.bindings.main,bath=bathroom.bindings.main,heater=bathroom.bindings.heater;
applyLocal(kitchen,{rice:false});
homeScene('away');
for(const room of api.rooms){
  ui.room=room.id;
  for(const key of room.lamps){
    const id=room.bindings[key],slider={};
    assert.match(api.tile(room,key),/role="slider"/);
    api.keyboardSlider(slider,key);
    const press=key=>slider.onkeydown({key,preventDefault(){}});
    press('End');press('PageDown');press('ArrowLeft');
    assert.equal(state[id],89);
    press(' ');assert.equal(state[id],0);
    press('Enter');assert.equal(state[id],89);
    assert.equal(api.levels()[key],.89);
    ui.room='nha';
    if(room!==rental)assert.equal(api.levels()[id],.89);
    ui.room=room.id;
    press('Home');press('ArrowUp');
    assert.equal(estimate(),150+(devices[id]?.watts||0));
    press('Home');
  }
  for(const key of room.plugs||[])assert.doesNotMatch(api.tile(room,key),/role="slider"/);
}
applyLocal(bathroom,{heater:true});assert.equal(estimate(),2650);
homeScene('away');assert.equal(state[heater],false);
applyLocal(master,{curtain:true});assert.equal(state[master.bindings.curtain],true);
applyLocal(kitchen,{kettle:true});assert.match(api.describe(kitchen,api.local(kitchen)),/Ấm siêu tốc/);
applyLocal(kitchen,{kettle:false});
assert.ok(api.isSensor('siren')&&api.isSensor('contact'));
console.log('PASS nine dimmers, keyboard, remembered brightness, binary loads and full watts');

homeScene('home');
simulate('door');assert.ok(!state[contactId]&&!state[sirenId]);
patchEntities({[contactId]:true,[pathMotion]:true});assert.ok(!state[sirenId]&&!state[hall]);
patchEntities({[contactId]:false,[pathMotion]:false});
homeScene('away');
simulate('door');
assert.equal(state[securityId],'triggered');
assert.match(state.notifications[0].message,/khi cả nhà đi vắng/);
assert.equal(api.getState()['image.front_door_camera'],'person_detected');
assert.ok(state[sirenId]&&state[lockId]&&state[contactId]);
for(let i=0;i<6;i++){
  for(const id of lights)assert.equal(state[id],i%2===0&&features.security.flash_lights.includes(id)?100:0);
  if(i<5)advance(700);
}
advance(499);assert.ok(state[contactId]);
advance(1);assert.ok(!state[contactId]&&state[sirenId]);
advance(200);assert.equal(state[hall],100);
assert.equal(state[living.bindings.main],100);
patchEntities({[gasId]:true});patchEntities({[gasId]:false});
assert.ok(state[sirenId]);
advance(595800);assert.equal(state[securityId],'armed_away');assert.ok(!state[sirenId]);
assert.equal(state[hall],100);
simulate('door');advance(4200);
patchEntities({[gasId]:true});patchEntities({[securityId]:'disarmed'});
assert.ok(state[sirenId]);assert.equal(api.getState()['image.front_door_camera'],'hallway_empty');
patchEntities({[gasId]:false});assert.ok(!state[sirenId]&&!state[lockId]);
assert.ok(!events.size);
console.log('PASS door contact, six toggles, manual and timed alarm end, shared siren');

const mainLight=living.bindings.main;
homeScene('away');homeScene('sleep');
patchEntities({[mainLight]:65,[hall]:40});patchEntities({[hall]:false});
assert.match(simulate('door'),/02:00/);
assert.equal(state[securityId],'triggered');
assert.ok(state[sirenId]&&state[lockId]);
const nightAlert=state.notifications[0],firstFlash=events.get('flash');
assert.equal(nightAlert.level,'critical');
assert.match(nightAlert.message,/khi cả nhà đang ngủ/);
patchEntities({[contactId]:false});patchEntities({[contactId]:true});
assert.equal(state.notifications[0],nightAlert);
assert.equal(events.get('flash'),firstFlash);
assert.deepEqual([state[mainLight],state[hall]],[0,100]);
api.runSchedule('morning');
assert.equal(state[securityId],'triggered');assert.equal(state[modeId],'night');
assert.equal(state.notifications[0],nightAlert);
patchEntities({[securityId]:'disarmed',[contactId]:false});
assert.deepEqual([state[mainLight],state[hall]],[65,0]);
assert.ok(!state[sirenId]&&!events.size);
advance(5000);assert.deepEqual([state[mainLight],state[hall]],[65,0]);
patchEntities({[hall]:true});assert.equal(state[hall],40);
homeScene('sleep');simulate('door');advance(600000);
assert.equal(state[securityId],'armed_night');assert.ok(!state[sirenId]);
assert.deepEqual([state[mainLight],state[hall]],[100,100]);
homeScene('sleep');patchEntities({[mainLight]:65});simulate('door');
patchEntities({[gasId]:true});assert.ok(!events.has('flash'));
advance(5000);assert.deepEqual([state[mainLight],state[hall]],[0,100]);
patchEntities({[securityId]:'disarmed'});assert.ok(state[sirenId]);
assert.deepEqual([state[mainLight],state[hall]],[0,100]);
patchEntities({[gasId]:false});
homeScene('sleep');simulate('door');
patchEntities({[smokeId]:true});assert.ok(!events.has('flash'));
patchEntities({[smokeId]:false,[securityId]:'disarmed'});
advance(5000);assert.ok(lights.every(id=>state[id]===100));
homeScene('sleep');simulate('walk');advance(4000);
assert.ok(events.has('path'));
patchEntities({[gasId]:true});advance(20000);
assert.deepEqual([state[hall],state[bath]],[35,35]);
patchEntities({[gasId]:false});
console.log('PASS night alarm, repeated opening, early disarm, timeout and gas during flashing');

homeScene('away');simulate('walk');assert.ok(!state[pathMotion]);
homeScene('sleep');simulate('walk');
assert.ok(state[pathMotion]&&state[hall]&&state[bath]);
assert.ok(lights.every(id=>features.night_path.lights.includes(id)||!state[id]));
advance(4000);assert.ok(!state[pathMotion]);
advance(19999);assert.ok(state[hall]);
simulate('walk');advance(23999);assert.ok(state[hall]&&state[bath]);
advance(1);assert.ok(!state[hall]&&!state[bath]&&!events.size);
console.log('PASS night mode guard, 4 s motion, restart and 20 s vacancy');

for(const hazard of [gasId,smokeId]){
  homeScene('sleep');
  patchEntities({[hazard]:true});
  assert.match(simulate('walk'),/Giữ nguyên đèn/);
  patchEntities({[pathMotion]:true});
  patchEntities({[pathMotion]:false});
  advance(21000);
  const level=hazard===gasId?0:100;
  assert.deepEqual([state[hall],state[bath]],[level,level]);
  patchEntities({[hazard]:false});
}
homeScene('sleep');simulate('walk');advance(1000);
patchEntities({[gasId]:true});advance(3000);
assert.ok(!state[pathMotion]&&!events.has('path'));
patchEntities({[gasId]:false});advance(21000);
assert.deepEqual([state[hall],state[bath]],[35,35]);
homeScene('sleep');simulate('walk');advance(4000);
assert.ok(events.has('path'));
patchEntities({[gasId]:true});patchEntities({[gasId]:false});
advance(21000);
assert.deepEqual([state[hall],state[bath]],[35,35]);
console.log('PASS night path during gas or smoke, no delayed switch after clearance');

const load=estimate();
simulate('leave');
simulate('enter');assert.equal(state[luxId],8);
assert.equal(state[ledId],80);assert.deepEqual([...state.ledColor],[255,200,140]);
patchEntities({[ledId]:36});advance(60000);assert.equal(state[ledId],36);
simulate('leave');advance(179999);assert.equal(state[ledId],36);
simulate('enter');advance(1);assert.equal(state[ledId],36);
simulate('leave');advance(180000);assert.equal(state[ledId],0);
simulate('dusk');advance(61999);assert.equal(state[ledId],0);
advance(1);assert.equal(state[ledId],80);
patchEntities({[autoId]:false});
simulate('leave');advance(180000);assert.equal(state[ledId],80);
patchEntities({[ledId]:false});simulate('enter');assert.equal(state[ledId],0);
patchEntities({[autoId]:true,[thresholdId]:6});
assert.equal(state[thresholdId],5);
simulate('leave');simulate('enter');assert.equal(state[ledId],0);
patchEntities({[thresholdId]:30,[luxId]:30});
assert.equal(state[ledId],0);
patchEntities({[luxId]:null});
for(const [h,m,pct] of [[22,29,80],[22,30,10],[5,59,10],[6,0,80]]){
  patchEntities({[ledId]:false});
  api.autoLed(new Date(2026,11,14,h,m));
  assert.equal(state[ledId],pct);
  assert.deepEqual([...state.ledColor],pct===10?[255,120,30]:[255,200,140]);
}
assert.equal(estimate(),load);
homeScene('away');patchEntities({[smokeId]:true});
assert.ok(lights.every(id=>state[id]===100));assert.equal(state[ledId],80);
console.log('PASS lux threshold, missing reading, entry, dusk, vacancy, local time and rental isolation');

patchEntities({[smokeId]:false});
homeScene('away');simulate('door');advance(700);
homeScene('home');advance(600000);
assert.ok(!state[hall]&&!state[sirenId]&&!state[contactId]&&!events.size);
assert.equal(state[securityId],'disarmed');
homeScene('away');simulate('door');advance(700);
applyLocal(hallway,{main:42});advance(3500);
assert.equal(state[hall],42);assert.equal(state[living.bindings.main],100);
advance(595800);api.disarm();assert.equal(state[securityId],'armed_away');
simulate('door');patchEntities({[smokeId]:true});advance(700);
assert.ok(lights.every(id=>state[id]===100));
patchEntities({[securityId]:'disarmed'});assert.ok(state[sirenId]);
patchEntities({[smokeId]:false});advance(4000);
assert.ok(!events.size&&!state[sirenId]);

homeScene('sleep');simulate('walk');advance(4000);
ui.room=hallway.id;applyLocal(hallway,{main:35});ui.room='nha';advance(20000);
assert.equal(state[hall],35);assert.equal(state[bath],0);
simulate('walk');advance(4000);homeScene('home');advance(20000);
assert.equal(state[hall],35);assert.equal(state[bath],35);
homeScene('sleep');simulate('walk');homeScene('away');
assert.ok(!state[pathMotion]&&!events.size);
homeScene('sleep');simulate('walk');patchEntities({[smokeId]:true});advance(24000);
assert.ok(lights.every(id=>state[id]===100));
patchEntities({[smokeId]:false});
simulate('walk');advance(1000);patchEntities({[pathMotion]:false});
advance(1000);patchEntities({[pathMotion]:true});advance(24000);
assert.ok(state[pathMotion]&&state[hall]);
patchEntities({[pathMotion]:false});advance(20000);
homeScene('home');patchEntities({[contactId]:false});
homeScene('away');simulate('door');homeScene('home');
patchEntities({[contactId]:false});patchEntities({[contactId]:true});advance(4000);
assert.ok(state[contactId]);
simulate('dusk');patchEntities({[luxId]:120});advance(62000);
assert.equal(state[luxId],120);assert.equal(state[ledId],0);
patchEntities({[luxId]:null});patchEntities({[luxId]:15});advance(60000);
assert.equal(state[ledId],80);
console.log('PASS superseded sensor events, manual dimming, mode changes and overlapping alarms');

const elements=new Map();
document.querySelector=key=>{
  if(!elements.has(key))elements.set(key,{
    dataset:{},classList:{toggle(){},contains(){return false}},prepend(){},
    setAttribute(name,value){this[name]=value},removeAttribute(){},querySelector:document.querySelector
  });
  return elements.get(key);
};
document.body=document.querySelector('body');
ui.room=rental.id;ui.tab='sensors';api.syncLayout();
assert.equal(elements.get('#sensors').tabIndex,0);
ui.room='nha';patchEntities({[contactId]:false});homeScene('away');simulate('door');
assert.equal(state[securityId],'triggered');
const notice=document.querySelector('#notice');
let replacements=0;
Object.defineProperty(notice,'innerHTML',{set(){replacements++}});
api.syncUI();advance(700);api.syncUI();
assert.equal(replacements,1);
assert.ok(elements.get('#test')['aria-label'].startsWith(elements.get('#test span').textContent));
console.log('PASS keyboard access to sensors and stable alarm button during flashes');

advance(600000);
homeScene('home');
const {inventory,matchesFilter,deviceRow,deviceStatus,loads,bill,editTime,timeline,runSchedule,
  saveCode,testCode,guestLeaves,distanceId,updateBadge}=api;
const expected=[...Object.keys(devices),...Object.values(rental.bindings),securityId,'image.front_door_camera'];
const entries=key=>Array.from(inventory.filter(entry=>matchesFilter(entry,key)),entry=>entry.id);
assert.deepEqual(entries('all').sort(),expected.sort());
assert.deepEqual(['lights','ac','curtain','plugs','sensors'].flatMap(entries).sort(),expected);
assert.deepEqual(entries('lights').sort(),[...lights,ledId].sort());
assert.equal(entries('ac').length,3);
assert.equal(entries('curtain').length,2);
assert.equal(entries('plugs').length,4);
for(const entry of inventory){
  const html=deviceRow(entry);
  assert.doesNotMatch(html,/path d="undefined"/);
  assert.ok(deviceStatus(entry));
  if([sirenId,securityId,'image.front_door_camera'].includes(entry.id)||/^(binary_)?sensor\./.test(entry.id))
    assert.doesNotMatch(html,/<button|<input|role="slider"/);
}
homeScene('away');patchEntities({[ledId]:false});
assert.deepEqual(entries('on'),[]);
const cooling=living.bindings.ac;
function checkLoads(){
  const rows=loads();
  assert.equal(rows.reduce((sum,row)=>sum+row.watts,0),estimate());
  assert.ok(rows.every((row,i)=>row.watts>0&&(!i||rows[i-1].watts>=row.watts)));
  assert.ok(!rows.some(row=>row.id===ledId));
}
checkLoads();
patchEntities({[ledId]:70,[cooling]:true,[heater]:true,[kitchen.bindings.rice]:true});
assert.deepEqual(entries('on').sort(),[ledId,cooling,heater,kitchen.bindings.rice].sort());
checkLoads();
patchEntities({[cooling]:{target:30}});
assert.equal(loads().find(row=>row.id===cooling).watts,40);
checkLoads();
api.startEvening();checkLoads();
assert.equal(api.hourly.length,24);
assert.ok(api.hourly.every(v=>v>=.15));
assert.equal(Math.round(api.hourly.reduce((sum,v)=>sum+v,0)*100),1160);
assert.match(api.dayChart(),/Hôm nay · 11,6 kWh.*Số liệu minh họa/);
assert.deepEqual([0,50,51,100,348,412].map(bill),[0,99200,101250,201700,900300,1116020]);
assert.equal(bill(412)-bill(348),215720);
console.log('PASS device inventory, filters, read-only rows, load totals, fan mode, 24 hours and tariff tiers');

const rules=state.schedules;
const order=()=>Array.from(timeline(),item=>item.key);
assert.deepEqual(order(),['water_heater','morning','temp_code','rental']);
assert.equal(timeline('08:59').find(item=>item.next).key,'temp_code');
assert.equal(timeline('23:00').find(item=>item.next).key,'water_heater');
for(const bad of ['24:00','00:60','8:10','',null])assert.equal(editTime('morning',bad),false);
assert.equal(rules.morning.at,'06:30');
assert.equal(editTime('morning','05:35'),true);
assert.equal(order()[0],'morning');
rules.morning.enabled=false;
assert.equal(timeline('05:30').find(item=>item.next).key,'water_heater');
homeScene('sleep');
runSchedule('morning');assert.equal(state[modeId],'night');
rules.morning.enabled=true;
homeScene('away');
assert.match(runSchedule('water_heater'),/đi vắng/);
assert.ok(!state[heater]);
for(const hazard of [gasId,smokeId]){
  homeScene('away');patchEntities({[hazard]:true});
  const warning=state.notifications[0];
  patchEntities({[distanceId]:2});
  assert.match(runSchedule('precool'),/Không bật trước điều hòa/);
  assert.ok(!state[cooling].on);
  patchEntities({[modeId]:'home'});
  assert.match(runSchedule('water_heater'),/khói hoặc gas/);
  assert.ok(!state[heater]);
  assert.equal(state.notifications[0],warning);
  patchEntities({[hazard]:false});
}
console.log('PASS heater while away, heater and precooling during gas or smoke');
homeScene('sleep');
patchEntities({[heater]:false});
runSchedule('water_heater');
assert.ok(state[heater]);assert.match(state.notifications[0].title,/nóng lạnh/);
runSchedule('morning');
assert.equal(state[modeId],'home');assert.equal(state[securityId],'disarmed');
assert.ok(state[master.bindings.main]&&state[master.bindings.curtain]&&state[living.bindings.curtain]===100);
assert.ok(features.morning.acs_off.every(id=>!state[id].on));
assert.match(state.notifications[0].title,/Chào buổi sáng nhà anh Minh/);
for(const [mode,security] of [['away','armed_away'],['away','disarmed'],['night','armed_away']]){
  homeScene('away');patchEntities({[modeId]:mode,[securityId]:security});
  const before=api.getState();
  runSchedule('morning');
  assert.deepEqual(api.getState(),before);
}
for(const hazard of [gasId,smokeId]){
  homeScene('sleep');patchEntities({[hazard]:true});
  const before=api.getState(),warning=state.notifications[0];
  assert.match(simulate('door'),/thoát hiểm/);
  assert.equal(state[securityId],'armed_night');assert.ok(!events.has('flash'));
  runSchedule('morning');
  assert.equal(state[securityId],'disarmed');assert.equal(state[modeId],'home');
  assert.equal(state.notifications[0],warning);assert.ok(state[sirenId]);
  for(const id of [...lights,...acs,master.bindings.curtain,living.bindings.curtain])
    assert.deepEqual(state[id],before[id]);
  patchEntities({[hazard]:false});advance(4000);
}
homeScene('sleep');rules.night_path.enabled=false;
patchEntities({[pathMotion]:true});assert.ok(!state[hall]&&!state[bath]);
patchEntities({[pathMotion]:false});rules.night_path.enabled=true;
simulate('walk');assert.ok(state[hall]&&state[bath]);advance(24000);
homeScene('home');runSchedule('precool');assert.ok(!state[cooling].on);
homeScene('away');
rules.precool.enabled=false;patchEntities({[distanceId]:2});assert.ok(!state[cooling].on);
rules.precool.enabled=true;
for(const km of [.4,2.1]){
  patchEntities({[distanceId]:8});patchEntities({[distanceId]:km});assert.ok(!state[cooling].on);
}
runSchedule('precool');assert.ok(state[cooling].on);assert.equal(state[cooling].target,25);
const afterCooling=state.notifications[0];
patchEntities({[distanceId]:2});assert.equal(state.notifications[0],afterCooling);
rules.arrive_home.enabled=false;
patchEntities({[distanceId]:0,[lockId]:false});assert.equal(state[modeId],'away');
rules.arrive_home.enabled=true;
patchEntities({[lockId]:true});patchEntities({[distanceId]:.5,[lockId]:false});
assert.equal(state[modeId],'away');
patchEntities({[lockId]:true});runSchedule('arrive_home');
assert.equal(state[modeId],'home');assert.equal(state[securityId],'disarmed');
assert.ok(state[hall]&&state[living.bindings.main]);
for(const hour of [5,6,17,18]){
  homeScene('away');state[distanceId]=0;state[lockId]=false;api.arriveHome(hour);
  assert.equal(!!state[hall],hour<6||hour>=18);
}
console.log('PASS schedule validation, ordering, run-now effects, motion, distance and arrival guards');

const pass={...state.tempCode};
for(const change of [{name:' '},{code:'123'},{code:'123456789'},{code:'4e26'},{from:pass.to},{to:'08:00'},{to:'24:00'}])
  assert.ok(saveCode({...pass,...change}));
assert.equal(saveCode({...pass,code:'00123456',from:'07:00'}),'');
assert.equal(timeline().find(item=>item.key==='temp_code').at,'07:00');
assert.equal(saveCode(pass),'');
assert.equal(api.getState().tempCode.code,'••••');
assert.ok(!JSON.stringify(api.getState()).includes(pass.code));
homeScene('away');patchEntities({[distanceId]:0});
state.notifications.length=state.unread=0;
for(const at of ['08:59','11:01']){
  assert.equal(testCode(at),false);
  assert.ok(state[lockId]&&!state[contactId]);
  assert.equal(state[securityId],'armed_away');assert.equal(state.notifications[0].level,'warning');
}
for(const at of ['09:00','10:00','11:00']){
  state[distanceId]=0;
  const count=state.unread;
  assert.equal(testCode(at),true);
  assert.equal(state.unread,count+1);
  assert.equal(state[modeId],'away');assert.equal(state[securityId],'disarmed');
  assert.ok(!state[lockId]&&state[contactId]&&!state[sirenId]&&!events.has('alarm'));
  advance(2999);assert.ok(state[contactId]);advance(1);assert.ok(!state[contactId]);
  guestLeaves();assert.ok(state[lockId]);assert.equal(state[securityId],'armed_away');
}
const unread=state.unread;
for(let i=0;i<3;i++)patchEntities({[smokeId]:true,[gasId]:true});
assert.equal(state.unread,unread+2);
patchEntities({[smokeId]:false});assert.equal(state.unread,unread+2);
patchEntities({[gasId]:false});assert.equal(state.unread,unread+3);
simulate('door');advance(1500);patchEntities({[contactId]:true});assert.equal(state.unread,unread+4);
assert.equal(state.notifications[0].level,'critical');
api.disarm();assert.equal(state.unread,unread+4);
updateBadge();assert.equal(elements.get('#badge').textContent,state.unread);
ui.page='toi';updateBadge();assert.equal(state.unread,0);assert.ok(elements.get('#badge').hidden);
ui.page='nha';
for(let i=0;i<35;i++)testCode('12:00');
assert.equal(state.notifications.length,30);assert.equal(state.unread,30);
console.log('PASS code window including both endpoints, guest isolation, timer, re-arm, alerts and unread cap');

patchEntities({[contactId]:false});
for(const hazard of [smokeId,gasId]){
  homeScene('away');testCode('09:05');patchEntities({[hazard]:true});
  const latest=state.notifications[0];
  guestLeaves();
  assert.ok(state.guest&&!state[lockId]&&state[sirenId]);
  assert.equal(testCode('10:00'),false);
  for(const key of ['morning','arrive_home','precool','water_heater'])
    assert.match(runSchedule(key),/cảnh báo/);
  patchEntities({[distanceId]:2});
  assert.ok(!state[cooling].on&&!state[heater]);
  assert.equal(state.notifications[0],latest);
  patchEntities({[hazard]:false});guestLeaves();
  assert.ok(state[lockId]&&!events.has('guestDoor'));
}
homeScene('away');simulate('door');
const alarmEvent=events.get('alarm'),alarmLog=state.notifications[0];
assert.ok(alarmEvent);
assert.equal(testCode('09:05'),false);
for(const key of ['morning','arrive_home','precool'])assert.match(runSchedule(key),/cảnh báo/);
patchEntities({[distanceId]:0,[lockId]:false});
assert.equal(state[securityId],'triggered');assert.ok(state[sirenId]);
assert.equal(events.get('alarm'),alarmEvent);assert.equal(state.notifications[0],alarmLog);
patchEntities({[smokeId]:true});api.syncUI();
assert.match(notice.dataset.message,/Bếp.*Tắt báo động an ninh/);
api.disarm();assert.ok(state[sirenId]);assert.ok(!events.has('alarm'));
patchEntities({[smokeId]:false});advance(4000);
for(const scene of ['home','sleep','away']){
  testCode('09:05');homeScene(scene);
  assert.ok(!events.has('guestDoor')&&!state.guest&&!state[contactId]);
  patchEntities({[contactId]:true});advance(3000);assert.ok(state[contactId]);
  patchEntities({[contactId]:false});api.disarm();
}
homeScene('home');testCode('09:05');saveCode({...pass,to:'13:00'});guestLeaves();
assert.equal(state[modeId],'home');assert.equal(state[securityId],'disarmed');
assert.match(state.notifications[0].message,/11:00/);saveCode(pass);
testCode('09:05');patchEntities({[securityId]:'triggered'});
guestLeaves();assert.ok(state.guest&&state[sirenId]&&!state[lockId]);
api.disarm();guestLeaves();
homeScene('sleep');simulate('walk');advance(4000);
const pathToggle={};
api.bindRule({dataset:{rule:'night_path'},querySelector:s=>s==='.toggle'?pathToggle:null});
pathToggle.onclick();pathToggle.onclick();advance(20000);
assert.ok(state[hall]&&state[bath]&&!events.has('path'));
patchEntities({[smokeId]:true});simulate('walk');advance(24000);
assert.ok(lights.every(id=>state[id]===100));
console.log('PASS overlapping alerts, guest timers, mode changes and interrupted night path');

// Exercise the bundled router, timers and draw guards. Stand-ins supply DOM
// methods only, with no CSS layout or WebGL context.
const nodes=new Map(),listeners={},location={hash:'#lich'};
const timers=new Map();
let paints=0,queued=0,created=0;
function node(key){
  if(!nodes.has(key))nodes.set(key,{
    dataset:{},style:{setProperty(){}},children:[],elements:{},lastElementChild:{},
    get firstElementChild(){return node(key+' :first-child')},
    classList:{add(){},remove(){},toggle(){},contains(){return false}},
    querySelector:part=>node(key+' '+part),querySelectorAll:()=>[],
    setAttribute(name,value){this[name]=String(value)},removeAttribute(name){delete this[name]},
    addEventListener(){},insertAdjacentHTML(){},replaceChildren(){this.children=[]},
    focus(){dom.activeElement=this},closest(){},scrollIntoView(){},prepend(){},append(){},before(){},
    insertBefore(item,before){
      this.children=this.children.filter(child=>item!==child);
      this.children.splice(before?this.children.indexOf(before):this.children.length,0,item);
    }
  });
  return nodes.get(key);
}
const morningRule=node('[data-rule="morning"]');
morningRule.dataset.rule='morning';
node('#editPass').elements={person:{focus(){}},pin:{},from:{},to:{}};
const dom={querySelector:node,createElement:tag=>node(tag+nodes.size),body:node('body'),
  addEventListener(){},querySelectorAll:key=>key==='#hours i'?Array.from({length:24},(_,i)=>node('bar'+i)):
    key==='[data-rule]'?[morningRule]:[]};
const sandbox={
  document:dom,Date:TestDate,location,console,performance:{now:()=>0},
  window:{addEventListener:(key,fn)=>listeners[key]=fn},
  ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false,addEventListener(){}}),
  requestAnimationFrame:fn=>{listeners.frame=fn;return ++queued},
  cancelAnimationFrame:()=>queued--,
  setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn),
  fakeRenderer:()=>{created++;return {draw(){paints++},info:()=>({frames:paints})}}
};
vm.runInNewContext(script.replace('renderer=createRenderer(canvas);','renderer=fakeRenderer();'),sandbox);
const home=sandbox.window.__home;
assert.equal(home.getState().page,'lich');
assert.equal(created,0);
const edit=morningRule.querySelector('.actions').firstElementChild;
edit.onclick();
const form=morningRule.querySelector('form'),input=form.querySelector('input');
input.value='05:30';
home.setState({[smokeId]:true});
assert.equal(dom.activeElement,input);
assert.equal(input.value,'05:30');assert.equal(form.hidden,false);
form.onsubmit({preventDefault(){}});
assert.equal(node('#timeline').children[0],morningRule);
morningRule.querySelector('.toggle').onclick();
assert.equal(home.getState().schedules.morning.enabled,false);
assert.equal(morningRule.querySelector('[data-do="run"]')['aria-disabled'],'true');
home.setState({homeScene:'away'});
assert.ok(!home.getState()[lockId]&&home.getState()[sirenId]);
home.setState({[smokeId]:false});
home.open('nha');assert.equal(queued,1);
const staleFrame=listeners.frame;
for(const [hash,id] of [['thiet-bi','devices'],['nang-luong','energy'],['lich','calendar'],['toi','me']]){
  home.open(hash);
  assert.equal(home.getState().page,hash);
  assert.equal(dom.activeElement,node('#pageTitle'));
  assert.equal(node('#scroll').scrollTop,0);
  if(hash==='toi'){
    node('[data-do="editCode"]').onclick();
    node('#editPass').elements.person.value='Tên đang sửa';
  }
  if(hash==='nang-luong'){
    home.setState({[mainLight]:70,[hall]:50});
    const load=[...nodes.values()].find(el=>el.className==='load'&&el.querySelector('button').onclick);
    load.querySelector('button').onclick();
    assert.ok(load.hidden);
    assert.equal(dom.activeElement,node('#loads .load:not([hidden]) button'));
    node('#hours').onkeydown({key:'End',preventDefault(){}});
    assert.equal(node('#hours')['aria-valuenow'],'23');
    assert.match(node('#tip').textContent,/23:00/);
  }
  assert.equal(node('#'+id)['aria-current'],'page');
  assert.equal(node('#home')['aria-current'],undefined);
  assert.ok(node('.hero').hidden&&node('.panels').hidden&&node('#tabs').hidden);
  node('#scroll').scrollTop=81;
  home.setState({[smokeId]:true});
  assert.equal(node('#warning').hidden,false);
  home.setState({[smokeId]:false,homeScene:'away'});
  home.setState({[contactId]:true});
  const flash=[...timers].find(([,ms])=>ms===700);
  assert.ok(flash);flash[0]();
  listeners.resize();staleFrame(1000);
  assert.equal(queued,0);
  assert.equal(paints,0);
  assert.ok(home.renderInfo().idle);
  assert.equal(node('#scroll').scrollTop,81);
  if(hash==='toi'){
    assert.equal(node('#editPass').hidden,false);
    assert.equal(node('#editPass').elements.person.value,'Tên đang sửa');
    assert.equal(home.getState().unread,0);
    node('[data-do="clear"]').onclick();
    assert.equal(home.getState().notifications.length,0);
    assert.equal(dom.activeElement,node('#noMessages'));
  }
  home.setState({[contactId]:false,[securityId]:'disarmed'});
  assert.ok(node('#warning').hidden);
}
const guestName='<b title="&">Khách</b>';
Object.assign(node('#editPass').elements.person,{value:guestName});
node('#editPass').onsubmit({preventDefault(){}});
assert.equal(node('#person').textContent,guestName);
node('[data-do="inside"]').onclick();
assert.equal(node('#depart').textContent,guestName+' ra về');
assert.equal(home.getState().notifications[0].title,guestName+' đã vào nhà');
node('#depart').onclick();
assert.equal(dom.activeElement,node('[data-do="inside"]'));
home.open('lich');
assert.ok(node('[data-rule="temp_code"] p').textContent.startsWith(guestName));
location.hash='#nang-luong';listeners.hashchange();
assert.equal(node('#energy')['aria-current'],'page');
assert.equal(node('#me')['aria-current'],undefined);
location.hash='#nha';listeners.hashchange();
assert.equal(node('#home')['aria-current'],'page');
assert.equal(created,1);assert.equal(queued,1);
listeners.frame(1200);assert.equal(paints,1);
console.log('PASS deep links, tab selection, history, page focus, warnings, timer refresh and zero page draws');
