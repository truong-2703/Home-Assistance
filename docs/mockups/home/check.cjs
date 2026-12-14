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
assert.ok(cut > 0);
const model = script.slice(0,cut) + `
  return {THREE,makeTextures,finishes,levels,pinPositions,overview,living,master,kitchen,apartment,
    state,ui,devices,applyLocal,patchEntities,livingScene,homeScene,estimate,lights,acs,
    leftOn,lockId,sirenId,smokeId,gasId,securityId,modeId};
})();`;
const api = vm.runInNewContext(model, {console,document});
const {THREE:T,overview,living,master,kitchen,apartment,state,ui,devices,
  applyLocal,patchEntities,livingScene,homeScene,estimate,lights,acs,leftOn,
  lockId,sirenId,smokeId,gasId,securityId,modeId} = api;

const ids = apartment.flatMap(r => Object.values(r.bindings));
assert.deepEqual([...ids,'sensor.outdoor_temperature'].sort(),Object.keys(devices).sort());
livingScene('evening');
applyLocal(master,{main:true,night:true,curtain:true});
applyLocal(kitchen,{main:true});
assert.equal(estimate(),213);
const maps = api.makeTextures(T);
Object.assign(maps,api.finishes(maps));
const sizes = [[780,675,true],[380,360,false],[320,226,false],[239,308,false],[190,300,false],
  [510,180,true],[307,277,false],[415,448,false],[900,790,true]];
let cases = 0;
for (const room of [overview,living,master,kitchen]) {
  ui.room=room.id;
  const scene=new T.Scene();
  const rig=room.build(T,scene,maps,room.points);
  rig.update(api.levels(),0,false);
  scene.updateMatrixWorld(true);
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
  if (rig.pick) for (const area of apartment) {
    const [x,,z]=area.anchor, ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector3(x,.4,z).project(rig.camera),rig.camera);
    assert.equal(rig.pick(ray)?.id,area.id);
  }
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