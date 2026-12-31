'use strict';
let S=null,tab='today',todaySeg='diet',histDate=null,histEditing=false,histMonth=null,dietDate=todayStr(),trendRange=30,supp={sweetpotato:0,purplerice:0,toast:0};
let saveTimer=null;
async function save(){pruneEmptyRecords();clearTimeout(saveTimer);saveTimer=setTimeout(()=>{
 try{const slim=JSON.parse(JSON.stringify(S));
  for(const d in slim.days){for(const m of slim.days[d].meals)delete m.photo;for(const m of (slim.days[d].snacks||[]))delete m.photo}
  localStorage.setItem('leanfit-state',JSON.stringify(slim))}catch(e){}
 if(idb.db)idb.set('state',S)},120)}
function foodById(id){return S.foods.find(f=>f.id===id)}
function snapshot(food,qty){food=food||{id:'',name:'食材',unit:'g',base:100,kcal:null,protein:null,carbs:null,fat:null};
 return{id:uid(),foodId:food.id,name:food.name,unit:food.unit||'g',base:+food.base||100,planned:+qty||0,actual:+qty||0,eaten:false,
 n:{kcal:food.kcal==null?null:+food.kcal,protein:food.protein==null?null:+food.protein,carbs:food.carbs==null?null:+food.carbs,fat:food.fat==null?null:+food.fat}}}
function makeMeals(template){return template.map(m=>({id:uid(),name:m.name,time:m.time,items:m.items.map(([id,q])=>snapshot(foodById(id)||DEFAULT_FOODS.find(f=>f.id===id),q))}))}
function normalizeItem(it){it=it||{};const f=foodById(it.foodId)||DEFAULT_FOODS.find(x=>x.id===it.foodId);
 it.id=it.id||uid();it.name=it.name||(f?f.name:'食材');it.unit=it.unit||(f?f.unit:'g');it.base=+it.base||(f?+f.base:100)||100;
 it.planned=+it.planned||0;it.actual=it.actual==null?it.planned:+it.actual||0;it.eaten=!!it.eaten;
 if(!it.n||typeof it.n!=='object')it.n=f?{kcal:f.kcal,protein:f.protein,carbs:f.carbs,fat:f.fat}:{kcal:null,protein:null,carbs:null,fat:null};
 for(const k of['kcal','protein','carbs','fat'])it.n[k]=it.n[k]==null||it.n[k]===''?null:+it.n[k];
 return it}
/* 計畫起始日：之前的日期不產生、不記錄（預覽用暫存物件，不寫入 S） */
function planStart(){return (S&&S.profile&&S.profile.startDate)||'2027-01-01'}
function beforePlan(date){return !date||date<planStart()}
function planStarted(){return !beforePlan(todayStr())}
function purgeBeforePlan(){const start=planStart();let n=0;
 for(const d of Object.keys(S.days||{}))if(d<start){delete S.days[d];n++}
 for(const d of Object.keys(S.workouts||{}))if(d<start){delete S.workouts[d];n++}
 const before=(S.body||[]).length;S.body=(S.body||[]).filter(r=>r.date&&r.date>=start);n+=before-S.body.length;
 return n}
/* 沒有實際填入就不算紀錄：開頁面、預覽、預設菜單都不進歷史、不保存 */
function hasDietInput(d){if(!d||!Array.isArray(d.meals))return false;if(d.touched)return true;
 return d.meals.some(m=>m.photo||mealEst(m)||(m.items||[]).some(i=>i.eaten))||(d.snacks||[]).some(m=>m.photo||mealEst(m))}
function hasWorkoutInput(w){if(!w)return false;if(w.type||w.done||w.touched)return true;
 return Object.values(w.ex||{}).some(rec=>rec&&(rec.note||rec.formOk||(rec.sets||[]).some(s=>s.done||['w','reps','rir','lw','lr','rw','rr'].some(k=>s[k]!==''&&s[k]!=null))))}
function hasBodyInput(r){if(!r)return false;
 return ['weight','fat','chest','shoulder','waist','arm','thigh','sleep','front','side','back'].some(k=>r[k]!==''&&r[k]!=null)}
function hasAnyInput(date){return hasDietInput((S.days||{})[date])||hasWorkoutInput((S.workouts||{})[date])||(S.body||[]).some(r=>r.date===date&&hasBodyInput(r))}
function pruneEmptyRecords(){if(!S)return;
 for(const d of Object.keys(S.days||{}))if(!hasDietInput(S.days[d]))delete S.days[d];
 for(const d of Object.keys(S.workouts||{}))if(!hasWorkoutInput(S.workouts[d]))delete S.workouts[d];
 S.body=(S.body||[]).filter(r=>r.date&&hasBodyInput(r))}
function touchDay(){const d=dayData(dietDate);d.touched=true;return d}
function dayData(date){if(beforePlan(date))return{meals:makeMeals(S.personalMenu||DEFAULT_MEALS),snacks:[]};
 if(!S.days||typeof S.days!=='object')S.days={};
 if(!S.days[date]||!Array.isArray(S.days[date].meals)){S.days[date]={meals:makeMeals(S.personalMenu||DEFAULT_MEALS)}}
 S.days[date].meals.forEach(m=>{m.id=m.id||uid();m.name=m.name||'餐次';m.time=m.time||'';if(!Array.isArray(m.items))m.items=[];m.items=m.items.map(normalizeItem)});
 if(!Array.isArray(S.days[date].snacks))S.days[date].snacks=[];
 S.days[date].snacks.forEach(m=>{m.id=m.id||uid();m.name=m.name||'';m.time=m.time||''});
 return S.days[date]}
function itemNutri(it,qty){it=normalizeItem(it);const r=(+qty||0)/(+it.base||100),o={unknown:{}};
 for(const k of['kcal','protein','carbs','fat']){o[k]=it.n[k]==null?null:it.n[k]*r;if(o[k]==null)o.unknown[k]=true}return o}
function sumNutri(list){const o={kcal:0,protein:0,fiber:0,carbs:0,fat:0,unknown:{}};
 for(const n of(list||[])){if(!n)continue;for(const k of['kcal','protein','fiber','carbs','fat']){
  if(n[k]==null||isNaN(n[k]))o.unknown[k]=true;else o[k]+= +n[k];
  if(n.unknown&&n.unknown[k])o.unknown[k]=true}}return o}
function mealEst(m){const e=(m&&m.est)||{};const o={kcal:+e.kcal||0,protein:+e.protein||0,fiber:+e.fiber||0,carbs:+e.carbs||0,fat:+e.fat||0};
 return (o.kcal||o.protein||o.fiber||o.carbs||o.fat)?o:null}
function mealRecorded(m){return !!(mealEst(m)||m.photo||(m.items.length&&m.items.every(i=>i.eaten)))}
function dayTotals(date,mode){const d=dayData(date),list=[];
 for(const m of d.meals){const est=mealEst(m);
  if(est){list.push(est);continue} /* 拍照估算為主，有估算就不再加食材克數，避免重複計算 */
  for(const it of m.items){if(mode==='actual'&&!it.eaten)continue;list.push(itemNutri(it,mode==='actual'?it.actual:it.planned))}}
 for(const m of (d.snacks||[])){const est=mealEst(m);if(est)list.push(est)}
 return sumNutri(list)}
function nutriText(n){n=n||{};const u=n.unknown||{};
 const v=(k)=>n[k]==null?'待確認':fmt(n[k],k==='kcal'?0:1);
 return `${v('kcal')} kcal${n.kcal!=null&&u.kcal?'＋待確認':''}｜蛋白 ${v('protein')}${n.protein==null?'':'g'}${n.protein!=null&&u.protein?'＋待確認':''}｜膳食纖維 ${fmt(n.fiber||0,1)}g｜碳水 ${v('carbs')}${n.carbs==null?'':'g'}${n.carbs!=null&&u.carbs?'＋待確認':''}｜脂肪 ${v('fat')}${n.fat==null?'':'g'}${n.fat!=null&&u.fat?'＋待確認':''}`}
/* 一三五只是建議提示，不寫入紀錄；健身/休息由使用者每天自己填 */
function suggestedKey(date){return {1:'A',3:'B',5:'C'}[new Date(date+'T12:00:00').getDay()]||null}
function actualType(date){const w=(S.workouts||{})[date];if(!w)return null;
 if(w.type)return w.type;if(hasWorkoutInput(w)&&WORKOUTS[w.key])return w.key;return null}
function typeLabel(t){return t==='rest'?'🌿 休息日':t?'🏋 健身日・'+WORKOUTS[t].name:'尚未填寫'}
function latestWeight(){const b=[...S.body].filter(x=>x.weight).sort((a,b)=>a.date.localeCompare(b.date));return b.length?b[b.length-1].weight:S.profile.startWeight}
function weekWorkouts(){const now=new Date(),day=(now.getDay()+6)%7,mon=new Date(now);mon.setDate(now.getDate()-day);let c=0;for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);const w=S.workouts[todayStr(d)];if(w&&w.done)c++}return c}
function applyTheme(){delete document.documentElement.dataset.theme}/* 外觀固定跟隨系統 */
const TABS=[['today','⌂','今日'],['history','🗓','歷史'],['trend','📈','趨勢'],['settings','⚙','設定']];
function render(){applyTheme();$('#tabs').innerHTML=TABS.map(([k,i,n])=>`<button class="${tab===k?'on':''}" onclick="go('${k}')"><span>${i}</span>${n}</button>`).join('');
 ({today:renderToday,history:renderHistory,trend:renderTrend,settings:renderSettings})[tab]();if(!S.onboarded)$('#app').insertAdjacentHTML('beforeend',onboardHTML());window.scrollTo(0,0)}
function go(k){tab=k;if(k==='today'){dietDate=todayStr();fitDate=todayStr()}if(k==='history'){histDate=null;histEditing=false}render()}
function goSeg(seg){todaySeg=seg;tab='today';dietDate=todayStr();fitDate=todayStr();render()}
function onboardHTML(){if(S.onboarded)return '';
 return `<div class="onboard"><div class="sheet"><h1 style="margin-top:0">歡迎使用 LeanFit</h1>
 <p class="muted">每天只要做三件事：</p>
 <div class="step"><div class="stepnum">1</div><div><b>記錄飲食</b><span class="muted">在「今日」頁每餐先拍照，再填估算熱量和蛋白質，不用量克數。</span></div></div>
 <div class="step"><div class="stepnum">2</div><div><b>健身打勾</b><span class="muted">同一頁切到「健身」，點動作填重量次數、打勾完成。</span></div></div>
 <div class="step"><div class="stepnum">3</div><div><b>看趨勢</b><span class="muted">偶爾到「趨勢」記體重；以前的紀錄在「歷史」。</span></div></div>
 <button class="bigbtn" onclick="finishOnboard()">開始使用</button>
 <button class="bigbtn ghost" onclick="finishOnboard()">跳過引導</button></div></div>`}
