'use strict';
let S=null,tab='home',dietDate=todayStr(),trendRange=30,supp={sweetpotato:0,purplerice:0,toast:0};
let saveTimer=null;
async function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem('leanfit-state',JSON.stringify(S))}catch(e){} if(idb.db)idb.set('state',S)},120)}
function foodById(id){return S.foods.find(f=>f.id===id)}
function snapshot(food,qty){return{id:uid(),foodId:food.id,name:food.name,unit:food.unit,base:food.base,planned:qty,actual:qty,eaten:false,
 n:{kcal:food.kcal,protein:food.protein,carbs:food.carbs,fat:food.fat}}}
function makeMeals(template){return template.map(m=>({id:uid(),name:m.name,time:m.time,items:m.items.map(([id,q])=>snapshot(foodById(id)||DEFAULT_FOODS.find(f=>f.id===id),q))}))}
function dayData(date){if(!S.days[date]){S.days[date]={meals:makeMeals(S.personalMenu||DEFAULT_MEALS)};save()}return S.days[date]}
function itemNutri(it,qty){const r=qty/it.base,o={};for(const k of['kcal','protein','carbs','fat'])o[k]=it.n[k]==null?null:it.n[k]*r;return o}
function sumNutri(list){const o={kcal:0,protein:0,carbs:0,fat:0,unknown:{}};for(const n of list)for(const k of['kcal','protein','carbs','fat']){if(n[k]==null)o.unknown[k]=true;else o[k]+=n[k]}return o}
function dayTotals(date,mode){const d=dayData(date),list=[];for(const m of d.meals)for(const it of m.items){if(mode==='actual'&&!it.eaten)continue;list.push(itemNutri(it,mode==='actual'?it.actual:it.planned))}return sumNutri(list)}
function nutriText(n){return `${fmt(n.kcal)} kcal${n.unknown.kcal?'＋待確認':''}｜蛋白 ${fmt(n.protein,1)}g｜碳水 ${fmt(n.carbs,1)}g${n.unknown.carbs?'＋待確認':''}｜脂肪 ${fmt(n.fat,1)}g${n.unknown.fat?'＋待確認':''}`}
function workoutKeyForDate(date){const dow=new Date(date+'T12:00:00').getDay();return S.trainDays[dow]||null}
function latestWeight(){const b=[...S.body].filter(x=>x.weight).sort((a,b)=>a.date.localeCompare(b.date));return b.length?b[b.length-1].weight:S.profile.startWeight}
function weekWorkouts(){const now=new Date(),day=(now.getDay()+6)%7,mon=new Date(now);mon.setDate(now.getDate()-day);let c=0;for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);const w=S.workouts[todayStr(d)];if(w&&w.done)c++}return c}
function applyTheme(){document.documentElement.dataset.theme=S.theme==='system'?'':S.theme;if(S.theme==='system')delete document.documentElement.dataset.theme}
const TABS=[['home','⌂','首頁'],['diet','🍠','飲食'],['fit','🏋','健身'],['trend','📈','趨勢'],['settings','⚙','設定']];
function render(){applyTheme();$('#tabs').innerHTML=TABS.map(([k,i,n])=>`<button class="${tab===k?'on':''}" onclick="go('${k}')"><span>${i}</span>${n}</button>`).join('');
 ({home:renderHome,diet:renderDiet,fit:renderFit,trend:renderTrend,settings:renderSettings})[tab]();window.scrollTo(0,0)}
