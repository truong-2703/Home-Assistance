/* All dimensions in metres. Place the model origin at the centre of the floor. */
function buildInterior(T, scene, maps, devices) {
  const fixed = new T.Group();
  scene.add(fixed);
  const oak = '#9e6740', walnut = '#613b28', dark = '#27242a', brass = '#d39c51';
  const linen = '#f1debf', charcoal = '#323038';
  const standard = (color,options={})=>new T.MeshStandardMaterial({color,roughness:.84,...options});
  const plain = new Map();
  for(const color of [walnut,oak,'#b17c54'])
    plain.set(color,standard(color,{map:maps.veneer,roughness:.57}));
  for(const color of ['#64736e','#ca804f','#d78349'])
    plain.set(color,standard(color,{map:maps.upholstery,roughness:.97}));
  function material(m) {
    if (m.isMaterial) return m;
    if (!plain.has(m)) plain.set(m,standard(m));
    return plain.get(m);
  }
  function group(parent,x,y,z,rotation=0) {
    const g=new T.Group();
    parent.add(g);
    g.position.set(x,y,z);
    g.rotation.y=rotation;
    return g;
  }
  function mesh(parent,geo,mat,x,y,z,cast=true) {
    const obj=new T.Mesh(geo,material(mat));
    obj.castShadow=cast;
    obj.receiveShadow=true;
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  // Move the edge loops onto circular fillets. Normals are shared analytically
  // across the six faces, keeping the upholstered pieces smooth at low resolution.
  function rounded(w,h,d,r) {
    if(!r) return new T.BoxGeometry(w,h,d);
    r=Math.min(r,w*.495,h*.495,d*.495);
    const n=r>.055?7:3;
    const geo=new T.BoxGeometry(1,1,1,n,n,n);
    const {position,normal}=geo.attributes;
    const v=new T.Vector3(), inner=new T.Vector3(w/2-r,h/2-r,d/2-r);
    const neg=inner.clone().negate(), p=new T.Vector3();
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i);
      for(const a of ['x','y','z']){
        const step=(Math.abs(v[a])*n-.5)/((n-1)/2);
        v[a]=Math.sign(v[a])*(inner[a]+Math.max(0,step)*r);
      }
      p.copy(v).clamp(neg,inner);
      v.sub(p);
      if(v.lengthSq()<1e-12) v.fromBufferAttribute(normal,i);
      v.normalize();
      normal.setXYZ(i,v.x,v.y,v.z);
      p.addScaledVector(v,r);
      position.setXYZ(i,p.x,p.y,p.z);
    }
    return geo;
  }
  const box=(g,m,x,y,z,w,h,d,r=0,cast=true)=>mesh(g,rounded(w,h,d,r),m,x,y,z,cast);
  const cyl=(g,m,x,y,z,top,base,h,n=24,cast=true)=>
    mesh(g,new T.CylinderGeometry(top,base,h,n),m,x,y,z,cast);
  function ball(g,m,x,y,z,w,h,d) {
    const geo=new T.SphereGeometry(.5,18,12);
    return mesh(g,geo.scale(w,h,d),m,x,y,z);
  }
  const surface=(g,m,x,y,z,w,h)=>mesh(g,new T.PlaneGeometry(w,h),m,x,y,z,false);
  const flat=(g,map,x,y,z,w,d)=>{
    const obj=surface(g,standard('#ffffff',{map}),x,y,z,w,d);
    obj.rotation.x=-Math.PI/2;
    return obj;
  };
  const basic=(map)=>new T.MeshBasicMaterial({map,toneMapped:false});
  const lightMat=(color,tint)=>standard(color,{emissive:tint,emissiveIntensity:0});
  function bloom(x,y,z,color,size) {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map:maps.glow,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    sprite.position.set(x,y,z);
    sprite.scale.set(size,size,1);
    scene.add(sprite);
    return sprite.material;
  }

  // Thin cut edges and a recessed bronze plinth under the oak boards.
  box(fixed,'#30232a',0,-.185,0,5.23,.13,5.33,.044,false);
  box(fixed,walnut,0,-.116,0,5.34,.032,5.44,.012,false);
  box(fixed,charcoal,0,-.063,0,5.37,.123,5.47,.024,false);
  flat(fixed,maps.wood,0,.001,0,5.2,5.3);
  box(fixed,'#8c7664',-.08,.018,-.08,2.99,.033,3.10,.015,false);
  flat(fixed,maps.rug,-.08,.036,-.08,2.97,3.08);
  const beam=new T.MeshBasicMaterial({
    map:maps.sunlight,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false
  });
  const sunPatch=surface(scene,beam,0,.041,-.14,2.83,4.74);
  sunPatch.rotation.x=-Math.PI/2;
  const patch=sunPatch.geometry.attributes.position;
  for(let i=0;i<patch.count;i++) patch.setX(i,patch.getX(i)-.129*patch.getY(i));
  sunPatch.frustumCulled=false;

  const H=2.86;
  const east=group(fixed,devices.tv.x,0,0,-Math.PI/2);
  const north=group(fixed,devices.curtain.x,0,devices.curtain.z);
  const wall=standard('#c7ac96',{map:maps.plaster,emissiveMap:maps.backlight,emissive:0xffffff});
  box(east,charcoal,0,H/2,-.077,5.53,H+.02,.158,.016,false);
  surface(east,wall,0,H/2,.006,5.3,H-.04);
  box(east,walnut,0,.065,.018,5.3,.13,.04);
  const width=devices.curtain.w;
  for(const s of [-1,1]){
    box(north,'#c4ad9d',s*2.05,H/2,-.07,1.1,H,.14,0,false);
    box(north,walnut,s*2.05,.066,.025,1.1,.13,.05);
    box(north,dark,s*1.5,1.33,.022,.08,2.65,.09);
  }
  box(north,'#ab9082',0,2.735,-.07,3,.25,.14,0,false);
  box(north,charcoal,-2.615,H/2,-.07,.055,H,.16,.012,false);
  box(north,charcoal,0,H,-.068,5.32,.075,.175,.014,false);
  box(east,charcoal,0,H,-.068,5.55,.075,.175,.014,false);
  surface(north,basic(maps.sky),0,1.33,-.065,width,2.6);
  for(const x of [-.54,.54]) box(north,dark,x,1.33,.014,.04,2.54,.07);
  for(const y of [.07,2.6]) box(north,dark,0,y,.03,3.07,.095,.13);
  box(north,walnut,0,2.66,.125,3.56,.095,.26,.022);
  const cove=lightMat('#ac8969','#ffd59a');
  box(north,cove,0,2.61,.234,3.45,.023,.025,.008,false);
  box(north,oak,0,2.845,.04,5.17,.045,.08,.01,false);
  box(east,oak,0,2.845,.04,5.19,.045,.08,.01,false);

  // Normals are recomputed after changing the width of each pleat.
  const panels=[-1,1].map(side=>{
    const geo=new T.PlaneGeometry(1,2.53,96,10);
    const curtain=mesh(scene,geo,standard('#ecd6ba',{side:T.DoubleSide}),0,1.338,-2.48,false);
    const pos=geo.attributes.position;
    const uv=geo.attributes.uv;
    let last=-1;
    return open=>{
      if(last===open)return;
      last=open;
      for(let i=0;i<pos.count;i++) {
        const u=uv.getX(i),v=uv.getY(i);
        const t=side<0?u:1-u;
        const ripple=Math.sin(t*12*Math.PI+v*.55);
        pos.setXYZ(i,side*(1.72-t*(1.723-open*1.415))*(1+.022*(1-v)),
          (v-.5)*2.53+.018*ripple*(1-v),.066*ripple+.02*Math.sin(t*23-v));
      }
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      pos.needsUpdate=true;
    };
  });

  // Framed oak battens, floating media console and a thin shadow gap around the TV.
  for(let i=0;i<12;i++){
    box(east,i%2?oak:walnut,1.48+i*.095,1.435,.055,.07,2.78,.095,.009);
  }
  const tvZ=devices.tv.z;
  box(east,walnut,tvZ,.306,.297,2.85,.384,.55,.036);
  const strip=lightMat('#785336','#ffd687');
  box(east,strip,tvZ,.116,.556,2.73,.019,.025,0,false);
  for(let i=-1;i<=1;i++) {
    box(east,oak,tvZ+i*.935,.307,.578,.912,.314,.04,.014);
    box(east,brass,tvZ+i*.935,.395,.606,.205,.014,.022);
  }
  box(east,'#b17c54',tvZ,.51,.31,2.9,.065,.59,.021);
  box(east,dark,tvZ,.6,.399,1.16,.099,.126,.038);
  const tvW=devices.tv.w+.12, tvH=tvW*9/16;
  box(east,dark,tvZ,1.4,.118,tvW+.075,tvH+.075,.13,.032);
  surface(east,basic(maps.reflection),tvZ,1.4,.185,tvW,tvH);
  const display=basic(maps.film);
  display.transparent=true;
  surface(east,display,tvZ,1.4,.19,tvW,tvH);
  const print=group(east,-1.947,1.59,.045);
  box(print,walnut,0,0,0,.776,1.09,.06,.017);
  box(print,linen,0,0,.033,.707,1.02,.01);
  cyl(print,'#ba6744',.062,.155,.042,.199,.199,.01,32).rotation.x=Math.PI/2;
  box(print,'#6a7d6e',-.058,-.181,.046,.421,.284,.012);
  box(print,walnut,.134,-.308,.057,.242,.153,.012);
  box(east,strip,devices.accent.z,1.932,.05,devices.accent.w,.032,.042,.009,false);
  box(east,walnut,devices.accent.z,1.977,.055,devices.accent.w+.055,.056,.09);
  const wash=bloom(2.24,1.94,tvZ,'#ff9c3e',2.2);
  const tvGlow=bloom(2.3,1.44,tvZ,'#5abfff',2.05);

  function vase(g,x,y,z,s,m) {
    cyl(g,m,x,y+.093*s,z,.076*s,.093*s,.186*s);
    cyl(g,m,x,y+.207*s,z,.032*s,.077*s,.056*s);
    cyl(g,m,x,y+.26*s,z,.034*s,.032*s,.06*s);
  }
  vase(east,1.02,.548,.31,1.16,linen);
  vase(east,.78,.548,.31,.72,charcoal);
  for(let i=0;i<3;i++) box(east,[linen,dark,oak][i],-1.18,.57+.049*i,.32,.34,.046,.24,.008);

  // Open bookshelf at the window end of the cut wall.
  const shelf=group(fixed,-2.13,0,-2.37);
  for(const side of [-1,1]) box(shelf,walnut,.43*side,.60,0,.045,1.2,.45);
  box(shelf,walnut,0,.58,-.21,.86,1.15,.038);
  for(let i=0;i<=3;i++) box(shelf,oak,0,.086+i*.37,0,.92,.048,.45,.01);
  for(let row=0;row<3;row++) for(let j=0;j<7;j++){
    const h=.19+.036*((j+row)%4);
    box(shelf,[linen,'#bc6c3d','#425f57',walnut,'#e4af74'][(j*3+row)%5],
      -.32+j*.086+row%2*.12,.114+row*.37+h/2,0,.079,h,.25,.006);
  }
  vase(shelf,-.18,1.22,.01,1.06,'#638175');

  // Cut away the west wall up to the mounting plate. Keep the outlet visible.
  const unit=group(fixed,devices.ac.x,0,devices.ac.z,Math.PI/2);
  box(unit,'#514b49',0,2.23,.22,1.35,.396,.055,.025,false);
  const casing=standard('#fffaf1',{roughness:.44,emissive:'#b5c8dd',emissiveIntensity:.12});
  box(unit,casing,0,2.235,.045,1.42,.475,.33,.079,false);
  box(unit,'#252b35',0,2.126,-.123,1.278,.115,.024,.012,false);
  box(unit,'#939da1',0,2.107,-.145,1.21,.021,.055,.009,false).rotation.x=-.34;
  box(unit,casing,0,2.313,-.117,1.374,.236,.054,.026,false);
  const status=lightMat('#587273','#85f6ff');
  box(unit,status,-.515,2.276,-.148,.128,.045,.014,.006,false);

  function couch(g,width,count,cloth,piping) {
    for(const s of [-1,1]) for(const k of [-1,1])
      cyl(g,walnut,s*(width/2-.132),.107,k*.363,.042,.036,.214,10);
    box(g,piping,0,.23,0,width,.254,1.02,.088);
    box(g,walnut,0,.142,0,width-.025,.051,1.018,.022);
    box(g,cloth,0,.536,-.391,width-.08,.673,.26,.099);
    if(count===1) {
      box(g,walnut,0,.366,-.514,width-.14,.104,.054,.025);
      for(const s of [-1,1])
        box(g,walnut,s*(width/2-.133),.255,-.496,.055,.39,.065,.019).rotation.x=-.075;
    }
    for(const s of [-1,1])
      box(g,cloth,s*(width/2-.109),.462,.01,.233,.534,.987,.112);
    const dx=(width-.41)/count;
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*dx;
      box(g,cloth,x,.407,.105,dx-.013,.219,.8,.1);
      box(g,cloth,x,.724,-.239,dx-.017,.512,.278,.124).rotation.x=-.175;
    }
    for(const s of count>1?[-1,1]:[1]){
      const pillow=box(g,s===1?linen:'#d78349',s*(width/2-.463),.718,.029,.423,.422,.18,.09);
      pillow.rotation.set(-.32,-s*.41,-s*.19);
    }
  }
  couch(group(fixed,-1.87,0,-.15,Math.PI/2),2.94,3,'#64736e','#3d4947');
  couch(group(fixed,.26,.018,1.57,Math.PI-.47),1.23,1,'#ca804f','#99532c');

  // Travertine coffee table with a reeded pedestal, books and a tea cup.
  const table=group(fixed,0,.036,-.14,.22);
  cyl(table,walnut,0,.18,0,.328,.328,.36,40);
  for(let i=0;i<26;i++) {
    const a=i*Math.PI/13;
    cyl(table,oak,.329*Math.cos(a),.18,.329*Math.sin(a),.026,.026,.35,8);
  }
  cyl(table,'#e6cba3',0,.38,0,.588,.55,.069,48);
  cyl(table,'#f1dec3',0,.42,0,.57,.588,.019,48);
  box(table,'#915333',-.145,.455,.074,.324,.045,.403,.008);
  box(table,linen,-.145,.497,.074,.293,.036,.363,.005).rotation.y=.14;
  cyl(table,dark,.217,.451,.118,.127,.12,.029);
  cyl(table,linen,.217,.512,.118,.078,.067,.107);
  cyl(table,walnut,.217,.566,.118,.066,.066,.004);
  vase(table,.037,.433,-.268,.83,'#576a5a');

  function plant(x,z,s) {
    const g=group(fixed,x,0,z);
    g.scale.setScalar(s);
    cyl(g,linen,0,.21,0,.237,.18,.42);
    cyl(g,walnut,0,.421,0,.211,.211,.01);
    for(let i=0;i<21;i++){
      const a=i*2.39996, r=.12+i*.012, h=1.29-i*.034;
      const leaf=group(g,0,0,0,a);
      const stem=Math.hypot(h-.36,r);
      cyl(leaf,'#425434',r/2,(h+.36)/2,0,.009,.012,stem,6).rotation.z=-Math.atan2(r,h-.36);
      const blade=ball(leaf,['#426043','#5f813d','#749a58'][i%3],r,h,0,.063,.501,.189);
      blade.rotation.z=-.35-i*.041;
    }
  }
  plant(1.94,1.965,1.11);
  plant(-1.94,1.91,.88);

  const lamp=group(fixed,devices.main.x,2.13,devices.main.z);
  const paper=lightMat('#d1b395','#ffcf80');
  cyl(lamp,brass,0,.462,0,.012,.012,.68,8,false);
  cyl(lamp,walnut,0,.159,0,.087,.087,.16,20,false);
  const shade=ball(lamp,paper,0,0,0,.798,.297,.798);
  shade.castShadow=false;
  cyl(lamp,paper,0,-.039,0,.409,.373,.084,48,false);
  cyl(lamp,brass,0,-.082,0,.386,.381,.024,48,false);
  cyl(lamp,brass,0,.009,0,.406,.41,.014,48,false);
  const lampGlow=bloom(0,2.09,devices.main.z,'#ffb351',1.77);

  // Batch opaque static meshes by material and shadow permission.
  fixed.updateMatrixWorld(true);
  const batches=new Map();
  fixed.traverse(obj=>{
    if(!obj.isMesh)return;
    const k=obj.material.id+'-'+obj.castShadow;
    if(!batches.has(k)) batches.set(k,[]);
    obj.geometry.applyMatrix4(obj.matrixWorld);
    batches.get(k).push(obj);
  });
  scene.remove(fixed);
  for(const parts of batches.values()){
    const first=parts[0];
    const geo=GeometryUtils.mergeGeometries(parts.map(p=>p.geometry));
    mesh(scene,geo,first.material,0,0,0,first.castShadow);
    parts.forEach(obj=>obj.geometry.dispose());
  }

  return ({main,accent,tv,curtain,ac})=>{
    panels.forEach(set=>set(curtain));
    sunPatch.visible=curtain>.001;
    sunPatch.scale.x=Math.max(.001,curtain);
    maps.sunlight.repeat.x=curtain;
    maps.sunlight.offset.x=(1-curtain)*.5;
    beam.opacity=.17*Math.sqrt(curtain);
    paper.emissiveIntensity=main*2.25;
    cove.emissiveIntensity=main*2.4;
    strip.emissiveIntensity=accent*3.7;
    wall.emissiveIntensity=accent*1.66;
    lampGlow.opacity=main*.65;
    wash.opacity=accent*.31;
    display.opacity=tv;
    tvGlow.opacity=tv*.4;
    status.emissiveIntensity=ac*2;
  };
}
