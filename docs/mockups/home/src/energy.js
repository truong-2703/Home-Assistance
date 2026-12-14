const numberVi=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2});
function loads(){
  const rows=inventory.filter(({id})=>devices[id]?.watts).map(({id,name,room})=>
    ({id,name:name+' · '+room.name,watts:watts(id)})).filter(row=>row.watts);
  rows.push({id:'base',name:'Tủ lạnh, router và thiết bị chờ',watts:MODEL.base});
  return rows.sort((a,b)=>b.watts-a.watts);
}
function bill(kwh){
  let total=0;
  for(const [size,rate] of MODEL.tiers){
    const used=Math.min(size,kwh);
    total+=used*rate;
    kwh-=used;
    if(!kwh)break;
  }
  return total;
}
function monthCard(){
  const before=412,after=348,amount=bill(before),saving=amount-bill(after);
  const line=(label,kwh)=>`<div class="bill"><span>${label}</span><b>${kwh} kWh</b><b>${numberVi(bill(kwh))} đ</b></div>`;
  return `<section class="glass card">
    <h2>Một tháng</h2><small>Số liệu minh họa · Tiền điện chưa VAT</small>
    ${line('Chưa có TruongHA',before)}${line('Có TruongHA',after)}
    <div class="saving">Tiết kiệm ${before-after} kWh
      <strong>${numberVi(saving)} đ · ${numberVi(Math.round(1000*saving/amount)/10)}%</strong></div>
    <small>Biểu giá điện sinh hoạt áp dụng từ 10/05/2025.</small>
    <h3>Tiết kiệm từ đâu?</h3>
    <ul><li>Tắt điều hòa, đèn và bình nóng lạnh khi đi vắng.</li>
    <li>Đặt điều hòa phòng ngủ ở 26°C thay vì 22–23°C cả đêm.</li>
    <li>Bật bình nóng lạnh theo lịch lúc 06:00 thay vì bật cả ngày.</li>
    <li>Dùng ít điện hơn ở các bậc giá cao nhất.</li></ul></section>`;
}
// Demo day, in Wh. Fractional hours illustrate compressor and appliance runtimes.
function demoDay(){
  const day=Array(24).fill(MODEL.base);
  function use(id,start,durations){
    durations.forEach((fraction,i)=>day[start+i]+=devices[id].watts*fraction);
  }
  for(const id of features.morning.acs_off){
    use(id,0,[.31,.28,.25,.22,.20,.18,.09]);
    use(id,22,[.32,.40]);
  }
  use(features.water_heater.switch,6,[.37]);
  use(kitchen.bindings.kettle,6,[.08,.06]);
  use(kitchen.bindings.rice,7,[.4]);
  use(features.precool.ac,18,[.69,.55,.45,.35,.17]);
  use(living.bindings.tv,20,[1,1,.5]);
  for(const id of lights)use(id,18,[.7,1,.25,.25,.1]);
  return day.map(wh=>Math.round(wh/10)/100);
}
const hourly=demoDay();
const hourLabel=i=>String(i).padStart(2,'0')+':00';
function dayChart(){
  const max=Math.ceil(Math.max(...hourly));
  return `<figure class="glass card">
    <figcaption><h2>Hôm nay · ${numberVi(hourly.reduce((sum,v)=>sum+v,0))} kWh</h2><small>Số liệu minh họa · kWh theo giờ</small></figcaption>
    <div class="plot">
      <div class="scale" aria-hidden="true"><span>${max}</span><span>${numberVi(max/2)}</span><span>0</span></div>
      <div id="hours" role="slider" tabindex="0" aria-label="Điện năng theo giờ" aria-valuemin="0" aria-valuemax="23">
        ${hourly.map(v=>`<i style="height:${100*v/max}%"></i>`).join('')}
        <span id="tip" hidden></span>
      </div>
      <div class="ticks" aria-hidden="true"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
    </div>
    <details><summary>Xem dạng bảng</summary>
      <table aria-label="Điện năng minh họa theo giờ"><thead><tr><th>Giờ</th><th>Điện năng (kWh)</th></tr></thead>
      <tbody>${hourly.map((v,i)=>`<tr><th scope="row">${hourLabel(i)}</th><td>${numberVi(v)}</td></tr>`).join('')}</tbody></table>
    </details></figure>`;
}
function bindChart(){
  const plot=$('#hours'),tip=$('#tip'),bars=all('#hours i');
  let hour=new Date().getHours();
  function select(i,show=true){
    bars[hour].classList.remove('selected');
    hour=clamp(i,0,23);
    const text=hourLabel(hour)+' · '+numberVi(hourly[hour])+' kWh';
    plot.setAttribute('aria-valuenow',hour);
    plot.setAttribute('aria-valuetext',text);
    tip.textContent=text;
    tip.hidden=!show;
    tip.style.left='clamp(67px,'+100*(hour+.5)/24+'%,100% - 67px)';
    bars[hour].classList.toggle('selected',show);
  }
  select(hour,false);
  function point(e){
    const rect=plot.getBoundingClientRect();
    select(Math.floor((e.clientX-rect.left)/rect.width*24));
  }
  plot.onpointermove=point;
  plot.onclick=e=>{plot.focus({preventScroll:true});point(e)};
  plot.onpointerleave=()=>{if(document.activeElement!==plot)select(hour,false)};
  plot.onfocus=()=>select(hour);
  plot.onblur=()=>select(hour,false);
  plot.onkeydown=e=>{
    const next={Home:0,End:23,ArrowLeft:hour-1,ArrowRight:hour+1,ArrowDown:hour-1,ArrowUp:hour+1,
      PageUp:hour+6,PageDown:hour-6,Escape:hour}[e.key];
    if(next!==undefined){e.preventDefault();select(next,e.key!=='Escape')}
  };
}
function setupEnergy(sheet){
  sheet.innerHTML=`<div class="columns"><div class="stack">
    <section class="glass card featured"><div class="between"><h2>Ước tính</h2>${disc('energy')}</div>
      <strong id="now"></strong><p id="aboveBase"></p><small>Không tính điện phòng trọ.</small></section>
    <section class="glass card"><h2 tabindex="-1">Đang dùng điện</h2><div id="loads"></div></section>
    </div><div class="stack">${dayChart()}${monthCard()}</div></div>`;
  bindChart();
  const list=$('#loads'),rows=new Map();
  return ()=>{
    const total=estimate(),extra=total-MODEL.base;
    $('#now').textContent=numberVi(total)+' W';
    $('#aboveBase').textContent=extra?'Cao hơn mức nền '+numberVi(extra)+' W.':'Chỉ còn mức tiêu thụ nền.';
    const active=loads();
    for(const [id,el] of rows)el.hidden=!active.some(row=>row.id===id);
    active.forEach(({id,name,watts},i)=>{
      if(!rows.has(id)){
        const el=document.createElement('div');
        el.className='load';
        el.innerHTML=`<span>${name}</span><b></b>${id==='base'?'':actionButton('Tắt','stop','Tắt '+name)}
          <div><i></i></div>`;
        if(id!=='base')el.querySelector('button').onclick=()=>{
          const stop=()=>{
            setState({[id]:false});
            (list.querySelector('.load:not([hidden]) button')||list.previousElementSibling).focus();
          };
          if(features.leave_home.ask_before_off.includes(id))
            ask('Tắt '+devices[id].name.toLowerCase()+'?', 'Thiết bị có thể đang nấu.',[['Tắt ngay',stop]],'Giữ nguyên');
          else stop();
        };
        list.append(el);
        rows.set(id,el);
      }
      const el=rows.get(id);
      el.hidden=false;
      el.style.order=i;
      el.querySelector('b').textContent=numberVi(watts)+' W';
      el.querySelector('i').style.width=100*watts/active[0].watts+'%';
    });
  };
}