function go(k){tab=k;render()}
function bar(label,val,target,color,unit){const p=Math.min(100,target?val/target*100:0);return`<div style="margin:12px 0"><div class="row between"><b>${label}</b><span>${fmt(val,1)} / ${fmt(target,1)} ${unit}</span></div><div class="bar"><i style="width:${p}%;background:${color}"></i></div></div>`}
function renderHome(){const date=todayStr(),d=new Date(),wk=workoutKeyForDate(date),act=dayTotals(date,'actual'),plan=dayTotals(date,'planned'),t=S.targets;
 const pct=Math.min(100,t.kcal?act.kcal/t.kcal*100:0),C=2*Math.PI*88,w=latestWeight(),goal=(S.profile.goalWeightMin+S.profile.goalWeightMax)/2;
 const meals=dayData(date).meals,doneMeals=meals.filter(m=>m.items.length&&m.items.every(i=>i.eaten)).length;
 $('#app').innerHTML=`<div class="muted">${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}</div>
 <h1>LeanFit</h1><span class="pill">${wk?'🏋 今日健身日・'+WORKOUTS[wk].name:'🌿 今日休息日'}</span>
 <div class="card"><h2>今日熱量</h2><div class="ringwrap"><svg width="210" height="210"><circle cx="105" cy="105" r="88" fill="none" stroke="var(--line)" stroke-width="16"/><circle cx="105" cy="105" r="88" fill="none" stroke="var(--orange)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-pct/100)}"/></svg>
 <div class="ringcenter"><div class="big">${fmt(act.kcal)}</div><div class="muted">已攝取 kcal${act.unknown.kcal?'（另有待確認）':''}</div><b>還差 ${fmt(Math.max(0,t.kcal-act.kcal))} kcal</b></div></div>
 ${bar('蛋白質',act.protein,t.protein,'var(--green2)','g')}${bar('碳水化合物',act.carbs,t.carbs,'var(--blue)','g')}${bar('脂肪',act.fat,t.fat,'var(--yellow)','g')}
 <p class="muted">今日預計攝取：${nutriText(plan)}<br>飲食完成：${doneMeals}/${meals.length} 餐</p>
 <button onclick="go('diet')">＋ 快速新增／記錄飲食</button></div>
 <div class="grid2"><div class="card"><div class="muted">最新體重</div><div class="big">${fmt(w,1)} kg</div><div class="muted">距離目標 ${fmt(Math.max(0,goal-w),1)} kg（目標 ${S.profile.goalWeightMin}～${S.profile.goalWeightMax}kg）</div></div>
 <div class="card"><div class="muted">本週健身</div><div class="big">${weekWorkouts()} / ${S.profile.perWeek} 次</div><div class="muted">${wk?WORKOUTS[wk].name:'今天好好休息、吃夠蛋白質'}</div></div></div>
 ${wk?`<div class="card"><h2>今日健身菜單</h2>${WORKOUTS[wk].ex.map(e=>`<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>${esc(displayEx(e).zh)}</span><span class="muted">${setsFor(e)} 組 × ${e.reps}</span></div>`).join('')}<br><button onclick="go('fit')">開始記錄訓練</button></div>`:''}
 <div class="card"><h2>智慧提醒</h2>${advice().map(a=>`<p>• ${a}</p>`).join('')}</div>`}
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
/* ---------- 飲食 ---------- */
function renderDiet(){const d=dayData(dietDate),act=dayTotals(dietDate,'actual'),plan=dayTotals(dietDate,'planned');
 $('#app').innerHTML=`<h1>飲食</h1><div class="row"><button class="ghost" onclick="shiftDate(-1)">‹</button><input type="date" value="${dietDate}" onchange="dietDate=this.value;render()"><button class="ghost" onclick="shiftDate(1)">›</button></div>
 <div class="card"><b>實際已吃：</b>${nutriText(act)}<br><span class="muted">預定菜單：${nutriText(plan)}</span></div>
 <div class="row wrap"><button class="soft" onclick="copyYesterday()">複製昨日菜單</button><button class="soft" onclick="applyPreset()">套用預設菜單</button><button class="soft" onclick="savePersonal()">儲存為個人菜單</button><button class="soft" onclick="restorePreset()">還原預設菜單</button><button class="soft" onclick="addMeal()">＋自訂餐次</button></div>
 ${d.meals.map((m,mi)=>mealCard(m,mi)).join('')}
 ${supplementCard(act)}
 <div class="card"><h2>食材資料庫</h2><input id="foodSearch" placeholder="搜尋食材" oninput="renderFoods(this.value)"><div id="foodList"></div><br><button onclick="editFood()">＋ 新增食材</button></div>`;
 renderFoods('')}
function shiftDate(n){const d=new Date(dietDate+'T12:00:00');d.setDate(d.getDate()+n);dietDate=todayStr(d);render()}
function mealCard(m,mi){const n=sumNutri(m.items.map(i=>itemNutri(i,i.planned))),done=m.items.length&&m.items.every(i=>i.eaten);
 return`<div class="card"><details ${mi<2?'open':''}><summary><span class="row between"><span>${esc(m.name)} <span class="muted">${esc(m.time)}</span></span><span class="${done?'ok':'muted'}">${done?'✓ 已完成':'未完成'}</span></span></summary>
 <p class="muted">${nutriText(n)}</p>
 ${m.items.map((it,ii)=>itemRow(mi,ii,it)).join('')||'<p class="muted">尚無食材</p>'}
 <div class="row wrap" style="margin-top:10px"><button class="soft" onclick="addItem(${mi})">＋ 新增食材</button><button class="soft" onclick="mealDone(${mi})">整餐標記完成</button><button class="ghost" onclick="delMeal(${mi})">刪除餐次</button></div>
 </details></div>`}
function itemRow(mi,ii,it){const n=itemNutri(it,it.actual),step=it.unit==='g'||it.unit==='ml'?10:1,max=it.unit==='g'?800:it.unit==='ml'?1000:12;
 return`<div class="item"><div class="row between"><b>${esc(it.name)}</b><label style="margin:0"><input type="checkbox" style="width:auto" ${it.eaten?'checked':''} onchange="toggleEaten(${mi},${ii},this.checked)"> 已食用</label></div>
 <div class="muted">預定 ${fmt(it.planned,1)}${it.unit}｜實際 ${fmt(it.actual,1)}${it.unit}｜${nutriText(n)}</div>
 <div class="qty"><button class="icon soft" onclick="qty(${mi},${ii},${-step})">−</button><input type="number" step="any" value="${it.actual}" onchange="setQty(${mi},${ii},this.value)"><button class="icon soft" onclick="qty(${mi},${ii},${step})">＋</button>
 <input type="range" min="0" max="${max}" step="${step}" value="${it.actual}" oninput="setQty(${mi},${ii},this.value,true)"></div>
 <div class="row wrap"><button class="ghost" onclick="replaceItem(${mi},${ii})">替換食材</button><button class="ghost" onclick="delItem(${mi},${ii})">刪除</button></div></div>`}
