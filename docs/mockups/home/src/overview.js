const apartment=[living,master,kids,kitchen,bathroom,hallway];
const rooms=[...apartment,rental];
const overview={id:'nha',name:MODEL.name,build:overviewRig,markers:apartment.map(r=>r.id)};
const byId=Object.fromEntries([overview,...rooms].map(r=>[r.id,r]));
const current=()=>byId[ui.room];

function shell(T,k,scene){
  const {fixed:g,group,box,walnut,brass,charcoal,standard}=k;
  const glass=standard('#92bcce',{transparent:true,opacity:.36,depthWrite:false});
  const wall='#cbb39c';
  box(g,charcoal,0,-.184,0,12.36,.367,9.36,.072,false);
  box(g,walnut,0,-.33,0,12.31,.068,9.31,.02,false);
  box(g,'#291b1d',0,-.424,0,12.17,.141,9.17,.049,false);
  for(const {from,to,ext,open=[]} of WALLS){
    const along=from[1]===to[1],i=along?0:1,t=ext?EXT_T:INT_T;
    const side=along?from[1]:from[0];
    const parent=group(g,along?0:side,0,along?side:0,along?0:-Math.PI/2);
    // Drop the two near edges to expose the worktops and the hall.
    const h=ext?(side===4.5||side===-6? 0.49:WALL_H):.91;
    let cursor=from[i]-(ext?t/2:0);
    function solid(end){
      const w=end-cursor,x=(cursor+end)/2;
      if(w<.001)return;
      box(parent,wall,x,h/2,0,w,h,t,.012);
      box(parent,charcoal,x,h,0,w,.052,t+.025,.011);
      box(parent,walnut,x,.058,0,w,.116,t+.034,.008);
    }
    for(const {at,w,kind} of open){
      solid(at-w/2);
      cursor=at+w/2;
      if(kind==='door'){
        box(parent,brass,at,.012,0,w,.023,t+.04,0,false);
        continue;
      }
      const y=kind==='slider'? 0.035:h*.48;
      box(parent,wall,at,y/2,0,w,y,t);
      box(parent,walnut,at,y,0,w+.04,.038,t+.04);
      box(parent,glass,at,(h+y)/2,0,w,h-y,.022,0,false);
      for(const u of [-.49,0,.49])box(parent,walnut,at+w*u,(h+y)/2,0,.051,h-y,.09);
    }
    solid(to[i]+(ext?t/2:0));
  }
  const [x,z,X,Z]=BALCONY.rect;
  box(g,charcoal,(x+X)/2,-.116,(z+Z)/2,X-x,.225,Z-z);
  for(let j=0;j<7;j++)box(g,walnut,(x+X)/2,.002,z+.09+j*.16,X-x,.021,.15);
  for(const a of [x,X])box(g,glass,a,.39,(z+Z)/2,.035,.78,Z-z);
  box(g,glass,(x+X)/2,.39,z,X-x,.78,.034);
  box(g,walnut,(x+X)/2,.79,z,X-x,.069,.07);
  for(let j=0;j<=4;j++)box(g,charcoal,x+j*1.3,.39,z,.036,.78,.037);
  const door=group(scene,-2.09,0,4.5);
  box(door,walnut,.49,.486,0,.985,.958,.104,.017);
  for(let i=0;i<7;i++)box(door,k.oak,.081+.136*i,.486,.054,.117,.899,.013);
  const bolt=k.lightMat('#423329','#80ffdf');
  box(door,bolt,.833,.593,.088,.084,.265,.037,.011);
  box(door,brass,.77,.592,.127,.196,.036,.036);
  const siren=k.lightMat('#b9b8aa','#ff3022');
  box(g,siren,-.934,.81,3.4,.141,.139,.234,.048);
  const heater=k.lightMat('#e8ded1','#ffb766');
  box(g,heater,2.359,1.034,3.7,.336,.396,.682,.089);
  door.traverse(part=>{part.castShadow=false});
  return v=>{
    door.rotation.y=v[hallway.bindings.contact]*1.28;
    siren.emissiveIntensity=v[sirenId]*3.1;
    heater.emissiveIntensity=v[bathroom.bindings.heater]*1.26;
    bolt.emissiveIntensity=v[lockId]*1.66;
  };
}

