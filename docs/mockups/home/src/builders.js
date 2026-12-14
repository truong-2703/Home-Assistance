/* All dimensions in metres. Place the model origin at the centre of the floor. */
function builders(T,scene,maps) {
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

  function vase(g,x,y,z,s,m) {
    cyl(g,m,x,y+.093*s,z,.076*s,.093*s,.186*s);
    cyl(g,m,x,y+.207*s,z,.032*s,.077*s,.056*s);
    cyl(g,m,x,y+.26*s,z,.034*s,.032*s,.06*s);
  }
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
  function batch(){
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
  
  }
  return {fixed,oak,walnut,dark,brass,linen,charcoal,standard,material,group,mesh,box,cyl,ball,surface,flat,basic,lightMat,bloom,vase,plant,couch,batch};
}


// Unshaded boards and stone. Contact shadows are attached to furniture, so
// each floor can be reused at two scales without baking a second room into it.
function finishes(maps){
  const floor=(wood,n)=>maps.paint(768,768,(c,w,h)=>{
    c.fillStyle=wood?'#694630':'#a89a8a';
    c.fillRect(0,0,w,h);
    for(let j=0;j<n;j++){
      const step=w/n, length=wood?step*6:step;
      for(let i=wood?-(j*83%length):0;i<w;i+=length){
        c.fillStyle=wood?['#b47c53','#c69164','#bd885f','#b98455'][(j+Math.floor((i+length)/length))%4]:
          ['#ddd1bc','#e9ddcd','#e2d6c6'][(j+Math.round(i/step))%3];
        c.fillRect(i,j*step,length-1.7,step-1.7);
        if(wood)for(let k=0;k<17;k++){
          c.fillStyle=k%3?'#5c291817':'#ffebbc32';
          c.fillRect(i+k*3,j*step+(k*13%step),length-k*3,.9);
        }
      }
    }
    for(let i=0;i<4;i++){
      const g=c.createLinearGradient(0,0,0,36);
      g.addColorStop(0,'#39241677');g.addColorStop(1,'#39241600');
      c.fillStyle=g;c.fillRect(0,0,w,36);c.translate(w,0);c.rotate(Math.PI/2);
    }
    maps.grain(c,w,h,wood?14:22);
  });
  const weave=maps.paint(512,512,(c,w,h)=>{
    c.fillStyle='#dfcfb4';c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      c.lineWidth=i%2?2:6;c.strokeStyle=i<4?'#ab7554':'#a29e86';
      c.beginPath();c.arc(30,220,148+i*15,0,7);c.stroke();
      c.beginPath();c.arc(470,435,120+i*15,0,7);c.stroke();
    }
    c.strokeStyle='#fff1d7';c.lineWidth=5;c.strokeRect(14,14,484,484);
    maps.grain(c,w,h,58);
  });
  return {boards:floor(true,20),stone:floor(false,7),small:floor(false,14),weave};
}
function studio(T,scene,maps){
  const kit=builders(T,scene,maps);
  const {fixed:g,group,box,cyl,ball,flat,basic,surface,standard,oak,walnut,brass,charcoal,linen,lightMat,bloom}=kit;
  let bounds=[6,4.5];
  function shadow(x,z,w,d,y=.009,opacity=.8){
    const shade=new T.MeshBasicMaterial({map:maps.glow,color:'#221211',transparent:true,depthWrite:false,opacity,toneMapped:false});
    // Crop the receiver and its UVs at the floor edge, before batching.
    const plane=surface(g,shade,x,y,z,w,d);
    plane.rotation.x=-Math.PI/2;
    const {position,uv}=plane.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const u=clamp(x+position.getX(i),-bounds[0],bounds[0])-x;
      const v=z-clamp(z-position.getY(i),-bounds[1],bounds[1]);
      position.setXY(i,u,v);uv.setXY(i,.5+u/w,.5+v/d);
    }
  }
  function plinth(w,d,map){
    bounds=[w/2,d/2];
    box(g,'#30232a',0,-.188,0,w+.05,.13,d+.05,.044,false);
    box(g,walnut,0,-.115,0,w+.13,.036,d+.13,.012,false);
    box(g,charcoal,0,-.056,0,w+.18,.11,d+.18,.02,false);
    flat(g,map,0,.002,0,w,d);
  }
  function molding(wall,length,h){
    box(wall,charcoal,0,h,-.066,length+.18,.075,.17,.014,false);
    box(wall,oak,0,h-.063,.025,length,.055,.05,.007,false);
    box(wall,walnut,0,.066,.018,length,.132,.04);
    box(wall,charcoal,length/2,h/2,-.066,.058,h,.17,.01,false);
    box(wall,charcoal,-length/2,h/2,-.066,.058,h,.17,.01,false);
  }
  function glazing(wall,length,h,w,sill,top,center,color){
    for(const side of [-1,1]){
      const span=length/2-w/2-side*center;
      box(wall,color,side*(length/2-span/2),h/2,-.071,span,h,.14,0,false);
    }
    const frame=group(wall,center,0,0);
    box(frame,color,0,sill/2,-.071,w,sill,.14,0,false);
    box(frame,color,0,(top+h)/2,-.071,w,h-top,.14,0,false);
    const sky=surface(frame,basic(maps.sky),0,(sill+top)/2,-.06,w,top-sill);
    for(const x of [-w/2,0,w/2])box(frame,charcoal,x,(sill+top)/2,0,.045,top-sill,.105);
    for(const y of [top,sill])box(frame,walnut,0,y,.034,w+.13,.068,.193,.012);
    return level=>sky.material.color.setRGB(.095+.905*level,.14+.86*level,.34+.66*level);
  }
  function tube(parent,mat,r,...points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return kit.mesh(parent,new T.TubeGeometry(curve,20,r,8,false),mat,0,0,0);
  }
  function pendant(x,y,z,h,r){
    const shade=lightMat('#c6a887','#ffd596');
    const fixture=group(g,x,y,z);
    cyl(fixture,walnut,0,(h-y)/2,0,.013,.013,h-y,10,false);
    cyl(fixture,brass,0,.133,0,.067,.067,.16,16,false);
    ball(fixture,shade,0,0,0,2*r,.28,2*r).castShadow=false;
    for(const a of [-.07,0,.07])
      cyl(fixture,brass,0,a,0,r*(a? 0.88:1),r*(a? 0.88:1),.011,40,false);
    const glow=bloom(x,y,z,'#ffbb61',r*5);
    return v=>{shade.emissiveIntensity=2.3*v;glow.opacity=.52*v};
  }
  function illumination(x,y,z,reach){
    const sky=new T.HemisphereLight(0xe1e5ff,0xc39887,1);
    const key=new T.SpotLight(0xffe0ad,0,reach,1.18,.68,2);
    key.position.set(x,y,z);key.target.position.set(x,0,z);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    key.shadow.camera.near=.16;key.shadow.camera.far=reach;
    key.shadow.bias=-.0003;key.shadow.normalBias=.012;
    const fill=new T.DirectionalLight(0xffebcd);
    fill.position.set(-3,5,4);
    scene.add(sky,key,key.target,fill);
    return (ambient,bounce,intensity)=>{
      const day=clamp((ambient-.27)*1.6,0,1);
      sky.color.setHex(0x9dbfff).lerp(new T.Color(0xe1e5ff),day);
      sky.intensity=ambient;fill.intensity=bounce;key.intensity=intensity;
    };
  }
  function pool(color,x,y,z,reach){
    const light=new T.PointLight(color,0,reach,2);
    light.position.set(x,y,z);scene.add(light);return light;
  }
  return {...kit,shadow,plinth,molding,glazing,tube,pendant,illumination,pool};
}
