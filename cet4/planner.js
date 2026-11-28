'use strict';
const key='cet4-study-room.v1';
const $=s=>document.querySelector(s);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const btn=(text,fn,cls='')=>{let b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const dates=plans.map((_,i)=>new Date(Date.UTC(2026,10,28+i)).toISOString().slice(0,10));
const cnDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
let selected=dates.includes(cnDate)?dates.indexOf(cnDate):cnDate<dates[0]?0:13;
const cards=new Map(practiceDays.flatMap(d=>d.words.map(w=>[w.en,w])));
let state={days:{},memory:{}};
function validate(x){
 if(!x||!x.days||!x.memory||typeof x.days!=='object'||typeof x.memory!=='object'||Array.isArray(x.days)||Array.isArray(x.memory))throw Error();
 for(const [id,d] of Object.entries(x.days)){
  if(!dates.includes(id)||!d||!Array.isArray(d.done)||d.done.length!==7||d.done.some(v=>typeof v!=='boolean')||!d.text||typeof d.text!=='object'||Object.values(d.text).some(v=>typeof v!=='string')||!d.answers||typeof d.answers!=='object'||Object.values(d.answers).some(v=>!Number.isInteger(v)||v<0||v>3)||!Array.isArray(d.queue)||d.queue.some(w=>!cards.has(w))||!Number.isInteger(d.pos)||d.pos<0||d.pos>d.queue.length)throw Error();
 }
 for(const [w,m] of Object.entries(x.memory))if(!cards.has(w)||!m||!Number.isInteger(m.due)||!Number.isInteger(m.streak)||m.streak<0)throw Error();
 if(x.timer&&(!dates.includes(x.timer.day)||!Number.isInteger(x.timer.task)||x.timer.task<0||x.timer.task>6||!Number.isFinite(x.timer.left)||(x.timer.end!==null&&!Number.isFinite(x.timer.end))))throw Error();
 return x;
}
try{let raw=localStorage.getItem(key);if(raw)state=validate(JSON.parse(raw))}catch{$('#storage').textContent='本机记录暂时无法读取，可导入以前的备份。'}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{$('#storage').textContent='浏览器未能保存，请在离开前导出记录。'}}
const current=()=>state.days[dates[selected]];
function dayState(){
 let id=dates[selected];
 if(!state.days[id] || (state.days[id].pos===0 && !state.days[id].done[0])){
  let due=Object.keys(state.memory).filter(w=>state.memory[w].due<=selected).sort((a,b)=>state.memory[a].due-state.memory[b].due).slice(0,8);
  const fresh=practiceDays[selected].words.map(w=>w.en);
  const queue=[...new Set([...due,...fresh])];
  if(state.days[id]){state.days[id].queue=queue;save();return state.days[id]}
  state.days[id]={done:Array(7).fill(false),text:{},answers:{},queue,pos:0};save()
 }
 return current();
}
function refreshStatus(){
 const done=current().done,minutes=plans[selected][2],minutesDone=minutes.reduce((s,m,k)=>s+(done[k]?m:0),0),total=minutes.reduce((a,b)=>a+b,0);
 $('#status').textContent='已完成 '+done.filter(Boolean).length+' / 7 项 · 已打卡时段 '+minutesDone+' / '+total+' 分钟';
 $('#fill').style.width=(100*minutesDone/total)+'%';
 $('#dates').replaceChildren(...dates.map((id,i)=>{let all=state.days[id]?.done.every(Boolean);let b=btn((all?'✓':'')+id.slice(-2),()=>choose(i),'date'+(i===selected?' sel':''));b.setAttribute('aria-label',id+(all?' 已完成':''));b.setAttribute('aria-pressed',String(i===selected));return b}));
}
function addText(parent,label,k,hint){
 let l=el('label','',label),t=el('textarea');t.placeholder=hint;t.value=current().text[k]||'';t.setAttribute('aria-label',label);t.oninput=()=>{current().text[k]=t.value;save()};l.append(t);parent.append(l);
}
function flash(root){
 const d=current();root.replaceChildren();root.append(el('p','eyebrow','到期词优先 · 每日最多 8 个旧词、4 个主题词'));
 if(d.pos>=d.queue.length){root.append(el('p','','本轮词卡已评完。现在用两个词各说一句话，就可以结束这一项。'));return}
 const w=cards.get(d.queue[d.pos]);root.append(el('small','', '第 '+(d.pos+1)+' / '+d.queue.length+' 张'),el('p','flashword',w.en));
 let reveal=btn('回想词义，再翻面',()=>{reveal.remove();root.append(el('b','',w.zh),el('p','passage',w.phrase));let bar=el('div','actionbar');for(let [label,pass] of [['还不熟 · 明天再练',false],['记住了',true]])bar.append(btn(label,()=>{let streak=pass?(state.memory[w.en]?.streak||0)+1:0;state.memory[w.en]={streak,due:selected+(pass?[2,4,7][Math.min(2,streak-1)]:1)};d.pos++;save();flash(root)}));root.append(bar)});root.append(reveal)
}
function quiz(root,type,p){
 const reading=type==='read',question=reading?p.question:p.listenQuestion,options=reading?p.options:p.listenOptions,correct=reading?p.answer:p.listenAnswer;
 root.append(el('p','',question));let opts=el('div','opts'),res=el('p','result');res.setAttribute('aria-live','polite');
 function paint(){let picked=current().answers[type];for(let i=0;i<opts.children.length;i++){opts.children[i].classList.toggle('chosen',picked===i);opts.children[i].setAttribute('aria-pressed',String(picked===i))}res.textContent=picked===undefined?'':(picked===correct?'答对了。':'正确答案是 '+String.fromCharCode(65+correct)+'。')+(reading?p.explanation:p.listenExplanation)}
 options.forEach((o,i)=>opts.append(btn(String.fromCharCode(65+i)+'. '+o,()=>{current().answers[type]=i;save();paint()})));root.append(opts,res);paint();
}
function disclose(parent,label,content){let a=el('details','practice'),s=el('summary','',label);a.append(s,el('p','passage',content));parent.append(a)}
function exercise(root,k){
 const p=practiceDays[selected];
 if(k===0){flash(root);return}
 if(k===3){root.append(el('p','','离开屏幕，喝水或站起来活动。时间已经算进今天的安排。'));return}
 if(k===6){root.append(el('p','',selected===9?'用这 20 分钟订正听力和作文，各记一处最影响结果的错误。':'写下“一处错误＋下一次怎么判断”，完成后收工。'));addText(root,'本项复盘','review','我当时选了……，原文依据是……');return}
 root.append(el('p','eyebrow','站内原创热身 · '+p.topic));
 if(k===1){
  const player=el('audio');player.controls=true;player.preload='none';player.setAttribute('aria-label','播放今日英语短听力');player.src=typeof embeddedAudio==='undefined'?'audio/day-'+(selected+1)+'.mp3':embeddedAudio[selected];root.append(player,el('small','','原创短听力 · 合成语音。模考时请使用真题配套原声。'));quiz(root,'listen',p);disclose(root,'核对听力文本',p.listening);
 }else if(k===2){root.append(el('p','passage',p.passage));quiz(root,'read',p)}
 else if(k===4){root.append(el('p','passage',p.writing),el('p','',p.writingHint));addText(root,'作文草稿','essay','在这里写，或限时手写后记下要改的句子。')}
 else if(k===5){root.append(el('p','',p.translation));addText(root,'我的译文','translation','先独立翻译，再展开参考。');disclose(root,'核对参考译法',p.reference)}
}
function sameTimer(k){return state.timer?.day===dates[selected]&&state.timer.task===k}
function remaining(t){return t.end===null?t.left:Math.max(0,Math.ceil((t.end-Date.now())/1000))}
function clock(){document.querySelectorAll('[data-timer]').forEach(b=>{let k=Number(b.dataset.timer),t=state.timer;if(!sameTimer(k)){b.textContent='开始计时';return}let sec=remaining(t);b.textContent=sec===0?'本项到点 · 重新计时':(t.end===null?'继续 ':'暂停 ')+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')})}
function toggleTimer(k){
 let t=state.timer,limit=plans[selected][2][k]*60;
 if(!sameTimer(k)&&t&&t.end!==null&&remaining(t)>0){if(!window.confirm('要结束正在计时的项目，开始这一项吗？'))return}
 if(!sameTimer(k)||!remaining(t))state.timer={day:dates[selected],task:k,left:limit,end:Date.now()+limit*1000};
 else if(t.end===null)t.end=Date.now()+t.left*1000;
 else {t.left=remaining(t);t.end=null}save();clock();
}
function choose(i){
 if(window.speechSynthesis)window.speechSynthesis.cancel();
 selected=i;dayState();$('#day').value=String(i);$('#daylabel').textContent='DAY '+String(i+1).padStart(2,'0')+'　/　'+dates[i].slice(5).replace('-',' 月 ')+' 日';$('#title').textContent=plans[i][0];$('#focus').textContent=plans[i][1];$('#note').value=current().text.note||'';refreshStatus();
 let intro=['先遮住释义，主动回忆。每天最多评 8 个到期词和 4 个主题词；剩余时间用词造句。',plans[i][3],plans[i][4],'起身休息，眼睛离开屏幕。',plans[i][5],plans[i][6],'只记录今天最反复的一种错误，以及明天可以怎么判断。'];
 $('#tasks').replaceChildren();sections.forEach((name,k)=>{
 let d=el('details','task'),s=el('summary'),number=el('span','index',current().done[k]?'✓':String(k+1).padStart(2,'0'));s.append(number,el('span','tasktitle',name),el('span','duration',plans[i][2][k]+' 分钟'));
 let inside=el('div','inside');inside.append(el('p','',intro[k]));let block=el('div','practice');exercise(block,k);inside.append(block);let tools=el('div','actionbar');let mark=btn(current().done[k]?'撤销打卡':'完成本项',()=>{const day=current();day.done[k]=!day.done[k];if(day.done[k]&&sameTimer(k))delete state.timer;number.textContent=day.done[k]?'✓':String(k+1).padStart(2,'0');mark.textContent=day.done[k]?'撤销打卡':'完成本项';save();refreshStatus();clock()},'primary');let timer=btn('',()=>toggleTimer(k),'timer');timer.dataset.timer=k;tools.append(mark,timer);inside.append(tools);d.append(s,inside);$('#tasks').append(d)
 });clock();
}
dates.forEach((d,i)=>$('#day').add(new Option(d.slice(5).replace('-',' / '),i)));$('#day').onchange=e=>choose(Number(e.target.value));$('#note').oninput=e=>{current().text.note=e.target.value;save()};
$('#backup').onclick=()=>{let a=el('a'),u=URL.createObjectURL(new Blob([JSON.stringify({format:key,state},null,2)],{type:'application/json'}));a.href=u;a.download='四级学习记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
$('#import').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let x=JSON.parse(await f.text());if(x.format!==key)throw Error();let fresh=validate(x.state);if(confirm('用这份备份替换当前学习记录？')){state=fresh;save();choose(selected);$('#io').textContent='记录已导入。'}}catch{$('#io').textContent='无法识别此备份，当前记录已保留。'}e.target.value=''};
choose(selected);setInterval(clock,1000);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
