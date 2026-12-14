const master=roomData('master_bedroom',masterId,{
  main:'light.master_bedroom_ceiling_light',night:'light.master_bedroom_night_light',
  curtain:'cover.master_bedroom_curtain',ac:'climate.master_bedroom_ac',
  temperature:'sensor.master_bedroom_temperature'
},{
  build:masterRig,groups:['lights','curtain','ac'],lamps:['main','night'],
  markers:['main','night','curtain','ac'],icon:'bed',anchor:[2.52,.85,-2.45]
});

function masterRig(T,scene,maps,p){
  const kit=studio(T,scene,maps);
  const {fixed:g,box,cyl,ball,flat,group,oak,walnut,linen,charcoal,brass,shadow,vase,plant,standard,
    lightMat,bloom,mesh,glazing,molding,illumination,pool}=kit;
  const H=2.86,indigo='#44566b',chalk='#f5e7d5',clay='#bb6443';
  const cloth=color=>standard(color,{map:maps.upholstery,roughness:.98});
  kit.plinth(6.8,4.1,maps.boards);
  const north=group(g,0,0,-2.05),east=group(g,3.4,0,0,-Math.PI/2);
  const windowLight=glazing(north,6.8,H,p.curtain.w,.66,2.52,0,'#d3beaa');
  molding(north,6.8,H);
  box(east,'#879795',0,H/2,-.072,4.1,H,.14,0,false);
  molding(east,4.1,H);
  // Low timber dado, upholstered flutes and a pair of framed prints.
  box(east,walnut,0,.591,.035,4.08,1.16,.07);
  for(let j=-8;j<=8;j++)box(east,j%2?oak:'#b17c54',j*.236,.606,.083,.219,1.08,.04,.012);
  box(east,brass,0,1.17,.064,4.07,.023,.11,.006);
  for(const s of [-1,1]){
    const art=group(east,.16+s*.404,1.96,.035);
    box(art,walnut,0,0,0,.74,1.05,.065,.015);
    box(art,chalk,0,0,.036,.677,.982,.015);
    cyl(art,s===1?clay:'#d6ad70',s*.065,.096,.05,.208,.208,.009,48).rotation.x=Math.PI/2;
    box(art,indigo,0,-.205,.057,.554,.344,.012);
    ball(art,'#78948a',s*.085,-.059,.071,.366,.246,.023);
  }
  const rug=group(g,.87,0,0);
  box(rug,'#ac9379',0,.018,0,2.52,.03,3.08,.014,false);
  flat(rug,maps.weave,0,.035,0,2.5,3.06);
  for(let i=0;i<34;i++)box(rug,linen,-1.283,.016,i*.088-1.45,.064,.012,.033,0,false);
  shadow(2.14,0,4.35,3.77,.042);
  const bed=group(g,2.28,0,0,-Math.PI/2);
  box(bed,walnut,0,.19,0,1.97,.25,2.06,.062);
  box(bed,oak,0,.298,0,2.01,.068,2.095,.032);
  box(bed,cloth(chalk),0,.434,0,1.89,.253,2.025,.11);
  box(bed,indigo,0,.822,-.96,2.06,1.12,.174,.082);
  const velvet=cloth('#728a99');
  for(let j=-4;j<=4;j++)box(bed,velvet,j*.218,.91,-.858,.216,.89,.145,.066);
  for(const s of [-1,1]){
    box(bed,cloth(chalk),s*.448,.76,-.616,.831,.481,.258,.122).rotation.x=-.36;
    box(bed,velvet,s*.397,.706,-.367,.717,.377,.209,.092).rotation.x=-.24;
  }
  box(bed,cloth('#d9a05f'),0,.707,-.199,.62,.291,.18,.086).rotation.x=-.16;
  box(bed,cloth('#8ea6bf'),0,.59,.457,2.013,.272,1.272,.135);
  box(bed,cloth('#cad5db'),0,.694,-.039,1.998,.148,.224,.068);
  const blanket=group(bed,0,.73,.774);
  box(blanket,cloth('#b96c45'),0,0,0,2.035,.073,.465,.036);
  for(const s of [-1,1]){
    box(blanket,clay,s*1.002,-.183,0,.052,.388,.455,.023);
    for(let j=0;j<3;j++)box(blanket,linen,0,.039,s*(.141+.024*j),2,.005,.009);
    const side=group(g,3.02,0,s*1.276);
    shadow(3.02,s*1.276,1.36,1.23);
    box(side,walnut,0,.267,0,.535,.456,.486,.042);
    box(side,oak,0,.516,0,.571,.059,.531,.016);
    for(const y of [.184,.385]){
      box(side,'#b17c54',-.261,y,0,.038,.18,.43,.014);
      box(side,brass,-.289,y,0,.022,.019,.123);
    }
    if(s>0){
      box(side,indigo,0,.578,.006,.32,.059,.245,.007);
      box(side,linen,0,.631,.02,.284,.045,.225,.008).rotation.y=.28;
      vase(side,.142,.55,.139,.84,'#8eae9d');
    }
  }
  const lamp=group(g,p.night.x,.543,p.night.z);
  cyl(lamp,brass,0,.018,0,.132,.145,.035);
  ball(lamp,clay,0,.162,0,.227,.26,.227);
  cyl(lamp,brass,0,.27,0,.023,.022,.19);
  // Light catches the inner rim of the linen shade.
  cyl(lamp,brass,0,.564,0,.139,.14,.011,40);
  const silk=lightMat('#f2d6aa','#ffb256');
  cyl(lamp,silk,0,.431,0,.137,.209,.267,40);
  cyl(lamp,brass,0,.305,0,.212,.212,.017,40);
  const halo=bloom(2.89,.96,-1.2,'#ff9c38',1.49);
  // A cut through the wardrobe keeps the glazing visible from the west.
  const closet=group(g,-3.041,0,-.144,Math.PI/2);
  shadow(-3,0,1.73,4.28);
  box(closet,walnut,0,.664,0,2.385,1.328,.595,.021);
  for(let j=0;j<6;j++){
    const x=(j-2.5)*.389;
    box(closet,oak,x,.686,-.297,.38,1.268,.035,.014);
    box(closet,'#b17c54',x,.688,-.319,.32,1.175,.015,.006);
  }
  box(closet,'#d2b392',0,1.342,0,2.42,.044,.628,.016);
  plant(-2.49,-1.55,.93);
  const chest=group(g,-.3,0,1.744);
  shadow(-.3,1.68,2.56,1.38);
  box(chest,walnut,0,.381,0,1.211,.677,.431,.024);
  for(let i=-1;i<=1;i++){
    box(chest,oak,i*.393,.378,.218,.379,.603,.03,.011);
    box(chest,brass,i*.393,.609,.243,.127,.016,.02);
  }
  box(chest,'#d3b599',0,.735,0,1.256,.056,.47,.016);
  vase(chest,.378,.764,0,1.12,'#506d61');vase(chest,.19,.764,0,.8,linen);
  box(chest,indigo,-.29,.805,0,.38,.08,.264,.012);
  box(chest,linen,-.26,.873,0,.31,.049,.238,.008).rotation.y=-.14;
  // Linen folds widen towards the hem. The openings only have two endpoints.
  box(north,walnut,0,2.62,.142,3.01,.092,.256,.021);
  const curtains=[-1,1].map(side=>{
    const geo=new T.PlaneGeometry(1,2.5,80,8);
    mesh(scene,geo,standard('#e8d5be',{side:T.DoubleSide}),0,1.32,-1.837,false);
    const {position,uv}=geo.attributes;
    let previous;
    return open=>{
      if(previous===open)return;
      previous=open;
      for(let i=0;i<position.count;i++){
        const u=side===1?1-uv.getX(i):uv.getX(i),v=uv.getY(i);
        const fold=Math.sin(u*32+v*.4);
        position.setXYZ(i,side*(1.47-u*(1.475-open*1.13))*(1+.023*(1-v)),(v-.5)*2.5+.012*fold,.071*fold);
      }
      position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
    };
  });
  // The living room crops its texture as its curtain moves. Keep our UVs independent.
  const daylight=maps.sunlight.clone();
  daylight.repeat.set(1,1);daylight.offset.set(0,0);
  const sun=kit.surface(scene,new T.MeshBasicMaterial({map:daylight,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending}),-.14,.051,-.04,2.29,3.72);
  sun.rotation.x=-Math.PI/2;
  const unit=group(north,p.ac.x,2.319,.158);
  box(unit,'#f9f7f0',0,0,0,1.316,.411,.297,.073);
  box(unit,charcoal,0,-.082,.144,1.156,.091,.034,.016);
  box(unit,'#b0b6b6',0,-.115,.179,1.11,.025,.056,.01).rotation.x=.4;
  const status=lightMat('#577572','#94efff');
  box(unit,status,.452,.051,.153,.124,.034,.014,.006);
  const flow=group(scene,p.ac.x,0,-1.841,-Math.PI/2);
  const breeze=airflow(T,flow,{x:0,z:0});
  const ceiling=kit.pendant(p.main.x,2.173,p.main.z,H,.397);
  const light=illumination(p.main.x,2.05,p.main.z,6.6);
  const bedside=pool(0xffa64b,2.67,1.075,-1.19,3.7);
  const sunset=pool(0xffbc88,0,1.53,-1.47,4.7);
  kit.batch();
  return {...projection(T,{w:7.09,d:4.43,h:2.93,yaw:.69,pitch:.556,anchors:{
    main:[p.main.x,2.82,p.main.z],curtain:[-.36,2.65,-1.87],
    ac:[2.28,2.948,-1.8],night:[2.87,1.83,-1.09]
  }}),update(v,time,reduced){
    curtains.forEach(set=>set(v.curtain));
    sun.scale.x=Math.max(.001,v.curtain);sun.material.opacity=.19*v.curtain;
    ceiling(v.main);silk.emissiveIntensity=v.night*2.35;halo.opacity=v.night*.66;
    status.emissiveIntensity=v.ac*2.1;
    breeze(v.ac*clamp(v.temperature-v.target,0,1),time,reduced);
    windowLight(Math.max(v.main,v.night,v.curtain));
    light(.29+.59*v.main+.21*v.curtain+.11*v.night,.085+.815*v.main+.17*v.curtain,10.8*v.main);
    bedside.intensity=v.night*2.59;sunset.intensity=v.curtain*4.14;
  }};
}