function finishOnboard(){S.onboarded=true;save();tab='today';render()}
function bar(label,val,target,color,unit){const p=Math.min(100,target?val/target*100:0);return`<div style="margin:12px 0"><div class="row between"><b>${label}</b><span>${fmt(val,1)} / ${fmt(target,1)} ${unit}</span></div><div class="bar"><i style="width:${p}%;background:${color}"></i></div></div>`}
function renderToday(){dietDate=todayStr();fitDate=todayStr();
 if(!planStarted()){const d=new Date(),start=planStart(),sd=new Date(start+'T12:00:00');
  const days=Math.ceil((sd-new Date(todayStr()+'T12:00:00'))/864e5),wk=suggestedKey(start);
  const meals=dayData(todayStr()).meals;
  $('#app').innerHTML=`<div class="muted">${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}</div>
  <h1>今日</h1><span class="pill">🗓 計畫尚未開始</span>
  <div class="card"><h2>${start} 開始</h2>
  <p>還有 <b>${days} 天</b>。紀錄從 ${start} 才開始，之前的日期不會記錄。</p>
  <p class="muted">下面是預覽，看得到第一天的安排，但不會寫入紀錄。</p>
  <button class="bigbtn soft" onclick="go('settings')">到設定改開始日期</button></div>
  <div class="card"><h2>🍽 第一天飲食預覽</h2>
  ${meals.map(m=>`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span><b>${esc(m.name)}</b> <span class="muted">${esc(m.time)}</span></span><span class="muted">拍照記錄</span></div>`).join('')}</div>
  <div class="card"><h2>🏋 第一天健身預覽</h2>
  <p>${wk?'建議 '+WORKOUTS[wk].name:'建議休息日'}（開始後由你自己填今天有沒有健身）</p>
  ${wk?WORKOUTS[wk].ex.map(e=>`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${esc(e.zh)}</span><span class="muted">${setsFor(e)} 組 × ${esc(e.reps)}</span></div>`).join(''):''}</div>`;
  return}
 const date=todayStr(),d=new Date(),wk=actualType(date),sug=suggestedKey(date),act=dayTotals(date,'actual'),plan=dayTotals(date,'planned'),t=S.targets;
 const pct=Math.min(100,t.kcal?act.kcal/t.kcal*100:0),C=2*Math.PI*88,w=latestWeight(),goal=(S.profile.goalWeightMin+S.profile.goalWeightMax)/2;
 const meals=dayData(date).meals,doneMeals=meals.filter(mealRecorded).length;
 const nextMeal=meals.find(m=>!mealRecorded(m));
 const trained=!!(S.workouts[date]&&S.workouts[date].done);
 $('#app').innerHTML=`<div class="muted">${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}</div>
 <h1>今日</h1><span class="pill">${wk?typeLabel(wk):'今天有健身嗎？尚未填寫'}${trained?'・✓ 已完成':''}</span>${!wk&&sug?` <span class="muted">建議 ${WORKOUTS[sug].name}</span>`:''}
 <div class="card"><div class="ringwrap"><svg width="210" height="210"><circle cx="105" cy="105" r="88" fill="none" stroke="var(--line)" stroke-width="16"/><circle cx="105" cy="105" r="88" fill="none" stroke="var(--orange)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct/100)}"/></svg>
 <div class="ringcenter"><div class="big">${fmt(act.kcal)}</div><div class="muted">已攝取 kcal${(act.unknown&&act.unknown.kcal)?'（另有待確認）':''}</div><b>還差 ${fmt(Math.max(0,t.kcal-act.kcal))} kcal</b></div></div>
 ${bar('蛋白質',act.protein,t.protein,'var(--green2)','g')}
 <details class="more"><summary>更多今日資訊</summary>
 ${bar('膳食纖維',act.fiber,t.fiber||25,'#7a9a3d','g')}${bar('碳水化合物',act.carbs,t.carbs,'var(--blue)','g')}${bar('脂肪',act.fat,t.fat,'var(--yellow)','g')}
 <p class="muted">今日預計攝取：${nutriText(plan)}<br>飲食完成：${doneMeals}/${meals.length} 餐</p>
 <p>最新體重 <b>${fmt(w,1)} kg</b>（距離目標 ${fmt(Math.max(0,goal-w),1)} kg）<br>本週健身 <b>${weekWorkouts()} / ${S.profile.perWeek} 次</b></p>
 <h3>智慧提醒</h3>${advice().map(a=>`<p>• ${a}</p>`).join('')}
 </details></div>
 <div class="seg" role="tablist">
 <button class="${todaySeg==='diet'?'on':''}" onclick="goSeg('diet')">🍽 飲食</button>
 <button class="${todaySeg==='fit'?'on':''}" onclick="goSeg('fit')">🏋 健身${trained?' ✓':''}</button>
 </div>
 ${todaySeg==='diet'?dietHTML():fitHTML()}`;
 if(todaySeg==='fit')drawMuscle()}
function advice(){const out=[],act=dayTotals(todayStr(),'actual'),w=latestWeight();
 if(act.protein<w*1.6)out.push(`今日蛋白質 ${fmt(act.protein,1)}g，低於每公斤 1.6g（約 ${fmt(w*1.6)}g），記得補充。`);
 else if(act.kcal<S.targets.kcal-150)out.push('蛋白質已足夠但熱量不足，優先補紫地瓜、紫米飯等碳水。');
 const b=[...S.body].filter(x=>x.weight).sort((a,b)=>a.date.localeCompare(b.date));
 if(b.length<4)out.push('目前紀錄不足，暫時無法分析體重趨勢。');
 else{const recent=b.slice(-7),avg=recent.reduce((s,x)=>s+x.weight,0)/recent.length,old=b.filter(x=>(new Date()-new Date(x.date))/864e5>=14);
  if(old.length){const diff=avg-old[old.length-1].weight;if(Math.abs(diff)<.1)out.push('近 2～3 週體重幾乎沒增加，可考慮每日增加 100～150 kcal（需你確認後再改目標）。');
  else if(diff<-.3)out.push('體重持續下降，請檢查熱量攝取及身體狀況。');
  else if(diff>.8)out.push('體重增加偏快，若腰圍也明顯增加，可評估減少 100～150 kcal。');
  else out.push('體重增加速度在合理範圍，維持目前飲食。')}}
 const sleep=[...S.body].sort((a,b)=>b.date.localeCompare(a.date)).find(x=>x.sleep);
 if(sleep&&sleep.sleep<7)out.push(`最近睡眠 ${sleep.sleep} 小時，低於 7 小時，注意恢復。`);
 if(weekWorkouts()<S.profile.perWeek)out.push(`本週健身 ${weekWorkouts()}/${S.profile.perWeek} 次。`);
 return out}
/* ---------- 輸入選擇器 ---------- */
function stepper(id,val,step,min,max,unit){return `<div class="qty" style="grid-template-columns:52px 1fr 52px"><button type="button" class="icon soft" onclick="stepInput('${id}',${-step},${min},${max})">−</button><input id="${id}" type="number" inputmode="decimal" step="any" min="${min}" max="${max}" value="${val==null?'':val}"><button type="button" class="icon soft" onclick="stepInput('${id}',${step},${min},${max})">＋</button></div>${unit?'<div class="muted small">'+unit+'</div>':''}`}
function stepInput(id,d,min,max){const el=document.getElementById(id);if(!el)return;let v=(parseFloat(el.value)||0)+d;v=Math.max(min,Math.min(max,Math.round(v*100)/100));el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))}
function selOpts(list,cur){return list.map(o=>{const v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return `<option value="${esc(v)}" ${String(v)===String(cur==null?'':cur)?'selected':''}>${esc(l)}</option>`}).join('')}
function numOptsArr(min,max,step,suffix){const a=[];for(let v=min;v<=max+1e-9;v=Math.round((v+step)*100)/100)a.push([v,v+(suffix||'')]);return a}
function bumpField(obj,k,d,mn,mx){S[obj][k]=Math.max(mn,Math.min(mx,Math.round(((+S[obj][k]||0)+d)*100)/100));save();render()}
function numOpts(min,max,step,cur,suffix){const a=[];for(let v=min;v<=max+1e-9;v=Math.round((v+step)*100)/100)a.push([v,v+(suffix||'')]);return selOpts(a,cur)}
/* ---------- 飲食 ---------- */
function dietHTML(){const d=dayData(dietDate);
 return `<p class="muted" style="margin-top:16px">每餐拍照，再填五項估算：熱量、蛋白質、膳食纖維、碳水、脂肪。不標示食材、不用量克數。</p>
 ${d.meals.map((m,mi)=>mealCard(m,mi)).join('')}
 ${snacksHTML(d)}
 <details class="more"><summary>更多功能</summary><div class="stack">
 <button class="soft" onclick="addMeal()">＋ 新增自訂餐次</button></div></details>
`}
function snacksHTML(d){const list=d.snacks||[];
 return `<h2 style="margin-top:24px">🧋 額外小吃／飲料／點心</h2>
 <p class="muted">正餐以外吃的喝的記這裡，可加多筆，一樣拍照填五項估算，會計入當日總量。</p>
 ${list.map((m,si)=>snackCard(m,si)).join('')}
 <button class="bigbtn soft" onclick="addSnack()">＋ 新增一筆小吃／飲料／點心</button>`}