function qty(mi,ii,d){const it=dayData(dietDate).meals[mi].items[ii];it.actual=Math.max(0,+(it.actual+d).toFixed(2));it.planned=it.actual;save();render()}
function setQty(mi,ii,v,soft){const it=dayData(dietDate).meals[mi].items[ii];it.actual=Math.max(0,+v||0);it.planned=it.actual;save();if(!soft)render();else{clearTimeout(window._rq);window._rq=setTimeout(render,350)}}
function toggleEaten(mi,ii,v){dayData(dietDate).meals[mi].items[ii].eaten=v;save();render()}
function mealDone(mi){dayData(dietDate).meals[mi].items.forEach(i=>i.eaten=true);save();render();toast('整餐已標記完成')}
function delItem(mi,ii){dayData(dietDate).meals[mi].items.splice(ii,1);save();render()}
function delMeal(mi){if(confirm('刪除這個餐次？')){dayData(dietDate).meals.splice(mi,1);save();render()}}
function addMeal(){const name=prompt('餐次名稱');if(!name)return;const time=prompt('時間（例如 15:00）','15:00')||'';dayData(dietDate).meals.push({id:uid(),name,time,items:[]});save();render()}
function foodOptions(sel){return S.foods.map(f=>`<option value="${f.id}" ${f.id===sel?'selected':''}>${f.fav?'★ ':''}${esc(f.name)}（${f.base}${f.unit}）</option>`).join('')}
function addItem(mi){openDlg(`<h2>新增食材</h2><label>食材</label><select id="af">${foodOptions()}</select><label>份量</label><input id="aq" type="number" value="100"><br><div class="row"><button onclick="confirmAddItem(${mi})">加入</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function confirmAddItem(mi){const f=foodById($('#af').value);dayData(dietDate).meals[mi].items.push(snapshot(f,+$('#aq').value||0));save();closeDlg();render()}
function replaceItem(mi,ii){openDlg(`<h2>替換食材</h2><label>換成</label><select id="af">${foodOptions()}</select><label>份量</label><input id="aq" type="number" value="100"><br><div class="row"><button onclick="confirmReplace(${mi},${ii})">替換</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function confirmReplace(mi,ii){const f=foodById($('#af').value),old=dayData(dietDate).meals[mi].items[ii],n=snapshot(f,+$('#aq').value||0);n.eaten=old.eaten;dayData(dietDate).meals[mi].items[ii]=n;save();closeDlg();render()}
function copyYesterday(){const d=new Date(dietDate+'T12:00:00');d.setDate(d.getDate()-1),y=todayStr(d);if(!S.days[y])return toast('昨日沒有紀錄');
 S.days[dietDate]=JSON.parse(JSON.stringify(S.days[y]));S.days[dietDate].meals.forEach(m=>m.items.forEach(i=>i.eaten=false));save();render();toast('已複製昨日菜單')}
function applyPreset(){S.days[dietDate]={meals:makeMeals(S.personalMenu||DEFAULT_MEALS)};save();render()}
function restorePreset(){S.personalMenu=null;S.days[dietDate]={meals:makeMeals(DEFAULT_MEALS)};save();render();toast('已還原預設菜單')}
function savePersonal(){S.personalMenu=dayData(dietDate).meals.map(m=>({name:m.name,time:m.time,items:m.items.map(i=>[i.foodId,i.planned])}));save();toast('已儲存為個人菜單')}
function supplementCard(act){const remain=S.targets.kcal-act.kcal;
 if(remain<=0)return`<div class="card"><h2>今日還差多少熱量</h2><p class="ok">熱量已達標，不需要額外補充。</p></div>`;
 const extra=sumNutri(Object.entries(supp).map(([id,q])=>{const f=foodById(id);return itemNutri(snapshot(f,q),q)}));
 const slider=(id,name,max,step,unit)=>`<label>${name}：<b>${supp[id]}${unit}</b></label><input type="range" min="0" max="${max}" step="${step}" value="${supp[id]}" oninput="supp.${id}=+this.value;render()">`;
 return`<div class="card"><h2>今日還差 ${fmt(remain)} kcal</h2><p class="muted">優先順序：紫地瓜 → 紫米飯 → 全麥吐司${act.protein>=S.targets.protein?'。蛋白質已達標，優先補碳水。':''}</p>
 ${slider('sweetpotato','紫地瓜',500,50,'g')}${slider('purplerice','紫米飯',400,50,'g')}${slider('toast','全麥吐司',6,1,'片')}
 <p>額外增加：${nutriText(extra)}<br>補充後預計全天：<b>${fmt(act.kcal+extra.kcal)} kcal</b>，距離目標還差 <b>${fmt(Math.max(0,remain-extra.kcal))} kcal</b></p>
 <label>加入哪一餐</label><select id="suppMeal">${dayData(dietDate).meals.map((m,i)=>`<option value="${i}">${esc(m.name)}</option>`).join('')}</select><br>
 <button onclick="addSupp()">加入今日菜單</button></div>`}
function addSupp(){const mi=+$('#suppMeal').value;for(const[id,q]of Object.entries(supp))if(q>0){const it=snapshot(foodById(id),q);dayData(dietDate).meals[mi].items.push(it);supp[id]=0}save();render();toast('已加入菜單，記得標記已食用')}
function renderFoods(q){const el=$('#foodList');if(!el)return;el.innerHTML=S.foods.filter(f=>f.name.includes(q)).map(f=>`<div class="item"><div class="row between"><b>${f.fav?'★ ':''}${esc(f.name)}</b><span class="muted">${f.state||''} ${f.base}${f.unit}${f.brand?'｜'+esc(f.brand):''}</span></div>
 <div class="muted">${f.kcal==null?'熱量待確認':fmt(f.kcal)+' kcal'}｜蛋白 ${fmt(f.protein,1)}g｜碳水 ${f.carbs==null?'待確認':fmt(f.carbs,1)+'g'}｜脂肪 ${f.fat==null?'待確認':fmt(f.fat,1)+'g'}${f.note?'<br>'+esc(f.note):''}</div>
 <div class="row wrap"><button class="ghost" onclick="toggleFav('${f.id}')">${f.fav?'取消收藏':'收藏'}</button><button class="ghost" onclick="editFood('${f.id}')">編輯</button><button class="ghost" onclick="delFood('${f.id}')">刪除</button></div></div>`).join('')||'<p class="muted">找不到食材</p>'}
function toggleFav(id){const f=foodById(id);f.fav=!f.fav;save();render()}
function delFood(id){if(confirm('刪除食材？過去紀錄不會受影響。')){S.foods=S.foods.filter(f=>f.id!==id);save();render()}}
function editFood(id){const f=id?foodById(id):{name:'',unit:'g',base:100,state:'熟重',kcal:'',protein:'',carbs:'',fat:'',brand:'',note:''};
 openDlg(`<h2>${id?'編輯':'新增'}食材</h2><p class="muted">未知營養請留空，會顯示「待確認」，不會當作 0。更新食材不會修改過去紀錄。</p>
 ${[['name','名稱','text'],['brand','品牌','text'],['unit','計算單位（g/片/顆/瓢）','text'],['base','基準份量','number'],['state','生重/熟重','text'],['kcal','熱量 kcal','number'],['protein','蛋白質 g','number'],['carbs','碳水 g','number'],['fat','脂肪 g','number'],['note','營養標示/備註','text']].map(([k,l,t])=>`<label>${l}</label><input id="ef_${k}" type="${t}" step="any" value="${esc(f[k]??'')}">`).join('')}
 <br><div class="row"><button onclick="saveFood('${id||''}')">儲存</button><button class="ghost" onclick="closeDlg()">取消</button></div>`)}
function saveFood(id){const v=k=>$('#ef_'+k).value.trim(),num=k=>v(k)===''?null:+v(k);
 const f={id:id||uid(),name:v('name')||'未命名食材',brand:v('brand'),unit:v('unit')||'g',base:+v('base')||100,state:v('state'),kcal:num('kcal'),protein:num('protein'),carbs:num('carbs'),fat:num('fat'),note:v('note'),fav:id?foodById(id).fav:false};
 if(id)S.foods[S.foods.findIndex(x=>x.id===id)]=f;else S.foods.push(f);save();closeDlg();render();toast('食材已儲存')}
function openDlg(html){const d=$('#dlg');d.innerHTML=html;if(!d.open)d.showModal()}
function closeDlg(){$('#dlg').close()}
/* ---------- 健身 ---------- */
let fitDate=todayStr(),restTimer=null,restLeft=0;
function setsFor(e){return S.beginner?2:e.sets}
function displayEx(e){const alt=S.exerciseAlt[e.id];return alt?{...e,zh:alt,en:e.en+'（替代）',alt:e.zh}:e}
function workoutData(date){const key=workoutKeyForDate(date)||'A';
 if(!S.workouts[date]||S.workouts[date].key!==key){const prev=S.workouts[date];
  S.workouts[date]={key,done:prev?.done||false,ex:{}};
  for(const e of WORKOUTS[key].ex)S.workouts[date].ex[e.id]={sets:Array.from({length:setsFor(e)},()=>({w:'',reps:'',rir:'',done:false,lw:'',lr:'',rw:'',rr:''})),note:'',formOk:false}}
 return S.workouts[date]}
function lastRecord(exId,before){const dates=Object.keys(S.workouts).filter(d=>d<before&&S.workouts[d].ex?.[exId]).sort().reverse();
 for(const d of dates){const sets=S.workouts[d].ex[exId].sets.filter(s=>s.w||s.reps);if(sets.length)return{date:d,sets}}return null}
function personalBest(exId){let best=0;for(const d in S.workouts){const ex=S.workouts[d].ex?.[exId];if(ex)for(const s of ex.sets)best=Math.max(best,+s.w||0)}return best}
function renderFit(){const key=workoutKeyForDate(fitDate),wd=workoutData(fitDate),plan=WORKOUTS[wd.key];
 $('#app').innerHTML=`<h1>健身</h1><div class="row"><button class="ghost" onclick="shiftFit(-1)">‹</button><input type="date" value="${fitDate}" onchange="fitDate=this.value;render()"><button class="ghost" onclick="shiftFit(1)">›</button></div>
 <div class="card"><h2>${plan.name}</h2><p class="muted">${key?'今日預定訓練':'休息日（仍可記錄）'}｜只使用器械／滑輪｜約 ${S.profile.minutes} 分鐘｜${S.beginner?'初學者模式（每動作2組）':'完整訓練模式'}</p>
 <label><input type="checkbox" style="width:auto" ${S.beginner?'checked':''} onchange="toggleBeginner(this.checked)"> 初學者模式（前兩週每動作 2 組）</label>
 <label><input type="checkbox" style="width:auto" ${wd.done?'checked':''} onchange="S.workouts[fitDate].done=this.checked;save();render()"> 完成今日訓練</label></div>
 <div class="card"><h2>組間休息計時器</h2><div class="timer" id="timerText">${Math.floor(restLeft/60)}:${String(restLeft%60).padStart(2,'0')}</div>
 <div class="row wrap" style="justify-content:center">${[60,90,120,180].map(s=>`<button class="soft" onclick="startRest(${s})">${s}秒</button>`).join('')}<button class="ghost" onclick="stopRest()">停止</button></div></div>
 ${plan.ex.map(e=>exerciseCard(e,wd)).join('')}
 <div class="card"><h2>每週肌群訓練量</h2><p class="muted">預設完整菜單主要肌群組數（不含間接刺激），依本週實際完成組數更新。</p><canvas class="chart" id="muscleChart"></canvas></div>`;
 drawMuscle()}
function shiftFit(n){const d=new Date(fitDate+'T12:00:00');d.setDate(d.getDate()+n);fitDate=todayStr(d);render()}
function toggleBeginner(v){S.beginner=v;delete S.workouts[fitDate];save();render()}
function exerciseCard(e,wd){const de=displayEx(e),rec=wd.ex[e.id],last=lastRecord(e.id,fitDate),eq=S.equipment[de.zh]||{};
 const maxReps=parseInt((e.reps.match(/(\d+)\s*$/)||[])[1]||0),allTop=rec.sets.every(s=>s.done&&+s.reps>=maxReps);
 return`<div class="card"><details><summary><span class="row between"><span>${esc(de.zh)}<br><span class="muted small">${esc(de.en)}</span></span><span class="pill">${setsFor(e)}組 × ${e.reps}</span></span></summary>
 <div style="font-size:54px;text-align:center;padding:8px">🏋️</div>
 <p><b>主要肌群：</b>${e.muscle}${e.sub?`｜<b>次要：</b>${e.sub}`:''}<br><b>器材類型：</b>${e.type}｜<b>建議休息：</b>${e.rest} 秒</p>
 <p>${e.desc}</p><p class="muted">注意事項：${e.tips}</p>
 <p class="muted">替代器材：${esc(de.alt)} <button class="ghost" onclick="swapAlt('${e.id}')">器材被占用，快速替換</button></p>
 <p class="muted">上次紀錄：${last?last.date+'｜'+last.sets.map(s=>`${s.w||'-'}×${s.reps||'-'}`).join('、'):'尚無'}｜個人最佳：${personalBest(e.id)||'尚無'}（不同器材重量不直接比較）</p>
 ${allTop?`<label class="warn"><input type="checkbox" style="width:auto" ${rec.formOk?'checked':''} onchange="setFormOk('${e.id}',this.checked)"> 姿勢正確且仍有適當餘力</label>${rec.formOk?'<p class="ok">所有組數達次數上限，下次可以考慮增加重量（不會自動修改）。</p>':''}`:''}
 <div class="setrow muted"><span>組</span><span>重量</span><span>次數</span><span>RIR</span><span>完成</span></div>
 ${rec.sets.map((s,i)=>`<div class="setrow"><b>${i+1}</b><input type="number" step="any" placeholder="kg/lb" value="${s.w}" onchange="setSet('${e.id}',${i},'w',this.value)"><input type="number" value="${s.reps}" onchange="setSet('${e.id}',${i},'reps',this.value)"><input type="number" value="${s.rir}" onchange="setSet('${e.id}',${i},'rir',this.value)"><input type="checkbox" ${s.done?'checked':''} onchange="setSet('${e.id}',${i},'done',this.checked)"></div>
 <details><summary class="muted small">單側左右記錄</summary><div class="grid2"><div><label>左重量</label><input type="number" step="any" value="${s.lw}" onchange="setSet('${e.id}',${i},'lw',this.value)"><label>左次數</label><input type="number" value="${s.lr}" onchange="setSet('${e.id}',${i},'lr',this.value)"></div><div><label>右重量</label><input type="number" step="any" value="${s.rw}" onchange="setSet('${e.id}',${i},'rw',this.value)"><label>右次數</label><input type="number" value="${s.rr}" onchange="setSet('${e.id}',${i},'rr',this.value)"></div></div></details>`).join('')}
 <div class="row wrap"><button class="soft" onclick="addSet('${e.id}')">＋加一組</button><button class="soft" onclick="startRest(${e.rest})">休息 ${e.rest} 秒</button></div>
 <label>備註</label><input value="${esc(rec.note)}" onchange="S.workouts[fitDate].ex['${e.id}'].note=this.value;save()">
 <details><summary>器材個人設定 ${eq.gym?'（'+esc(eq.gym)+'）':''}</summary>
 ${[['gym','健身房名稱'],['brand','器材品牌'],['no','器材編號'],['seat','座椅高度'],['back','靠背位置'],['grip','握把位置'],['pulley','滑輪高度'],['pin','插銷重量'],['plate','槓片重量'],['unit','重量單位 kg/lb'],['plateMode','槓片單側/雙側合計'],['sideMode','單側/雙側訓練模式'],['note','個人備註']].map(([k,l])=>`<label>${l}</label><input value="${esc(eq[k]||'')}" onchange="setEquip('${esc(de.zh)}','${k}',this.value)">`).join('')}
 </details></details></div>`}
function swapAlt(id){const e=Object.values(WORKOUTS).flatMap(w=>w.ex).find(x=>x.id===id);
 if(S.exerciseAlt[id])delete S.exerciseAlt[id];else S.exerciseAlt[id]=e.alt;save();render();toast('已替換器材，組數次數保留，重量獨立記錄')}
function setEquip(name,k,v){S.equipment[name]=S.equipment[name]||{};S.equipment[name][k]=v;save()}
function setSet(id,i,k,v){S.workouts[fitDate].ex[id].sets[i][k]=v;save();if(k==='done'||k==='reps')render()}
function setFormOk(id,v){S.workouts[fitDate].ex[id].formOk=v;save();render()}
function addSet(id){S.workouts[fitDate].ex[id].sets.push({w:'',reps:'',rir:'',done:false,lw:'',lr:'',rw:'',rr:''});save();render()}
function startRest(sec){stopRest();restLeft=sec;const tick=()=>{const el=$('#timerText');if(el)el.textContent=`${Math.floor(restLeft/60)}:${String(restLeft%60).padStart(2,'0')}`;
 if(restLeft<=0){stopRest();toast('休息結束，下一組！');if(navigator.vibrate)navigator.vibrate(200);return}restLeft--};tick();restTimer=setInterval(tick,1000)}
function stopRest(){if(restTimer)clearInterval(restTimer);restTimer=null}
function weeklyMuscleDone(){const out={};Object.keys(MUSCLE_WEEK).forEach(k=>out[k]=0);const now=new Date(),mon=new Date(now);mon.setDate(now.getDate()-((now.getDay()+6)%7));
 for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);const w=S.workouts[todayStr(d)];if(!w)continue;
  for(const e of WORKOUTS[w.key].ex){const done=w.ex[e.id]?.sets.filter(s=>s.done).length||0;
   const key=e.muscle.includes('背')?'背部':e.muscle.includes('胸')||e.muscle.includes('上胸')?'胸部':e.muscle.includes('肩')?'肩膀':e.muscle.includes('二頭')?'二頭肌':e.muscle.includes('三頭')?'三頭肌':e.muscle.includes('腹')?'腹部':'腿部及臀部';out[key]+=done}}return out}
