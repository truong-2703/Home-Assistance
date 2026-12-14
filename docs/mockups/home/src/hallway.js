const hallway=roomData('hallway','hanh-lang',{
  main:'light.hallway_light',motion:pathMotion,lock:lockId,contact:contactId,siren:sirenId
},{icon:'door',anchor:[-1.57,.83,2.06],build:hallRig,groups:['lights','entry','sensors'],
  lamps:['main'],markers:['main','motion','lock','siren']});

function hallRig(T,scene,maps){
  const k=studio(T,scene,maps);
  const {fixed:g,group,box,cyl,ball,flat,shadow,walnut,oak,brass,linen,charcoal,lightMat}=k;
  // (X,Z) -> (Z-2.05,.1-X). The rectangles meet at just one point.
  // Show only the little patch of living-room oak that connects their open ends.
  const stone='#d4c7b2',jade='#49665e',terracotta='#b65335',H=2.66;
  function slab(x,z,w,d,n,m){
    box(g,charcoal,x,-.081,z,w,.16,d,.014,false);
    box(g,oak,x,-.177,z,w-.017,.032,d-.017,.009,false);
    box(g,'#302329',x,-.221,z,w-.053,.062,d-.053,.019,false);
    if(!n){flat(g,maps.boards,x,.005,z,w,d);return}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      box(g,[stone,'#ded4be','#cdbfac'][(i+2*j)%3],x-w/2+(i+.5)*w/n,.004,z-d/2+(j+.5)*d/m,
        w/n-.007,.014,d/m-.007,.003,false);
  }
  slab(-1.85,-.8,1.2,3.4,2,6);
  slab(.6,1.7,3.7,1.6,6,3);
  slab(-1.85,1.7,1.2,1.6);
  box(g,brass,-1.85,.015,.9,1.2,.015,.035);
  box(g,brass,-1.25,.015,1.7,.035,.015,1.6);
  // Rear wall facing the bathroom with a recessed door. The other two
  // thresholds are represented by cut jambs on the near edge and far end.
  const arm=group(g,-1.25,0,-.8,-Math.PI/2);
  function panel(wall,x,width,height,paint){
    box(wall,paint,x,height/2,-.055,width,height,.11,.008,false);
    box(wall,walnut,x,.076,.013,width,.128,.044);
    box(wall,charcoal,x,height,-.053,width,.066,.15,.011,false);
    box(wall,oak,x,height-.058,.019,width,.05,.042);
  }
  panel(arm,0,3.4,2.414,'#ceb8a2');
  const inner=group(arm,0,0,.048);
  box(inner,walnut,0,1.05,0,.911,2.092,.063);
  box(inner,jade,0,1.024,.036,.79,2.001,.038,.013);
  for(let i=-2;i<=2;i++)box(inner,'#64857a',i*.15,1.503,.061,.029,.883,.016,.007);
  box(inner,brass,-.27,.924,.099,.158,.034,.054,.014);
  for(const s of [-1,1]){
    const x=s*1.074;
    for(let i=-3;i<=3;i++)box(arm,oak,x+i*.142,.568,.037,.129,1.088,.039,.009);
    box(arm,walnut,x,1.123,.037,1.049,.055,.078,.014);
    const print=group(arm,x,1.727,.054);
    box(print,walnut,0,0,0,.57,.717,.046,.012);
    box(print,linen,0,0,.028,.515,.661,.019);
    cyl(print,s<0?terracotta:jade,.052,.071,.044,.153,.153,.012,40).rotation.x=Math.PI/2;
    ball(print,s<0?jade:terracotta,-.06,-.118,.059,.318,.177,.018);
    box(g,charcoal,-2.445,.138,-.8+s*1.076,.085,.256,1.248,.012);
    box(g,oak,-2.445,.278,-.8+s*1.076,.096,.034,1.248,.009);
    box(g,walnut,-1.85+s*.51,.341,-2.474,.173,.672,.092,.015);
  }
  box(g,brass,-2.424,.021,-.8,.128,.019,.9);
  box(g,brass,-1.85,.021,-2.443,.85,.019,.108);
  k.plant(-2.152,-2.161,.631);shadow(-2.135,-2.135,.596,.64,.018);
  // Long entry wall. The timber rhythm stops at the green siren panel.
  const entry=group(g,.6,0,.9);
  panel(entry,0,3.7,H,'#d6c0a7');
  box(entry,walnut,-.935,1.293,.039,1.775,2.567,.058);
  for(let i=0;i<19;i++)box(entry,oak,-1.755+i*.091,1.305,.083,.056,2.552,.042,.009);
  const mirror=group(entry,-.889,1.557,.134);
  cyl(mirror,brass,0,0,0,.487,.487,.058,56).rotation.x=Math.PI/2;
  cyl(mirror,'#9eaeb0',0,0,.035,.448,.448,.019,56).rotation.x=Math.PI/2;
  for(const i of [-.115,.044])box(mirror,'#cdd7cd',i,0,.047,.068,.716,.007).rotation.z=-.45;
  box(entry,jade,.946,1.353,.033,1.754,2.46,.044);
  for(let i=0;i<4;i++){
    const x=.36+i*.347;
    cyl(entry,brass,x,1.482,.112,.032,.032,.117).rotation.x=Math.PI/2;
    if(i!==1)continue;
    k.tube(entry,walnut,.016,[x-.128,1.151,.18],[x,1.482,.18],[x+.128,1.151,.18]);
    box(entry,terracotta,x,.974,.168,.432,.441,.127,.052);
    box(entry,linen,x,1.03,.233,.267,.051,.012);
  }
  const beacon=lightMat('#cc5940','#ff2711');
  const siren=group(g,1.35,2.066,1.037);
  box(siren,linen,0,0,0,.404,.336,.156,.058);
  box(siren,beacon,0,.069,.066,.358,.143,.118,.042);
  for(let i=-2;i<=2;i++)box(siren,charcoal,i*.052,-.073,.081,.023,.073,.019,.007);
  const alarm=k.pool(0xff321d,1.28,2.081,1.32,2.149);
  const halo=k.bloom(1.321,2.105,1.228,'#ff3725',1.52);
  // Front door. Hinge on the cabinet side. A luminous padlock is part of the moving leaf.
  const end=group(g,2.45,0,1.7,-Math.PI/2);
  for(const s of [-1,1]){
    panel(end,s*.65,.3,H,'#d4b699');
    box(end,walnut,s*.523,1.164,.039,.066,2.316,.108,.009);
  }
  box(end,jade,0,2.469,-.051,1,.367,.102);
  box(end,walnut,0,2.297,.043,1.092,.082,.114,.012);
  box(end,charcoal,0,H,-.05,1.003,.066,.149);
  box(end,brass,0,.023,.019,1,.029,.157);
  const pivot=group(scene,2.424,0,2.186,-Math.PI/2);
  const leaf=group(pivot,-.484,0,0);
  box(leaf,walnut,0,1.144,0,.966,2.214,.091,.018,false);
  for(let i=-3;i<=3;i++)box(leaf,oak,i*.134,1.142,.05,.126,2.153,.019,.008,false);
  for(const y of [.26,1.958])box(leaf,brass,0,y,.062,.933,.019,.011,0,false);
  box(leaf,charcoal,-.282,1.133,.089,.228,.523,.074,.034,false);
  box(leaf,brass,-.184,1.003,.174,.246,.046,.063,.016,false);
  const bolt=lightMat('#69c9a4','#77ffe0');
  box(leaf,bolt,-.282,1.208,.132,.124,.095,.022,.011,false);
  const loop=group(leaf,-.282,1.253,.133);
  k.tube(loop,bolt,.014,[-.041,0,0],[-.041,.067,0],[0,.093,0],[.041,.067,0],[.041,0,0]).castShadow=false;
  const contact=lightMat('#dbc8af','#ff8136');
  box(leaf,contact,-.42,2.098,.074,.066,.181,.046,.012,false);
  box(end,linen,-.512,2.098,.096,.046,.181,.035,.011);
  // Low shoe chest, catchall and mat along the open side.
  const shoe=group(g,.246,0,2.281);
  shoe.scale.y=.84;
  shadow(.246,2.273,2.237,.44,.017);
  box(shoe,walnut,0,.439,0,1.405,.774,.327,.027);
  for(let i=-2;i<=2;i++){
    box(shoe,oak,i*.273,.451,.168,.262,.72,.029,.013);
    box(shoe,brass,i*.273,.716,.184,.113,.017,.017);
  }
  box(shoe,linen,0,.862,0,1.438,.069,.366,.019);
  k.vase(shoe,-.463,.898,0,1.226,jade);
  k.vase(shoe,-.249,.898,0,.756,terracotta);
  cyl(shoe,oak,.381,.934,0,.139,.089,.078);
  box(g,jade,1.922,.031,1.701,.556,.031,.883,.014,false);
  for(let i=-3;i<=3;i++)box(g,linen,1.921,.05,1.702+i*.106,.489,.005,.018,0,false);

  const lamp=k.pendant(-1.85,2.021,-.8,2.55,.22);
  const sensor=lightMat('#55686e','#77ffcc');
  cyl(g,linen,-1.85,2.236,-1.8,.13,.12,.091,32,false);
  ball(g,sensor,-1.85,2.184,-1.8,.183,.134,.183).castShadow=false;
  const light=k.illumination(-1.85,1.919,-.8,5.1);
  const spill=k.pool(0xffc27b,.845,2.163,1.714,3.687);
  k.batch();
  const hull=[];
  for(const [x,z] of [[-2.55,-2.56],[-1.09,-2.56],[-1.09,.74],[2.61,.74],[2.61,2.56],[-2.55,2.56]]){
    hull.push([x,-.27,z],[x,x===-2.55?1:2.73,z]);
  }
  return {...projection(T,{hull,yaw:.79,pitch:.66,anchors:{
    motion:[-1.85,2.689,-1.8],main:[-1.85,2.6,-.8],siren:[1.36,2.657,1.11],lock:[2.352,1.951,1.782]
  }}),update(v){
    pivot.rotation.y=-Math.PI/2+1.224*v.contact;
    loop.position.x=-.282-.077*(1-v.lock);
    bolt.color.setHex(v.lock>.5?0x69c9a4:0xffaa50);
    bolt.emissive.setHex(v.lock>.5?0x77ffe0:0xff8330);bolt.emissiveIntensity=1.64;
    contact.emissiveIntensity=3*v.contact;
    beacon.emissiveIntensity=3.62*v.siren;halo.opacity=.83*v.siren;alarm.intensity=2.15*v.siren;
    sensor.emissiveIntensity=2.51*v.motion;lamp(v.main);
    light(.328+.571*v.main,.12+.616*v.main,6.59*v.main);
    spill.intensity=4.37*v.main;
  }};
}
