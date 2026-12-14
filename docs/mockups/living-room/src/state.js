const presets = {
  evening: {main:80,accent:55,curtain:100,tv:false,ac:false,target:25},
  movie:   {main:0,accent:24,curtain:0,tv:true,ac:true,target:25},
  sleep:   {main:0,accent:0,curtain:0,tv:false,ac:true,target:27},
  off:     {main:0,accent:0,curtain:0,tv:false,ac:false}
};
const tabs = {lights:'Đèn',curtain:'Rèm',ac:'Điều hòa',scenes:'Ngữ cảnh'};
const scenes = {evening:'Buổi tối',movie:'Xem phim',sleep:'Đi ngủ',off:'Tắt hết'};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const state = {
  ...presets.evening, scene:'evening', tab:'lights', theme:'warm', view:'web',
  temperature:29, humidity:68
};
const remembered={main:state.main,accent:state.accent};
function change(partial) {
  const next={...state};
  const preset=Object.hasOwn(presets,partial.scene);
  if(preset)Object.assign(next,presets[partial.scene],{scene:partial.scene});
  if(partial.scene===null)next.scene=null;
  for(const key of Object.keys(presets.evening)) {
    let n=partial[key];
    if(n===undefined) continue;
    if(key==='ac'||key==='tv') n=!!n;
    else {
      if(!Number.isFinite(n))continue;
      n=key==='target'?clamp(Math.round(n),16,30):clamp(Math.round(n),0,100);
    }
    if(n!==next[key]) next.scene=null;
    next[key]=n;
  }
  if(Object.hasOwn(tabs,partial.tab))next.tab=partial.tab;
  if(['brand','warm'].includes(partial.theme))next.theme=partial.theme;
  if(['web','phone'].includes(partial.view))next.view=partial.view;
  const dirty=Object.keys(next).some(key=>state[key]!==next[key]);
  Object.assign(state,next);
  for(const key of ['main','accent'])if(state[key])remembered[key]=state[key];
  return dirty;
}
function levels() {
  const {main,accent,curtain,tv,ac,target,temperature}=state;
  return {main:main/100,accent:accent/100,curtain:curtain/100,tv:+tv,ac:+ac,target,temperature};
}