function furnishings(T,k,maps){
  const {fixed:g,box,cyl,group,flat,oak,walnut,linen,shadow}=k;
  const {BUILDERS,MAT}=furniture;
  MAT.wood.map=maps.veneer;MAT.woodDark.map=maps.veneer;
  MAT.cabinet.color.set('#899c8d');
  for(const item of FURNITURE){
    const {type,x=0,z=0,w,d,rot=0}=item;
    const part=group(g,x,0,z,rot*Math.PI/180);
    if(type==='plant'){k.plant(x,z,item.s*.78);continue}
    if(type==='sofa'||type==='armchair'){
      const sofa=type==='sofa';
      k.couch(part,sofa?w:1.14,sofa?3:1,sofa?'#64736e':'#ca804f',walnut);
    }else if(type==='rug'&&w>1){
      flat(part,maps.weave,0,.019,0,w,d);
    }else if(type==='coffeeTable'){
      cyl(part,walnut,0,.19,0,.311,.31,.38);
      cyl(part,linen,0,.39,0,.563,.539,.063,36);
      k.vase(part,.15,.419,-.126,.93,'#466359');
      box(part,oak,-.108,.451,.123,.281,.063,.212,.012);
    }else{
      BUILDERS[type](part,item);
      if(type==='bed'){
        box(part,item.w>1?'#ba7145':'#71a199',0,.551,.682,item.w+.058,.069,.332,.032);
        for(const side of [-1,1])box(part,linen,0,.587,.682+side*.101,item.w+.045,.008,.016);
      }
    }
    const sizes={bed:[w*1.9,3.51],chair:[.91,.9],coffeeTable:[2,1.81],sofa:[1.97,4.4],
      armchair:[1.94,1.97],diningTable:[2.46,1.72],counter:[w+.86,d+.86],wardrobe:[1.64,3.7],
      tvUnit:[1.29,3.4],nightstand:[1.12,1.13],cabinet:[w+.76,d+.76]};
    if(sizes[type])shadow(x,z,...sizes[type],.023,.89);
  }
  for(const [x,z] of [[-1.22,-1.38],[-1.22,-2.58]])k.vase(g,x,.436,z,.78,linen);
  const display=k.lightMat('#16151e','#70ccff');
  box(g,'#241e23',-.94,.914,-2,.113,.839,1.61,.043);
  box(g,display,-1.009,.914,-2,.029,.762,1.53);
  const bedLamp=k.lightMat(linen,'#ffbf66');
  cyl(g,walnut,5.62,.638,-3.7,.025,.025,.269);
  cyl(g,bedLamp,5.62,.814,-3.7,.14,.19,.232);
  const indicators={};
  for(const key of kitchen.plugs){
    const {x,z}=devices[kitchen.bindings[key]].twin;
    const kettle=key==='kettle';
    cyl(g,kettle?'#abbac2':linen,x,1.023,z,kettle? 0.087:.168,kettle? 0.122:.15,.263);
    cyl(g,walnut,x,1.163,z,.076,kettle? 0.088:.157,.045);
    const led=k.lightMat('#352c28','#ff8821');
    indicators[key]=led;
    box(g,led,x,1.041,z+.148,.11,.061,.03);
  }
  for(const id of acs){
    const {x,z,wall}=devices[id].twin;
    const unit=group(g,x,1.082,z,wall==='w'?Math.PI/2:0);
    box(unit,linen,0,0,.168,1.031,.304,.228,.044);
    const led=k.lightMat('#373640','#58ceff');
    indicators[id]=led;
    box(unit,led,0,-.062,.284,.894,.061,.028,.013);
  }
  return v=>{
    display.emissiveIntensity=v[living.bindings.tv]*1.63;
    bedLamp.emissiveIntensity=v[master.bindings.night]*2;
    for(const [key,led] of Object.entries(indicators))
      led.emissiveIntensity=v[kitchen.bindings[key]||key]*3;
  };
}

