'use strict';
const $ = selector => document.querySelector(selector);
function el(tag, cls, text) {
 const node = document.createElement(tag);
 if (cls) node.className = cls;
 if (text !== undefined) node.textContent = text;
 return node;
}
function btn(label, action, cls) {
 const node = el('button', cls, label);
 node.type = 'button'; node.onclick = action;
 return node;
}
function link(label, url) {
 const node = el('a', '', label);
 node.href = url; node.target = '_blank'; node.rel = 'noopener';
 return node;
}
const key = 'cet4-past-papers.v1';
const dates = plans.map((_, i) => new Date(Date.UTC(2026,10,28+i)).toISOString().slice(0,10));
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
let selected = Math.max(0, dates.findLastIndex(date => date <= today));
let state = {days:{}, sheets:{}};
const current = () => state.days[dates[selected]];
const paper = () => papers.find(p => p.id === current().paper);
const letters = (p,n) => n < 26 || n > 45 ? 'ABCD' : n < 36 ? 'ABCDEFGHIJKLMNO' : p.matching;
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
function validate(x) {
 if (!plain(x) || !plain(x.days) || !plain(x.sheets)) throw Error();
 for (const [date,d] of Object.entries(x.days)) {
  if (!dates.includes(date) || !plain(d) || !papers.some(p=>p.id===d.paper) || !Array.isArray(d.done) || d.done.length!==7 || d.done.some(b=>typeof b!=='boolean') || typeof d.note!=='string') throw Error();
 }
 for (const [id,s] of Object.entries(x.sheets)) {
  const p=papers.find(p=>p.id===id);
  if(!p || !plain(s) || !plain(s.picks) || !plain(s.text) || Object.values(s.text).some(v=>typeof v!=='string')) throw Error();
  for(const [n,v] of Object.entries(s.picks)) if(!/^(?:[1-9]|[1-4][0-9]|5[0-5])$/.test(n) || typeof v!=='string' || v.length!==1 || !letters(p,+n).includes(v))throw Error();
 }
 if(x.timer && (!dates.includes(x.timer.day)||!Number.isInteger(x.timer.task)||x.timer.task<0||x.timer.task>6||!Number.isFinite(x.timer.left)||(x.timer.end!==null&&!Number.isFinite(x.timer.end))))throw Error();
 return x;
}
try {const raw=localStorage.getItem(key);if(raw)state=validate(JSON.parse(raw));} catch {$('#storage').textContent='本机记录未能读取，可以导入备份。'}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{$('#storage').textContent='浏览器未能保存，请导出学习记录。'}}
function sheet(){const id=paper().id;return state.sheets[id] ||= {picks:{},text:{}};}
function draft(root,title,k,placeholder){
 const label=el('label','',title),area=el('textarea');area.value=sheet().text[k]||'';area.placeholder=placeholder;
 area.oninput=()=>{sheet().text[k]=area.value;save()};label.append(area);root.append(label);
}
function inspectPdf(){
 const holder=$('#paper-preview');holder.replaceChildren();
 if(!$('#viewer').open)return;
 const frame=el('iframe');frame.src=paper().pdf;frame.title=paper().name+' 试卷 PDF';frame.style='width:100%;height:65vh;border:0';holder.append(frame,link('未显示？单独打开试卷',paper().pdf));
}
function answerSheet(root, range){
 const p=paper(),s=sheet(),grid=el('div','answergrid'),result=el('p','result'),selects=[];
 const sheetArea=el('div'),full=range[0]<=25?[1,25]:[26,55];
 let expanded=false;
 const toggle=btn('显示本卷全部'+(full[0]===1?'听力':'阅读')+'题',()=>{
  expanded=!expanded;
  toggle.textContent=expanded?'返回当日题号':'显示本卷全部'+(full[0]===1?'听力':'阅读')+'题';
  toggle.setAttribute('aria-expanded',String(expanded));
  renderSheet(expanded?full:range);
 });
 if(range[0]!==full[0]||range[1]!==full[1]){toggle.setAttribute('aria-expanded','false');root.append(toggle);}
 root.append(sheetArea);
 function renderSheet([first,last]){
 sheetArea.replaceChildren();grid.replaceChildren();selects.length=0;result.textContent='';
 sheetArea.append(el('p','',p.name+' · 第 '+first+'–'+last+' 题'),link('打开同套题面',p.pdf),grid);
 for(let n=first;n<=last;n++){
  const label=el('label','',String(n)),select=el('select');
  select.setAttribute('aria-label','第 '+n+' 题答案');select.add(new Option('—',''));
  for(const ch of letters(p,n))select.add(new Option(ch,ch));
  select.value=s.picks[n]||'';select.onchange=()=>{if(select.value)s.picks[n]=select.value;else delete s.picks[n];save();result.textContent='';};
  selects.push([n,select]);label.append(select);grid.append(label);
 }
 result.setAttribute('aria-live','polite');
 sheetArea.append(btn('核对已答题',()=>{
  let count=0,right=0;const wrong=[],pending=[];
  for(const [n,input] of selects){if(!input.value)continue;count++;if(n<=25&&!p.confirmed.includes(n)){pending.push(n);continue}const expected=p.key[n-1];if(input.value===expected)right++;else wrong.push(n+' 题 '+input.value+' → '+expected);}
  result.textContent=count?'已答 '+count+' 题，可核对 '+(count-pending.length)+' 题，答对 '+right+' 题，未答 '+(selects.length-count)+' 题。'+(pending.length?'待核、不计分：'+pending.join('、')+'。':'')+(wrong.length?'订正：'+wrong.join('，'):''):'先选择至少一道题的答案。';
 }),result,link('查看本套参考解析',p.answers));
 }
 renderSheet(range);
}
function activities(k,plan,root){
 const p=paper();
 if(k===0){draft(root,'本卷词汇笔记','words','从本卷挑 3–5 个影响理解的词。记录词义、题号，遮住释义再回忆。');return}
 if(k===1){
  const audio=el('audio');audio.controls=true;audio.preload='none';audio.src=p.audio;audio.setAttribute('aria-label',p.name+' 配套听力');
  root.append(audio,link('单独打开配套录音',p.audio),el('p','','听力按两份资料逐项比对。选项顺序或答案未能相互印证时，保存作答并标为待核。'),link('查看第二份听力解析',p.compare));answerSheet(root,plan[2]);return;
 }
 if(k===2){answerSheet(root,plan[3]);return}
 if(k===3){root.append(el('p','','起身休息，五分钟算在当天计划内。'));return}
 if(k===4||k===5){
  root.append(link(k===4?'打开 Part I 写作原题':'打开 Part IV 翻译原段',p.pdf));
  draft(root,k===4?'本卷作文草稿':'本卷翻译草稿',k===4?'essay':'translation','按卷面要求作答。草稿归在本套试卷，可随时回来续写。');
  root.append(link('写完后对照本套参考解析',p.answers));return;
 }
 draft(root,'本卷错题记录','errors','写下原题号、当时的答案、原文依据和下次的判断方法。');
}
function choose(i){
 selected=i;const plan=plans[i],date=dates[i];
 const defaultId=(i===10||i===11)?(state.days[dates[9]]?.paper||papers[plan[1]].id):papers[plan[1]].id;
 const d=state.days[date] ||= {paper:defaultId,done:Array(7).fill(false),note:''};
 const p=paper();$('#day').value=String(i);$('#papers').value=p.id;$('#daylabel').textContent=date+' · 第 '+(i+1)+' 天';$('#title').textContent=plan[0];$('#note').value=d.note;
 const instructions=['从这套卷的听力或阅读中选词，先回忆昨天记录的词。','使用本套录音，对照原卷选项。','限时完成指定原题，订正时圈出原文依据。','休息五分钟。',plan[5],plan[6],'复看错题，写下最值得再练的一处。'];
 if(i===6||i===11||i===13){instructions[1]+=' 从所列范围挑 2–3 道旧错题重听。';instructions[2]+=' 从所列范围挑 2–3 道错题重做。'}
 if(i===9){instructions[2]='浏览本卷阅读结构，记录各小节题号和限时分配。完整作答留到明天。';instructions[5]='用上次练过的译句复习，今天留出本卷的陌生材料。'}
 if(i===10)instructions[1]='只重听昨天最不确定的两题。';
 $('#focus').textContent='计划用卷：'+papers[plan[1]].name+'。可自行换卷；答案与草稿按卷保存。';
 $('#resources').replaceChildren(link('打开试卷 PDF',p.pdf),link('来源逐题自测',p.page),link('答案解析 PDF',p.answers));
 inspectPdf();refreshStatus();
 const tasks=$('#tasks');tasks.replaceChildren();
 sections.forEach((name,k)=>{
  const box=el('details','task'),summary=el('summary'),index=el('span','index',d.done[k]?'✓':String(k+1).padStart(2,'0'));
  summary.append(index,el('span','tasktitle',name),el('span','duration',plan[4][k]+' 分钟'));
  const inside=el('div','inside'),body=el('div','practice');inside.append(el('p','',instructions[k]),body);
  if(i===9&&k===2)body.append(link('查看试卷目录与阅读分区',p.page));
  else if(i===9&&k===5){const prev=state.days[dates[8]]?.paper||papers[plans[8][1]].id;const prevPaper=papers.find(x=>x.id===prev);body.append(link('查看上次用卷',prevPaper.pdf));draft(body,'旧译句复盘','mockWarmup','记录重译的一句。');}
  else activities(k,plan,body);
  const mark=btn(d.done[k]?'撤销打卡':'完成本项',()=>{d.done[k]=!d.done[k];if(d.done[k]&&sameTimer(k))delete state.timer;mark.textContent=d.done[k]?'撤销打卡':'完成本项';index.textContent=d.done[k]?'✓':String(k+1).padStart(2,'0');save();refreshStatus();clock()},'primary');
  const timer=btn('',()=>toggleTimer(k),'timer');timer.dataset.timer=k;const bar=el('div','actionbar');bar.append(mark,timer);inside.append(bar);box.append(summary,inside);tasks.append(box);
 });save();clock();
}

