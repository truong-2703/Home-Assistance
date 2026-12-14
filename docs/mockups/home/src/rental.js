const rental={
  id:'phong-tro',name:'Phòng trọ',icon:'bed',build:rentalRig,
  groups:['lights','color','auto','sensors'],lamps:['led'],markers:['led','presence','lux'],
  bindings:{led:ledId,presence:presenceId,lux:luxId,autoLight:autoId,threshold:thresholdId}
};

function rentalRig(T,scene,maps){
  const k=studio(T,scene,maps);
  const {fixed:g,group,box,cyl,ball,shadow,standard,walnut,oak,linen,charcoal,brass}=k;
  const H=2.704,ink='#304453',denim='#657e91',rust='#bc6749',chalk='#fff1df';
  const fabric=color=>standard(color,{map:maps.upholstery,roughness:1});
  k.plinth(3.94,3.08,maps.boards);
  const back=group(g,0,0,-1.54),side=group(g,1.97,0,0,-Math.PI/2);
  box(back,'#d1c2b4',0,H/2,-.07,3.94,H,.14,0,false);
  const sky=k.glazing(side,3.08,H,1.233,.932,2.34,.654,'#819899');
  k.molding(back,3.94,H);k.molding(side,3.08,H);
  box(side,walnut,.65,2.431,.114,1.562,.071,.204,.018);
  for(let i=0;i<5;i++)box(side,linen,1.109+i*.064,1.685,.086+.04*(i%2),.084,1.483,.107,.04);
  // A small platform bed, drawers and a single continuous strip in a recessed channel.
  const bed=group(g,.695,0,-.679,-Math.PI/2);
  shadow(.662,-.662,3.28,2.325);
  box(bed,walnut,0,.174,0,1.306,.334,2.056,.038);
  for(const s of [-1,1]){
    box(bed,oak,.656,.169,s*.506,.042,.243,.972,.019);
    box(bed,brass,.682,.212,s*.506,.021,.021,.166,.006);
  }
  box(bed,oak,0,.388,0,1.476,.091,2.187,.036);
  box(bed,walnut,0,.684,-1.109,1.503,1.199,.108,.034);
  for(let i=-6;i<=6;i++)box(bed,oak,i*.111,.925,-1.052,.082,.64,.052,.017);
  box(bed,fabric(chalk),0,.541,0,1.413,.216,2.061,.104);
  for(const s of [-1,1])box(bed,fabric(linen),s*.335,.81,-.786,.641,.421,.26,.124).rotation.x=-.42;
  box(bed,fabric(ink),-.14,.774,-.514,.683,.303,.196,.089).rotation.x=-.302;
  box(bed,fabric(rust),.37,.843,-.511,.37,.393,.16,.075).rotation.x=-.203;
  box(bed,fabric(denim),0,.675,.337,1.446,.229,1.439,.109);
  box(bed,fabric('#adbfca'),0,.756,-.271,1.418,.116,.209,.055);
  box(bed,fabric('#d9a273'),0,.809,.751,1.454,.062,.441,.03);
  for(let i=-2;i<=2;i++)box(bed,linen,0,.843,.751+.072*i,1.42,.008,.016);
  box(bed,rust,.726,.637,.752,.034,.381,.431,.015);
  const strip=k.lightMat('#c7beb4','#ffffff');
  box(bed,strip,.728,.353,0,.028,.032,2.169,.011,false);
  box(bed,strip,0,.353,1.079,1.476,.032,.028,.011,false);
  box(bed,strip,0,1.289,-1.104,1.502,.037,.071,.015,false);
  // Point sources colour adjacent surfaces. Soft luminous planes carry the
  // continuous line between them without a long chain of real-time lights.
  const sources=[[1.728,1.432,-.767,2.852,1.36],[-.487,.318,-.739,1.71,.52],
    [.225,.264,.138,1.838,.49],[1.186,.264,.138,1.916,.49]].map(([x,y,z,r,power])=>[k.pool(0xffffff,x,y,z,r),power]);
  const glow=new T.MeshBasicMaterial({map:maps.glow,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending});
  k.surface(bed,glow,.751,.352,0,2.896,.489).rotation.y=Math.PI/2;
  k.surface(bed,glow,0,.352,1.109,1.982,.489);
  k.surface(bed,glow,0,1.302,-1.032,2.08,.592);
  // Record collection and a floating shelf over the bed.
  for(const s of [-1,1]){
    const sleeve=group(back,.519+s*.409,1.971,.041);
    box(sleeve,walnut,0,0,0,.759,.763,.057,.011);
    box(sleeve,s<0?rust:linen,0,0,.031,.704,.707,.017);
    for(const [m,r,z] of [[ink,.258,.044],[denim,.209,.048],[charcoal,.191,.052],[s<0?linen:rust,.079,.056]])
      cyl(sleeve,m,0,0,z,r,r,.006,56).rotation.x=Math.PI/2;
  }
  const shelf=group(back,-1.148,0,.16);
  for(const y of [1.416,2.038]){
    box(shelf,oak,0,y,0,1.301,.054,.296,.012);
    for(const s of [-1,1])box(shelf,charcoal,s*.451,y-.109,-.08,.034,.198,.034);
  }
  for(let i=0;i<6;i++){
    const h=.246+.027*(i%4);
    box(shelf,[linen,rust,denim,oak][i%4],-.452+i*.086,1.445+h/2,0,.081,h,.198,.006);
  }
  k.vase(shelf,.371,1.446,0,1.173,ink);
  const speaker=group(shelf,-.27,2.223,0);
  box(speaker,charcoal,0,0,0,.524,.311,.234,.041);
  for(const s of [-1,1])cyl(speaker,denim,s*.133,0,.113,.098,.098,.024,32).rotation.x=Math.PI/2;
  k.vase(shelf,.337,2.065,.02,1.061,rust);
  // Worktop doubles as a dining table. Folded headphones beside the laptop.
  const desk=group(g,-1.185,0,-1.146);
  shadow(-1.18,-1.111,1.555,.831);
  box(desk,oak,0,.738,0,1.253,.066,.644,.027);
  for(const s of [-1,1]){
    for(const j of [-1,1])box(desk,charcoal,.557*s,.354,j*.254,.047,.708,.047,.009);
    box(desk,charcoal,.557*s,.041,0,.047,.054,.55);
  }
  const laptop=group(desk,.059,.792,.04,-.173);
  box(laptop,'#acb7c0',0,0,0,.499,.026,.344,.011);
  box(laptop,charcoal,0,.014,-.048,.441,.009,.166);
  const lid=group(laptop,0,.156,-.196);lid.rotation.x=-.192;
  box(lid,charcoal,0,0,0,.501,.302,.021,.009);
  k.surface(lid,k.basic(maps.reflection),0,0,.014,.466,.263);
  cyl(desk,linen,-.399,.859,.114,.077,.061,.173);
  cyl(desk,walnut,-.399,.948,.114,.067,.067,.006);
  k.tube(desk,ink,.014,[.348,.816,.11],[.329,.801,-.092],[.514,.799,-.089],[.526,.816,.11]);
  for(const x of [.351,.526])cyl(desk,ink,x,.816,.114,.057,.057,.089);
  const stool=group(g,-1.04,0,-.407);
  shadow(-1.04,-.407,1.116,1);
  for(const s of [-1,1])for(const t of [-1,1])cyl(stool,oak,s*.139,.219,t*.139,.023,.017,.426).rotation.z=s*.119;
  cyl(stool,oak,0,.429,0,.246,.233,.069,40);
  ball(stool,fabric(rust),0,.481,0,.488,.103,.488);
  k.flat(g,maps.weave,.122,.017,.789,2.12,.913);
  k.plant(1.568,1.056,.926);shadow(1.559,1.089,.81,.851);
  const node=group(back,1.558,1.483,.076);
  box(node,linen,0,0,0,.238,.187,.096,.026);
  const eye=k.lightMat(ink,'#63ffd8');
  ball(node,eye,0,0,.044,.114,.113,.057);
  const light=k.illumination(-.491,2.63,-.141,5.5);
  const windowGlow=k.pool(0xadc6ff,1.495,1.734,.797,3.31);
  const tint=new T.Color();
  k.batch();
  return {...projection(T,{w:4.25,d:3.39,h:2.79,yaw:.713,pitch:.508,anchors:{
    led:[.507,.87,.107],presence:[1.526,1.964,-1.37],lux:[1.867,2.036,.759]
  }}),update(v){
    const day=clamp(Math.sqrt(v.lux/200),0,1);
    sky(day*.77);windowGlow.intensity=.18+day*1.45;
    light(.269+.299*day+.171*v.led,.085+.249*day,.351*day);
    tint.setRGB(v.rgb0,v.rgb1,v.rgb2,T.SRGBColorSpace);
    strip.emissive.copy(tint);strip.emissiveIntensity=3.14*v.led;
    for(const [source,power] of sources){source.color.copy(tint);source.intensity=power*v.led}
    glow.color.copy(tint);glow.opacity=.78*v.led;
    eye.emissiveIntensity=2*v.presence;
  }};
}
