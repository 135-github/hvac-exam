'use strict';
const sourceEdition = '2026-11-28.1';
const hasKey = (p,n) => n>25 || p.confirmed.includes(n);
const canChoose = (p,n,v) => Number.isInteger(n) && n>=1 && n<=55 && typeof v==='string' && v.length===1 && letters(p,n).includes(v);
const getPaper = id => papers.find(p=>p.id===id);
const stamp = secs => Math.floor(secs/60)+':'+String(Math.floor(secs%60)).padStart(2,'0');
function provenance(p) {
 return {edition:sourceEdition,pdfSha256:p.pdfSha256,audioSha256:p.audioSha256,partialAudio:!!p.partialAudio,paper:p.id,name:p.name,pdf:p.pdf,audio:p.audio,answers:p.answers,comparison:p.compare,key:p.key,confirmed:[...p.confirmed]};
}
function rememberEdition(p) {
 const editions=state.editions||={};
 editions[sourceEdition+'/'+p.id] ||= provenance(p);
}
function recordCheck(p,s,n,value,date,source=p,edition=sourceEdition) {
 rememberEdition(p);
 s.first ||= {};
 if(!s.first[n]) s.first[n]={value,date,expected:hasKey(source,n)?source.key[n-1]:null,edition,legacy:!!s.legacy?.[n]};
}
function reviewQueue(date) {
 const queue=[];
 for(const [id,s] of Object.entries(state.sheets)) {
  for(const [q,first] of Object.entries(s.first||{})) {
   if(first.date>=date || !first.expected || first.value===first.expected)continue;
   const history=s.retries?.[q]||{};
   const earlier=Object.keys(history).filter(d=>d<date).sort().pop();
   if(earlier && history[earlier].value===first.expected)continue;
   queue.push({p:getPaper(id),s,n:Number(q),first,last:earlier||first.date});
  }
 }
 return queue.sort((a,b)=>a.last.localeCompare(b.last)||a.n-b.n).slice(0,3);
}
function reviewPanel(root) {
 const date=dates[selected], queue=reviewQueue(date);
 root.append(el('p','',queue.length?'先看原题，独立作答后再核对。每次最多三题。':'今天没有到期的错题。首次核对时答错且有参考答案的题，从下一训练日起进入这里。'));
 for(const {p,s,n,first} of queue) {
  const section=el('div','retry'),history=(s.retries||={})[n]||={},label=p.name+' · 第 '+n+' 题';
  section.append(el('strong','',label),paperView(p,n));
  if(n<=25)section.append(audioPractice(p,[n,n]));
  const prior=history[date],input=answerInput(p,n,prior?.value||'');
  const message=el('p','result');message.setAttribute('aria-live','polite');
  const explain=()=>{const r=history[date];message.textContent=(r.value===first.expected?'本次答对。':'本次仍需复习。')+(first.legacy?'旧版记录升级后首次核对 ':'首次 ')+first.value+'，本次 '+r.value+'，当时参考答案 '+first.expected+'。';};
  const submit=btn('核对这次重做',()=>{if(!input.value){message.textContent='请先选择答案。';return;}history[date]={value:input.value};input.disabled=true;submit.disabled=true;save();explain();});
  if(prior){input.disabled=true;submit.disabled=true;explain();}
  section.append(input,submit,message);
  root.append(section);
 }
}
function answerInput(p,n,value='') {
 const input=el('select');input.setAttribute('aria-label','第 '+n+' 题答案');
 input.add(new Option('—',''));
 for(const ch of letters(p,n)) input.add(new Option(ch,ch));
 input.value=value;return input;
}
function answerStatus(source,n,value) {
 if(!value)return 'blank';
 if(!hasKey(source,n))return 'pending';
 return value===source.key[n-1]?'right':'wrong';
}
const statusLabels={blank:'未答',pending:'待核',right:'✓ 正确',wrong:'✗ 错误'};
function presentResult(cell,note,source,n,value) {
 const status=answerStatus(source,n,value);
 cell.dataset.status=status;
 note.textContent=statusLabels[status]+(status==='wrong'?' · 参考 '+source.key[n-1]:'');
 return status;
}
function questionGroups(p,source,[first,last],picks,onPick) {
 const root=el('div','question-groups'),rows=[];
 const sections=[[1,25,'听力'],[26,35,'选词填空'],[36,45,'长篇阅读'],[46,55,'仔细阅读']];
 for(const [a,b,title] of sections){
  if(first>b||last<a)continue;
  const group=el('section','question-section'),grid=el('div','question-grid');
  if(a!==1)group.append(el('h4','',title+'（'+a+'–'+b+'）'));
  group.append(grid);root.append(group);
  for(let n=Math.max(a,first);n<=Math.min(b,last);n++){
   const cell=el('div','question-cell'),note=el('small','answer-status');
   const hint=hasKey(source,n)?'':'待核';
   cell.append(el('b','','第 '+n+' 题'));
   const change=value=>{
    delete cell.dataset.status;note.textContent=hint;onPick(n,value);
   };
   if(a===1||a===46){
    const choices=el('div','letter-choices');
    choices.setAttribute('role','group');choices.setAttribute('aria-label','第 '+n+' 题答案');
    for(const letter of 'ABCD'){
     const option=btn(letter,()=>{
      const value=option.getAttribute('aria-pressed')==='true'?'':letter;
      for(const other of choices.children)other.setAttribute('aria-pressed',String(other.textContent===value));
      change(value);
     });
     option.setAttribute('aria-pressed',String(letter===picks[n]));choices.append(option);
    }
    cell.append(choices);
   }else{
    const select=answerInput(p,n,picks[n]);select.onchange=()=>change(select.value);cell.append(select);
   }
   note.textContent=hint;cell.append(note);grid.append(cell);rows.push({n,cell,note});
  }
 }
 return {root,rows};
}
function mockReview(source,m) {
 const review=el('details','mock-review'),filters=el('div','actionbar'),grid=el('div','review-grid');
 const numbers=Array.from({length:55},(_,i)=>i+1);
 const stateOf=n=>answerStatus(source,n,m.picks[n]);
 const modes=[['all','全部'],['wrong','只看错题'],['pending','只看待核']];
 function show(mode){
  for(const button of filters.children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  grid.replaceChildren();
  for(const n of numbers.filter(n=>mode==='all'||stateOf(n)===mode)){
   const cell=el('div','question-cell'),note=el('small','answer-status');
   cell.append(el('b','','第 '+n+' 题'),el('span','','作答 '+(m.picks[n]||'—')),note);
   presentResult(cell,note,source,n,m.picks[n]);grid.append(cell);
  }
  if(!grid.childElementCount)grid.append(el('p','review-empty','本次没有这类题。'));
 }
 for(const [mode,label] of modes){
  const count=numbers.filter(n=>mode==='all'||stateOf(n)===mode).length;
  const button=btn(label+'（'+count+'）',()=>show(mode));button.dataset.mode=mode;filters.append(button);
 }
 review.append(el('summary','','逐题查看本次作答'),filters,grid);show('all');return review;
}

function paperView(p,item,last=item) {
 const box=el('details','paper-view'),start=typeof item==='number'?p.pages[item-1]:p[item+'Page'];
 const end=typeof last==='number'?p.pages[last-1]:start;
 const pageText=start===end?'第 '+start+' 页':'第 '+start+'–'+end+' 页';
 box.append(el('summary','','查看原卷 · '+pageText));
 box.ontoggle=()=>{
  if(!box.open || box.querySelector('iframe'))return;
  markSeen(p);
  const links=el('div','actionbar');
  if(typeof item==='number')addReadingLinks(links,p,item,last);
  const url=p.pdf+'#page='+start,frame=el('iframe');
  frame.title=p.name+' '+pageText;frame.src=url;
  links.prepend(link('题面 · '+pageText,url));
  for(const a of links.children){a.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();frame.src=a.href;});}
  box.append(links,frame,link('在新窗口打开原卷（'+pageText+'）',url));
 };
 return box;
}
function markSeen(p) { const seen=state.seen||={};if(!seen[p.id]){seen[p.id]=true;save();} }
function audioPractice(p,range) {
 const box=el('div','listen'),audio=el('audio');
 audio.controls=true;audio.preload='none';audio.src=p.audio;
 audio.setAttribute('aria-label',p.name+' 配套听力');
 let stop=null,token=0;
 const note=el('small'),buttons=el('div','actionbar');
 const groups=(p.groups||[]).filter(([a,b])=>a<=range[1]&&b>=range[0]);
 for(const [a,b,start,end] of groups) {
  buttons.append(btn('播放 '+a+'–'+b+' 题 · '+stamp(start),async()=>{
   const request=++token;stop=end;markSeen(p);
   try{
    audio.currentTime=start;
    await audio.play();
    if(request===token)note.textContent='第 '+a+'–'+b+' 题，到 '+stamp(end)+' 自动暂停。';
   }catch{if(request===token)note.textContent='请使用播放器播放，或单独打开录音后跳到 '+stamp(start)+'。';}
  }));
 }
 audio.onplay=()=>markSeen(p);
 audio.ontimeupdate=()=>{if(stop!==null && audio.currentTime>=stop){audio.pause();stop=null;}};
 if(groups.length)buttons.append(btn('解除题组结束点',()=>{stop=null;note.textContent='可连续播放整卷录音。';}));
 else note.textContent='此范围尚无已核实的时间点，可用整段录音练习。';
 if(p.partialAudio)box.append(el('p','result','本版为节选录音，部分提问缺失。可分段精听，整卷模考使用其他试卷。'));
 box.append(audio,buttons,note,link('单独打开配套录音',p.audio));return box;
}
function elapsed(d,k) {
 const saved=d.seconds?.[k]||0,t=state.timer;
 if(!t||t.day!==dates[selected]||t.task!==k||!t.started)return saved;
 return saved+Math.max(0,Math.min(t.left,Math.floor((Date.now()-t.started)/1000)));
}
function settleTimer() {
 const t=state.timer;if(!t?.started)return;
 const d=state.days[t.day];d.seconds ||= Array(7).fill(0);
 const delta=Math.max(0,Math.min(t.left,Math.floor((Date.now()-t.started)/1000)));
 d.seconds[t.task]+=delta;t.left-=delta;t.started=null;t.end=null;
}
function printActual(d,k) {
 const count=(k===1||k===2)?Object.keys(d.work?.[k]||{}).length:null;
 return '已记录 '+stamp(elapsed(d,k))+(count===null?'':' · 已作答 '+count+' 题');
}
function captureWork(d,k,p,n) {
 const work=((d.work||={})[k]||={});work[p.id+'/'+n]=true;
}
function isUsed(p) {
 const s=state.sheets[p.id];
 return state.seen?.[p.id] || (s && (Object.keys(s.picks).length || Object.values(s.text).some(Boolean) || Object.keys(s.first||{}).length)) || Object.values(state.days).some(d=>d.mock?.paper===p.id || (d.paper===p.id && d.done.some(Boolean)));
}
function exportData() {
 const editions={...(state.editions||{})};
 for(const p of papers)editions[sourceEdition+'/'+p.id] ||= provenance(p);
 return {format:key,exportedAt:new Date().toISOString(),state:{...state,editions}};
}
const mockBlocks=[['作文',30],['听力',25],['阅读',40],['汉译英',25]];
function mockSetup(root,d) {
 if(Object.values(state.days).some(entry=>entry.mock && !entry.mock.finish))return;
 if(selected===13 || d.touched || d.done.some(Boolean) || Object.keys(d.work||{}).length || d.seconds?.some(Boolean) || state.timer?.day===dates[selected])return;
 const candidates=papers.filter(p=>!p.partialAudio&&!isUsed(p)).sort((a,b)=>Number(b.id==='202512-2')-Number(a.id==='202512-2')||b.confirmed.length-a.confirmed.length);
 const panel=el('details','panel'),hint=el('p','','用一套自己从未看过的试卷替换当日全部任务。官方整卷 125 分钟；本练习将翻译缩短至 25 分钟，次日再订正。');
 panel.append(el('summary','','可选 · 两小时整卷模考'),hint);
 if(!candidates.length){panel.append(el('p','','当前记录中没有可用的未练卷。'));root.append(panel);return;}
 const select=el('select'),label=el('label','','选择自己未见过的试卷');
 for(const p of candidates)select.add(new Option(p.name+' · 听力可核 '+p.confirmed.length+'/25',p.id));
 label.append(select);
 panel.append(label,btn('开始 120 分钟模考',()=>{
  if(d.touched||d.done.some(Boolean)||Object.keys(d.work||{}).length||d.seconds?.some(Boolean)||state.timer?.day===dates[selected]){choose(selected);return;}
  if(!confirm('确认这套卷你从未看过？开始后将替换当天常规任务，倒计时持续至交卷或两小时到时。'))return;
  if(isUsed(getPaper(select.value))){choose(selected);return;}
  settleTimer();delete state.timer;
  rememberEdition(getPaper(select.value));
  d.mock={paper:select.value,edition:sourceEdition,start:Date.now(),picks:{},essay:'',translation:''};
  markSeen(getPaper(select.value));choose(selected);
 }));
 root.append(panel);
}
function finishMock(d,when,date=dates[selected]) {
 const m=d.mock;if(m.finish)return;
 m.finish=Math.min(when,m.start+7200000);
 const p=getPaper(m.paper),s=state.sheets[p.id]||={picks:{},text:{}};
 const edition=m.edition||sourceEdition,source=state.editions?.[edition+'/'+p.id]||p;
 for(const [n,v] of Object.entries(m.picks))recordCheck(p,s,+n,v,date,source,edition);
 save();
}
function leaveMockButton(d) {
 const m=d.mock;
 const label=m.finish?'重置本次模考，返回常规 7 项训练':'放弃模考，返回常规 7 项训练';
 return btn(label,()=>{
  if(!m.finish && Date.now()>=m.start+7200000){choose(selected);return;}
  const message=m.finish?'清除这次已交卷的模考作答和草稿？已登记的复盘记录将保留。':'放弃本次模考？本次答案、作文和翻译草稿将清除，未经核对的作答不会进入复盘。';
  if(!confirm(message+' 确认后返回当日常规 7 项训练。'))return;
  delete d.mock;
  save();choose(selected);$('#day').focus();
 });
}
function mockPage(root,d) {
 const m=d.mock,p=getPaper(m.paper),source=state.editions?.[(m.edition||sourceEdition)+'/'+p.id]||p;
 if(!m.finish && Date.now()>=m.start+7200000)finishMock(d,m.start+7200000);
 root.append(el('h3','',p.name+' · 两小时压缩模考'),link('打开本套原卷 PDF',p.pdf));
 if(m.finish) {
  let scored=0,right=0;
  for(const [n,v] of Object.entries(m.picks)){if(hasKey(source,+n)){scored++;if(source.key[n-1]===v)right++;}}
  root.append(el('p','result','已交卷 · 用时 '+stamp((m.finish-m.start)/1000)+' · 客观题已答 '+Object.keys(m.picks).length+'/55，可核 '+scored+' 题，答对 '+right+' 题。'),link('查看本套参考解析',p.answers));
  for(const [k,title] of [['essay','作文'],['translation','翻译']])root.append(el('h4','',title),el('p','draft-copy',m[k]||'未填写'));
  root.append(mockReview(source,m),leaveMockButton(d));return;
 }
 const clockLine=el('p','result');clockLine.id='mock-clock';
 root.append(clockLine,el('p','','按写作 30、听力 25、阅读 40、翻译 25 分钟推进。到 120 分钟自动交卷。'));
 for(let i=0;i<4;i++){
  const box=el('details','task'),body=el('div','inside');box.append(el('summary','',mockBlocks[i][0]+' · '+mockBlocks[i][1]+' 分钟'),body);
  if(i===0||i===3){
   const field=i===0?'essay':'translation',area=el('textarea');area.setAttribute('aria-label','模考'+mockBlocks[i][0]);area.value=m[field];area.oninput=()=>{if(Date.now()>=m.start+7200000){choose(selected);return;}m[field]=area.value;save();};
   body.append(paperView(p,i===0?'writing':'translation'),area);
  }else{
   const first=i===1?1:26,last=i===1?25:55;
   body.append(paperView(p,first,last));if(i===1)body.append(audioPractice(p,[1,25]));
   const sheet=questionGroups(p,source,[first,last],m.picks,(n,value)=>{
    if(Date.now()>=m.start+7200000){choose(selected);return;}
    if(value)m.picks[n]=value;else delete m.picks[n];save();
   });
   body.append(sheet.root);
  }
  root.append(box);
 }
 root.append(btn('提前交卷',()=>{if(confirm('交卷后将锁定本次作答，确定交卷？')){finishMock(d,Date.now());choose(selected);}}),leaveMockButton(d));
}
function tickMock() {
 for(const [date,day] of Object.entries(state.days)){
  const exam=day.mock;
  if(exam&&!exam.finish && date!==dates[selected] && Date.now()>=exam.start+7200000)finishMock(day,exam.start+7200000,date);
 }
 const d=current(),m=d?.mock;if(!m||m.finish)return;
 const sec=Math.max(0,Math.ceil((m.start+7200000-Date.now())/1000));
 if(!sec){finishMock(d,m.start+7200000);choose(selected);return;}
 const passed=7200-sec,phase=passed<1800?0:passed<3300?1:passed<5700?2:3;
 const line=$('#mock-clock');if(line)line.textContent='剩余 '+stamp(sec)+' · 当前建议做'+mockBlocks[phase][0];
}
function validateTraining(x) {
 const validCount=v=>Number.isFinite(v)&&v>=0;
 const check=valid=>{if(!valid)throw Error('记录格式不正确');};
 for(const [id,s] of Object.entries(x.sheets)) {
  const p=getPaper(id);check(p);
  if(s.legacy!==undefined)check(plain(s.legacy)&&Object.entries(s.legacy).every(([n,v])=>Number.isInteger(+n)&&+n>=1&&+n<=55&&v===true));
  if(s.first!==undefined){
   check(plain(s.first));
   for(const [q,a] of Object.entries(s.first))check(plain(a)&&canChoose(p,+q,a.value)&&dates.includes(a.date)&&(a.expected===null||canChoose(p,+q,a.expected))&&typeof a.edition==='string');
  }
  if(s.retries!==undefined){
   check(plain(s.retries));
   for(const [q,history] of Object.entries(s.retries)){check(plain(history)&&s.first?.[q]);for(const [date,r] of Object.entries(history))check(dates.includes(date)&&plain(r)&&canChoose(p,+q,r.value));}
  }
 }
 for(const d of Object.values(x.days)){
  if(d.touched!==undefined)check(typeof d.touched==='boolean');
  if(d.seconds!==undefined)check(Array.isArray(d.seconds)&&d.seconds.length===7&&d.seconds.every(validCount));
  if(d.unfinished!==undefined)check(plain(d.unfinished)&&Object.entries(d.unfinished).every(([k,v])=>['1','2'].includes(k)&&typeof v==='boolean'));
  if(d.work!==undefined){
   check(plain(d.work));
   for(const [k,w] of Object.entries(d.work)){check(['1','2'].includes(k)&&plain(w));for(const [id,v] of Object.entries(w)){const [pid,n,...extra]=id.split('/');check(getPaper(pid)&&!extra.length&&Number.isInteger(+n)&&+n>=1&&+n<=55&&v===true);}}
  }
  if(d.mock!==undefined){
   const m=d.mock,p=getPaper(m?.paper);check(plain(m)&&p&&validCount(m.start)&&(!('finish' in m)||(validCount(m.finish)&&m.finish>=m.start&&m.finish<=m.start+7200000))&&plain(m.picks)&&typeof m.essay==='string'&&typeof m.translation==='string');
   for(const [q,v] of Object.entries(m.picks))check(canChoose(p,+q,v));
  }
 }
 if(x.seen!==undefined)check(plain(x.seen)&&Object.entries(x.seen).every(([id,v])=>getPaper(id)&&v===true));
 if(x.editions!==undefined){
  check(plain(x.editions));
  for(const [key,src] of Object.entries(x.editions)){
   check(plain(src)&&getPaper(src.paper)&&typeof src.edition==='string'&&key===src.edition+'/'+src.paper&&typeof src.key==='string'&&/^[A-O]{55}$/.test(src.key)&&Array.isArray(src.confirmed)&&src.confirmed.every(n=>Number.isInteger(n)&&n>=1&&n<=25));
  }
 }
 if(x.timer){check(x.days[x.timer.day] && (x.timer.started==null || validCount(x.timer.started)));}
}
function addReadingLinks(container,p,first,last) {
 const regions=[[26,35,'wordBank','词库'],[36,45,'matchingText','匹配原文'],[46,50,'passageOne','第一篇原文'],[51,55,'passageTwo','第二篇原文']];
 for(const [a,b,field,label] of regions){
  if(first>b||last<a)continue;
  const page=p[field];
  container.append(link(label+' · 第 '+page+' 页',p.pdf+'#page='+page));
 }
}
function calibration(d,i,k,inside){
 if(k!==1&&k!==2)return;
 const label=el('label','overrun'),input=el('input');input.type='checkbox';input.checked=!!d.unfinished?.[k];
 input.onchange=()=>{(d.unfinished||={})[k]=input.checked;save();};
 label.append(input,document.createTextNode('到点时，订正还没做完'));inside.append(label);
 if(i>=2 && [i-1,i-2].every(j=>state.days[dates[j]]?.unfinished?.[k]))inside.prepend(el('p','result','这项已连续两天来不及订正。今天先少做一组，只核对已做题，把空出的时间用来订正。'));
}