function refreshStatus(){
 const done=current().done,minutes=plans[selected][4],minutesDone=minutes.reduce((s,m,k)=>s+(done[k]?m:0),0),total=minutes.reduce((a,b)=>a+b,0);
 $('#status').textContent='已完成 '+done.filter(Boolean).length+' / 7 项 · 已打卡时段 '+minutesDone+' / '+total+' 分钟';
 $('#fill').style.width=(100*minutesDone/total)+'%';
 $('#dates').replaceChildren(...dates.map((id,i)=>{let all=state.days[id]?.done.every(Boolean);let b=btn((all?'✓':'')+id.slice(-2),()=>choose(i),'date'+(i===selected?' sel':''));b.setAttribute('aria-label',id+(all?' 已完成':''));b.setAttribute('aria-pressed',String(i===selected));return b}));
}
function sameTimer(k){return state.timer?.day===dates[selected]&&state.timer.task===k}
function remaining(t){return t.end===null?t.left:Math.max(0,Math.ceil((t.end-Date.now())/1000))}
function clock(){document.querySelectorAll('[data-timer]').forEach(b=>{let k=Number(b.dataset.timer),t=state.timer;if(!sameTimer(k)){b.textContent='开始计时';return}let sec=remaining(t);b.textContent=sec===0?'本项到点 · 重新计时':(t.end===null?'继续 ':'暂停 ')+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')})}
function toggleTimer(k){
 let t=state.timer,limit=plans[selected][4][k]*60;
 if(!sameTimer(k)&&t&&t.end!==null&&remaining(t)>0){if(!window.confirm('要结束正在计时的项目，开始这一项吗？'))return}
 if(!sameTimer(k)||!remaining(t))state.timer={day:dates[selected],task:k,left:limit,end:Date.now()+limit*1000};
 else if(t.end===null)t.end=Date.now()+t.left*1000;
 else {t.left=remaining(t);t.end=null}save();clock();
}
dates.forEach((d,i)=>$('#day').add(new Option(d.slice(5).replace('-',' / '),i)));$('#day').onchange=e=>choose(Number(e.target.value));$('#note').oninput=e=>{current().note=e.target.value;save()};
$('#backup').onclick=()=>{let a=el('a'),u=URL.createObjectURL(new Blob([JSON.stringify({format:key,state},null,2)],{type:'application/json'}));a.href=u;a.download='四级学习记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
$('#import').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let x=JSON.parse(await f.text());if(x.format!==key)throw Error();let fresh=validate(x.state);if(confirm('用这份备份替换当前学习记录？')){state=fresh;save();choose(selected);$('#io').textContent='记录已导入。'}}catch{$('#io').textContent='无法识别此备份，当前记录已保留。'}e.target.value=''};
papers.forEach(p=>$('#papers').add(new Option(p.name,p.id)));
$('#papers').onchange=e=>{current().paper=e.target.value;save();choose(selected)};
$('#viewer').ontoggle=inspectPdf;
choose(selected);setInterval(clock,1000);

if (location.protocol==='https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
