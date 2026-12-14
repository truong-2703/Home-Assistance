const kids=roomData('kids_room','phong-be',{
  main:'light.kids_room_light',ac:'climate.kids_room_ac',temperature:'sensor.kids_room_temperature'
},{icon:'kids',anchor:[4.32,.82,2.15],build:kidsRig,lamps:['main'],groups:['lights','ac'],markers:['main','ac']});

function kidsRig(T,scene,maps,p){
  // Rotate the plan: (x,z) -> (z,-x). South window on the right, north wall cut at the bed.
  const k=studio(T,scene,maps);
  const {fixed:g,box,group,cyl,ball,shadow,oak,walnut,brass,linen,charcoal,standard}=k;
  const H=2.78,mint='#70b7af',ocean='#396372',melon='#de7051',honey='#f1bd57',cream='#fff2d5';
  const cloth=color=>standard(color,{map:maps.upholstery});
  k.plinth(4.9,3.4,maps.boards);
  const east=group(g,0,0,-1.7),south=group(g,2.45,0,0,-Math.PI/2);
  box(east,'#9bc4c0',0,H/2,-.07,4.9,H,.14,0,false);
  const sky=k.glazing(south,3.4,H,1.6,.84,2.33,0,'#f1d7b3');
  k.molding(east,4.9,H);k.molding(south,3.4,H);
  // Layered hill mural, a balloon and cotton clouds in low relief.
  for(const [x,r,color] of [[-1.24,1.19,'#598f8d'],[.24,.94,'#7aa898'],[1.48,.81,'#447677']]){
    const hill=ball(east,color,x,.27,.025,r*2,r*1.56,.05);
    const pos=hill.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,Math.max(-.26,pos.getY(i)));
  }
  for(const [x,y,s] of [[-1.58,1.99,.93],[-.47,2.29,.58],[1.69,1.98,.82]]){
    const cloud=group(east,x,y,.08);cloud.scale.setScalar(s);
    for(const i of [-1,0,1])ball(cloud,cream,i*.209,i?0:.073,0,.365,i?.216:.381,.08);
  }
  const balloon=group(east,.77,1.99,.08);
  ball(balloon,melon,0,0,0,.68,.745,.117);
  ball(balloon,honey,0,-.002,.021,.318,.735,.116);
  for(const s of [-1,1])cyl(balloon,walnut,s*.103,-.398,0,.009,.009,.279,8).rotation.z=-s*.41;
  box(balloon,oak,0,-.568,0,.193,.138,.088,.02);
  box(south,walnut,0,2.41,.12,2.09,.084,.21,.015);
  for(const s of [-1,1])for(let i=0;i<5;i++)
    box(south,i%2?'#f6d081':honey,s*(.715+i*.068),1.584,.128+i%2*.055,.088,1.564,.081,.033);

  const bed=group(g,-1.2,0,-1.05,Math.PI/2);
  shadow(-1.2,-1.05,3.28,1.99);
  for(const x of [-.47,.47])for(const z of [-.91,.91])cyl(bed,oak,x,.142,z,.053,.063,.28);
  box(bed,oak,0,.263,0,1.108,.173,2.104,.055);
  box(bed,mint,0,.59,-.99,1.116,.883,.136,.067);
  box(bed,cloth(cream),0,.424,0,1.04,.224,1.98,.102);
  box(bed,cloth('#f6b77d'),0,.552,.336,1.078,.193,1.392,.091);
  box(bed,cloth(cream),0,.631,-.289,1.066,.113,.221,.054);
  box(bed,cloth(mint),0,.651,.717,1.091,.065,.36,.03);
  for(const z of [.607,.639,.797,.829])box(bed,linen,0,.685,z,1.036,.005,.013);
  box(bed,cloth(cream),0,.671,-.643,.821,.368,.301,.145).rotation.x=-.43;
  // Sleepy bear tucked into the pillow.
  const bear=group(bed,.18,.814,-.398,-.35);
  ball(bear,'#b17c54',0,0,0,.331,.322,.24);
  for(const s of [-1,1]){
    ball(bear,oak,s*.124,.115,0,.118,.118,.092);
    ball(bear,charcoal,s*.062,.016,.11,.025,.026,.024);
  }
  ball(bear,linen,0,-.048,.112,.137,.099,.053);
  ball(bear,walnut,0,-.026,.138,.041,.028,.025);

  const rug=group(g,.55,0,.1);
  cyl(rug,honey,0,.019,0,.85,.85,.032,72,false);
  for(const r of [.59,.741,.796])k.mesh(rug,new T.TorusGeometry(r,.009,6,64),cream,0,.036,0,false).rotation.x=Math.PI/2;
  for(let i=0;i<24;i++){
    const ray=group(rug,0,0,0,i*Math.PI/12);
    box(ray,cream,0,.037,.667,.022,.005,.081,0,false);
  }
  for(const [x,z,n] of [[-.24,.11,2],[.025,.174,1],[.199,-.18,3],[-.071,-.187,1]]){
    shadow(.55+x,.1+z,.47,.37,.042,.61);
    for(let i=0;i<n;i++)box(rug,[ocean,mint,melon,cream][(i+n)%4],x,.114+.15*i,z,.153,.15,.153,.016).rotation.y=n*.38+i*.25;
  }
  ball(rug,melon,-.376,.151,-.199,.224,.224,.224);
  const chest=group(g,1.943,0,-1.19,-.16);
  shadow(1.94,-1.19,1.39,1);
  box(chest,melon,0,.206,0,.713,.39,.473,.052);
  box(chest,honey,0,.427,0,.746,.071,.501,.031);
  box(chest,walnut,0,.33,.234,.211,.047,.016,.008);
  for(const s of [-1,1])box(chest,linen,s*.252,.207,.239,.036,.36,.013);
  // Reading nook, spindle legs, open sketchbook and pencil cup.
  const desk=group(g,1.35,0,1.34,Math.PI);
  shadow(1.35,1.28,2.03,1.27);
  box(desk,oak,0,.704,0,1.213,.091,.566,.032);
  for(const x of [-.52,.52])for(const z of [-.201,.201])cyl(desk,walnut,x,.33,z,.035,.021,.66);
  for(const s of [-1,1]){
    box(desk,cream,s*.105,.769,.054,.21,.036,.28,.012).rotation.z=s*.086;
    for(let j=0;j<3;j++)box(desk,s<0?mint:melon,s*.103,.792,.053+j*.041,.1,.007,.009);
  }
  cyl(desk,ocean,-.418,.831,-.104,.073,.064,.164);
  for(let i=-2;i<=2;i++)cyl(desk,[honey,mint,melon,cream,oak][i+2],-.417+i*.023,.94,-.1,.009,.009,.211,8).rotation.z=-i*.119;
  for(let i=0;i<3;i++)box(desk,[mint,cream,melon][i],.413,.78+i*.054,0,.248,.053,.32,.011).rotation.y=i*.107;
  const chair=group(g,1.35,0,.786,-.2);
  shadow(1.35,.786,.94,1,.039);
  for(const x of [-.164,.164])for(const z of [-.153,.153])cyl(chair,oak,x,.21,z,.024,.018,.422);
  box(chair,mint,0,.436,0,.448,.075,.426,.035);
  for(const x of [-.174,.174])cyl(chair,oak,x,.616,-.178,.021,.024,.365);
  box(chair,mint,0,.775,-.19,.467,.201,.067,.033);

  const unit=group(g,p.ac.z+.163,2.391,-p.ac.x,Math.PI/2);
  box(unit,cream,0,0,0,1.15,.38,.29,.064,false);
  box(unit,charcoal,0,-.075,-.144,1.018,.077,.024,.011,false);
  box(unit,'#b3c6c7',0,-.114,-.164,.99,.024,.061,.01,false);
  const led=k.lightMat(ocean,'#8ffbff');
  box(unit,led,.381,.056,-.15,.119,.032,.013,.006,false);
  const breeze=airflow(T,group(scene,0,.16,0),{x:-2.24,z:-p.ac.x});
  const lamp=k.pendant(p.main.z,2.114,-p.main.x,H,.279);
  const light=k.illumination(.05,1.94,0,5.9),sun=k.pool(0xffb977,1.99,1.54,.05,3.7);
  k.batch();
  return {...projection(T,{w:5.2,d:3.72,h:2.86,yaw:.554,pitch:.493,anchors:{
    main:[.05,2.73,0],ac:[-2.277,2.966,.32]
  }}),update(v,time,reduced){
    lamp(v.main);sky(v.main);led.emissiveIntensity=v.ac*2.2;
    breeze(v.ac*clamp(v.temperature-v.target,0,1),time,reduced);
    light(.316+.693*v.main,.11+.79*v.main,8.7*v.main);
    sun.intensity=.16+2.36*v.main;
  }};
}
