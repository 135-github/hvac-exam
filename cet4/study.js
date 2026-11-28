'use strict';
const plan = [
 ['摸清起点','用一套真题做听力（25 分钟），只听一遍。','做两篇仔细阅读，记录耗时和正确题数。','各挑一道失分题，标出漏听的词或原文证据。'],
 ['找出最值得补的弱项','重听昨天的错题，逐句核对原文。','重做昨天的阅读错题，写出选项与原文的同义表达。','限时翻译一段，标出两个想表达却不会写的词。'],
 ['听转折，找证据','听一组新闻，记下事件、原因和结果。','用 20 分钟做两篇仔细阅读，给每题画出依据。','用 10 分钟为一篇作文列观点、理由和例子。'],
 ['练长对话','听一组长对话，分别记下两个人的建议。','做一篇段落匹配，用人名、数字和同义词定位。','打印准考证，核对考点、入场时间和听力设备要求。'],
 ['让例子支撑观点','听一篇短文，复述开头和结论。','完成两篇仔细阅读，复查含转折的句子。','用 30 分钟写一篇作文，圈出支持观点的具体例子。'],
 ['翻译长句','重听三道易错题，记录信号词。','用 15 分钟完成一组段落匹配。','用 30 分钟翻译一段，先找主语和谓语，再补修饰语。'],
 ['把模糊词放回原句','完整做一组听力，核对听错的数字和否定词。','做一篇选词填空，先判断空格所需词性。','从本周错题选 8 个词，遮住释义后口头造句。'],
 ['练一次分项配速','限时 25 分钟完成一套听力。','限时 40 分钟完成同套阅读，记下哪部分超时。','选出明天模考要验证的一项调整。'],
 ['上午第一套模考','9 时开始，用一套没做过的真题按写作、听力、阅读、翻译顺序完成。','按正式时限作答，听力只放一遍。','对答案后，按知识缺口、定位错误、时间不足归类。'],
 ['吃透第一套卷','只重听昨天错题所在的片段，再脱稿复述。','找出三道阅读错题的原文证据。','改写昨天作文或翻译中最不顺的三句。'],
 ['补最薄弱的一项','选失分最多的一项，集中练 30 分钟。','用 20 分钟练另一项，记录本次用时。','回看第一次模考的错因，定下第二次的时间分配。'],
 ['上午第二套模考','9 时开始，再做一套未见过的完整真题。','按第一套的记录调整配速，留意填涂时间。','对比两次模考，圈出仍然重复出现的问题。'],
 ['巩固反复失分处','把两次模考中同类错题放在一起重做。','听写三句反复漏听的句子。','脱稿写一个作文开头和一段翻译，再自行校对。'],
 ['减量，准备入场','用 15 分钟翻看个人错题和高频表达。','用 10 分钟听熟悉的原声，保持语感。','按准考证整理证件、文具与听力设备，确认路线和出发时间。']
];
const get = id => document.getElementById(id);
const dayMs = 86400000;
const start = Date.UTC(2026,10,28);
const chinaDay = Math.floor((Date.now() + 8 * 3600000) / dayMs);
const elapsed = chinaDay - start / dayMs;
get('countdown').textContent = elapsed < 14 ? '距笔试 '+(14-elapsed)+' 天' : elapsed === 14 ? '今天笔试' : '本次笔试已结束';
const daySelect = get('days');
plan.forEach((row,i)=>{
 const date = new Date(start + i*dayMs);
 daySelect.add(new Option((date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日',String(i)));
});
daySelect.selectedIndex = Math.max(0,Math.min(13,elapsed));
const prefix = 'cet4-20261212-';
function read(key) {try{return localStorage.getItem(prefix+key)}catch{return null}}
function save(key,value) {try{localStorage.setItem(prefix+key,value);return true}catch{return false}}
function renderDay(){
 const index = daySelect.selectedIndex;
 const [title,...tasks] = plan[index];
 get('focus').textContent = title;
 const list = get('tasks');
 list.replaceChildren();
 function progress(){get('progress').textContent = '当日完成 '+list.querySelectorAll(':checked').length+' / '+tasks.length+' 项';}
 tasks.forEach((task,n)=>{
  const label = document.createElement('label');
  label.className='task';
  const box = document.createElement('input');
  box.type='checkbox';
  const key='day-'+index+'-'+n;
  box.checked=read(key)==='1';
  box.onchange=()=>{progress(); if(!save(key,box.checked?'1':'0')) get('progress').textContent+=' · 当前浏览器无法保存';};
  label.append(box,document.createTextNode(task)); list.append(label);
 });
 progress();
}
daySelect.onchange=renderDay;
renderDay();
const listening = 'The library planned to open its new study room on Monday. However, a delivery of desks arrived late. Students can use the room from Wednesday morning. Until then, the reading room on the second floor will stay open for an extra hour each evening.';
const reading = 'When the college opened a repair café, its organisers expected students to bring broken phones. Most visitors, however, brought lamps or bags. Few wanted someone else to do the work. Instead, they asked volunteers to explain each step. In response, the team replaced its drop-off desk with shared worktables. By the end of term, several former visitors were helping newcomers fix their own belongings.';
const activities = [
 {text:listening,ask:'Why was the opening postponed?',choices:['The reading room was full.','Some furniture arrived late.','Students asked for longer hours.'],answer:1,why:'转折词 however 后紧跟原因：书桌送晚了。延长阅览室开放时间是临时安排。'},
 {text:reading,ask:'Why did the organisers introduce shared worktables?',choices:['Visitors wanted to learn how to repair things.','The volunteers needed room to store phones.','Students were bringing fewer items.'],answer:0,why:'访客希望志愿者讲解每个步骤。In response 把这个需求和换用共用工作台联系起来。'},
 {ask:'Should universities offer practical skills workshops? Write 120–180 words. State your view and support it with one example.',model:'参考提纲：第一段表明是否支持；第二段写一次具体经历并解释收获；末段提出如何安排。例句：A short repair workshop can turn an everyday problem into a chance to learn.'},
 {ask:'越来越多的学生骑自行车上学。为了让出行更安全，学校在教学楼附近增设了停车区，并提醒学生在雨天减速。请译成英文。',model:'More and more students cycle to school. To make their journeys safer, the school has added bicycle parking areas near the classroom buildings and reminds students to slow down on rainy days.'}
];
function element(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;}
function details(title,body){const group=document.createElement('details');group.append(element('summary',title),element('p',body,'passage'));return group;}
function renderPractice(){
 const i=get('activity').selectedIndex;
 const data=activities[i], host=get('exercise');
 window.speechSynthesis?.cancel();
 host.replaceChildren();
 if(i===0){
  const play=element('button','播放英语短文（合成朗读）');
  const status=element('p','');status.setAttribute('role','status');
  play.onclick=()=>{
   if(!window.speechSynthesis || !window.SpeechSynthesisUtterance){status.textContent='当前设备无法朗读，可展开原文练习。';return;}
   window.speechSynthesis.cancel();
   const audio=new SpeechSynthesisUtterance(listening); audio.lang='en-US';
   audio.onerror=event=>{if(!['interrupted','canceled'].includes(event.error)) status.textContent='朗读未能播放，可展开原文练习。';};
   window.speechSynthesis.speak(audio);
  };
  host.append(play,status,details('查看听力原文',listening));
 }
 if(i===1)host.append(element('p',data.text,'passage'));
 host.append(element('h3',data.ask));
 if(data.choices){
  const feedback=element('p','');feedback.setAttribute('role','status');
  data.choices.forEach((choice,n)=>{
   const b=element('button',choice,'choice');
   b.onclick=()=>{feedback.textContent=(n===data.answer?'答对了。':'正确答案：'+data.choices[data.answer]+' ')+data.why;};
   host.append(b);
  });host.append(feedback);
 }else{
  const draft=document.createElement('textarea');
  draft.setAttribute('aria-label','我的英文草稿');draft.placeholder='在这里写下你的英文草稿…';draft.lang='en';
  draft.value=read('draft-'+i)||'';
  const msg=element('small','草稿保存在当前浏览器');draft.oninput=()=>{if(!save('draft-'+i,draft.value))msg.textContent='当前浏览器无法保存草稿';};
  host.append(draft,msg,details(i===2?'查看写作思路':'查看参考译文',data.model));
 }
}
get('activity').onchange=renderPractice;
renderPractice();
window.addEventListener('pagehide',()=>window.speechSynthesis?.cancel());
if('serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
