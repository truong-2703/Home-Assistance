const bathroom=roomData('bathroom','nha-tam',{
  main:'light.bathroom_light',heater:'switch.bathroom_water_heater'
},{icon:'bath',anchor:[.9,.67,2.85],build:bathRig,groups:['lights','heat'],lamps:['main'],
  plugs:['heater'],markers:['main','heater']});

function bathRig(T,scene,maps,p){
  // Turn south to the back. Preserve a narrow return of the cut east wall for the tank.
  const k=studio(T,scene,maps);
  const {fixed:g,group,box,cyl,ball,shadow,standard,oak,walnut,brass,linen,charcoal,tube}=k;
  const H=2.74,sea='#578d92',deep='#315865',towel='#83b7bc',white=standard('#faf7ed',{roughness:.24});
  const metal=standard('#a5bebf',{metalness:.26,roughness:.32});
  const glass=standard('#95cfda',{roughness:.1,transparent:true,opacity:.21,depthWrite:false});
  k.plinth(3.4,3.7,maps.small);
  const back=group(g,0,0,-1.85),side=group(g,1.7,0,0,-Math.PI/2);
  const sky=k.glazing(back,3.4,H,.7,1.34,2.3,0,'#dfe4dc');
  box(side,'#d9d6c8',0,H/2,-.071,3.7,H,.14,0,false);
  k.molding(back,3.4,H);k.molding(side,3.7,H);
  // Glazed vertical tiles in the wet zone and a matching lower band behind the sink.
  const glaze=['#719fa2','#83b2af','#69989d','#8bb4b3'].map(color=>standard(color,{roughness:.31}));
  for(const [wall,start,n,rows] of [[back,-1.625,8,9],[side,-1.775,24,4]])
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++)
      box(wall,glaze[(i*7+j*j+Math.floor(i/3))%4],start+i*.15,.157+j*.289,.016,.145,.282,.028,.005,false);
  box(side,brass,0,1.18,.031,3.68,.024,.032);
  // Rimmed shower tray, linear drain, brass pivot hardware and rain shower.
  box(g,white,-1.122,.038,-1.248,1.12,.071,1.158,.028);
  box(g,'#afd0d1',-1.122,.076,-1.248,1.034,.012,1.078);
  for(let j=0;j<4;j++)box(g,deep,-1.12,.084,-1.616+j*.017,.44,.006,.008);
  for(const [x,z,a,w] of [[-1.12,-.674,0,1.093],[-.572,-1.246,-Math.PI/2,1.146]]){
    const pane=group(g,x,0,z,a);
    box(pane,glass,0,1.001,0,w,1.864,.013,0,false);
    for(const y of [.098,1.936])box(pane,brass,0,y,0,w,.026,.024,.005,false);
    for(const s of [-1,1])box(pane,metal,s*w/2,1.005,0,.016,1.861,.022,0,false);
    for(const i of [-1,1])box(pane,glass,i*.061,1.14,.011,.054,.913,.006,0,false).rotation.z=-.32;
    if(!a)box(pane,brass,.398,.99,.034,.028,.333,.044,.012);
  }
  tube(back,brass,.021,[-.879,.916,.12],[-.879,1.796,.12],[-.879,1.923,.231],[-.768,1.896,.913]);
  cyl(back,brass,-.768,1.859,.915,.146,.15,.046,36);
  box(back,deep,-.88,.918,.103,.314,.069,.132,.026);
  tube(back,metal,.012,[-.99,.907,.151],[-.934,.469,.129],[-.715,.59,.137],[-.703,1.292,.127]);
  // The amber pilot and its spill indicate power only.
  box(g,sea,-1.713,2.298,-1.302,.078,.822,1.101,.019,false);
  box(g,charcoal,-1.714,2.717,-1.302,.119,.063,1.146,.012,false);
  const tank=group(g,-1.415,2.356,-p.heater.z);
  box(tank,white,0,0,0,.475,.484,.822,.121);
  box(tank,deep,0,.002,.397,.308,.151,.046,.023);
  const pilot=k.lightMat('#403534','#ff8224');
  box(tank,pilot,0,.004,.424,.183,.046,.014,.007);
  for(const s of [-1,1])tube(tank,s>0?'#be633c':deep,.016,[s*.083,-.2,.19],[s*.083,-.365,.19],[-.263,-.412,.19]);
  const glow=k.bloom(-1.425,2.36,-.592,'#ffa13d',1.07);
  const amber=k.pool(0xff8829,-1.376,2.245,-.454,1.59);

  const wc=group(side,-1.263,0,.066);
  shadow(1.29,-1.25,1.374,.954);
  box(wc,white,0,.519,.132,.472,.682,.227,.083);
  box(wc,white,0,.866,.132,.481,.058,.239,.026);
  cyl(wc,metal,0,.898,.142,.046,.046,.013);
  cyl(wc,white,0,.204,.414,.202,.148,.403,40).scale.z=1.32;
  ball(wc,white,0,.342,.427,.468,.235,.599);
  ball(wc,metal,0,.45,.45,.42,.051,.531);
  ball(wc,white,0,.477,.45,.452,.061,.565);
  const vanity=group(side,.54,0,.048);
  shadow(1.37,.54,1.33,2);
  box(vanity,walnut,0,.486,.267,1.115,.617,.51,.035);
  for(let i=-8;i<=8;i++)box(vanity,oak,i*.063,.49,.528,.055,.57,.043,.014);
  box(vanity,brass,0,.693,.562,.318,.023,.026,.009);
  box(vanity,white,0,.819,.286,1.161,.078,.584,.028);
  cyl(vanity,white,0,.948,.324,.24,.192,.178,48).scale.z=.84;
  cyl(vanity,'#b4c9c6',0,1.038,.324,.201,.192,.013,48).scale.z=.84;
  cyl(vanity,metal,0,1.046,.324,.033,.033,.006);
  tube(vanity,brass,.017,[0,.854,.072],[0,1.179,.072],[0,1.209,.209],[0,1.151,.254]);
  k.vase(vanity,-.406,.861,.179,.765,sea);k.vase(vanity,.416,.861,.176,.656,linen);
  // Round brass mirror with a hand-painted reflection and a folded towel.
  cyl(vanity,brass,0,1.773,.031,.509,.509,.054,64).rotation.x=Math.PI/2;
  const reflection=maps.paint(256,256,(c,w,h)=>{
    c.fillStyle=maps.gradient(c,h,['#789597','#d6eff1','#9eb4b4','#587682']);c.fillRect(0,0,w,h);
    c.fillStyle='#ffffff62';c.transform(1,0,-.5,1,0,0);c.fillRect(124,0,39,h);c.fillRect(174,0,11,h);
  });
  k.mesh(vanity,new T.CircleGeometry(.476,64),standard('#fff',{map:reflection,roughness:.22}),0,1.773,.062);
  box(side,brass,1.46,1.401,.12,.519,.029,.041);
  box(side,towel,1.46,1.147,.148,.396,.551,.072,.033);
  for(const y of [.953,.992])box(side,linen,1.46,y,.185,.371,.018,.009);
  // The washer turns towards the cut for a clear view of its drum.
  const washer=group(g,-1.263,0,1.344,.223);
  shadow(-1.26,1.344,1.267,1.407);
  box(washer,white,0,.453,0,.671,.879,.64,.047);
  box(washer,deep,0,.775,.324,.613,.119,.021,.008);
  box(washer,towel,.168,.781,.341,.123,.041,.009);
  for(const [m,r,y,z] of [[metal,.048,.774,.351],[metal,.232,.398,.324],[charcoal,.201,.398,.346],[deep,.159,.398,.365]])
    cyl(washer,m,y>.7?-.182:0,y,z,r,r,.039,48).rotation.x=Math.PI/2;
  for(let i=0;i<2;i++)box(washer,i?towel:linen,0,.94+i*.09,.024,.487,.093,.324,.042);
  box(g,sea,-.012,.022,.269,.962,.031,.581,.015,false);
  for(let j=-7;j<=7;j++)box(g,towel,j*.06,.043,.269,.041,.012,.564,.006,false);
  const lamp=k.pendant(0,2.227,-p.main.z,H,.239);
  const light=k.illumination(0,2.063,-p.main.z,5.1);
  const vanityLight=k.pool(0xffdfa8,1.21,1.938,.47,2.66);
  k.batch();
  return {...projection(T,{w:3.73,d:4.02,h:2.82,yaw:.692,pitch:.58,anchors:{
    main:[0,2.83,0],heater:[-1.474,2.934,-.897]
  }}),update(v){
    lamp(v.main);sky(v.main);
    light(.269+.53*v.main,.091+.496*v.main,6.45*v.main);
    vanityLight.intensity=.544*v.main;
    pilot.emissiveIntensity=4.2*v.heater;glow.opacity=.91*v.heater;amber.intensity=.41*v.heater;
  }};
}
