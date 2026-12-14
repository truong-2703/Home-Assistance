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
assert.ok(cut > 0);
const model = script.slice(0,cut) + `
  const $=selector=>document.querySelector(selector),all=()=>[],pins={};
  const sideways={matches:false},tablet={matches:false};
  ${script.slice(script.indexOf('function disarm()'),script.indexOf('function runTest('))}
  ${script.slice(script.indexOf('function syncLayout()'),script.indexOf('function syncUI()'))}
  ${script.slice(script.indexOf('function syncUI()'),script.indexOf('function schedule()'))}
  function syncTimer(){}
  function schedule(){}
  let flowing=false;
  function toast(){}
  function setLocal(patch){applyLocal(current(),patch)}
  function toggle(key){setLocal({[key]:!local()[key]})}
  return {getState,keyboardSlider,tile,describe,local,reading,isSensor,rooms,hallway,bathroom,rental,kids,simulate,autoLed,advance,events,pathMotion,contactId,ledId,presenceId,luxId,thresholdId,autoId,features,disposeScene,createRenderer,THREE,makeTextures,finishes,levels,pinPositions,overview,living,master,kitchen,apartment,
    state,ui,devices,applyLocal,patchEntities,livingScene,homeScene,startEvening,estimate,lights,acs,
    disarm,syncUI,syncLayout,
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
patchEntities({[gasId]:false});
assert.ok(!state[sirenId]);
patchEntities({[smokeId]:true});
assert.ok(lights.every(id=>state[id]) && acs.every(id=>!state[id].on));
assert.ok(state[sirenId]&&!state[lockId]);
assert.equal(estimate(),896);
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

homeScene('away');simulate('walk');assert.ok(!state[pathMotion]);
homeScene('sleep');simulate('walk');
assert.ok(state[pathMotion]&&state[hall]&&state[bath]);
assert.ok(lights.every(id=>features.night_path.lights.includes(id)||!state[id]));
advance(4000);assert.ok(!state[pathMotion]);
advance(19999);assert.ok(state[hall]);
simulate('walk');advance(23999);assert.ok(state[hall]&&state[bath]);
advance(1);assert.ok(!state[hall]&&!state[bath]&&!events.size);
console.log('PASS night mode guard, 4 s motion, restart and 20 s vacancy');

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