function snackCard(m,si){const est=mealEst(m),e=m.est||{};
 const f=(k,label,step,mx)=>`<label>${label}（估算）</label><div class="qty" style="grid-template-columns:52px 1fr 52px"><button type="button" class="icon soft" onclick="stepInput('sest_${si}_${k}',${-step},0,${mx})">−</button><input id="sest_${si}_${k}" type="number" inputmode="decimal" step="any" min="0" max="${mx}" value="${e[k]==null?'':e[k]}" placeholder="0" onchange="setSnackEst(${si},'${k}',this.value)"><button type="button" class="icon soft" onclick="stepInput('sest_${si}_${k}',${step},0,${mx})">＋</button></div>`;
 return `<div class="card"><div class="row between mealhead"><span><b style="font-size:21px">${esc(m.name||'小吃／飲料／點心')}</b> <span class="muted">${esc(m.time||'')}</span><br><span class="muted small">${est?nutriText(est):m.photo?'已有照片，填五項估算':'尚未記錄'}</span></span><span class="${est||m.photo?'ok':'muted'}">${est||m.photo?'✓ 已記錄':''}</span></div>
 <label>名稱（可不填）</label><input type="text" value="${esc(m.name||'')}" placeholder="例如：珍珠奶茶" onchange="setSnackField(${si},'name',this.value)">
 <label>時間（可不填）</label><input type="time" value="${esc(m.time||'')}" onchange="setSnackField(${si},'time',this.value)">
 <div style="margin-top:14px">${m.photo?`<img class="photo" src="${m.photo}" alt="小吃照片">`:''}
 <button class="bigbtn" onclick="document.getElementById('snackPhoto_${si}').click()">${m.photo?'📷 換一張照片':'📷 拍照記錄'}</button>
 <input id="snackPhoto_${si}" type="file" accept="image/*" capture="environment" hidden onchange="snackPhoto(${si},this)">
 ${m.photo?`<button class="ghost" onclick="delSnackPhoto(${si})">刪除照片</button>`:''}
 ${f('kcal','熱量 kcal',50,3000)}${f('protein','蛋白質 g',5,300)}${f('fiber','膳食纖維 g',2,100)}
 ${f('carbs','碳水化合物 g',10,500)}${f('fat','脂肪 g',5,200)}
 </div><button class="ghost" style="margin-top:12px" onclick="delSnack(${si})">刪除這一筆</button></div>`}
