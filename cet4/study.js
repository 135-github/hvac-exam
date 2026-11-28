'use strict';
const records=document.querySelector('#records'),notice=document.querySelector('#notice');
function entry(title,body){const h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;p.textContent=body;p.style.whiteSpace='pre-wrap';records.append(h,p)}
function render(data){
 if(!data || typeof data.days!=='object' || !data.days)throw Error();
 const labels={note:'每日笔记',essay:'作文',translation:'译文',review:'复盘'};
 for(const [date,d] of Object.entries(data.days)){
  if(!Array.isArray(d?.done))continue;
  const texts=Object.entries(d.text||{}).filter(([,v])=>typeof v==='string'&&v.trim()).map(([k,v])=>(labels[k]||k)+'　'+v);
  entry(date,'打卡 '+d.done.filter(Boolean).length+' / '+d.done.length+' 项'+(texts.length?'\n'+texts.join('\n'):''));
 }
}
try{
 const raw=localStorage.getItem('cet4-study-room.v1');if(raw)render(JSON.parse(raw));
 for(let day=0;day<14;day++){let count=0;for(let k=0;k<3;k++)if(localStorage.getItem('cet4-20261212-day-'+day+'-'+k)==='1')count++;if(count)entry('原版第 '+(day+1)+' 天','打卡 '+count+' / 3 项');}
 for(const [key,label] of [['draft-2','原版作文草稿'],['draft-3','原版翻译草稿']]){const t=localStorage.getItem('cet4-20261212-'+key);if(t)entry(label,t)}
 if(!records.childElementCount)notice.textContent='当前浏览器没有旧记录。';
}catch{notice.textContent='旧记录暂时不能读取。'}
document.querySelector('#oldfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=JSON.parse(await f.text());if(b.format!=='cet4-study-room.v1')throw Error();render(b.state);notice.textContent='已显示备份记录。';}catch{notice.textContent='无法识别这份旧版备份。'}};
