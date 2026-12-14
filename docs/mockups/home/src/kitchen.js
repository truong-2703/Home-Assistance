const kitchen=roomData('kitchen','bep',{
  main:'light.kitchen_light',kettle:'switch.kitchen_kettle_plug',rice:'switch.kitchen_rice_cooker_plug',
  smoke:smokeId,gas:gasId
},{
  build:kitchenRig,groups:['lights','plugs','sensors'],lamps:['main'],plugs:['kettle','rice'],
  markers:['main','kettle','rice','smoke','gas'],icon:'kitchen',anchor:[-4.2,.94,2.41]
});

function kitchenRig(T,scene,maps,p){
  const kit=studio(T,scene,maps);
  const {fixed:g,box,ball,cyl,tube,group,lightMat,standard,shadow,oak,walnut,charcoal,linen,brass,bloom}=kit;
  const H=2.68,sage='#739282',pine='#395952',ink='#24242c',terra='#cc6943',ivory='#f6ead5';
  kit.plinth(3.6,3.7,maps.stone);
  // Rotate the entire plan by π. The south counter now runs along the back.
  const south=group(g,0,0,-1.85),west=group(g,1.8,0,0,-Math.PI/2);
  box(south,'#dfc8af',0,H/2,-.072,3.6,H,.14,0,false);
  const windowLight=kit.glazing(west,3.7,H,1.4,1.13,2.31,.15,'#d7bca1');
  kit.molding(south,3.6,H);kit.molding(west,3.7,H);
  // Glossy staggered backsplash, oak reveals and recessed brass pulls.
  const glazes=['#9db3a4','#aac3b4','#aabeb3'].map(color=>standard(color,{roughness:.33}));
  for(let j=0;j<6;j++)for(let i=0;i<10;i++){
    const x=-.987+i*.28+(j%2)*.14;
    if(x<1.66)box(south,glazes[(i+j*2)%3],x,.96+j*.132,.012,.275,.126,.024,.009,false);
  }
  function counter(parent,center,w,count){
    box(parent,pine,center,.415,.325,w,.826,.555,.015);
    for(let i=0;i<count;i++){
      const x=center+w*((i+.5)/count-.5);
      box(parent,sage,x,.467,.606,w/count-.012,.727,.043,.016);
      box(parent,'#628575',x,.455,.629,w/count-.09,.615,.013,.006);
      box(parent,brass,x,.746,.653,.163,.018,.025,.006);
    }
    box(parent,'#fff0d6',center,.865,.338,w+.014,.063,.65,.016);
  }
  counter(south,.315,2.73,5);
  counter(west,.01,2.28,4);
  shadow(0,-1.26,6.7,1.6);shadow(1.34,.06,1.67,4.95);
  box(south,walnut,.335,2.111,.189,2.725,.791,.353,.016);
  for(let i=0;i<3;i++){
    const x=.461+i*.489;
    box(south,oak,x,2.11,.372,.483,.77,.04,.012);
    for(let j=-3;j<=3;j++)box(south,'#b17c54',x+j*.061,2.11,.398,.043,.749,.024,.008);
    box(south,brass,x,1.831,.414,.128,.016,.019);
  }
  box(south,oak,-.401,2.12,.369,1.209,.048,.328,.012);
  for(let i=0;i<4;i++){
    const x=-.82+i*.243;
    cyl(south,i%2?terra:ivory,x,2.251,.421,.079,.071,.208);
    cyl(south,walnut,x,2.357,.421,.081,.084,.03);
    for(let j=0;j<3;j++)cyl(south,i%2?linen:pine,x,1.798+.065*j,.42,.092,.062,.08);
  }
  // A recessed shelf lip, open cubbies and a brass rail under the doors.
  for(const y of [1.751,2.478])box(south,oak,-.402,y,.395,1.195,.047,.302,.013);
  for(const x of [-.994,.195])box(south,oak,x,2.114,.427,.035,.712,.246,.009);
  box(south,brass,.947,1.719,.328,1.339,.019,.025);
  const fridge=group(g,-1.39,0,-1.385);
  box(fridge,pine,0,1.02,0,.683,2.04,.695,.062);
  for(const [y,h] of [[.422,.763],[1.418,1.185]]){
    box(fridge,'#d1d8ce',0,y,.323,.667,h,.171,.05);
    box(fridge,walnut,.231,y,.436,.041,.414,.054,.019);
  }
  box(fridge,ivory,-.094,1.501,.418,.223,.268,.012,.005).rotation.z=-.17;
  ball(fridge,terra,-.09,1.599,.435,.059,.058,.024);

  const herb=group(fridge,0,2.036,0);
  cyl(herb,terra,0,.09,0,.139,.101,.19);
  for(let i=0;i<11;i++){
    const leaf=group(herb,0,0,0,i*2.4);
    ball(leaf,i%2?'#648447':'#9faa51',.096,.261+i*.007,0,.103,.268,.047).rotation.z=-.89;
  }
  const steel=standard('#a2adab',{roughness:.36,metalness:.22});
  box(west,steel,.15,.899,.332,.698,.022,.467,.011);
  box(west,'#344345',.15,.915,.332,.594,.018,.371,.009);
  box(west,'#687a7b',.15,.925,.342,.515,.009,.293);
  tube(west,brass,.019,[.15,.912,.084],[.15,1.236,.084],[.15,1.289,.228],[.15,1.158,.298]);
  box(west,ink,-.814,.91,.34,.585,.029,.529,.014);
  for(const x of [-.954,-.671]){
    const ring=new T.TorusGeometry(.109,.009,7,32);
    kit.mesh(west,ring,steel,x,.931,.33).rotation.x=Math.PI/2;
  }
  cyl(west,ink,-.94,.974,.32,.123,.109,.073);
  box(west,oak,-.94,1.01,.533,.046,.032,.221,.015);
  box(west,oak,.775,1.108,.091,.327,.439,.041,.02).rotation.z=.13;
  kit.vase(west,.947,.896,.325,.95,terra);
  // The plug indicators show supplied power, not cooking progress.
  function plug(key){
    const base=group(g,-p[key].x,.899,-p[key].z);
    const lamp=lightMat('#494440','#ff8317');
    if(key==='kettle'){
      cyl(base,ink,0,.019,0,.134,.144,.038);
      cyl(base,steel,0,.172,0,.097,.134,.279,32);
      cyl(base,ink,0,.322,0,.074,.109,.031);
      ball(base,walnut,0,.35,0,.085,.053,.085);
      tube(base,ink,.021,[.081,.26,0],[.197,.278,0],[.202,.082,0],[.117,.072,0]);
      cyl(base,steel,-.129,.225,0,.045,.073,.179).rotation.z=.61;
      box(base,lamp,0,.06,.133,.078,.017,.014,.006);
    }else{
      cyl(base,ivory,0,.139,0,.179,.168,.259,36);
      ball(base,ivory,0,.264,0,.362,.153,.36);
      cyl(base,walnut,0,.255,0,.182,.182,.021);
      box(base,ink,0,.339,0,.184,.04,.051,.018);
      box(base,pine,0,.14,.172,.149,.092,.022,.011);
      box(base,lamp,0,.141,.185,.075,.024,.009);
    }
    const halo=bloom(-p[key].x,1.01,-p[key].z+.198,'#ffa62c',.5);
    return on=>{lamp.emissiveIntensity=on*4;halo.opacity=on*.81};
  }
  const kettle=plug('kettle'),rice=plug('rice');
  // Breakfast table with a woven runner, turned legs and curved chair backs.
  const table=group(g,-.2,0,.35);
  shadow(-.2,.35,2.71,1.88);
  box(table,oak,0,.735,0,1.337,.085,.817,.041);
  box(table,'#dcaa6f',0,.781,0,.309,.009,.808);
  for(const s of [-1,1])for(const t of [-1,1]){
    cyl(table,walnut,s*.535,.352,t*.304,.049,.029,.704).rotation.z=-s*.07;
    const chair=group(table,s*.35,0,t*.602,t>0?Math.PI:0);
    shadow(-.2+s*.35,.35+t*.602,.89,.93);
    for(const i of [-1,1])for(const j of [-1,1])
      cyl(chair,walnut,i*.153,.22,j*.155,.026,.019,.44,12).rotation.z=-i*.088;
    box(chair,oak,0,.435,0,.424,.058,.411,.028);
    box(chair,pine,0,.482,0,.407,.061,.401,.03);
    for(const i of [-1,1])cyl(chair,walnut,i*.166,.633,-.181,.022,.022,.434,12);
    box(chair,oak,0,.809,-.182,.432,.178,.062,.029);
    cyl(table,ivory,s*.379,.793,t*.203,.122,.085,.03);
    cyl(table,'#ded2b8',s*.379,.807,t*.203,.086,.081,.011);
    box(table,brass,s*.535,.789,t*.2,.015,.009,.18);
  }
  cyl(table,pine,0,.843,0,.157,.071,.12);
  for(let i=0;i<5;i++)ball(table,i%2?terra:'#f2a134',.088*Math.sin(i*1.26),.925,.088*Math.cos(i*1.26),.112,.107,.112);
  const ceiling=kit.pendant(0,2.026,-p.main.z,H,.287);
  const smoke=lightMat('#839889','#ff3319'),gas=lightMat('#839889','#ff3319');
  cyl(g,ivory,0,2.456,-p.smoke.z,.133,.114,.076,36,false);
  cyl(g,smoke,0,2.421,-p.smoke.z,.091,.093,.024,28,false);
  box(g,ivory,1.129,.307,-1.171,.141,.201,.077,.022);
  box(g,gas,1.128,.335,-1.125,.086,.032,.02,.009);
  const sunMap=maps.sunlight.clone();
  sunMap.repeat.set(1,1);sunMap.offset.set(0,0);
  const beam=kit.surface(scene,new T.MeshBasicMaterial({map:sunMap,transparent:true,
    toneMapped:false,opacity:.135,depthWrite:false,blending:T.AdditiveBlending}),-.188,.018,.255,1.338,2.566);
  beam.rotation.set(-Math.PI/2,0,-Math.PI/2);
  const alert=kit.pool(0xff391e,.72,1.56,-.76,4.5);
  const light=kit.illumination(0,1.892,-p.main.z,5.2);
  const sunset=kit.pool(0xffb577,1.366,1.759,.15,3.45);
  kit.batch();
  return {...projection(T,{w:3.89,d:4,h:2.75,yaw:.749,pitch:.537,anchors:{
    main:[0,2.61,-p.main.z],kettle:[.195,1.72,-p.kettle.z],rice:[-.694,1.599,-p.rice.z],
    gas:[1.021,.323,-1.17],smoke:[0,2.783,-p.smoke.z]
  }}),update(v){
    ceiling(v.main);kettle(v.kettle);rice(v.rice);
    light(.29+.674*v.main,.09+.638*v.main,7.96*v.main);
    windowLight(v.main);beam.material.opacity=.135*v.main;
    sunset.intensity=.12+1.95*v.main;
    smoke.emissiveIntensity=3*v.smoke;gas.emissiveIntensity=3*v.gas;
    alert.intensity=2.7*Math.max(v.gas,v.smoke);
  }};
}
