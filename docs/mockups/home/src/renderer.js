function airflow(T,scene,unit) {
  const paths=[];
  for(let i=-1;i<=1;i++) {
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(unit.x+.10,2.02,unit.z+.32*i),
      new T.Vector3(unit.x+.62,1.92,unit.z+.35*i),
      new T.Vector3(unit.x+1.13,1.64,unit.z+.41*i),
      new T.Vector3(unit.x+1.71,1.01,unit.z+.48*i)
    ]);
    // A faint continuous stream with a travelling highlight, feathered at both ends.
    const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,
      color:'#90e4ff',vertexColors:true});
    const geo=new T.TubeGeometry(curve,36,.023,5,false);
    const rgba=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*4).fill(1),4);
    geo.setAttribute('color',rgba);
    const ribbon=new T.Mesh(geo,mat);
    scene.add(ribbon);
    paths.push(ribbon);
  }
  return (level,time,reduced)=>{
    paths.forEach((line,i)=>{
      line.visible=level>.001;
      if(!line.visible)return;
      const phase=(time/1680+i*.19)%1;
      const {color,uv}=line.geometry.attributes;
      for(let j=0;j<color.count;j++){
        const u=uv.getX(j);
        const pulse=reduced ? .6 : .5+.5*Math.cos(2*Math.PI*(u-phase));
        color.setW(j,Math.min(1,u*9,(1-u)*4)*(.32+.49*pulse));
      }
      color.needsUpdate=true;
      line.material.opacity=level;
    });
  };
}



// Fit the silhouette in camera space. The two cut sides have no high corners.
function projection(T,{w,d,h,yaw,pitch,anchors,center=[0,0],full=false,hull}){
  const camera=new T.OrthographicCamera(-5,5,5,-5,.1,65);
  const corners=hull?hull.map(point=>new T.Vector3(...point)):[];
  if(!hull)for(const x of [-w/2,w/2])for(const z of [-d/2,d/2]){
    corners.push(new T.Vector3(x,-.27,z));
    if(full||x>0||z<0)corners.push(new T.Vector3(x,h,z));
  }
  function fit(width,height,turn,tilt,web){
    const a=yaw+turn,b=pitch+tilt+(web?clamp((1.2-width/height)*.18,-.065,.07):0);
    const r=26*Math.cos(b);
    camera.position.set(-r*Math.sin(a),26*Math.sin(b),r*Math.cos(a));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld(true);
    const projected=corners.map(v=>v.clone().applyMatrix4(camera.matrixWorldInverse));
    const extent=axis=>{
      const p=projected.map(v=>v[axis]);
      return [Math.min(...p),Math.max(...p)];
    };
    const [x0,x1]=extent('x'),[y0,y1]=extent('y');
    const unit=Math.max((x1-x0)/width,(y1-y0)/height)*1.047;
    camera.left=(x0+x1-width*unit)/2;
    camera.right=camera.left+width*unit;
    camera.bottom=(y0+y1-height*unit)/2;
    camera.top=camera.bottom+height*unit;
    camera.position.x+=center[0];camera.position.z+=center[1];
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    return Object.fromEntries(Object.entries(anchors).map(([key,point])=>{
      const p=new T.Vector3(...point).project(camera);
      return [key,[(1+p.x)*width/2,(1-p.y)*height/2]];
    }));
  }
  return {camera,fit};
}
function pinPositions(positions,w,h,reserved){
  const results={};
  const placed=reserved.slice();
  for(const [key,[x,y]] of Object.entries(positions)){
    let best=null,score=Infinity;
    const xs=[x,22,w-22],ys=[y,22,h-22];
    for(const [a,b] of placed){xs.push(a-45,a+45);ys.push(b-45,b+45)}
    for(let a of xs)for(let b of ys){
      a=clamp(a,22,w-22);b=clamp(b,22,h-22);
      const delta=(a-x)**2+(b-y)**2;
      if(delta<score&&!placed.some(([u,v])=>Math.abs(u-a)<44&&Math.abs(v-b)<44)){
        score=delta;best=[a,b];
      }
    }
    const point=best||[clamp(x,22,w-22),clamp(y,22,h-22)];
    placed.push(point);
    results[key]=point;
  }
  return results;
}
function disposeScene(scene,maps){
  const shared=new Set(Object.values(maps)),owned=new Set();
  scene.traverse(obj=>{
    // Three reuses a single quad for every Sprite.
    if(obj.isMesh)owned.add(obj.geometry);
    if(obj.shadow)owned.add(obj.shadow);
    if(!obj.material)return;
    for(const mat of [obj.material].flat()){
      owned.add(mat);
      for(const value of Object.values(mat))
        if(value?.isTexture&&!shared.has(value))owned.add(value);
    }
  });
  for(const resource of owned)resource.dispose();
  scene.clear();
}
function createRenderer(canvas){
  const T=THREE;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const maps=makeTextures(T);
  Object.assign(maps,finishes(maps));
  // A bounded cache of four scenes reuses texture resources and compiled shaders.
  const cache=new Map();
  let active,placedPins,width,height,dpr,frames=0,layout='';
  function draw(v,turn,tilt,time,reduced){
    const w=canvas.clientWidth,h=canvas.clientHeight,room=current();
    if(!w||!h)return;
    if(!cache.has(room.id)){
      if(cache.size>=4){
        const [id,old]=cache.entries().next().value;
        cache.delete(id);
        disposeScene(old.scene,maps);
      }
      const scene=new T.Scene();
      const rig=room.build(T,scene,maps,room.points);
      cache.set(room.id,{scene,...rig});
    }
    const rig=cache.get(room.id);
    if(rig!==active){
      cache.delete(room.id);cache.set(room.id,rig);
      active=rig;
      renderer.shadowMap.needsUpdate=true;
      layout='';
    }
    const web=document.body.classList.contains('web');
    const native=Math.min(window.devicePixelRatio||1,2);
    const ratio=web?Math.min(Math.max(native,1.5),Math.sqrt(3200000/(w*h))):native;
    if(width!==w||height!==h||dpr!==ratio){
      width=w;height=h;dpr=ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    const sideways=document.body.classList.contains('sideways');
    const key=[w,h,turn,tilt,web,sideways].join('/');
    if(layout!==key||placedPins!==pins){
      placedPins=pins;
      const reserved=[];
      const rect=canvas.getBoundingClientRect();
      for(const el of [$('#theme'),$('#test')]){
        const b=el.getBoundingClientRect();
        if(b.width&&b.top<rect.bottom&&b.bottom>rect.top)
          reserved.push([b.left+b.width/2-rect.left,b.top+b.height/2-rect.top]);
      }
      const projected=rig.fit(w,h,turn,tilt,web,sideways);
      for(const [id,[x,y]] of Object.entries(pinPositions(projected,w,h,reserved))){
        pins[id].style.transform='translate3d('+(x-22)+'px,'+(y-22)+'px,0)';
      }
      layout=key;
    }
    rig.update(v,time,reduced);
    renderer.render(rig.scene,rig.camera);
    frames++;
  }
  function pick(x,y){
    if(!active?.pick)return;
    const rect=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},active.camera);
    return active.pick(ray);
  }
  function info(){
    const {calls,triangles}=renderer.info.render;
    return {webgl:true,frames,calls,triangles,width,height,dpr,built:[...cache.keys()]};
  }
  function dispose(){
    for(const rig of cache.values())disposeScene(rig.scene,maps);
    cache.clear();
    for(const map of Object.values(maps))if(map.isTexture)map.dispose();
    renderer.dispose();
  }
  return {draw,info,pick,dispose};
}
