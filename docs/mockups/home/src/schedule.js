const localTime=(date=new Date())=>[date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
const validTime=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
state.schedules={
  water_heater:{at:features.water_heater.at,enabled:true},
  morning:{at:features.morning.at,enabled:true},
  precool:{enabled:true},arrive_home:{enabled:true},night_path:{enabled:true}
};
function editTime(key,at){
  if(!validTime(at)||!state.schedules[key]?.at)return false;
  state.schedules[key].at=at;
  return true;
}
function timeline(now=localTime()){
  const items=['water_heater','morning'].map(key=>({key,...state.schedules[key]}));
  if(features.temp_code)items.push({key:'temp_code',at:state.tempCode.from,enabled:true});
  items.push({key:'rental',at:'22:30',enabled:state[autoId]});
  items.sort((a,b)=>a.at.localeCompare(b.at));
  const next=items.find(item=>item.enabled&&item.at>now)||items.find(item=>item.enabled);
  if(next)next.next=next.at>now?'Tiếp theo':'Ngày mai';
  return items;
}
function precool(){
  const f=features.precool,km=state[distanceId];
  if(alertActive()||!state.schedules.precool.enabled||state[modeId]!=='away'||km<=.4||km>f.distance_km)return;
  assign(f.ac,{on:true,target:f.temperature});
  ui.scene=null;
  notify(MODEL.owner[0].toUpperCase()+MODEL.owner.slice(1)+' sắp về tới nhà',
    `Còn khoảng ${numberVi(km)} km. Đã bật trước điều hòa phòng khách ${degrees(f.temperature)} (trong nhà đang ${degrees(state[f.temperature_sensor])}).`);
}
function arriveHome(hour=new Date().getHours()){
  if(!state.schedules.arrive_home.enabled||state[modeId]!=='away'||state[lockId]||state[distanceId]>=.5||alertActive())return;
  const dark=hour>=18||hour<6,f=features.arrive_home;
  homeScene('home');
  if(dark){bulk(f.lights_when_dark,true);ui.scene=null}
  notify('Chào mừng về nhà!','An ninh đã tắt'+(dark?', đèn hành lang và phòng khách đã bật':'')+
    '. Phòng khách đang '+degrees(state[f.temperature_sensor])+'.','success');
}
function runSchedule(key){
  if(!state.schedules[key].enabled)return 'Đang tắt. Hãy bật lại để chạy thử.';
  if(hazards().length&&key!=='morning'){
    if(key==='water_heater')return 'Có cảnh báo khói hoặc gas. Bỏ qua lịch bình nóng lạnh.';
    if(key==='precool')return 'Có cảnh báo khói hoặc gas. Không bật trước điều hòa.';
    return alertMessage;
  }
  if(state[securityId]==='triggered')return alertMessage;
  if(key==='water_heater'){
    if(state[modeId]==='away')return 'Đang đi vắng. Bỏ qua lịch bình nóng lạnh.';
    assign(features.water_heater.switch,true);
    notify('Bật bình nóng lạnh','Đã bật bình nóng lạnh trong nhà tắm khi chạy thử.','success');
  }else if(key==='morning'){
    const f=features.morning;
    if(state[modeId]==='away'||state[securityId]==='armed_away'){
      return hazards().length?alertMessage:'Đang đi vắng. Bỏ qua lịch buổi sáng.';
    }
    homeScene('home');
    if(hazards().length)return 'Đã tắt an ninh đêm và chuyển về Ở nhà. Vẫn có cảnh báo khói hoặc gas.';
    bulk(f.lights,true);
    if(f.open_curtains)bulk(covers,true);
    bulk(f.acs_off,false);
    ui.scene=null;
    notify('Chào buổi sáng nhà '+MODEL.owner+'!',
      `Ngoài trời ${degrees(state[f.outdoor_temperature])}. Đã bật đèn trần, mở rèm và tắt điều hòa hai phòng ngủ.`+
      (state[features.water_heater.switch]?' Bình nóng lạnh đang bật.':''));
  }else{
    if(state[modeId]!=='away')return 'Cần chuyển sang Đi vắng trước.';
    if(key==='precool'){
      // Replay the crossing, including on a second explicit test.
      assign(distanceId,8);
      patchEntities({[distanceId]:features.precool.distance_km});
    }else if(key==='arrive_home'){
      if(!state[lockId])return 'Cửa đã mở khóa. Hãy khóa cửa trước khi thử.';
      patchEntities({[distanceId]:0,[lockId]:false});
    }
  }
  return state.notifications[0].title;
}
function trySchedule(key){
  const run=()=>{const message=runSchedule(key);syncUI();toast(message)};
  if(alertActive()){run();return}
  if(['precool','arrive_home'].includes(key)&&state[modeId]!=='away'&&state.schedules[key].enabled){
    ask('Chuyển sang Đi vắng?', 'Cần chế độ Đi vắng để chạy thử. Nhà sẽ tắt thiết bị, đóng rèm, khóa cửa và bật an ninh.',
      [['Đi vắng và chạy thử',()=>{
        if(alertActive()||!state.schedules[key].enabled){run();return}
        homeScene('away');run();promptPending();
      }]],'Hủy');
  }else run();
}
const daily={
  water_heater:['Bật bình nóng lạnh','Bỏ qua khi đi vắng hoặc có cảnh báo khói hay gas.'],
  morning:['Chào buổi sáng','Bỏ qua khi đi vắng hoặc đang báo động cửa. Tắt an ninh đêm, chuyển về Ở nhà. Nếu không có khói hoặc gas, bật đèn trần phòng ngủ master, mở rèm, tắt điều hòa hai phòng ngủ và gửi lời chào.'],
  temp_code:['Mã cửa tạm',''],
  rental:['Đèn LED phòng trọ','Từ 22:30 đến trước 06:00, nếu có người và đủ tối, lần tự bật tiếp theo dùng mức 10%, màu cam dịu.']
};
const reactions=[
  ['precool','ac','Sắp về nhà',`Khi đi vắng và còn cách nhà tối đa ${features.precool.distance_km} km nhưng chưa tới cửa, bật điều hòa phòng khách ${degrees(features.precool.temperature)}. Bỏ qua khi có khói hoặc gas.`],
  ['arrive_home','unlock','Về nhà','Khi '+MODEL.owner+' mở khóa lúc đi vắng, điện thoại đã ở nhà và không có cảnh báo, tắt an ninh và chuyển sang Ở nhà. Từ 18:00 đến trước 06:00, bật thêm đèn hành lang và đèn chính phòng khách.'],
  ['away','away','Ra khỏi nhà','Chọn Đi vắng để tắt đèn, điều hòa, TV và bình nóng lạnh, đóng rèm, khóa cửa và bật an ninh. Hỏi trước khi tắt ổ cắm bếp.'],
  ['sleep','sleep','Đi ngủ','Chọn Đi ngủ để tắt đèn, TV và điều hòa phòng khách, đóng rèm, đặt hai phòng ngủ ở 26°C, bật an ninh ban đêm và nhắc nếu cửa chưa khóa.'],
  ['night_path','motion','Đi lại ban đêm',`Ban đêm, đi lại thì bật đèn hành lang và nhà tắm. Tắt sau ${pathSeconds} giây không có chuyển động. Có khói hoặc gas thì giữ nguyên đèn và hủy hẹn tắt.`],
  ['auto','presence','Phòng trọ có người','Có người vào khi phòng tối hoặc trời tối dần trong một phút thì bật LED. Vắng ba phút thì tắt.'],
  ['smoke','smoke','Có khói','Bật còi và mở khóa. Chỉ bật hết đèn và tắt điều hòa khi không có gas.'],
  ['gas','gas','Rò rỉ gas','Khi bếp có gas, bật còi và mở khóa. Giữ nguyên đèn và thiết bị điện.'],
  ['door','siren','Cửa bị mở khi đi vắng hoặc ban đêm','Khi bật an ninh, mở cửa sẽ làm còi kêu, đèn nháy và gửi cảnh báo. Khi có khói hoặc gas, bỏ qua cửa mở và dừng nháy đèn.']
];
function dailyCard({key}){
  const [name,detail]=daily[key],editable=!!state.schedules[key];
  return `<li data-rule="${key}">
    <div class="when"><time></time><b hidden></b></div>
    <article class="glass card"><div class="between"><h3>${name}</h3>${editable?switchButton(name):''}</div>
    ${editable?`<small>Hằng ngày</small><p>${detail}</p>
      <div class="actions">${actionButton('Sửa giờ','edit','Sửa giờ · '+name)}${actionButton('Chạy thử','run','Chạy thử · '+name)}</div>
      <form hidden novalidate><label>Giờ chạy<input type="time" required></label>
        <small role="alert"></small><div class="actions"><button class="action">Lưu</button><button type="button">Hủy</button></div></form>`:
      key==='temp_code'?'<p></p>'+actionButton('Xem trong mục Tôi','me','Xem mã cửa tạm trong mục Tôi'):'<p>'+detail+'</p>'}
    </article></li>`;
}
function reactionCard([key,symbol,name,detail]){
  const toggle=state.schedules[key]||key==='auto',test=['precool','arrive_home'].includes(key);
  return `<article class="glass card" data-rule="${key}"><div class="between">${disc(symbol)}
    <h3>${name}</h3>${toggle?switchButton(name):'<small>'+(['away','sleep'].includes(key)?'Theo chế độ':'Luôn bật')+'</small>'}</div>
    <p>${detail}</p>${test?actionButton('Chạy thử','run','Chạy thử · '+name):''}</article>`;
}
function bindRule(el){
  const key=el.dataset.rule,rule=state.schedules[key];
  const toggle=el.querySelector('.toggle'),run=el.querySelector('[data-do="run"]'),form=el.querySelector('form');
  if(toggle)toggle.onclick=()=>{
    if(key==='auto')setState({[autoId]:!state[autoId]});
    else{
      rule.enabled=!rule.enabled;
      if(key==='night_path'&&!rule.enabled){cancelEvent('path');pathLights.clear()}
      syncUI();
    }
  };
  if(run)run.onclick=()=>{if(rule.enabled)trySchedule(key)};
  if(form){
    const input=form.querySelector('input'),buttons=el.querySelector('.actions'),edit=buttons.firstElementChild;
    const error=form.querySelector('small');
    edit.onclick=()=>{
      buttons.hidden=true;form.hidden=false;
      input.value=rule.at;error.textContent='';input.focus();
    };
    function close(){
      form.hidden=true;buttons.hidden=false;
      edit.focus({preventScroll:true});
    }
    form.querySelector('[type="button"]').onclick=close;
    form.onkeydown=e=>{if(e.key==='Escape')close()};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!editTime(key,input.value)){error.textContent='Chọn giờ và phút hợp lệ.';input.focus();return}
      close();syncUI();edit.focus({preventScroll:true});edit.scrollIntoView({block:'nearest'});
    };
  }
  return ()=>{
    const enabled=key==='auto'?state[autoId]:rule?.enabled;
    if(toggle)pressed(toggle,enabled);
    if(run)run.setAttribute('aria-disabled',String(!enabled));
  };
}
function setupSchedule(sheet){
  sheet.innerHTML=`<p>Bản mẫu chỉ chạy lịch khi bạn bấm “Chạy thử”.</p><div class="columns calendar">
    <section><h2>Trong ngày</h2><ol id="timeline">${timeline().map(dailyCard).join('')}</ol></section>
    <section><h2>Khi có việc xảy ra</h2><div class="rules">${reactions.map(reactionCard).join('')}</div></section></div>`;
  const updates=all('[data-rule]').map(bindRule);
  $('[data-do="me"]').onclick=()=>openRoom('toi');
  const list=$('#timeline');
  return ()=>{
    updates.forEach(fn=>fn());
    $('[data-rule="water_heater"] small').textContent='Hằng ngày · Bình đang '+(state[features.water_heater.switch]?'bật':'tắt');
    timeline().forEach(({key,at,next},i)=>{
      const item=$('[data-rule="'+key+'"]');
      if(list.children[i]!==item)list.insertBefore(item,list.children[i]);
      item.querySelector('time').textContent=at;
      const badge=item.querySelector('b');
      badge.hidden=!next;badge.textContent=next||'';
      item.classList.toggle('upcoming',!!next);
      if(key==='temp_code')item.querySelector('p').textContent=state.tempCode.name+' · '+at+'–'+state.tempCode.to;
    });
    clearTimeout(clockTimer);
    clockTimer=setTimeout(()=>{if(ui.page==='lich')updatePage()},60000-Date.now()%60000);
  };
}