function addSnack(){const d=dayData(dietDate);if(!Array.isArray(d.snacks))d.snacks=[];d.snacks.push({id:uid(),name:'',time:'',est:null,photo:null});save();render()}
function delSnack(si){if(confirm('刪除這一筆小吃紀錄？')){dayData(dietDate).snacks.splice(si,1);save();render()}}
function setSnackField(si,k,v){dayData(dietDate).snacks[si][k]=v;save();render()}
function setSnackEst(si,k,v){const m=dayData(dietDate).snacks[si];if(!m.est)m.est={};m.est[k]=v===''||+v<=0?null:+v;save();render()}
function delSnackPhoto(si){dayData(dietDate).snacks[si].photo=null;save();render()}
function snackPhoto(si,input){const f=input.files&&input.files[0];if(!f)return;
 const url=URL.createObjectURL(f),img=new Image();
 img.onload=()=>{const max=900,sc=Math.min(1,max/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  dayData(dietDate).snacks[si].photo=c.toDataURL('image/jpeg',0.72);save();render();toast('照片已存到這台手機')};
 img.onerror=()=>toast('照片讀取失敗，請再試一次');img.src=url}
function shiftDate(n){const d=new Date(dietDate+'T12:00:00');d.setDate(d.getDate()+n);dietDate=todayStr(d);render()}
function mealCard(m,mi){const est=mealEst(m),done=mealRecorded(m);
 return`<div class="card"><div class="row between mealhead"><span><b style="font-size:21px">${esc(m.name)}</b> <span class="muted">${esc(m.time)}</span><br><span class="muted small">${est?nutriText(est):m.photo?'已有照片，填五項估算':'尚未記錄'}</span></span><span class="${done?'ok':'muted'}">${done?'✓ 已記錄':''}</span></div>
 ${mealPhotoHTML(m,mi)}
 <button class="ghost" style="margin-top:12px" onclick="delMeal(${mi})">刪除餐次</button>
 </div>`}
function itemRow(mi,ii,it){const n=itemNutri(it,it.actual),step=it.unit==='g'||it.unit==='ml'?10:1,max=it.unit==='g'?800:it.unit==='ml'?1000:12;
 return`<div class="item"><div class="row between"><b style="font-size:19px">${esc(it.name)}</b><span class="muted">${fmt(n.kcal)} kcal</span></div>
 <div class="qty"><button class="icon soft" onclick="qty(${mi},${ii},${-step})" aria-label="減少份量">−</button>
 <input type="number" inputmode="decimal" step="any" value="${it.actual}" onchange="setQty(${mi},${ii},this.value)" aria-label="${esc(it.name)}份量${it.unit}">
 <button class="icon soft" onclick="qty(${mi},${ii},${step})" aria-label="增加份量">＋</button></div>
 <div class="muted" style="text-align:center">份量（${it.unit}）・預定 ${fmt(it.planned,1)}${it.unit}</div>
 <button class="eatenbtn ${it.eaten?'done':''}" onclick="toggleEaten(${mi},${ii},${it.eaten?'false':'true'})">${it.eaten?'✓ 已吃（點按取消）':'標記已吃'}</button>
 <details class="more"><summary>編輯食材</summary>
 <p class="muted">${nutriText(n)}</p>
 <label>滑桿調整份量</label>
 <input type="range" min="0" max="${max}" step="${step}" value="${it.actual}" oninput="setQty(${mi},${ii},this.value,true)">
 <div class="stack"><button class="ghost" onclick="replaceItem(${mi},${ii})">替換食材</button>
 <button class="ghost" onclick="delItem(${mi},${ii})">刪除食材</button></div></details></div>`}
function qty(mi,ii,d){const it=touchDay().meals[mi].items[ii];it.actual=Math.max(0,+(it.actual+d).toFixed(2));it.planned=it.actual;save();render()}
function setQty(mi,ii,v,soft){const it=touchDay().meals[mi].items[ii];it.actual=Math.max(0,+v||0);it.planned=it.actual;save();if(!soft)render();else{clearTimeout(window._rq);window._rq=setTimeout(render,350)}}
function toggleEaten(mi,ii,v){dayData(dietDate).meals[mi].items[ii].eaten=v;save();render()}
function mealDone(mi){dayData(dietDate).meals[mi].items.forEach(i=>i.eaten=true);save();render();toast('整餐已標記完成')}
function mealPhotoHTML(m,mi){const e=m.est||{};
 const estField=(k,label,step,mx)=>`<label>${label}（估算）</label><div class="qty" style="grid-template-columns:52px 1fr 52px"><button type="button" class="icon soft" onclick="stepInput('est_${mi}_${k}',${-step},0,${mx})">−</button><input id="est_${mi}_${k}" type="number" inputmode="decimal" step="any" min="0" max="${mx}" value="${e[k]==null?'':e[k]}" placeholder="0" onchange="setEst(${mi},'${k}',this.value)"><button type="button" class="icon soft" onclick="stepInput('est_${mi}_${k}',${step},0,${mx})">＋</button></div>`;
 return `<div style="margin-top:14px">
 ${m.photo?`<img class="photo" src="${m.photo}" alt="餐點照片">`:''}
 <button class="bigbtn" onclick="document.getElementById('mealPhoto_${mi}').click()">${m.photo?'📷 換一張照片':'📷 拍照記錄這一餐'}</button>
 <div class="stack">
 <input id="mealPhoto_${mi}" type="file" accept="image/*" capture="environment" hidden onchange="mealPhoto(${mi},this)">
 ${m.photo?`<button class="ghost" onclick="delMealPhoto(${mi})">刪除照片</button>`:''}
 </div>
 <p class="muted">填五項估算值就好，當日總量以這裡為主。</p>
 ${estField('kcal','熱量 kcal',50,3000)}${estField('protein','蛋白質 g',5,300)}${estField('fiber','膳食纖維 g',2,100)}
 ${estField('carbs','碳水化合物 g',10,500)}${estField('fat','脂肪 g',5,200)}
 ${mealEst(m)?'<button class="ghost" onclick="clearEst('+mi+')">清除估算</button>':''}
 </div>`}
function setEst(mi,k,v){const m=dayData(dietDate).meals[mi];if(!m.est)m.est={};
 m.est[k]=v===''||+v<=0?null:+v;save();render()}
function clearEst(mi){dayData(dietDate).meals[mi].est=null;save();render()}
function delMealPhoto(mi){dayData(dietDate).meals[mi].photo=null;save();render()}
function mealPhoto(mi,input){const f=input.files&&input.files[0];if(!f)return;
 const url=URL.createObjectURL(f),img=new Image();
 img.onload=()=>{const max=900,sc=Math.min(1,max/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  dayData(dietDate).meals[mi].photo=c.toDataURL('image/jpeg',0.72);
  save();render();toast('照片已存到這台手機')};
 img.onerror=()=>toast('照片讀取失敗，請再試一次');
 img.src=url}
function delItem(mi,ii){touchDay().meals[mi].items.splice(ii,1);save();render()}
function delMeal(mi){if(confirm('刪除這個餐次？')){touchDay().meals.splice(mi,1);save();render()}}
function addMeal(){openDlg(`<h2>新增自訂餐次</h2><label>餐次</label><select id="mealName">${selOpts(['早餐','健身前','健身後午餐','午餐','下午補充','晚餐','宵夜','自訂餐次'],'下午補充')}</select>
<label>時間</label><input id="mealTime" type="time" value="15:00"><br><div class="row"><button onclick="confirmAddMeal()">加入</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function confirmAddMeal(){touchDay().meals.push({id:uid(),name:$('#mealName').value,time:$('#mealTime').value||'',items:[]});save();closeDlg();render()}
function foodOptions(sel){return S.foods.map(f=>`<option value="${f.id}" ${f.id===sel?'selected':''}>${f.fav?'★ ':''}${esc(f.name)}（${f.base}${f.unit}）</option>`).join('')}
function addItem(mi){openDlg(`<h2>新增食材</h2><label>食材</label><select id="af">${foodOptions()}</select><label>份量</label><div class="qty"><button type="button" class="icon soft" onclick="stepInput('aq',-10,0,1000)">−</button><input id="aq" type="number" inputmode="decimal" value="100"><button type="button" class="icon soft" onclick="stepInput('aq',10,0,1000)">＋</button></div><input type="range" min="0" max="500" step="10" value="100" oninput="document.getElementById('aq').value=this.value"><br><div class="row"><button onclick="confirmAddItem(${mi})">加入</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function confirmAddItem(mi){const f=foodById($('#af').value);touchDay().meals[mi].items.push(snapshot(f,+$('#aq').value||0));save();closeDlg();render()}
function replaceItem(mi,ii){openDlg(`<h2>替換食材</h2><label>換成</label><select id="af">${foodOptions()}</select><label>份量</label><div class="qty"><button type="button" class="icon soft" onclick="stepInput('aq',-10,0,1000)">−</button><input id="aq" type="number" inputmode="decimal" value="100"><button type="button" class="icon soft" onclick="stepInput('aq',10,0,1000)">＋</button></div><input type="range" min="0" max="500" step="10" value="100" oninput="document.getElementById('aq').value=this.value"><br><div class="row"><button onclick="confirmReplace(${mi},${ii})">替換</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function confirmReplace(mi,ii){const f=foodById($('#af').value),old=touchDay().meals[mi].items[ii],n=snapshot(f,+$('#aq').value||0);n.eaten=old.eaten;touchDay().meals[mi].items[ii]=n;save();closeDlg();render()}
function copyYesterday(){const d=new Date(dietDate+'T12:00:00');d.setDate(d.getDate()-1),y=todayStr(d);if(beforePlan(y)||!S.days[y])return toast('昨日沒有紀錄');
 S.days[dietDate]=JSON.parse(JSON.stringify(S.days[y]));S.days[dietDate].touched=true;S.days[dietDate].meals.forEach(m=>{m.photo=null;m.est=null;m.items.forEach(i=>i.eaten=false)});S.days[dietDate].snacks=[];save();render();toast('已複製昨日菜單')}
function applyPreset(){S.days[dietDate]={touched:true,meals:makeMeals(S.personalMenu||DEFAULT_MEALS)};save();render()}
function restorePreset(){S.personalMenu=null;S.days[dietDate]={touched:true,meals:makeMeals(DEFAULT_MEALS)};save();render();toast('已還原預設菜單')}
function savePersonal(){S.personalMenu=dayData(dietDate).meals.map(m=>({name:m.name,time:m.time,items:m.items.map(i=>[i.foodId,i.planned])}));save();toast('已儲存為個人菜單')}
function supplementCard(act){const remain=S.targets.kcal-act.kcal;
 if(remain<=0)return`<div class="card"><h2>今日還差多少熱量</h2><p class="ok">熱量已達標，不需要額外補充。</p></div>`;
 const extra=sumNutri(Object.entries(supp).map(([id,q])=>{const f=foodById(id);return itemNutri(snapshot(f,q),q)}));
 const slider=(id,name,max,step,unit)=>`<label>${name}（${unit}）</label><div class="qty"><button type="button" class="icon soft" onclick="supp.${id}=Math.max(0,supp.${id}-${step});render()">−</button><input type="number" inputmode="decimal" min="0" max="${max}" step="${step}" value="${supp[id]}" onchange="supp.${id}=Math.max(0,Math.min(${max},+this.value||0));render()"><button type="button" class="icon soft" onclick="supp.${id}=Math.min(${max},supp.${id}+${step});render()">＋</button></div><input type="range" min="0" max="${max}" step="${step}" value="${supp[id]}" oninput="supp.${id}=+this.value;render()">`;
 return`<div class="card"><h2>今日還差 ${fmt(remain)} kcal</h2><p class="muted">優先順序：紫地瓜 → 紫米飯 → 全麥吐司${act.protein>=S.targets.protein?'。蛋白質已達標，優先補碳水。':''}</p>
 ${slider('sweetpotato','紫地瓜',500,50,'g')}${slider('purplerice','紫米飯',400,50,'g')}${slider('toast','全麥吐司',6,1,'片')}
 <p>額外增加：${nutriText(extra)}<br>補充後預計全天：<b>${fmt(act.kcal+extra.kcal)} kcal</b>，距離目標還差 <b>${fmt(Math.max(0,remain-extra.kcal))} kcal</b></p>
 <label>加入哪一餐</label><select id="suppMeal">${dayData(dietDate).meals.map((m,i)=>`<option value="${i}">${esc(m.name)}</option>`).join('')}</select><br>
 <button class="bigbtn" onclick="addSupp()">加入今日菜單</button></div>`}
function addSupp(){const mi=+$('#suppMeal').value;for(const[id,q]of Object.entries(supp))if(q>0){const it=snapshot(foodById(id),q);touchDay().meals[mi].items.push(it);supp[id]=0}save();render();toast('已加入菜單，記得標記已食用')}
function renderFoods(q){const el=$('#foodList');if(!el)return;el.innerHTML=S.foods.filter(f=>f.name.includes(q)).map(f=>`<div class="item"><div class="row between"><b>${f.fav?'★ ':''}${esc(f.name)}</b><span class="muted">${f.state||''} ${f.base}${f.unit}${f.brand?'｜'+esc(f.brand):''}</span></div>
 <div class="muted">${f.kcal==null?'熱量待確認':fmt(f.kcal)+' kcal'}｜蛋白 ${fmt(f.protein,1)}g｜碳水 ${f.carbs==null?'待確認':fmt(f.carbs,1)+'g'}｜脂肪 ${f.fat==null?'待確認':fmt(f.fat,1)+'g'}${f.note?'<br>'+esc(f.note):''}</div>
 <div class="stack"><button class="ghost" onclick="toggleFav('${f.id}')">${f.fav?'取消收藏':'收藏'}</button><button class="ghost" onclick="editFood('${f.id}')">編輯</button><button class="ghost" onclick="delFood('${f.id}')">刪除</button></div></div>`).join('')||'<p class="muted">找不到食材</p>'}
function toggleFav(id){const f=foodById(id);f.fav=!f.fav;save();render()}
function delFood(id){if(confirm('刪除食材？過去紀錄不會受影響。')){S.foods=S.foods.filter(f=>f.id!==id);save();render()}}
function editFood(id){const f=id?foodById(id):{name:'',unit:'g',base:100,state:'熟重',kcal:'',protein:'',carbs:'',fat:'',brand:'',note:''};
 openDlg(`<h2>${id?'編輯':'新增'}食材</h2><p class="muted">未知營養請留空，會顯示「待確認」，不會當作 0。更新食材不會修改過去紀錄。</p>
 <label>名稱</label><input id="ef_name" value="${esc(f.name||'')}">
 <label>品牌（選填）</label><input id="ef_brand" value="${esc(f.brand||'')}">
 <label>計算單位</label><select id="ef_unit">${selOpts(['g','ml','片','顆','瓢','份','杯'],f.unit||'g')}</select>
 <label>基準份量</label>${stepper('ef_base',f.base==null?100:f.base,10,1,1000,'')}
 <label>生重／熟重</label><select id="ef_state">${selOpts([['','不標示'],['熟重','熟重'],['生重','生重']],f.state||'')}</select>
 ${[['kcal','熱量 kcal（未知留空）'],['protein','蛋白質 g'],['carbs','碳水 g（未知留空）'],['fat','脂肪 g（未知留空）']].map(([k,l])=>`<label>${l}</label><input id="ef_${k}" type="number" inputmode="decimal" step="any" value="${esc(f[k]==null?'':f[k])}">`).join('')}
 <label>營養標示／備註</label><input id="ef_note" value="${esc(f.note||'')}">
 <br><div class="row"><button onclick="saveFood('${id||''}')">儲存</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function saveFood(id){const v=k=>$('#ef_'+k).value.trim(),num=k=>v(k)===''?null:+v(k);
 const f={id:id||uid(),name:v('name')||'未命名食材',brand:v('brand'),unit:v('unit')||'g',base:+v('base')||100,state:v('state'),kcal:num('kcal'),protein:num('protein'),carbs:num('carbs'),fat:num('fat'),note:v('note'),fav:id?foodById(id).fav:false};
 if(id)S.foods[S.foods.findIndex(x=>x.id===id)]=f;else S.foods.push(f);save();closeDlg();render();toast('食材已儲存')}
function openDlg(html){const d=$('#dlg');d.innerHTML=html;if(!d.open){if(d.showModal){try{d.showModal()}catch(e){d.setAttribute('open','')}}else d.setAttribute('open','')}}
function closeDlg(){const d=$('#dlg');if(d.close){try{d.close()}catch(e){}}d.removeAttribute('open')}
/* ---------- 健身 ---------- */
let fitDate=todayStr(),restTimer=null,restLeft=0;
function setsFor(e){return S.beginner?2:e.sets}
function displayEx(e){const alt=S.exerciseAlt[e.id];return alt?{...e,zh:alt,en:e.en+'（替代）',alt:e.zh}:e}
function ensureWorkout(date){const t=actualType(date);
 if(!S.workouts[date]||typeof S.workouts[date]!=='object')S.workouts[date]={type:null,key:null,done:false,ex:{}};
 const wd=S.workouts[date];if(t&&!wd.type)wd.type=t;
 if(wd.type&&wd.type!=='rest')wd.key=wd.type;
 if(!wd.ex||typeof wd.ex!=='object')wd.ex={};
 if(wd.key&&WORKOUTS[wd.key])for(const e of WORKOUTS[wd.key].ex){if(!wd.ex[e.id]||!Array.isArray(wd.ex[e.id].sets))
   wd.ex[e.id]={sets:[],note:'',formOk:false};
  while(wd.ex[e.id].sets.length<setsFor(e))wd.ex[e.id].sets.push({w:'',reps:'',rir:'',done:false,lw:'',lr:'',rw:'',rr:''});
  wd.ex[e.id].sets.forEach(st=>{['w','reps','rir','lw','lr','rw','rr'].forEach(k=>{if(st[k]==null)st[k]=''});st.done=!!st.done})}
 return wd}
function workoutData(date){return ensureWorkout(date)}
function setWorkoutType(type){if(beforePlan(fitDate))return toast('計畫 '+planStart()+' 才開始，現在不記錄');
 const wd=ensureWorkout(fitDate);wd.type=type;wd.touched=true;
 if(type==='rest'){wd.done=false}else{wd.key=type;ensureWorkout(fitDate)}
 save();render();toast(type==='rest'?'已記錄：今天休息':'已記錄：'+WORKOUTS[type].name)}
function clearWorkoutType(){const wd=S.workouts[fitDate];if(wd){wd.type=null;wd.touched=false;wd.done=false}
 save();render()}
function workoutChoiceHTML(){const sug=suggestedKey(fitDate);
 return `<div class="card" style="margin-top:16px"><h2>今天有健身嗎？</h2>
 <p class="muted">自己選，填了才算紀錄。${sug?'建議：'+WORKOUTS[sug].name+'。':'今天建議休息。'}</p>
 <div class="stack">
 ${['A','B','C'].map(k=>`<button class="${sug===k?'':'soft'}" onclick="setWorkoutType('${k}')">🏋 有健身・${WORKOUTS[k].name}${sug===k?'（建議）':''}</button>`).join('')}
 <button class="${sug?'soft':''}" onclick="setWorkoutType('rest')">🌿 休息日${sug?'':'（建議）'}</button>
 </div></div>`}
function lastRecord(exId,before){const dates=Object.keys(S.workouts).filter(d=>d<before&&(S.workouts[d].ex&&S.workouts[d].ex[exId])).sort().reverse();
 for(const d of dates){const sets=S.workouts[d].ex[exId].sets.filter(s=>s.w||s.reps);if(sets.length)return{date:d,sets}}return null}
function personalBest(exId){let best=0;for(const d in S.workouts){const ex=(S.workouts[d].ex&&S.workouts[d].ex[exId]);if(ex)for(const s of ex.sets)best=Math.max(best,+s.w||0)}return best}
function fitHTML(){const type=actualType(fitDate);
 if(!type)return workoutChoiceHTML();
 if(type==='rest')return `<div class="card" style="margin-top:16px"><h2>🌿 休息日</h2>
 <p class="muted">已記錄今天休息。想改的話重新選就好。</p>
 <div class="stack">${['A','B','C'].map(k=>`<button class="soft" onclick="setWorkoutType('${k}')">改成 🏋 ${WORKOUTS[k].name}</button>`).join('')}
 <button class="ghost" onclick="clearWorkoutType()">清除選擇</button></div></div>`;
 const wd=ensureWorkout(fitDate),plan=WORKOUTS[type];
 return `<div class="card" style="margin-top:16px"><h2>${plan.name}</h2>
 <p class="muted">約 ${S.profile.minutes} 分鐘・點開一個動作，填重量和次數、打勾完成就好。</p>
 <label class="check"><input type="checkbox" ${wd.done?'checked':''} onchange="S.workouts[fitDate].done=this.checked;save();render()"> 完成今日訓練</label>
 <details class="more"><summary>更多設定</summary>
 <p class="muted">只使用器械／滑輪｜${S.beginner?'初學者模式（每動作2組）':'完整訓練模式'}</p>
 <label class="check"><input type="checkbox" ${S.beginner?'checked':''} onchange="toggleBeginner(this.checked)"> 初學者模式（前兩週每動作 2 組）</label>
 <p class="muted">改今天的選擇：</p><div class="stack">
 ${['A','B','C'].filter(k=>k!==type).map(k=>`<button class="soft" onclick="setWorkoutType('${k}')">🏋 ${WORKOUTS[k].name}</button>`).join('')}
 <button class="soft" onclick="setWorkoutType('rest')">🌿 休息日</button>
 <button class="ghost" onclick="clearWorkoutType()">清除選擇</button></div></details></div>
 ${plan.ex.map(e=>exerciseCard(e,wd)).join('')}
 <details class="more"><summary>組間休息計時器</summary><div class="card">
 <div class="timer" id="timerText">${Math.floor(restLeft/60)}:${String(restLeft%60).padStart(2,'0')}</div>
 <div class="seg">${[60,90,120,180].map(s=>`<button class="soft" onclick="startRest(${s})">${s}秒</button>`).join('')}</div>
 <button class="bigbtn ghost" onclick="stopRest()">停止計時</button></div></details>
 <details class="more" ontoggle="if(this.open)drawMuscle()"><summary>每週肌群訓練量</summary><div class="card">
 <p class="muted">預設完整菜單主要肌群組數（不含間接刺激），依本週實際完成組數更新。</p><canvas class="chart" id="muscleChart"></canvas></div></details>`}
function shiftFit(n){const d=new Date(fitDate+'T12:00:00');d.setDate(d.getDate()+n);fitDate=todayStr(d);render()}
function toggleBeginner(v){S.beginner=v;save();render()}
function exerciseCard(e,wd){const de=displayEx(e),rec=(wd.ex&&wd.ex[e.id])||{sets:[],note:'',formOk:false},last=lastRecord(e.id,fitDate),eq=S.equipment[de.zh]||{};
 const maxReps=parseInt((e.reps.match(/(\d+)\s*$/)||[])[1]||0),allTop=rec.sets.every(s=>s.done&&+s.reps>=maxReps);
 const doneSets=rec.sets.filter(s=>s.done).length;
 return`<div class="card"><details><summary><span class="row between mealhead"><span>${esc(de.zh)}<br><span class="muted small">${setsFor(e)}組 × ${e.reps}・已完成 ${doneSets}/${rec.sets.length} 組</span></span><span class="muted">›</span></span></summary>
 <p class="muted">上次：${last?last.date+'｜'+last.sets.map(s=>`${s.w||'-'}×${s.reps||'-'}`).join('、'):'尚無紀錄'}</p>
 ${allTop?`<label class="check warn"><input type="checkbox" ${rec.formOk?'checked':''} onchange="setFormOk('${e.id}',this.checked)"> 姿勢正確且仍有適當餘力</label>${rec.formOk?'<p class="ok">所有組數達次數上限，下次可以考慮增加重量（不會自動修改）。</p>':''}`:''}
 <div class="setrow muted"><span>組</span><span>重量</span><span>次數</span><span>RIR</span><span>完成</span></div>
 ${rec.sets.map((s,i)=>`<div class="setrow"><b>${i+1}</b><input type="number" inputmode="decimal" step="any" placeholder="kg/lb" value="${s.w}" onchange="setSet('${e.id}',${i},'w',this.value)"><select onchange="setSet('${e.id}',${i},'reps',this.value)"><option value="">次數</option>${numOpts(0,30,1,s.reps)}</select><select onchange="setSet('${e.id}',${i},'rir',this.value)"><option value="">RIR</option>${numOpts(0,5,1,s.rir)}</select><input type="checkbox" ${s.done?'checked':''} onchange="setSet('${e.id}',${i},'done',this.checked)"></div>
 <details class="more"><summary>單側左右記錄</summary><div class="grid2"><div><label>左重量</label><input type="number" inputmode="decimal" step="any" value="${s.lw}" onchange="setSet('${e.id}',${i},'lw',this.value)"><label>左次數</label><select onchange="setSet('${e.id}',${i},'lr',this.value)"><option value="">選擇次數</option>${numOpts(0,30,1,s.lr)}</select></div><div><label>右重量</label><input type="number" inputmode="decimal" step="any" value="${s.rw}" onchange="setSet('${e.id}',${i},'rw',this.value)"><label>右次數</label><select onchange="setSet('${e.id}',${i},'rr',this.value)"><option value="">選擇次數</option>${numOpts(0,30,1,s.rr)}</select></div></div></details>`).join('')}
 <div class="stack"><button class="soft" onclick="startRest(${e.rest})">休息 ${e.rest} 秒</button><button class="ghost" onclick="addSet('${e.id}')">＋ 加一組</button></div>
 <details class="more"><summary>更多（說明／替代器材／器材設定）</summary>
 <p><b>英文名稱：</b>${esc(de.en)}<br><b>主要肌群：</b>${e.muscle}${e.sub?`｜<b>次要：</b>${e.sub}`:''}<br><b>器材類型：</b>${e.type}｜<b>建議休息：</b>${e.rest} 秒</p>
 <p>${e.desc}</p><p class="muted">注意事項：${e.tips}</p>
 <p class="muted">個人最佳：${personalBest(e.id)||'尚無'}（不同器材重量不直接比較）</p>
 <p class="muted">替代器材：${esc(de.alt)}</p>
 <button class="bigbtn soft" onclick="swapAlt('${e.id}')">器材被占用，快速替換</button>
 <label>備註</label><input value="${esc(rec.note)}" onchange="S.workouts[fitDate].ex['${e.id}'].note=this.value;save()">
 <details class="group"><summary>器材個人設定 ${eq.gym?'（'+esc(eq.gym)+'）':''}</summary>
 ${[['gym','健身房名稱'],['brand','器材品牌'],['no','器材編號']].map(([k,l])=>`<label>${l}</label><input value="${esc(eq[k]||'')}" onchange="setEquip('${esc(de.zh)}','${k}',this.value)">`).join('')}
 ${[['seat','座椅高度'],['back','靠背位置'],['grip','握把位置'],['pulley','滑輪高度']].map(([k,l])=>`<label>${l}</label><select onchange="setEquip('${esc(de.zh)}','${k}',this.value)"><option value="">未設定</option>${numOpts(1,15,1,eq[k])}</select>`).join('')}
 ${[['pin','插銷重量'],['plate','槓片重量']].map(([k,l])=>`<label>${l}</label><input type="number" inputmode="decimal" step="any" value="${esc(eq[k]||'')}" onchange="setEquip('${esc(de.zh)}','${k}',this.value)">`).join('')}
 <label>重量單位</label><select onchange="setEquip('${esc(de.zh)}','unit',this.value)">${selOpts(['kg','lb'],eq.unit||'kg')}</select>
 <label>槓片計算</label><select onchange="setEquip('${esc(de.zh)}','plateMode',this.value)">${selOpts(['單側','雙側合計'],eq.plateMode||'單側')}</select>
 <label>訓練模式</label><select onchange="setEquip('${esc(de.zh)}','sideMode',this.value)">${selOpts(['雙側','單側'],eq.sideMode||'雙側')}</select>
 <label>個人備註</label><input value="${esc(eq.note||'')}" onchange="setEquip('${esc(de.zh)}','note',this.value)">
 </details></details></details></div>`}
function swapAlt(id){const e=Object.values(WORKOUTS).reduce((a,w)=>a.concat(w.ex),[]).find(x=>x.id===id);
 if(S.exerciseAlt[id])delete S.exerciseAlt[id];else S.exerciseAlt[id]=e.alt;save();render();toast('已替換器材，組數次數保留，重量獨立記錄')}
function setEquip(name,k,v){S.equipment[name]=S.equipment[name]||{};S.equipment[name][k]=v;save()}
function setSet(id,i,k,v){S.workouts[fitDate].ex[id].sets[i][k]=v;save();if(k==='done'||k==='reps')render()}
function setFormOk(id,v){S.workouts[fitDate].ex[id].formOk=v;save();render()}
function addSet(id){workoutData(fitDate);S.workouts[fitDate].touched=true;S.workouts[fitDate].ex[id].sets.push({w:'',reps:'',rir:'',done:false,lw:'',lr:'',rw:'',rr:''});save();render()}
function startRest(sec){stopRest();restLeft=sec;const tick=()=>{const el=$('#timerText');if(el)el.textContent=`${Math.floor(restLeft/60)}:${String(restLeft%60).padStart(2,'0')}`;
 if(restLeft<=0){stopRest();toast('休息結束，下一組！');if(navigator.vibrate)navigator.vibrate(200);return}restLeft--};tick();restTimer=setInterval(tick,1000)}
function stopRest(){if(restTimer)clearInterval(restTimer);restTimer=null}
function weeklyMuscleDone(){const out={};Object.keys(MUSCLE_WEEK).forEach(k=>out[k]=0);const now=new Date(),mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));
 for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);const w=S.workouts[todayStr(d)];if(!w)continue;
  for(const e of (WORKOUTS[w.key]?WORKOUTS[w.key].ex:[])){const done=(w.ex&&w.ex[e.id]&&w.ex[e.id].sets).filter(s=>s.done).length||0;
   const key=e.muscle.includes('背')?'背部':e.muscle.includes('胸')||e.muscle.includes('上胸')?'胸部':e.muscle.includes('肩')?'肩膀':e.muscle.includes('二頭')?'二頭肌':e.muscle.includes('三頭')?'三頭肌':e.muscle.includes('腹')?'腹部':'腿部及臀部';out[key]+=done}}return out}
function drawMuscle(){const c=$('#muscleChart');if(!c)return;const done=weeklyMuscleDone();
 drawBars(c,Object.keys(MUSCLE_WEEK).map(k=>({label:k,value:done[k],target:MUSCLE_WEEK[k]})))}
/* ---------- 歷史 ---------- */
function histDates(){const set={},start=planStart();
 Object.keys(S.days||{}).forEach(d=>{if(d>=start&&hasDietInput(S.days[d]))set[d]=1});
 Object.keys(S.workouts||{}).forEach(d=>{if(d>=start&&hasWorkoutInput(S.workouts[d]))set[d]=1});
 (S.body||[]).forEach(r=>{if(r.date&&r.date>=start&&hasBodyInput(r))set[r.date]=1});
 return Object.keys(set).sort().reverse()}
function dayBadge(date){const t=actualType(date),wd=S.workouts[date];
 if(!t)return '尚未填寫健身';
 return typeLabel(t)+(wd&&wd.done?'・✓ 已完成':'')}
function histMonthDefault(){const t=todayStr().slice(0,7),st=planStart().slice(0,7);return t<st?st:t}
function shiftHistMonth(n){const[y,m]=histMonth.split('-').map(Number),d=new Date(y,m-1+n,1);
 histMonth=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');render()}
function renderHistory(){
 if(histDate)return renderHistoryDetail();
 if(!histMonth||histMonth<planStart().slice(0,7))histMonth=histMonthDefault();
 const[y,mo]=histMonth.split('-').map(Number),first=new Date(y,mo-1,1),daysInMonth=new Date(y,mo,0).getDate();
 const start=planStart(),today=todayStr(),canPrev=histMonth>start.slice(0,7);
 let cells='';
 for(let i=0;i<first.getDay();i++)cells+='<span class="calcell empty"></span>';
 for(let d=1;d<=daysInMonth;d++){const date=histMonth+'-'+String(d).padStart(2,'0');
  const wt=actualType(date),has=hasAnyInput(date),wd=S.workouts[date];
  const disabled=date<start||date>today;
  cells+=`<button class="calcell${date===today?' today':''}${date===start?' startday':''}${has?' has':''}" ${disabled?'disabled':`onclick="openHist('${date}')"`} aria-label="${date} ${wt?typeLabel(wt):'尚未填寫健身'}${has?'，有紀錄':''}">
  <span class="calnum">${d}</span>
  <span class="calicon">${wt==='rest'?'🌿':wt?'🏋':'·'}</span>
  <span class="calmark">${has?(wd&&wd.done?'✓':'●'):''}</span>
  ${date===today?'<span class="callabel">今天</span>':date===start?'<span class="callabel">開始</span>':''}
  </button>`}
 $('#app').innerHTML=`<h1>歷史</h1>
 <div class="calnav"><button class="soft" ${canPrev?'':'disabled'} onclick="shiftHistMonth(-1)" aria-label="上個月">‹</button>
 <b style="font-size:22px">${y} 年 ${mo} 月</b>
 <button class="soft" onclick="shiftHistMonth(1)" aria-label="下個月">›</button></div>
 <div class="calgrid calhead">${'日一二三四五六'.split('').map(w=>`<span>${w}</span>`).join('')}</div>
 <div class="calgrid">${cells}</div>
 <p class="muted" style="margin-top:16px">🏋 有健身　🌿 休息日　· 尚未填寫　<span class="ok">✓／●</span> 有紀錄<br>健身或休息由你每天自己填；沒填資料的日期不算紀錄。</p>`}
function openHist(date){histDate=date;histEditing=false;dietDate=date;fitDate=date;render()}
function closeHist(){histDate=null;histEditing=false;dietDate=todayStr();fitDate=todayStr();render()}
function renderHistoryDetail(){if(beforePlan(histDate)){histDate=null;return renderHistory()}
 const date=histDate,d=new Date(date+'T12:00:00'),isToday=date===todayStr();
 dietDate=date;fitDate=date;
 const act=dayTotals(date,'actual'),body=(S.body||[]).find(r=>r.date===date);
 let bodyHTML='';
 if(histEditing){
  bodyHTML=`<h2 style="margin-top:20px">🍽 飲食（編輯中）</h2>
  ${dayData(date).meals.map((m,mi)=>mealCard(m,mi)).join('')}
  ${snacksHTML(dayData(date))}
  <h2 style="margin-top:24px">🏋 健身（編輯中）</h2>
  ${fitHTML()}
  <button class="bigbtn" onclick="histEditing=false;render()">完成編輯</button>`;
 }else{
  const meals=dayData(date).meals,wd=S.workouts[date],plan=wd&&WORKOUTS[wd.key]?WORKOUTS[wd.key]:null;
  if(!hasAnyInput(date)){bodyHTML=`<div class="card"><p class="muted">這天還沒有紀錄。</p></div>
  ${isToday?'':'<button class="bigbtn soft" onclick="histEditing=true;render()">✏️ 編輯這天的紀錄</button>'}`}
  else bodyHTML=`<div class="card"><div class="muted">實際已吃</div><div class="big">${fmt(act.kcal)} <span style="font-size:17px">kcal</span></div>
  <p style="margin:6px 0">蛋白質 <b>${fmt(act.protein,1)}g</b>${body&&body.weight?`・體重 <b>${fmt(body.weight,1)}kg</b>`:''}</p></div>
  <h2 style="margin-top:20px">🍽 飲食</h2>
  ${meals.map(m=>`<div class="card"><b style="font-size:19px">${esc(m.name)}</b> <span class="muted">${esc(m.time)}</span>
   ${m.photo?`<img class="photo" src="${m.photo}" alt="餐點照片">`:''}
   ${mealEst(m)?`<p class="muted">估算值：${fmt(mealEst(m).kcal)} kcal｜蛋白質 ${fmt(mealEst(m).protein,1)}g｜膳食纖維 ${fmt(mealEst(m).fiber,1)}g｜碳水 ${fmt(mealEst(m).carbs,1)}g｜脂肪 ${fmt(mealEst(m).fat,1)}g</p>`:''}</div>`).join('')}
  ${(dayData(date).snacks||[]).length?`<h2 style="margin-top:24px">🧋 額外小吃／飲料／點心</h2>`+(dayData(date).snacks||[]).map(m=>`<div class="card"><b style="font-size:19px">${esc(m.name||'小吃／飲料／點心')}</b> <span class="muted">${esc(m.time||'')}</span>
   ${m.photo?`<img class="photo" src="${m.photo}" alt="小吃照片">`:''}
   ${mealEst(m)?`<p class="muted">估算值：${fmt(mealEst(m).kcal)} kcal｜蛋白質 ${fmt(mealEst(m).protein,1)}g｜膳食纖維 ${fmt(mealEst(m).fiber,1)}g｜碳水 ${fmt(mealEst(m).carbs,1)}g｜脂肪 ${fmt(mealEst(m).fat,1)}g</p>`:''}</div>`).join(''):''}
  <h2 style="margin-top:24px">🏋 健身</h2>
  ${actualType(date)==='rest'?'<div class="card"><p>🌿 休息日</p></div>':plan?`<div class="card"><b style="font-size:19px">${plan.name}</b> <span class="${wd.done?'ok':'muted'}">${wd.done?'✓ 已完成':'未完成'}</span>
   ${plan.ex.map(e=>{const rec=(wd.ex&&wd.ex[e.id])||{sets:[]},done=rec.sets.filter(s=>s.done).length;
    const detail=rec.sets.filter(s=>s.w||s.reps).map(s=>`${s.w||'-'}×${s.reps||'-'}`).join('、');
    return `<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${esc(displayEx(e).zh)}</span><span class="muted">${done}/${rec.sets.length} 組${detail?'・'+detail:''}</span></div>`}).join('')}
   </div>`:'<div class="card"><p class="muted">這天尚未填寫有沒有健身。</p></div>'}
  ${isToday?'':'<button class="bigbtn soft" onclick="histEditing=true;render()">✏️ 編輯這天的紀錄</button>'}`;
 }
 $('#app').innerHTML=`<button class="ghost" onclick="closeHist()">‹ 回月曆</button>
 <h1 style="margin-top:14px">${date}</h1>
 <span class="pill">${dayBadge(date)}</span>
 ${isToday?'<p class="muted">今天的紀錄請到「今日」頁編輯。</p>':histEditing?'<p class="warn">編輯中：修改會直接儲存。</p>':'<p class="muted">唯讀檢視，按下方「編輯」才能修改。</p>'}
 ${bodyHTML}`}
/* ---------- 圖表 ---------- */
function setupCanvas(c){const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;c.width=r.width*dpr;c.height=210*dpr;const x=c.getContext('2d');x.scale(dpr,dpr);return[x,r.width,210]}
function drawLine(c,series){if(!c)return;const[x,W,H]=setupCanvas(c),pad=34;const pts=series.reduce((a,s)=>a.concat(s.data),[]).filter(p=>p.y!=null);
 x.fillStyle=getComputedStyle(document.body).color;x.font='11px sans-serif';
 if(!pts.length){x.fillText('目前紀錄不足，暫時無法顯示',pad,H/2);return}
 const minY=Math.min(...pts.map(p=>p.y)),maxY=Math.max(...pts.map(p=>p.y)),span=(maxY-minY)||1;
 const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),spanX=(maxX-minX)||1;
 x.strokeStyle='rgba(128,128,128,.35)';x.beginPath();x.moveTo(pad,10);x.lineTo(pad,H-28);x.lineTo(W-8,H-28);x.stroke();
 x.fillText(fmt(maxY,1),2,16);x.fillText(fmt(minY,1),2,H-28);
 for(const s of series){x.strokeStyle=s.color;x.fillStyle=s.color;x.lineWidth=2;x.beginPath();let started=false;
  for(const p of s.data){if(p.y==null)continue;const px=pad+(p.x-minX)/spanX*(W-pad-14),py=12+(maxY-p.y)/span*(H-48);started?x.lineTo(px,py):x.moveTo(px,py);started=true}
  x.stroke();x.fillText(s.name,pad+series.indexOf(s)*110,H-8)}}
function drawBars(c,items){if(!c)return;const[x,W,H]=setupCanvas(c),max=Math.max(...items.map(i=>i.target||i.value),1),bw=(W-20)/items.length;
 x.font='11px sans-serif';items.forEach((it,i)=>{const bx=10+i*bw+bw*.18,bwid=bw*.64;
  x.fillStyle='rgba(128,128,128,.25)';x.fillRect(bx,H-48,bwid,-(it.target||it.value)/max*(H-80));
  x.fillStyle='#3d8a65';x.fillRect(bx,H-48,bwid,-it.value/max*(H-80));
  x.fillStyle=getComputedStyle(document.body).color;x.fillText(it.label,bx,H-30);x.fillText(`${it.value}/${it.target||''}`,bx,H-14)})}
/* ---------- 趨勢 ---------- */
function renderTrend(){const b=[...S.body].sort((a,b)=>a.date.localeCompare(b.date)),last=b[b.length-1]||{};
 const bmi=last.weight?last.weight/Math.pow(S.profile.height/100,2):null,lean=last.weight&&last.fat?last.weight*(1-last.fat/100):null;
 $('#app').innerHTML=`<h1>趨勢</h1>
 <div class="card"><h2>體重</h2>
 <div class="big">${last.weight?fmt(last.weight,1)+' kg':'尚未記錄'}</div>
 <p class="muted">目標 ${S.profile.goalWeightMin}～${S.profile.goalWeightMax} kg${bmi?`｜BMI ${fmt(bmi,2)}`:''}</p>
 <div class="seg">${[7,30,90,365].map(r=>`<button class="${trendRange===r?'on':''}" onclick="trendRange=${r};render()">${r}天</button>`).join('')}</div>
 <canvas class="chart" id="weightChart"></canvas>
 <p class="muted">橘線是年度目標曲線，不是實際預測。${lean?`去脂體重 ${fmt(lean,1)}kg（非純肌肉重量）。`:''}</p></div>
 <div class="card"><h2>記錄今天體重</h2>
 <label>體重（kg）</label>${stepper('qw',last.weight||'',0.1,30,150,'可用 −／＋ 微調，也可直接輸入')}
 <button class="bigbtn" onclick="addQuickWeight()">儲存體重</button></div>
 <details class="more" ontoggle="if(this.open)drawTrendCharts()"><summary>更多圖表</summary>
 <div class="card"><h2>每日熱量 / 蛋白質</h2><canvas class="chart" id="nutriChart"></canvas><p class="muted" id="weekAvg"></p></div>
 <div class="card"><h2>體脂率 / 腰圍</h2><canvas class="chart" id="bodyChart"></canvas></div>
 <div class="card"><h2>每週健身完成率</h2><canvas class="chart" id="fitChart"></canvas></div>
 <div class="card"><h2>動作重量成長</h2><select id="exSel" onchange="drawExGrowth()">${Object.values(WORKOUTS).reduce((a,w)=>a.concat(w.ex),[]).map(e=>`<option value="${e.id}">${e.zh}</option>`).join('')}</select><canvas class="chart" id="exChart"></canvas></div>
 </details>
 <details class="more"><summary>完整身體紀錄（圍度／睡眠／照片）</summary>
 <div class="card"><h2>新增身體紀錄</h2>
 <label>日期</label><input id="bd_date" type="date" min="${planStart()}" value="${planStarted()?todayStr():planStart()}">
 ${[['weight','體重 kg',0.1,30,120],['fat','體脂率 %',0.1,3,50],['chest','胸圍 cm',0.5,50,160],['shoulder','肩圍 cm',0.5,60,180],['waist','腰圍 cm',0.5,40,160],['arm','手臂圍 cm',0.5,15,70],['thigh','大腿圍 cm',0.5,25,100]].map(([k,l,st,mn,mx])=>`<label>${l}</label>${stepper('bd_'+k,'',st,mn,mx,'可用 −／＋ 微調，也可直接輸入')}`).join('')}
 <label>睡眠小時</label><select id="bd_sleep"><option value="">未記錄</option>${numOpts(4,12,0.5,'',' 小時')}</select>
 ${[['front','正面體態照片'],['side','側面體態照片'],['back','背面體態照片']].map(([k,l])=>`<label>${l}（只存手機）</label><input id="bd_${k}" type="file" accept="image/*">`).join('')}
 <button class="bigbtn" onclick="addBody()">儲存紀錄</button></div>
 <div class="card"><h2>身體紀錄</h2>${b.slice().reverse().map((r,i)=>`<div class="item"><b>${r.date}</b> ${r.weight?fmt(r.weight,1)+'kg':''} ${r.fat?'體脂'+r.fat+'%':''} ${r.waist?'腰圍'+r.waist+'cm':''} ${r.sleep?'睡眠'+r.sleep+'h':''}
 ${['front','side','back'].filter(k=>r[k]).map(k=>`<img class="photo" src="${r[k]}">`).join('')}
 <div class="stack"><button class="ghost" onclick="delBody('${r.date}')">刪除這筆</button></div></div>`).join('')||'<p class="muted">尚無紀錄</p>'}</div>
 </details>
 <details class="more"><summary>智慧分析</summary><div class="card">
 ${advice().map(a=>`<p>• ${a}</p>`).join('')}<p class="muted">調整建議需你確認後，才到設定頁更新每日目標。</p></div></details>`;
 drawTrendCharts()}
function addQuickWeight(){if(!planStarted())return toast('計畫 '+planStart()+' 才開始，現在不記錄');const v=parseFloat(($('#qw')||{}).value);if(!v||v<20||v>300)return toast('請先輸入體重');
 const date=todayStr(),old=S.body.find(r=>r.date===date)||{date};
 S.body=S.body.filter(r=>r.date!==date);old.weight=v;S.body.push(old);save();render();toast('體重已儲存')}
function dateX(s){return new Date(s+'T12:00:00').getTime()/864e5}
function drawTrendCharts(){const cutoff=Date.now()/864e5-trendRange,b=[...S.body].filter(r=>dateX(r.date)>=cutoff).sort((a,b)=>a.date.localeCompare(b.date));
 const target=[60,60.4,60.8,61.25,61.7,62.1,62.5,62.9,63.3,63.75,64.2,64.6,65],start=dateX(S.profile.startDate);
 drawLine($('#weightChart'),[
  {name:'年度目標',color:'#f08a24',data:target.map((y,i)=>({x:start+i*30.4,y})).filter(p=>p.x>=cutoff&&p.x<=Date.now()/864e5+1)},
  {name:'實際體重',color:'#3d8a65',data:b.map(r=>({x:dateX(r.date),y:r.weight}))},
  {name:'7日平均',color:'#3b82c4',data:b.map((r,i)=>{const s=b.slice(Math.max(0,i-6),i+1).filter(x=>x.weight);return{x:dateX(r.date),y:s.length?s.reduce((a,x)=>a+x.weight,0)/s.length:null}})}]);
 const dates=Object.keys(S.days).filter(d=>dateX(d)>=cutoff).sort();
 drawLine($('#nutriChart'),[
  {name:'熱量',color:'#f08a24',data:dates.map(d=>({x:dateX(d),y:dayTotals(d,'actual').kcal}))},
  {name:'蛋白質',color:'#3d8a65',data:dates.map(d=>({x:dateX(d),y:dayTotals(d,'actual').protein}))},
  {name:'膳食纖維',color:'#7a9a3d',data:dates.map(d=>({x:dateX(d),y:dayTotals(d,'actual').fiber}))}]);
 const last7=dates.slice(-7);if($('#weekAvg'))$('#weekAvg').textContent=last7.length?`近 ${last7.length} 天平均熱量 ${fmt(last7.reduce((s,d)=>s+dayTotals(d,'actual').kcal,0)/last7.length)} kcal・平均膳食纖維 ${fmt(last7.reduce((s,d)=>s+dayTotals(d,'actual').fiber,0)/last7.length,1)}g`:'尚無飲食紀錄';
 drawLine($('#bodyChart'),[{name:'體脂率',color:'#e3b505',data:b.map(r=>({x:dateX(r.date),y:r.fat}))},{name:'腰圍',color:'#3b82c4',data:b.map(r=>({x:dateX(r.date),y:r.waist}))}]);
 const weeks=[];for(let i=7;i>=0;i--){const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7)-i*7);let c=0;
  for(let j=0;j<7;j++){const d=new Date(mon);d.setDate(mon.getDate()+j);if((S.workouts[todayStr(d)]&&S.workouts[todayStr(d)].done))c++}
  weeks.push({label:(mon.getMonth()+1)+'/'+mon.getDate(),value:c,target:S.profile.perWeek})}
 drawBars($('#fitChart'),weeks);drawExGrowth()}