function overviewRig(T,scene,maps){
  const k=studio(T,scene,maps);
  const shellLights=shell(T,k,scene);
  const floorTextures={wood:maps.boards,wood_light:maps.boards,tile:maps.stone,tile_small:maps.small,stone:maps.stone};
  const anchors={},pools=[],drapes=[];
  for(const room of apartment){
    anchors[room.id]=room.anchor;
    for(const [x,z,X,Z] of room.rects){
      const floor=k.flat(k.fixed,floorTextures[room.floor],(x+X)/2,.005,(z+Z)/2,X-x,Z-z);
      if(room.floor==='wood_light')floor.material.color.setRGB(1.37,1.61,1.57);
    }
    for(const id of Object.values(room.bindings).filter(id=>lights.includes(id))){
      const {x,z}=devices[id].twin;
      const small=id===master.bindings.night||id===living.bindings.accent;
      const ambient=k.pool(small?0xffac54:0xffd598,x,small?1.41:2.14,z,small?3.14:3.95);
      pools.push(v=>{ambient.intensity=(small?3.58:13.87)*v[id]});
    }
    const cover=room.bindings.curtain;
    if(!cover)continue;
    const {x,z,w}=devices[cover].twin;
    for(const side of [-1,1]){
      const panel=k.group(scene,x+side*w/2,0,z+.162);
      for(let j=0;j<12;j++)
        k.box(panel,'#f5d9b5',-side*(j+.5)*w/24,.641,j%2*.041,w/21,1.231,.084,.031,false);
      drapes.push(v=>{panel.scale.x=1-.86*v[cover]});
    }
  }
  const furnish=furnishings(T,k,maps);
  k.batch();
  const sky=new T.HemisphereLight(0xf3eeff,0xb49688,.82);
  const sun=new T.DirectionalLight(0xffdec0,1.32);
  sun.position.set(-4,9,-5);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-8.6,right:8.6,top:8.6,bottom:-8.6,near:.3,far:26});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00036;sun.shadow.normalBias=.015;
  scene.add(sun,sky);
  const alarm=k.pool(0xff4622,-4.2,2.14,2.5,4.35);
  const entry=k.pool(0xffca84,-1.6,1.91,3,3.45);
  const screen=k.pool(0x68bcff,-1.61,1.18,-2,3.48);
  const floorPlane=new T.Plane(new T.Vector3(0,1,0),-.39);
  return {...projection(T,{w:12.43,d:10.51,h:1.43,yaw:.548,pitch:.833,
    full:true,center:[0,-.53],anchors}),update(v){
    pools.forEach(fn=>fn(v));drapes.forEach(fn=>fn(v));furnish(v);
    const day=clamp(lights.reduce((n,id)=>n+v[id],0)/4.35,0,1);
    sky.color.setHex(0x95baff).lerp(new T.Color(0xf3eeff),day);
    sky.intensity=.29+(.456+.13*v[living.bindings.curtain])*day;
    sun.color.setHex(0xa8c5ff).lerp(new T.Color(0xffdec0),day);
    sun.intensity=.13+1.19*day;
    shellLights(v);entry.intensity=6*v[hallway.bindings.main];
    alarm.intensity=11*Math.max(v[smokeId],v[gasId]);
    screen.intensity=3.2*v[living.bindings.tv];
  },pick(ray){
    const hit=ray.ray.intersectPlane(floorPlane,new T.Vector3());
    if(!hit)return;
    const {x,z}=hit;
    if(z<-4.5&&z>=-5.7&&x>=-6&&x<=-.8)return living;
    return apartment.find(r=>r.rects.some(([a,b,c,d])=>x>=a&&x<=c&&z>=b&&z<=d));
  }};
}