function drawMuscle(){const c=$('#muscleChart');if(!c)return;const done=weeklyMuscleDone();
 drawBars(c,Object.keys(MUSCLE_WEEK).map(k=>({label:k,value:done[k],target:MUSCLE_WEEK[k]})))}
/* ---------- 圖表 ---------- */
function setupCanvas(c){const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;c.width=r.width*dpr;c.height=210*dpr;const x=c.getContext('2d');x.scale(dpr,dpr);return[x,r.width,210]}
function drawLine(c,series){if(!c)return;const[x,W,H]=setupCanvas(c),pad=34;const pts=series.flatMap(s=>s.data).filter(p=>p.y!=null);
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
 <div class="seg">${[7,30,90,365].map(r=>`<button class="${trendRange===r?'on':''}" onclick="trendRange=${r};render()">${r}天</button>`).join('')}</div>
 <div class="card"><h2>體重與年度目標曲線</h2><p class="muted">目標曲線不是實際體重預測。最新 BMI ${bmi?fmt(bmi,2):'—'}${lean?`｜去脂體重 ${fmt(lean,1)}kg（非純肌肉重量）`:''}</p><canvas class="chart" id="weightChart"></canvas></div>
 <div class="card"><h2>每日熱量 / 蛋白質</h2><canvas class="chart" id="nutriChart"></canvas><p class="muted" id="weekAvg"></p></div>
 <div class="card"><h2>體脂率 / 腰圍</h2><canvas class="chart" id="bodyChart"></canvas></div>
 <div class="card"><h2>每週健身完成率</h2><canvas class="chart" id="fitChart"></canvas></div>
 <div class="card"><h2>動作重量成長</h2><select id="exSel" onchange="drawExGrowth()">${Object.values(WORKOUTS).flatMap(w=>w.ex).map(e=>`<option value="${e.id}">${e.zh}</option>`).join('')}</select><canvas class="chart" id="exChart"></canvas></div>
 <div class="card"><h2>新增身體紀錄</h2>
 ${[['date','日期','date'],['weight','體重 kg','number'],['fat','體脂率 %','number'],['chest','胸圍 cm','number'],['shoulder','肩圍 cm','number'],['waist','腰圍 cm','number'],['arm','手臂圍 cm','number'],['thigh','大腿圍 cm','number'],['sleep','睡眠小時','number']].map(([k,l,t])=>`<label>${l}</label><input id="bd_${k}" type="${t}" step="any" value="${k==='date'?todayStr():''}">`).join('')}
 ${[['front','正面體態照片'],['side','側面體態照片'],['back','背面體態照片']].map(([k,l])=>`<label>${l}（只存手機）</label><input id="bd_${k}" type="file" accept="image/*">`).join('')}
 <br><button onclick="addBody()">儲存紀錄</button></div>
 <div class="card"><h2>身體紀錄</h2>${b.slice().reverse().map((r,i)=>`<div class="item"><b>${r.date}</b> ${r.weight?fmt(r.weight,1)+'kg':''} ${r.fat?'體脂'+r.fat+'%':''} ${r.waist?'腰圍'+r.waist+'cm':''} ${r.sleep?'睡眠'+r.sleep+'h':''}
 ${['front','side','back'].filter(k=>r[k]).map(k=>`<img class="photo" src="${r[k]}">`).join('')}
 <button class="ghost" onclick="delBody('${r.date}')">刪除</button></div>`).join('')||'<p class="muted">尚無紀錄</p>'}</div>
 <div class="card"><h2>智慧分析</h2>${advice().map(a=>`<p>• ${a}</p>`).join('')}<p class="muted">調整建議需你確認後，才到設定頁更新每日目標。</p></div>`;
 drawTrendCharts()}
function dateX(s){return new Date(s+'T12:00:00').getTime()/864e5}
function drawTrendCharts(){const cutoff=Date.now()/864e5-trendRange,b=[...S.body].filter(r=>dateX(r.date)>=cutoff).sort((a,b)=>a.date.localeCompare(b.date));
 const target=[60,60.4,60.8,61.25,61.7,62.1,62.5,62.9,63.3,63.75,64.2,64.6,65],start=dateX(S.profile.startDate);
 drawLine($('#weightChart'),[
  {name:'年度目標',color:'#f08a24',data:target.map((y,i)=>({x:start+i*30.4,y})).filter(p=>p.x>=cutoff)},
  {name:'實際體重',color:'#3d8a65',data:b.map(r=>({x:dateX(r.date),y:r.weight}))},
  {name:'7日平均',color:'#3b82c4',data:b.map((r,i)=>{const s=b.slice(Math.max(0,i-6),i+1).filter(x=>x.weight);return{x:dateX(r.date),y:s.length?s.reduce((a,x)=>a+x.weight,0)/s.length:null}})}]);
 const dates=Object.keys(S.days).filter(d=>dateX(d)>=cutoff).sort();
 drawLine($('#nutriChart'),[
  {name:'熱量',color:'#f08a24',data:dates.map(d=>({x:dateX(d),y:dayTotals(d,'actual').kcal}))},
  {name:'蛋白質',color:'#3d8a65',data:dates.map(d=>({x:dateX(d),y:dayTotals(d,'actual').protein}))}]);
 const last7=dates.slice(-7);$('#weekAvg').textContent=last7.length?`近 ${last7.length} 天平均熱量 ${fmt(last7.reduce((s,d)=>s+dayTotals(d,'actual').kcal,0)/last7.length)} kcal`:'尚無飲食紀錄';
 drawLine($('#bodyChart'),[{name:'體脂率',color:'#e3b505',data:b.map(r=>({x:dateX(r.date),y:r.fat}))},{name:'腰圍',color:'#3b82c4',data:b.map(r=>({x:dateX(r.date),y:r.waist}))}]);
 const weeks=[];for(let i=7;i>=0;i--){const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7)-i*7);let c=0;
  for(let j=0;j<7;j++){const d=new Date(mon);d.setDate(mon.getDate()+j);if(S.workouts[todayStr(d)]?.done)c++}
  weeks.push({label:(mon.getMonth()+1)+'/'+mon.getDate(),value:c,target:S.profile.perWeek})}
 drawBars($('#fitChart'),weeks);drawExGrowth()}
function drawExGrowth(){const id=$('#exSel')?.value;if(!id)return;const data=Object.keys(S.workouts).sort().map(d=>{const sets=S.workouts[d].ex?.[id]?.sets||[];const m=Math.max(0,...sets.map(s=>+s.w||0));return{x:dateX(d),y:m||null}});
 drawLine($('#exChart'),[{name:'最大重量',color:'#3d8a65',data}])}
async function fileData(id){const f=$('#bd_'+id).files[0];if(!f)return null;return new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.readAsDataURL(f)})}
async function addBody(){const v=k=>{const x=$('#bd_'+k).value;return x===''?null:+x};const rec={date:$('#bd_date').value||todayStr()};
 for(const k of['weight','fat','chest','shoulder','waist','arm','thigh','sleep'])rec[k]=v(k);
 for(const k of['front','side','back'])rec[k]=await fileData(k);
 S.body=S.body.filter(r=>r.date!==rec.date);S.body.push(rec);save();render();toast('身體紀錄已儲存')}
function delBody(date){if(confirm('刪除這筆紀錄？')){S.body=S.body.filter(r=>r.date!==date);save();render()}}
/* ---------- 設定 ---------- */
function renderSettings(){const p=S.profile,t=S.targets;
 const field=(obj,k,l,type='number')=>`<label>${l}</label><input type="${type}" step="any" value="${esc(obj[k])}" onchange="setField('${obj===p?'profile':'targets'}','${k}',this.value)">`;
 $('#app').innerHTML=`<h1>設定</h1>
 <div class="card"><h2>個人資料與目標</h2>
 ${field(p,'age','年齡')}${field(p,'height','身高 cm')}${field(p,'startWeight','初始體重 kg')}${field(p,'startFat','初始體脂率 %')}
 ${field(p,'goal','健身目標','text')}${field(p,'goalWeightMin','理想體重下限 kg')}${field(p,'goalWeightMax','理想體重上限 kg')}
 ${field(p,'goalFatMin','理想體脂下限 %')}${field(p,'goalFatMax','理想體脂上限 %')}${field(p,'months','計畫週期（月）')}
 ${field(p,'perWeek','每週健身次數')}${field(p,'minutes','每次健身時間（分鐘）')}${field(p,'when','健身時間','text')}
 ${field(p,'focus','優先訓練部位','text')}${field(p,'ideal','理想體態','text')}${field(p,'startDate','計畫開始日期','date')}
 <p class="muted">初始 BMI ${fmt(p.startWeight/Math.pow(p.height/100,2),2)}</p></div>
 <div class="card"><h2>每日營養目標</h2><p class="muted">2,300 kcal 為初始試行目標，可手動調整。蛋白質建議依體重每公斤 1.6～2.2g（目前約 ${fmt(latestWeight()*1.6)}～${fmt(latestWeight()*2.2)}g）。</p>
 ${field(t,'kcal','總熱量 kcal')}${field(t,'protein','蛋白質 g')}${field(t,'carbs','碳水化合物 g')}${field(t,'fat','脂肪 g')}
 ${field(t,'sleepMin','睡眠下限（小時）')}${field(t,'sleepMax','睡眠上限（小時）')}${field(t,'creatine','肌酸','text')}
 <p class="muted">換算檢查：蛋白質×4＋碳水×4＋脂肪×9 = ${fmt(t.protein*4+t.carbs*4+t.fat*9)} kcal</p></div>
 <div class="card"><h2>訓練日</h2>${[1,2,3,4,5,6,0].map(d=>`<label>星期${'日一二三四五六'[d]}</label><select onchange="setTrainDay(${d},this.value)"><option value="">休息</option>${['A','B','C'].map(k=>`<option value="${k}" ${S.trainDays[d]===k?'selected':''}>${WORKOUTS[k].name}</option>`).join('')}</select>`).join('')}</div>
 <div class="card"><h2>外觀</h2><select onchange="S.theme=this.value;localStorage.setItem('leanfit-theme',this.value);save();render()">
 ${[['system','跟隨系統'],['light','淺色'],['dark','深色']].map(([v,l])=>`<option value="${v}" ${S.theme===v?'selected':''}>${l}</option>`).join('')}</select></div>
 <div class="card"><h2>資料備份</h2><p class="muted">資料只存在這台裝置（IndexedDB），不上傳。換手機前請先匯出備份。</p>
 <div class="row wrap"><button onclick="exportJSON()">匯出 JSON 備份</button><button class="soft" onclick="$('#importFile').click()">匯入還原</button>
 <input id="importFile" type="file" accept=".json" hidden onchange="importJSON(this)">
 <button class="soft" onclick="exportCSV('diet')">CSV 飲食</button><button class="soft" onclick="exportCSV('body')">CSV 體重</button><button class="soft" onclick="exportCSV('fit')">CSV 健身</button></div></div>
 <div class="card"><h2>加入主畫面</h2><p>iPhone Safari：分享按鈕 →「加入主畫面」。<br>Android Chrome：選單 →「安裝應用程式」或「加入主畫面」。</p></div>
 <div class="card"><h2>清除資料</h2><button class="danger" onclick="clearAll()">清除所有資料</button></div>`}
function setField(obj,k,v){S[obj][k]=isNaN(+v)||v===''||typeof S[obj][k]==='string'?v:+v;save();toast('已儲存')}
function setTrainDay(d,v){if(v)S.trainDays[d]=v;else delete S.trainDays[d];save();render()}
function download(name,content,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function exportJSON(){download('leanfit-backup-'+todayStr()+'.json',JSON.stringify(S,null,2))}
async function importJSON(input){const f=input.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!data.profile||!data.days)throw 0;S=data;await idb.set('state',S);render();toast('備份已還原')}catch(e){alert('備份檔格式不正確')}}
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
function exportCSV(kind){let rows=[];
 if(kind==='diet'){rows=[['日期','餐次','食材','預定份量','實際份量','單位','已食用','熱量','蛋白質','碳水','脂肪']];
  for(const d in S.days)for(const m of S.days[d].meals)for(const it of m.items){const n=itemNutri(it,it.actual);rows.push([d,m.name,it.name,it.planned,it.actual,it.unit,it.eaten?'是':'否',n.kcal??'待確認',n.protein,n.carbs??'待確認',n.fat??'待確認'])}}
 else if(kind==='body'){rows=[['日期','體重','體脂率','胸圍','肩圍','腰圍','手臂圍','大腿圍','睡眠'],...S.body.map(r=>[r.date,r.weight,r.fat,r.chest,r.shoulder,r.waist,r.arm,r.thigh,r.sleep])]}
 else{rows=[['日期','訓練日','動作','組','重量','次數','RIR','完成']];
  for(const d in S.workouts)for(const e of WORKOUTS[S.workouts[d].key].ex)(S.workouts[d].ex[e.id]?.sets||[]).forEach((s,i)=>rows.push([d,S.workouts[d].key,displayEx(e).zh,i+1,s.w,s.reps,s.rir,s.done?'是':'否']))}
 download('leanfit-'+kind+'-'+todayStr()+'.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')}
async function clearAll(){if(!confirm('確定清除所有資料？此動作無法復原。'))return;if(!confirm('再次確認：真的要全部清除？'))return;
 await idb.clear();localStorage.removeItem('leanfit-theme');S=defaultState();await idb.set('state',S);tab='home';render();toast('資料已清除')}
/* ---------- 啟動 ---------- */
(async()=>{try{await Promise.race([idb.open(),new Promise((_,rej)=>setTimeout(rej,2500))]);S=await Promise.race([idb.get('state'),new Promise(res=>setTimeout(()=>res(null),2500))])||JSON.parse(localStorage.getItem('leanfit-state')||'null')||defaultState()}catch(e){S=JSON.parse(localStorage.getItem('leanfit-state')||'null')||defaultState()}
 S.theme=localStorage.getItem('leanfit-theme')||S.theme||'system';dayData(todayStr());render();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})();