function drawExGrowth(){const id=$('#exSel')&&$('#exSel').value;if(!id)return;const data=Object.keys(S.workouts).sort().map(d=>{const sets=(S.workouts[d].ex&&S.workouts[d].ex[id]&&S.workouts[d].ex[id].sets)||[];const m=Math.max(0,...sets.map(s=>+s.w||0));return{x:dateX(d),y:m||null}});
 drawLine($('#exChart'),[{name:'最大重量',color:'#3d8a65',data}])}
async function fileData(id){const f=$('#bd_'+id).files[0];if(!f)return null;return new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)})}
async function addBody(){const v=k=>{const x=$('#bd_'+k).value;return x===''?null:+x};const rec={date:$('#bd_date').value||todayStr()};
 if(beforePlan(rec.date))return toast('計畫 '+planStart()+' 才開始，之前的日期不記錄');
 for(const k of['weight','fat','chest','shoulder','waist','arm','thigh','sleep'])rec[k]=v(k);
 for(const k of['front','side','back'])rec[k]=await fileData(k);
 S.body=S.body.filter(r=>r.date!==rec.date);S.body.push(rec);save();render();toast('身體紀錄已儲存')}
function delBody(date){if(confirm('刪除這筆紀錄？')){S.body=S.body.filter(r=>r.date!==date);save();render()}}
/* ---------- 設定 ---------- */
function renderSettings(){const p=S.profile,t=S.targets;
 const field=(obj,k,l,type='number')=>`<label>${l}</label><input type="${type}" inputmode="${type==='number'?'decimal':'text'}" step="any" value="${esc(obj[k]==null?'':obj[k])}" onchange="setField('${obj===p?'profile':'targets'}','${k}',this.value)">`;
 const selfield=(obj,k,l,opts)=>`<label>${l}</label><select onchange="setField('${obj===p?'profile':'targets'}','${k}',this.value)">${selOpts(opts,obj[k])}</select>`;
 const stepfield=(obj,k,l,step,mn,mx)=>`<label>${l}</label><div class="qty" style="grid-template-columns:52px 1fr 52px"><button type="button" class="icon soft" onclick="bumpField('${obj===p?'profile':'targets'}','${k}',${-step},${mn},${mx})">−</button><input type="number" inputmode="decimal" step="any" value="${esc(obj[k]==null?'':obj[k])}" onchange="setField('${obj===p?'profile':'targets'}','${k}',this.value)"><button type="button" class="icon soft" onclick="bumpField('${obj===p?'profile':'targets'}','${k}',${step},${mn},${mx})">＋</button></div>`;
 $('#app').innerHTML=`<h1>設定</h1>
 <div class="card"><details class="group"><summary>個人資料與目標</summary>
 ${field(p,'age','年齡')}${field(p,'height','身高 cm')}${field(p,'startWeight','初始體重 kg')}${field(p,'startFat','初始體脂率 %')}
 ${selfield(p,'goal','健身目標',['精實增肌','增肌','維持體態','減脂'])}${field(p,'goalWeightMin','理想體重下限 kg')}${field(p,'goalWeightMax','理想體重上限 kg')}
 ${field(p,'goalFatMin','理想體脂下限 %')}${field(p,'goalFatMax','理想體脂上限 %')}${selfield(p,'months','計畫週期（月）',[[3,'3 個月'],[6,'6 個月'],[9,'9 個月'],[12,'12 個月'],[18,'18 個月'],[24,'24 個月']])}
 ${selfield(p,'perWeek','每週健身次數',numOptsArr(1,7,1,' 次'))}${selfield(p,'minutes','每次健身時間',[30,45,60,75,90,120].map(v=>[v,v+' 分鐘']))}${selfield(p,'when','健身時間',['工作日午休','早上','中午','傍晚','晚上','假日'])}
 ${selfield(p,'focus','優先訓練部位',['肩膀、胸部、背部','胸部、背部','肩膀、手臂','背部、腿部','全身均衡'])}${field(p,'ideal','理想體態','text')}${field(p,'startDate','計畫開始日期','date')}
 <p class="muted">紀錄從開始日期才算，之前的飲食、健身、體重紀錄會清除。</p>
 <p class="muted">初始 BMI ${fmt(p.startWeight/Math.pow(p.height/100,2),2)}</p></div>
 </details></div>
 <div class="card"><details class="group"><summary>每日營養目標</summary><p class="muted">2,300 kcal 為初始試行目標，可手動調整。蛋白質建議依體重每公斤 1.6～2.2g（目前約 ${fmt(latestWeight()*1.6)}～${fmt(latestWeight()*2.2)}g）。</p>
 ${stepfield(t,'kcal','總熱量 kcal',50,1200,4000)}${stepfield(t,'protein','蛋白質 g',5,40,300)}${stepfield(t,'fiber','膳食纖維 g',1,0,80)}${stepfield(t,'carbs','碳水化合物 g',10,0,600)}${stepfield(t,'fat','脂肪 g',5,20,200)}
 ${selfield(t,'sleepMin','睡眠下限',numOptsArr(5,10,0.5,' 小時'))}${selfield(t,'sleepMax','睡眠上限',numOptsArr(6,12,0.5,' 小時'))}${selfield(t,'creatine','肌酸',['不補充','3g','5g','3～5g（選擇性）'])}
 <p class="muted">換算檢查：蛋白質×4＋碳水×4＋脂肪×9 = ${fmt(t.protein*4+t.carbs*4+t.fat*9)} kcal</p></div>
 </details></div>
 <div class="card"><details class="group"><summary>資料備份</summary><p class="muted">資料只存在這台裝置（IndexedDB），不上傳。換手機前請先匯出備份。</p>
 <div class="stack"><button onclick="exportJSON()">匯出 JSON 備份</button><button class="soft" onclick="$('#importFile').click()">匯入還原</button>
 <input id="importFile" type="file" accept=".json" hidden onchange="importJSON(this)">
 <button class="soft" onclick="exportCSV('diet')">CSV 飲食</button><button class="soft" onclick="exportCSV('body')">CSV 體重</button><button class="soft" onclick="exportCSV('fit')">CSV 健身</button></div></div>
 </details></div>
 <div class="card"><details class="group"><summary>清除資料</summary><button class="bigbtn danger" onclick="clearAll()">清除所有資料</button></details></div>`}
