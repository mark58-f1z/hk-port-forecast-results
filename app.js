const $=id=>document.getElementById(id),avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,fmt=(v,p=1)=>v==null?'—':v.toLocaleString('zh-CN',{maximumFractionDigits:p}),pct=v=>v==null?'—':fmt(v*100)+'%';
[...new Set(DATA.rows.map(r=>r.port))].forEach(p=>$('port').add(new Option(p,p)));
function stats(a){let err=a.map(r=>r.pred-r.actual),score=r=>r.upper-r.lower+2/.3*Math.max(r.lower-r.actual,r.actual-r.upper,0),total=a.reduce((s,r)=>s+r.actual,0);return {n:a.length,mae:avg(err.map(Math.abs)),rmse:avg(err.map(e=>e*e))==null?null:Math.sqrt(avg(err.map(e=>e*e))),wape:total?err.reduce((s,e)=>s+Math.abs(e),0)/total:null,bias:avg(err),cov:avg(a.map(r=>+(r.actual>=r.lower&&r.actual<=r.upper))),width:avg(a.map(r=>r.upper-r.lower)),ws:avg(a.map(score)),bias2:avg(a.map(r=>r.plan2-r.actual)),mase2:avg(a.map(r=>r.mase2).filter(Number.isFinite)),mase:avg(a.map(r=>r.mase).filter(Number.isFinite))}}
function render(){let all=DATA.rows.filter(r=>(!$('port').value||r.port==$('port').value)&&(!$('market').value||r.market==$('market').value)&&r.date>=$('start').value&&r.date<=$('end').value),a=all.filter(r=>r.eligible&&r.actual!=null),s=stats(a);$('status').textContent=`公开预测截至 ${DATA.rows.reduce((d,r)=>r.date>d?r.date:d,'')} · 官方实际值截至 ${DATA.latest} · 当前已评估 ${s.n} / ${all.filter(r=>r.eligible).length} 个观测。${s.n?'两组预测使用相同观测，方案二仅作回顾性对照。':'所选范围暂无可评估数据。'}`;const card=([k,v,n,style=''])=>`<div class="card ${style}">${k}<b>${v}</b><span>${n}</span></div>`;
const note=s.n?'越低越好':'暂无可评估数据', sign='人次 · 正值高估，负值低估';
$('compare').innerHTML=[
 ['原提交 · MASE',fmt(s.mase,3),note,'base'],
 ['方案二 · MASE',fmt(s.mase2,3),note,'alt'],
 ['原提交 · 平均预测偏差',fmt(s.bias),sign,'base'],
 ['方案二 · 平均预测偏差',fmt(s.bias2),sign,'alt']
].map(card).join('');
$('cards').innerHTML=[
 ['平均绝对误差 MAE',fmt(s.mae),'人次 · 越低越好'],
 ['加权绝对百分比 WAPE',pct(s.wape),'按实际客流规模加权'],
 ['RMSE',fmt(s.rmse),'人次 · 关注大误差'],
 ['70% 区间覆盖率',pct(s.cov),'目标 70% · 需结合宽度'],
 ['平均区间宽度',fmt(s.width),'人次 · 越窄不一定越好'],
 ['平均 Winkler 得分',fmt(s.ws),'人次 · 宽度与漏覆盖联合惩罚']
].map(card).join('');
let groups=[...new Set(all.map(r=>r.port+' / '+r.market))];$('table').innerHTML=groups.map(g=>{let t=stats(a.filter(r=>r.port+' / '+r.market==g));return `<tr><td>${g}</td><td>${t.n}</td><td>${fmt(t.mase,3)}</td><td>${fmt(t.mase2,3)}</td><td>${fmt(t.bias)}</td><td>${fmt(t.bias2)}</td><td>${fmt(t.mae)}</td><td>${pct(t.wape)}</td><td>${pct(t.cov)}</td><td>${fmt(t.width)}</td><td>${fmt(t.ws)}</td></tr>`}).join('');
const ds=[...new Set(all.map(r=>r.date))].sort();
const daily=ds.map(d=>{
  const rows=all.filter(r=>r.date===d);
  const total=key=>rows.every(r=>Number.isFinite(r[key]))?rows.reduce((v,r)=>v+r[key],0):null;
  return {d,p:total('pred'),q:total('plan2'),y:total('actual'),l:total('lower'),u:total('upper')};
});
const single=groups.length===1;
const show=$('showPlan2').checked;
$('legend').textContent=(single?'浅蓝色为原提交的 70% 预测区间。':'各序列按日求和，选择单口岸与单客源可查看预测区间。')+'勾选框仅控制方案二曲线的显示。';
const box=$('chart'), detail=$('readout');
if(!daily.length){box.textContent='所选日期内没有预测数据。';detail.textContent='';return;}
const max=Math.max(1,...daily.map(r=>Math.max(r.p,r.q??0,r.y??0,single?r.u:0)))*1.12;
const x=i=>ds.length===1?565:78+i*994/(ds.length-1),y=v=>280-v/max*240;
const blue='#3275c4',red='#d62339',green='#008474';
let svg='<svg viewBox="0 0 1120 330" role="group" aria-label="原提交、方案二预测与实际入境人次">';
for(let i=0;i<=4;i++){
  const v=max*i/4;
  svg+=`<line x1="78" x2="1072" y1="${y(v)}" y2="${y(v)}" stroke="#e2e9f0"/><text x="68" y="${y(v)+5}" text-anchor="end" font-size="14" fill="#607389">${fmt(v,0)}</text>`;
}
if(single&&ds.length>1) svg+=`<polygon points="${daily.map((r,i)=>x(i)+','+y(r.u)).concat(daily.map((r,i)=>x(i)+','+y(r.l)).reverse()).join(' ')}" fill="#c8e7f4"/>`;
if(single&&ds.length===1) svg+=`<rect x="541" width="48" y="${y(daily[0].u)}" height="${y(daily[0].l)-y(daily[0].u)}" fill="#c8e7f4"/>`;
function line(key,color,dash=''){
  const path=daily.map((r,i)=>r[key]==null?'':((i&&daily[i-1][key]!=null)?'L':'M')+x(i)+' '+y(r[key])).join(' ');
  if(!path)return;
  svg+=`<path data-line="${key}" d="${path}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" ${dash}/>`;
  daily.forEach((r,i)=>{
    if(r[key]==null)return;
    const cx=x(i),cy=y(r[key]);
    svg+=key==='q'?`<rect x="${cx-4}" y="${cy-4}" width="8" height="8" fill="white" stroke="${red}" stroke-width="2" transform="rotate(45 ${cx} ${cy})"/>`:`<circle cx="${cx}" cy="${cy}" r="${key==='y'?4.5:3.5}" fill="${color}"/>`;
  });
}
line('p',blue);
if(show)line('q',red,'stroke-dasharray="9 5"');
line('y',green);
svg+='<line id="cursor" y1="23" y2="282" stroke="#647b93" stroke-dasharray="3 5" visibility="hidden"/>';
function info(r){
  return [r.d,'原预测 '+fmt(r.p,2),...(show?['方案二 '+fmt(r.q,2)]:[]),'实际 '+(r.y==null?'待公布':fmt(r.y,0))];
}
daily.forEach((r,i)=>{
  const left=i?(x(i-1)+x(i))/2:60,right=i<ds.length-1?(x(i)+x(i+1))/2:1100;
  svg+=`<text x="${x(i)}" y="312" text-anchor="middle" font-size="14" fill="#465e76">${r.d.slice(5)}</text><rect data-day="${i}" tabindex="0" role="img" aria-label="${info(r).join('，')}" x="${left}" y="12" width="${right-left}" height="306" fill="transparent" style="cursor:crosshair"/>`;
});
box.innerHTML=svg+'</svg>';
function select(i){
  const cursor=$('cursor');
  cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));cursor.setAttribute('visibility','visible');
  detail.innerHTML=info(daily[i]).map((v,j)=>`<span style="color:${j===0?'#213c57':j===1?blue:j===2&&show?red:green}">${v}</span>`).join('');
}
box.querySelectorAll('[data-day]').forEach(el=>{
  for(const ev of ['pointerenter','focus','click'])el.addEventListener(ev,()=>select(+el.dataset.day));
});
select(Math.max(0,daily.findLastIndex(r=>r.y!=null)));
}
$('showPlan2').addEventListener('change',render);
['port','market','start','end'].forEach(k=>$(k).addEventListener('change',render));$('fetch').textContent='本次实时抓取：'+DATA.fetched+'。每日更新任务生成截至北京时间当天的公开结果。请以本页抓取时间和公开截止日期判断是否已更新。';render();
