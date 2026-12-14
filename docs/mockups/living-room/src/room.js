function roomModel() {
  const [left,back,right,front]=MODEL.area.twin.rects[0];
  const x0=(left+right)/2, z0=(back+front)/2;
  const devices={};
  for (const [key,suffix] of Object.entries({
    main:'main_light',accent:'accent_light',curtain:'curtain',ac:'ac',tv:'tv'
  })) {
    const device=MODEL.devices.find(d=>d.id.endsWith('_'+suffix));
    devices[key]={...device.twin,name:device.name,x:device.twin.x-x0,z:device.twin.z-z0};
  }
  return devices;
}

// Fit the two high rear walls and the front edge, independent of screen aspect ratio.
function roomCamera(T,devices) {
  const camera=new T.OrthographicCamera(-4,4,4,-4,.1,55);
  const anchors={
    main:new T.Vector3(devices.main.x,2.86,devices.main.z),
    curtain:new T.Vector3(devices.curtain.x,2.74,devices.curtain.z+.19),
    ac:new T.Vector3(devices.ac.x-.12,2.47,devices.ac.z-.71),
    tv:new T.Vector3(devices.tv.x-.26,1.22,devices.tv.z+.84),
    accent:new T.Vector3(devices.accent.x-.19,2.42,devices.accent.z+.06)
  };
  function fit(w,h,turn,tilt,web,landscape) {
    // Look further down into the room in portrait, lower towards the glazing on wide screens.
    const yaw=.75+turn, pitch=(web?clamp(.55+(1.14-w/h)*.33,.46,.63):.545)+tilt;
    const rim=2.78*Math.cos(yaw)+2.82*Math.sin(yaw);
    const high=rim*Math.sin(pitch)+2.92*Math.cos(pitch);
    const low=-rim*Math.sin(pitch)-.26*Math.cos(pitch);
    const scale=Math.min(w/(web?8.14:8.24),h/(high-low+.23));
    const y=(high+low)*.5/Math.cos(pitch);
    const level=16*Math.cos(pitch);
    camera.position.set(-Math.sin(yaw)*level, y+16*Math.sin(pitch),Math.cos(yaw)*level);
    camera.lookAt(0,y,0);
    camera.right=w/(2*scale);
    camera.left=-camera.right;
    camera.top=h/(2*scale);
    camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const positions={};
    for(const [key,anchor] of Object.entries(anchors)){
      const p=anchor.clone().project(camera);
      positions[key]=[(p.x+1)*w/2,(1-p.y)*h/2];
    }
    // Leave space for the case and outlet, even at the tightest orbit.
    positions.ac[0]=Math.max(23,positions.ac[0]-14);
    positions.ac[1]-=15;
    if(landscape) {
      // Separate 44px hit boxes even when the walls foreshorten during a drag.
      const {curtain,main,ac,accent,tv}=positions;
      if(w<190) {
        curtain[1]=accent[1]=main[1]-45;
        ac[1]=tv[1]=main[1]+45;
      } else {
        curtain[0]=Math.min(curtain[0],main[0]-45);
        curtain[1]=Math.min(curtain[1],ac[1]-45);
        accent[0]=Math.max(accent[0],main[0]+45);
        accent[1]=Math.min(accent[1],tv[1]-45);
      }
    }
    return positions;
  }
  return {camera,fit};
}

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

function createRoom(canvas,pins,devices) {
  const T=THREE;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  // Curtains receive light without casting. All casters and the key stay still.
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene();
  const {camera,fit}=roomCamera(T,devices);
  const interior=buildInterior(T,scene,makeTextures(T),devices);
  const breeze=airflow(T,scene,devices.ac);

  const sky=new T.HemisphereLight(0xe2e4ff,0xb18c7b,1);
  const key=new T.SpotLight(0xffdfa8,0,6,1.19,.68,2);
  key.position.set(0,2.015,devices.main.z);
  key.target.position.set(0,0,devices.main.z);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.near=.23;
  key.shadow.camera.far=6;
  key.shadow.bias=-.00032;
  key.shadow.normalBias=.015;
  const bounce=new T.DirectionalLight(0xffdfb8,0);
  bounce.position.set(-3.2,5,3.4);
  scene.add(key,key.target,sky,bounce);
  function pool(color,x,y,z,reach) {
    const lamp=new T.PointLight(color,0,reach,2);
    lamp.position.set(x,y,z);
    scene.add(lamp);
    return lamp;
  }
  const led=pool(0xff922e,1.95,1.44,devices.accent.z,4.4);
  const screen=pool(0x74baff,1.71,1.26,devices.tv.z,5.4);
  const sunset=pool(0xffb990,.02,1.28,-2.17,4.1);
  let width,height,dpr,prevTurn,prevTilt,frames=0;
  function draw(v,turn,tilt,time,reduced) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const web=document.body.classList.contains('web');
    // Supersample standard-density displays, with a pixel budget for large canvases.
    const native=Math.min(window.devicePixelRatio||1,2);
    const ratio=web?Math.min(Math.max(native,1.5),Math.sqrt(3200000/(w*h))):native;
    const resized=width!==w || height!==h || dpr!==ratio;
    if(resized) {
      width=w;height=h;dpr=ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
    }
    if(resized || turn!==prevTurn || tilt!==prevTilt) {
      prevTurn=turn;
      prevTilt=tilt;
      const pos=fit(w,h,turn,tilt,web,document.body.classList.contains('sideways'));
      for(const [key,[x,y]] of Object.entries(pos)){
        pins[key].style.transform='translate3d('+(x-22)+'px,'+(y-22)+'px,0)';
      }
    }

    // Three works in linear light. Intensities are in candela for local lights.
    // A little cool ambient fill keeps silhouettes legible after master off.
    const {main,accent,curtain,tv,ac}=v;
    key.intensity=11.8*main;
    sky.intensity=.32+.52*main+.24*curtain+.16*accent+.13*tv;
    bounce.intensity=.1+.88*main+.23*accent;
    led.intensity=2.6*accent;
    screen.intensity=5.6*tv;
    sunset.intensity=4.8*curtain;
    interior(v);
    breeze(ac*Math.min(1,Math.max(0,v.temperature-v.target)),time,reduced);
    renderer.render(scene,camera);
    frames++;
  }
  function info(){
    const {calls,triangles}=renderer.info.render;
    return {webgl:true,frames,calls,triangles,width,height,dpr};
  }
  return {draw,info};
}