function setField(obj,k,v){if(obj==='profile'&&k==='startDate'){if(!v)return;S.profile.startDate=v;const n=purgeBeforePlan();save();render();toast(n?'開始日期已改，之前的 '+n+' 筆紀錄已清除':'開始日期已儲存');return}
 const numKeys=['age','height','startWeight','startFat','goalWeightMin','goalWeightMax','goalFatMin','goalFatMax','months','perWeek','minutes','kcal','protein','fiber','carbs','fat','sleepMin','sleepMax'];S[obj][k]=numKeys.indexOf(k)>=0&&v!==''?+v:v;save();toast('已儲存')}
function download(name,content,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function exportJSON(){download('leanfit-backup-'+todayStr()+'.json',JSON.stringify(S,null,2))}
async function importJSON(input){const f=input.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!data.profile||!data.days)throw 0;S=normalizeState(data);await idb.set('state',S);render();toast('備份已還原')}catch(e){alert('備份檔格式不正確')}}
function csvCell(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'}
function exportCSV(kind){let rows=[];
 if(kind==='diet'){rows=[['日期','餐次','熱量 kcal','蛋白質 g','膳食纖維 g','碳水 g','脂肪 g']];
  for(const d in S.days){for(const m of S.days[d].meals){const est=mealEst(m);if(est)rows.push([d,m.name,est.kcal,est.protein,est.fiber,est.carbs,est.fat])}for(const m of (S.days[d].snacks||[])){const est=mealEst(m);if(est)rows.push([d,m.name||'小吃／飲料／點心',est.kcal,est.protein,est.fiber,est.carbs,est.fat])}}}
 else if(kind==='body'){rows=[['日期','體重','體脂率','胸圍','肩圍','腰圍','手臂圍','大腿圍','睡眠'],...S.body.map(r=>[r.date,r.weight,r.fat,r.chest,r.shoulder,r.waist,r.arm,r.thigh,r.sleep])]}
 else{rows=[['日期','健身類型','動作','組','重量','次數','RIR','完成']];
  for(const d in S.workouts)for(const e of (WORKOUTS[S.workouts[d].key]?WORKOUTS[S.workouts[d].key].ex:[]))((S.workouts[d].ex&&S.workouts[d].ex[e.id]&&S.workouts[d].ex[e.id].sets)||[]).forEach((s,i)=>rows.push([d,actualType(d)||'',displayEx(e).zh,i+1,s.w,s.reps,s.rir,s.done?'是':'否']))}
 download('leanfit-'+kind+'-'+todayStr()+'.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')}
async function clearAll(){if(!confirm('確定清除所有資料？此動作無法復原。'))return;if(!confirm('再次確認：真的要全部清除？'))return;
 await idb.clear();localStorage.removeItem('leanfit-theme');S=defaultState();await idb.set('state',S);tab='today';render();toast('資料已清除')}
function normalizeState(raw){const d=defaultState();if(!raw||typeof raw!=='object')return d;
 const out=Object.assign({},d,raw);
 out.profile=Object.assign({},d.profile,raw.profile||{});
 out.targets=Object.assign({},d.targets,raw.targets||{});
 out.foods=Array.isArray(raw.foods)&&raw.foods.length?raw.foods:d.foods;
 out.days=(raw.days&&typeof raw.days==='object')?raw.days:{};
 out.workouts=(raw.workouts&&typeof raw.workouts==='object')?raw.workouts:{};
 out.body=Array.isArray(raw.body)?raw.body:d.body;
 out.equipment=(raw.equipment&&typeof raw.equipment==='object')?raw.equipment:{};
 out.exerciseAlt=(raw.exerciseAlt&&typeof raw.exerciseAlt==='object')?raw.exerciseAlt:{};
 out.personalMenu=Array.isArray(raw.personalMenu)?raw.personalMenu:null;
 out.beginner=raw.beginner==null?true:!!raw.beginner;
 out.theme='system';
 out.onboarded=!!raw.onboarded;
 /* v6 遷移：紀錄從 2027-01-01 開始，清除之前自動產生的紀錄 */
 if(!raw.planStartV6){out.profile.startDate='2027-01-01';out.planStartV6=true}
 if(!out.profile.startDate)out.profile.startDate='2027-01-01';
 delete out.trainDays;
 for(const dt in out.workouts){const w=out.workouts[dt];if(w&&!w.type&&hasWorkoutInput(w)&&WORKOUTS[w.key])w.type=w.key}
 const keep=S;S=out;purgeBeforePlan();pruneEmptyRecords();S=keep;
 return out}
/* ---------- 啟動 ---------- */
(async()=>{try{await Promise.race([idb.open(),new Promise((_,rej)=>setTimeout(rej,2500))]);S=normalizeState(await Promise.race([idb.get('state'),new Promise(res=>setTimeout(()=>res(null),2500))])||JSON.parse(localStorage.getItem('leanfit-state')||'null'))}catch(e){try{S=normalizeState(JSON.parse(localStorage.getItem('leanfit-state')||'null'))}catch(_){S=defaultState()}}
 S.theme='system';render();window.__leanfitReady=true;
 /* SW 註冊與強制更新由 index.html 內嵌 updater 處理 */})();
