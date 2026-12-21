import {renderMathText} from './math.js?v=26';
import {escapeHTML as esc,scoreAttempt} from './core.js';
import {summary,breakdown,localized,shuffle} from './insights.js';
import {paperMeta,shiftLabel} from './pyq.js';
import {ic,logo,art} from './visuals.js?v=17';
import {historyView} from './history.js';

export const subjects=['Maths','Reasoning','English','General Awareness'];
export function subjectOf(q){
 const s=q.subject?.trim()||'Unclassified';
 if(/math|quant|numerical|arithmetic/i.test(s))return subjects[0];
 if(/reason|general intelligence|logical ability/i.test(s))return subjects[1];
 if(/english/i.test(s))return subjects[2];
 if(/general awareness|general knowledge|general science|\bgk\b|\bgs\b|\bga\b/i.test(s))return subjects[3];
 return s;
}
const kinds=q=>q.demo||q.kind==='Practice'?'Practice':q.kind==='PYQ'?'PYQ':'Imported';
const parts=(...xs)=>xs.filter(Boolean).join(' · ');
const button=(text,action,cls='',attrs='')=>`<button type="button" class="${cls}" data-action="${esc(action)}" ${attrs}>${text}</button>`;
const option=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
const quantity=n=>n+(n===1?' question':' questions');
const marks=(n,gain)=>Number((n*gain).toFixed(2));
const pad=n=>String(n).padStart(2,'0');
export const fmt=ms=>{const seconds=Math.max(0,Math.floor(ms/1000));return pad(Math.floor(seconds/60))+':'+pad(seconds%60);};
const mode=a=>a.mode==='practice'?'Practice':'Exam';
const dateStyles=[false,true].map(long=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:long?'long':'short',year:'numeric',timeZone:'UTC'}));
const dateText=(date,long=false)=>{
 const d=new Date(date+'T00:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(+d))return date;
 return dateStyles[Number(long)].format(d);
};
export const theme=dark=>button(ic(dark?'sun':'moon',19),'theme','theme',`aria-label="Switch to ${dark?'light':'dark'} mode" title="Switch theme"`);
const close=()=>button(ic('close'),'hide-sheet','flat mob','aria-label="Close panel"');
export function header({page,exam,exams,dark,saved}){
 const history=['history','review'].includes(page);
 return `<header><div class="wrap between mainnav"><div class="row brandbar">${logo}
 <nav aria-label="Main">
 ${button(ic('tests')+'Tests','go:tests',page==='tests'?'on':'')}
 ${button(ic('history')+'History','go:history',history?'on':'')}
 ${button(ic('settings',19)+'<span>Workspace</span>','workspace',!history&&page!=='tests'?'on':'','aria-label="Workspace menu" title="Question Management, progress and settings"')}
 </nav></div>
 <div class="row tools"><span class="row status">${ic('save',16)}<span data-sync>${saved?'Synced':'Sync pending'}</span></span>
 <select id="target-exam" aria-label="Target exam">${option('','All exams',exam)}${exams.map(e=>option(e,e,exam)).join('')}</select>${theme(dark)}</div></div></header>`;
}

// Question objects stay in the shared bank. Only a started test takes a snapshot.
export function catalogue(qs,ui,exam){
 const years=[...new Set(qs.map(q=>paperMeta(q).year).filter(Boolean))].sort().reverse();
 if(!years.includes(ui.year))ui.year='';
 const counts=new Map();
 for(const q of qs){const s=subjectOf(q);counts.set(s,(counts.get(s)||0)+1);}
 if(!subjects.includes(ui.subject)&&!counts.has(ui.subject))ui.subject='';
 const pool=qs.filter(q=>(!ui.subject||subjectOf(q)===ui.subject)&&(!ui.year||paperMeta(q).year===ui.year));
 const buildPapers=items=>{
  const paperMap=new Map();
  for(const q of items){
   const {year,tier,date,shift}=paperMeta(q),kind=kinds(q);
   const pKey=JSON.stringify([q.exam,year,date,shift,tier,kind]);
   if(!paperMap.has(pKey)){
    const shiftName=shiftLabel(shift);
    const isDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date));
    const baseTitle=kind==='Practice'?'Practice set':parts(isDate?dateText(date,true):year,shiftName)||'Imported questions';
    const title=parts(!exam&&q.exam,baseTitle);
    const kicker=parts(kind,isDate?dateText(date):year,shiftName,tier);
    const sort=parts(date||'0000',shift,tier,q.exam||'');
    paperMap.set(pKey,{key:pKey,title,kicker,date:isDate?date:'',year,tier,shift:shiftName,kind,sort,questions:[]});
   }
   paperMap.get(pKey).questions.push(q);
  }
  return [...paperMap.values()].sort((a,b)=>b.sort.localeCompare(a.sort,'en',{numeric:true}));
 };
 const yearPool=qs.filter(q=>!ui.year||paperMeta(q).year===ui.year);
 const fullPapers=buildPapers(yearPool);
 const papers=buildPapers(pool);
 const chapterMap=new Map();
 for(const q of pool){
  const sub=subjectOf(q);
  const cName=q.chapter||'Unclassified';
  const cKey=JSON.stringify([sub,cName]);
  if(!chapterMap.has(cKey)){
   chapterMap.set(cKey,{key:cKey,chapter:cName,title:cName,subject:sub,questions:[]});
  }
  chapterMap.get(cKey).questions.push(q);
 }
 const allChapters=[...chapterMap.values()].sort((a,b)=>a.chapter.localeCompare(b.chapter,'en',{numeric:true}));
 const subjectOrder=[...subjects,...[...counts.keys()].filter(s=>!subjects.includes(s))];
 const chapterGroups=[];
 for(const sub of subjectOrder){
  const items=allChapters.filter(c=>c.subject===sub);
  if(!items.length)continue;
  const subQuestions=items.flatMap(c=>c.questions);
  chapterGroups.push({subject:sub,questions:subQuestions,chapters:items});
 }
 const list=ui.tab==='chapters'?allChapters:ui.tab==='papers'?papers:fullPapers;
 const selected=ui.tab==='mixed'?{title:(ui.subject||'All subjects')+' · Mixed',questions:pool}:list.find(row=>row.key===ui.pick)||list[0];
 ui.pick=selected?.key||'';
 const sizes=[5,10,15,20,25,50,100].filter(n=>n<pool.length).concat(pool.length?pool.length:[]);
 if(!sizes.includes(ui.count))ui.count=pool.length?Math.min(25,pool.length):0;
 const size=ui.tab==='mixed'?ui.count:selected?.questions.length||0;
 if(!ui.minutes)ui.minutes=Math.min(360,Math.max(1,size));
 return {years,counts,pool,fullPapers,papers,chapterGroups,allChapters,list,selected,size,sizes};
}
export function mix(pool,count){
 const bySubject=new Map();
 for(const q of pool){
  const s=subjectOf(q);
  if(!bySubject.has(s))bySubject.set(s,[]);
  bySubject.get(s).push(q);
 }
 let blocks=[...bySubject.values()].map(b=>shuffle(b)),out=[];
 while(out.length<count&&blocks.length){
  for(const block of shuffle(blocks))if(out.length<count)out.push(block.pop());
  blocks=blocks.filter(block=>block.length);
 }
 return shuffle(out);
}
export function setup(ui,model){
 const {selected,size}=model;
 if(!size)return '';
 const exam=ui.mode==='exam';
 return `<div class="between sheet-head"><h2>Test settings</h2>${close()}<span class="desk">${ic('settings',20)}</span></div>
 <div><h3>${esc(selected.title)}</h3><div class="sub">${quantity(size)} &nbsp; · &nbsp; ${marks(size,ui.gain)} marks</div></div><hr>
 <div><div class="label">Test mode</div><div class="seg">${['Exam','Practice'].map((m,i)=>button(ic(i?'pen':'clock',16)+m,'mode:'+m.toLowerCase(),exam===(i===0)?'on':'',`aria-pressed="${exam===(i===0)}"`)).join('')}</div>
 <small>${exam?'Timed test with answers after submission.':'Untimed with instant answer feedback.'}</small></div>
 ${exam?`<div class="between label">Duration<div class="step">${button('−','minutes:-1','','aria-label="Decrease minutes"')}<input id="minute" type="number" min="1" max="360" aria-label="Minutes" value="${ui.minutes}">min${button('+','minutes:1','','aria-label="Increase minutes"')}</div></div>`:''}
 <div class="between label scoring"><label>Correct <select id="gain" aria-label="Marks per correct answer">${[1,2,3,4].map(v=>option(v,'+'+v,ui.gain)).join('')}</select></label>
 <label>Wrong <select id="loss" aria-label="Penalty per wrong answer">${[0,.25,.5,1].map(v=>option(v,v?'−'+v:'0',ui.loss)).join('')}</select></label></div>
 ${button('Start test '+ic('arrow'),'begin','wide primary')}`;
}
export function dock(ui,model){
 return `<div><b>${esc(model.selected.title)}</b><small>${quantity(model.size)} · ${mode(ui)}</small></div>${button('Set up '+ic('arrow'),'show-sheet','primary')}`;
}
const idKey=qs=>qs.map(q=>q.id).sort().join(',');
const matchesWords=(words,...fields)=>{
 if(!words.length)return true;
 const hay=fields.filter(Boolean).join(' ').toLowerCase();
 return words.every(w=>hay.includes(w));
};
export function renderCatalogBody({done,ui,model}){
 const {papers,chapterGroups,pool,sizes}=model;
 const view=ui.tab||'all';
 const words=(ui.search||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
 const seen=new Set();
 const scores=new Map();
 for(const a of done){
  a.questions.forEach((q,i)=>{if(a.answers[i]!=null)seen.add(q.id);});
  const key=idKey(a.questions);
  if(!scores.has(key))scores.set(key,a);
 }
 const showFull=view==='all';
 const showSectional=view==='papers';
 const showPapers=showFull||showSectional;
 const showChapters=view==='chapters';
 const showMixed=view==='mixed';
 const sourcePapers=showFull?(model.fullPapers||papers):papers;
 const filteredPapers=sourcePapers.map((p,idx)=>({...p,idx})).filter(p=>matchesWords(words,p.title,p.kicker,p.date,p.shift,p.tier,p.kind));
 const filteredGroups=chapterGroups.map((g,sIdx)=>{
  const matchedChapters=g.chapters.map((c,cIdx)=>({...c,cIdx})).filter(c=>matchesWords(words,c.chapter,g.subject));
  return {...g,sIdx,matchedChapters};
 }).filter(g=>g.matchedChapters.length>0);
 const paperLimit=12;
 const visiblePapers=ui.showAllPapers||words.length||showSectional?filteredPapers:filteredPapers.slice(0,paperLimit);

 let out='';
 if(showPapers){
  const heading=showFull?'Full-length':'Sectional';
  const sub=filteredPapers.length+' '+(filteredPapers.length===1?'paper':'papers')+(ui.year?' in '+esc(ui.year):'')+(showSectional&&ui.subject?' · '+esc(ui.subject):'');
  const paperCards=visiblePapers.map(p=>{
   const last=scores.get(idKey(p.questions));
   const partial=p.kind==='PYQ'&&p.questions.length<25;
   const estMin=Math.min(360,Math.max(1,p.questions.length));
   const meta=parts(p.questions.length+' Qs',estMin+' min',partial&&'Partial',last?scoreAttempt(last).score+'/'+marks(last.questions.length,last.positive)+' last':'Not started');
   return `<button type="button" class="paper-card" data-action="open-paper:${p.idx}">
    <div class="card-kicker">${esc(p.kicker)}</div>
    <h3>${esc(p.title)}</h3>
    <div class="card-foot"><span class="card-meta tabular">${esc(meta)}</span><span class="card-cta">Start ${ic('arrow',15)}</span></div>
   </button>`;
  }).join('');
  out+=`<section class="catalog-section" aria-label="${showFull?'Full-length papers':'Sectional papers'}">
   <div class="section-bar"><div><h2>${heading}</h2><p class="section-sub">${sub}</p></div></div>
   ${filteredPapers.length?`<div id="list" class="paper-grid">${paperCards}</div>
   ${!ui.showAllPapers&&!words.length&&showFull&&filteredPapers.length>paperLimit?`<div class="show-more-row">${button('Show all '+filteredPapers.length+' papers','toggle-all-papers','plain')}</div>`:''}
   ${ui.showAllPapers&&!words.length&&showFull&&filteredPapers.length>paperLimit?`<div class="show-more-row">${button('Show fewer papers','toggle-all-papers','plain')}</div>`:''}`:
   `<div class="empty-inline"><h3>No matching papers</h3><p>${words.length?'Try a different search term or clear your filters.':ui.year?'Try another year or clear the year filter.':showSectional&&ui.subject?'Try another subject or add questions in Workspace.':'No papers are available for this exam yet.'}</p><div class="line">${words.length?button('Clear search','clear-search','plain'):''}${ui.year?button('Clear year','clear-year','plain'):showSectional&&ui.subject?button('All subjects','subject:0','plain'):''}</div></div>`}
  </section>`;
 }

 if(showChapters){
  const totalChaps=filteredGroups.reduce((n,g)=>n+g.matchedChapters.length,0);
  const expandedSet=ui.expandedSubjects instanceof Set?ui.expandedSubjects:new Set();
  const accordions=filteredGroups.map((g,pos)=>{
   const open=words.length>0||expandedSet.has(g.subject)||(!ui.accordionTouched&&pos===0);
   const attemptedInSub=g.questions.filter(q=>seen.has(q.id)).length;
   const pct=g.questions.length?Math.round(100*attemptedInSub/g.questions.length):0;
   const panelId='acc-'+g.sIdx;
   const chapCards=g.matchedChapters.map(c=>{
    const last=scores.get(idKey(c.questions));
    const cDone=c.questions.filter(q=>seen.has(q.id)).length;
    const cMeta=parts(c.questions.length+' Qs',last?scoreAttempt(last).score+'/'+marks(last.questions.length,last.positive)+' last':cDone?cDone+' attempted':'Not started');
    return `<button type="button" class="chapter-card" data-action="open-chapter:${g.sIdx}:${c.cIdx}">
     <div class="chapter-copy"><h4>${esc(c.chapter)}</h4><span class="card-meta tabular">${esc(cMeta)}</span></div>
     <span class="card-cta">Drill ${ic('arrow',14)}</span>
    </button>`;
   }).join('');
   return `<div class="accordion-item ${open?'is-open':''}">
    <button type="button" class="accordion-trigger" data-action="toggle-subject:${esc(encodeURIComponent(g.subject))}" aria-expanded="${open}" aria-controls="${panelId}">
     <span class="acc-title"><strong>${esc(g.subject)}</strong><small class="tabular">${g.matchedChapters.length} ${g.matchedChapters.length===1?'chapter':'chapters'} · ${g.questions.length} Qs${attemptedInSub?' · '+pct+'% attempted':''}</small></span>
     <span class="acc-icon" aria-hidden="true">${ic(open?'chevronUp':'chevronDown',18)}</span>
    </button>
    <div id="${panelId}" class="accordion-body" ${open?'':'hidden'}><div class="chapter-grid">${chapCards}</div></div>
   </div>`;
  }).join('');
  out+=`<section class="catalog-section" aria-label="Sectional and chapter drills">
   <div class="section-bar"><div><h2>Sectional &amp; Chapter Drills</h2><p class="section-sub tabular">${filteredGroups.length} ${filteredGroups.length===1?'subject':'subjects'} · ${totalChaps} ${totalChaps===1?'chapter':'chapters'}</p></div></div>
   ${filteredGroups.length?`<div class="accordion-list">${accordions}</div>`:
   `<div class="empty-inline"><h3>No matching chapters</h3><p>Try clearing your search or choosing another subject.</p><div class="line">${words.length?button('Clear search','clear-search','plain'):''}${ui.subject?button('All subjects','subject:0','plain'):''}</div></div>`}
  </section>`;
 }

 if(showMixed){
  const maxPool=pool.length;
  out+=`<section class="catalog-section" aria-label="Mixed practice builder">
   <div class="mixed-band">
    <div class="mixed-copy">
     <div class="kicker-line">Flexible Drill</div>
     <h2>Mixed Practice</h2>
     <p>Sample unique questions without replacement from ${quantity(maxPool)}${ui.subject?' in '+esc(ui.subject):' across available subjects'}${ui.year?' ('+esc(ui.year)+')':''}.</p>
    </div>
    <div class="mixed-controls">
     ${maxPool?`<label class="mixed-field"><span>Questions</span><select id="mixed-count" aria-label="Question count">${sizes.map(v=>option(v,v+' Qs',ui.count)).join('')}</select></label>
     ${button('Configure mixed '+ic('arrow',16),'configure-mixed','primary')}`:
     `<span class="muted">No questions in this selection</span>`}
    </div>
   </div>
  </section>`;
 }

 if(!words.length&&(showPapers||showChapters))return out;
 if(!filteredPapers.length&&!filteredGroups.length&&!showMixed){
  return out+`<div id="no-test" class="empty-inline"><h3>No matches</h3><div>${button('Clear search','clear-search','plain')}</div></div>`;
 }
 return out;
}
export function testsPage({qs,done,live,ui,model,exam,saved,warning=''}){
 const {years,counts}=model;
 const seen=new Set();
 let totalAns=0,totalRight=0;
 for(const a of done){
  a.questions.forEach((q,i)=>{
   const ans=a.answers[i];
   if(ans!=null){seen.add(q.id);totalAns++;if(ans===q.correct)totalRight++;}
  });
 }
 const attemptedCount=qs.filter(q=>seen.has(q.id)).length;
 const percent=qs.length?Math.round(100*attemptedCount/qs.length):0;
 const accuracy=totalAns?Math.round(100*totalRight/totalAns):null;
 const extra=[...counts.keys()].filter(s=>!subjects.includes(s));
 const subjectCount=subjects.length+extra.length;
 const options=['',...subjects,...extra];
 const view=ui.tab||'all';
 const tabList=[['all','Full-length'],['papers','Sectional'],['chapters','Chapters'],['mixed','Mixed']];

 return `<main class="wrap tests" aria-label="Tests overview">${warning}
 <section class="hero" aria-label="Overview">${art}
  <div class="hero-main">
   <div class="eyebrow">SSC Flix · Home</div>
   <h1>${esc(exam||'All exams')}</h1>
   <div class="hero-stats" aria-label="Overview counts">
    <div class="hero-stat"><strong class="tabular">${subjectCount.toLocaleString('en-IN')}</strong><span>${subjectCount===1?'Subject':'Subjects'}</span></div>
    <div class="hero-stat"><strong class="tabular">${qs.length.toLocaleString('en-IN')}</strong><span>${qs.length===1?'Question':'Questions'}</span></div>
    <div class="hero-stat"><strong class="tabular">${done.length.toLocaleString('en-IN')}</strong><span>Completed</span></div>
   </div>
   <div class="coverage">
    <div class="coverage-head"><small class="tabular">${attemptedCount.toLocaleString('en-IN')} of ${qs.length.toLocaleString('en-IN')} attempted</small><strong class="coverage-pct tabular">${percent}%</strong></div>
    <div class="track" role="progressbar" aria-label="Question coverage" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><div style="width:${percent}%"></div></div>
   </div>
  </div>
 </section>
 ${live?`<div class="between resume-banner"><div><strong>${esc(live.title)}</strong><small class="tabular">${live.answers.filter(x=>x!=null).length} of ${live.questions.length} answered · ${live.deadline?'Timer running':live.paused?'Paused':'In progress'}</small></div>${button('Resume test '+ic('arrow',16),'resume:'+live.id,'primary')}</div>`:''}
 <div class="catalog-tools">
  <div class="toolbar-row">
   <div class="tabs" role="tablist" aria-label="Catalog sections">${tabList.map(([key,label])=>button(label,'tab:'+key,view===key?'on':'',`role="tab" aria-selected="${view===key}"`)).join('')}</div>
   <div class="toolbar-filters">
    <select id="pyq-year" aria-label="Paper year" ${years.length?'':'hidden'}>${option('','All years',ui.year)}${years.map(y=>option(y,y,ui.year)).join('')}</select>
    <label class="catalog-search">${ic('search',16)}<input type="search" id="find-test" aria-label="Search papers and chapters" placeholder="Search papers or chapters" value="${esc(ui.search||'')}" autocomplete="off"></label>
   </div>
  </div>
  ${view==='all'?'':`<div class="subjects" id="pyq-subject" role="group" aria-label="Sectional PYQs">${options.map((s,k)=>button(`<span class="subj-label">${esc(s||'All subjects')}</span><span class="subj-count tabular">${k?counts.get(s)||0:qs.length}</span>`,'subject:'+k,'subject '+(ui.subject===s?'on':''),`aria-pressed="${ui.subject===s}"`)).join('')}</div>`}
 </div>
 <div id="catalog-content" class="catalog-stack">${renderCatalogBody({done,ui,model})}</div>
 <div id="no-test" hidden class="empty-inline"><h3>No matches</h3><div>${button('Clear search','clear-search','plain')}</div></div>
 <section class="snapshot-strip" aria-label="Your study snapshot">
  <div class="snapshot-metrics">
   <div class="snap-cell"><strong class="tabular">${qs.length.toLocaleString('en-IN')}</strong><span>questions in bank</span></div>
   <div class="snap-cell"><strong class="tabular">${attemptedCount.toLocaleString('en-IN')}</strong><span>questions attempted</span></div>
   <div class="snap-cell"><strong class="tabular">${accuracy==null?'—':accuracy+'%'}</strong><span>overall accuracy</span></div>
  </div>
  <div class="snapshot-links">${button('My Tests '+ic('arrow',14),'go:tests','flat')}${button('Open mistake notebook '+ic('arrow',14),'go:notebook','flat')}</div>
 </section>
 </main>`;
}

export const elapsed=a=>(a.times||[]).reduce((sum,t)=>sum+t,0);
const status=(a,i,review)=>{
 const answered=a.answers[i]!=null;
 if(review)return answered?(a.answers[i]===a.questions[i].correct?'done':'skip'):'';
 if(a.marked[i])return answered?'marked':'flag';
 return answered?'done':a.seen?.[i]?'skip':'';
};
export function legend(a,review=false){
 const labels=review?{done:'Correct',skip:'Wrong','':'Skipped'}:{done:'Answered',skip:'Unanswered',flag:'Marked',marked:'Marked + done','':'Unvisited'};
 const counts={};
 a.questions.forEach((q,i)=>{const k=status(a,i,review);counts[k]=(counts[k]||0)+1;});
 return `<div class="legend">${Object.entries(labels).map(([k,label])=>`<span><i class="${k}"></i><b>${counts[k]||0}</b> ${label}</span>`).join('')}</div>`;
}
export function indices(a,filter='All'){
 return a.questions.map((_,i)=>i).filter(i=>filter==='All'||(filter==='Marked'?a.marked[i]:status(a,i,true)===({Correct:'done',Wrong:'skip',Skipped:''})[filter]));
}
function promptText(value,math=false){
 const render=math?renderMathText:esc;
 const [lead,...rows]=String(value).split('\n');
 if(!rows.length||!rows.every(row=>/^([0-9?]+ \| )+[0-9?]+$/.test(row)))return render(value);
 return render(lead)+'<table class="number-grid" aria-label="Number grid"><tbody>'+rows.map(row=>'<tr>'+row.split(' | ').map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
export function paperImage(q,n,zoom=false){
 const src=q.paperImages?.[n];
 const text=n?q.options[n-1]:q.prompt;
 const math=subjectOf(q)==='Maths';
 if(!src)return n?(math?renderMathText(text):esc(text)):promptText(text,math);
 const mixed=q.sourceText==='text-v1';
 const description=mixed&&!n?q.chapter+' diagram':text;
 return `${mixed&&!n?promptText(text,math):''}<span class="scanbox ${zoom?'zoom':''}"><img class="scan" src="data:image/webp;base64,${esc(src)}" alt="${esc(description)}" loading="lazy"></span>`;
}
export function questionPage({a,i,review,filter,dark,lang,zoom,bookmarked}){
 const original=a.questions[i],ans=a.answers[i],marked=a.marked[i],practice=a.mode==='practice';
 const reveal=review||practice&&ans!=null;
 const q=localized(original,lang),section=!review&&a.sections?.[a.sectionIndex];
 const shown=indices(a,review?filter:'All'),index=shown.indexOf(i);
 const last=section?i===section.end:index===shown.length-1;
 const moreSections=section&&a.sectionIndex<a.sections.length-1;
 const finish=review?'review:'+a.id:moreSections?'section-next':'submit';
 const prev=button(ic('back')+' Prev','prev','',index===0||section&&i===section.start?'disabled':'');
 const next=button((last?(review?'Results':moreSections?'Finish section':'Finish'):review||practice?'Next':'Save &amp; next')+' '+ic('arrow',16),last?finish:'next','primary');
 const position=review&&filter!=='All'?(index+1)+'/'+shown.length:(i+1)+'/'+a.questions.length;
 const jump=button(ic('grid')+' '+position,'show-sheet','flat palette-opener',`aria-label="Question palette, ${position}" aria-haspopup="dialog"`);
 const submit=button(review?'View results':moreSections?'Finish section':'Submit test',finish,'wide plain');
 const answered=a.answers.filter(v=>v!=null).length;
 const fullscreen=typeof document!=='undefined'&&document.fullscreenElement;
 const fullscreenButton=typeof document!=='undefined'&&document.fullscreenEnabled?button(ic(fullscreen?'shrink':'expand',18),'fullscreen','flat desk',`title="${fullscreen?'Exit full screen':'Full screen'}" aria-label="${fullscreen?'Exit full screen':'Full screen'}"`):'';
 const top=review?button(ic('back')+' Results','review:'+a.id,'flat'):`<div class="row"><span class="inline timer">${ic('clock')}<span id="clock">${fmt(practice?elapsed(a):a.deadline-Date.now()+999)}</span></span>${button(ic('pause')+' Pause','pause','flat')}</div>`;
 const filters=review?`<select id="review-filter" aria-label="Review filter">${['All','Correct','Wrong','Skipped','Marked'].map(f=>{
  const n=indices(a,f).length;return n?option(f,f+' ('+n+')',filter):'';
 }).join('')}</select>`:'';
 const kind=kinds(q);
 const source=kind==='Practice'?'Original practice question':parts(q.date?dateText(q.date):q.year,shiftLabel(q.shift),kind==='PYQ'?parts(q.num&&'Q. '+q.num,q.page&&'p. '+q.page):kind);
 const formats=[['en','English']];
 if(q.hi)formats.push(['hi','हिन्दी']);
 const math=subjectOf(q)==='Maths';
 const scan=Array.isArray(q.paperImages)&&q.paperImages.length===5&&(q.sourceText==='text-v1'||!(lang==='hi'&&q.hi));
 const image=n=>paperImage(q,n,zoom);
 const label=review?'Answer review':mode(a)+' mode';
 return `<header class="runner-header"><div class="wrap between examnav">${logo}
 <div class="runner-progress desk"><div class="track"><div style="width:${100*(review?index+1:answered)/shown.length}%"></div></div>
 <small>${review?(index+1)+' of '+shown.length+' in review':answered+' of '+a.questions.length+' answered'}</small></div>
 <div class="row tools">${top}${fullscreenButton}${theme(dark)}</div></div>
 <div class="track mob" aria-hidden="true"><div style="width:${100*(review?index+1:answered)/shown.length}%"></div></div></header>
 <main class="wrap exam" aria-label="${label.toUpperCase()}">
 <div class="between exam-title"><div><h3>${esc(a.title)}</h3><small>${label} · ${esc(q.exam)} · ${esc(subjectOf(q))}${section?' · Section '+(a.sectionIndex+1)+' of '+a.sections.length:''}</small></div><div class="row title-tools">${filters}${review?'':button(moreSections?'Finish section':'Submit',finish,'plain mob')}</div></div>
 <div class="layout"><section class="card question"><div class="between question-head"><div class="row"><h3>Question ${i+1}</h3><span class="pill plus">+${a.positive}</span><span class="pill minus">−${a.negative}</span></div>
 ${formats.length>1?`<select aria-label="Question format" id="question-format">${formats.map(([v,l])=>option(v,l,lang)).join('')}</select>`:''}</div>
 <div class="source between"><div class="sub">${esc(source)}</div>
 ${bookmarked==null?'':button(ic('bookmark',19),'bookmark:'+q.id,'flat save-question',`aria-label="Bookmark" aria-pressed="${bookmarked}" title="${bookmarked?'Remove bookmark':'Bookmark'}"`)}</div>
 ${scan?`<div class="between"><small>${zoom?'Scroll sideways for wide questions.':'Original figure'}</small>${button(zoom?'Fit width':'Enlarge','zoom','flat')}</div>`:''}
 <div tabindex="-1" class="prompt">${scan?image(0):promptText(q.prompt,math)}</div><div class="opts">
 ${q.options.map((o,j)=>button(`<span>${'ABCD'[j]}</span>${scan&&q.paperImages[j+1]?image(j+1):'<span>'+(math?renderMathText(o):esc(o))+'</span>'}${reveal&&j===q.correct?'<b>✓</b>':reveal&&j===ans?'<b>✕</b>':ans===j?'<b>'+ic('check',20)+'</b>':''}`,'answer:'+j,'choice '+(reveal?(j===q.correct?'right':j===ans?'wrong':''):ans===j?'on':''),`aria-pressed="${j===ans}" ${reveal?'disabled':''}`)).join('')}</div>
 ${reveal?`<div class="review" role="status"><b class="${ans===q.correct?'good':ans==null?'':'bad'}">${ans===q.correct?'Correct · +'+a.positive:ans==null?'Skipped · 0':'Incorrect · −'+a.negative}</b> &nbsp; Your answer: ${ans==null?'—':'ABCD'[ans]} &nbsp; Key: ${'ABCD'[q.correct]}<small>${esc(q.chapter)} · ${fmt(a.times?.[i]||0)} spent ${marked?'· Marked for review':''}</small>${q.explanation?'<p class="sub">'+(math?renderMathText(q.explanation):esc(q.explanation))+'</p>':''}</div>`:''}
 <div class="foot">${review?'':`<div class="between question-tools">${button(ic('flag',16)+(marked?'Unmark':'Mark for review'),'mark',marked?'flag':'flat')}
 ${review||practice?'':button('Clear response','clear-answer','flat',ans==null?'disabled':'')}</div>`}<div class="between desk nav-buttons">${prev}${next}</div></div></section>
 <aside class="panel card palette" aria-label="Question palette"><div class="between sheet-head"><h3>Question palette</h3>${close()}</div>${legend(a,review)}<hr>
 <div class="nums">${shown.map(j=>button(j+1,'jump:'+j,status(a,j,review)+(j===i?' current':''),`aria-label="Question ${j+1}" ${j===i?'aria-current="step"':''} ${section&&(j<section.start||j>section.end)?'disabled':''}`)).join('')}</div>
 ${submit}<small>${review?'Review the key and your choice for each question.':practice?'First choice counts. Use the palette to revisit questions.':'Selections save immediately. Marked answers count towards your score.'}</small>
 </aside></div>
 <div class="dock mob between">${prev}${jump}${next}</div></main>`;
}
const showSubject=a=>{const set=new Set(a.questions.map(subjectOf));return set.size===1?[...set][0]:'All subjects';};
const totalMarks=a=>scoreAttempt(a).score+' / '+marks(a.questions.length,a.positive)+' marks';
export function results(a,details){
 const s=summary(a);
 const timedOut=a.timeout||a.deadline&&a.deadline===a.completed;
 const single=new Set(a.questions.map(subjectOf)).size===1;
 const rows=breakdown(a,'chapter').map(r=>`<div class="topic-row"><div class="between"><span>${esc(single?r.label.split(' · ').at(-1):r.label)}</span><b>${r.correct} / ${r.total} correct</b></div>
 <div class="track"><div style="width:${100*r.correct/r.total}%"></div><i style="width:${100*r.wrong/r.total}%"></i></div></div>`).join('');
 return `<main class="wrap gap results">
 <div class="between">${button(ic('back')+' My Tests','go:tests','flat')+button('Browse Home','go:home','plain')}</div>
 <div class="hero"><div class="eyebrow">${timedOut?'TIME UP':'TEST COMPLETE'} · ${mode(a).toUpperCase()}</div><h1>${totalMarks(a)}</h1>${esc(a.title)} · ${fmt(s.elapsed)} taken</div>
 <div class="card pad gap"><div class="stats"><div><small>Correct</small><b class="good">${s.correct}</b></div><div><small>Wrong</small><b class="bad">${s.wrong}</b></div><div><small>Skipped</small><b>${s.blank}</b></div><div><small>Accuracy</small><b>${s.accuracy==null?'—':s.accuracy+'%'}</b></div></div><hr>
 <div class="line">${button('Review answers '+ic('arrow'),'solutions:'+a.id,'primary')}${s.correct<a.questions.length?button('Retry wrong &amp; skipped','retry:missed'):''}</div>
 <small>+${a.positive} correct · −${a.negative} wrong · 0 skipped. ${esc([...new Set(a.questions.map(q=>q.exam))].join(', '))} · ${[...new Set(a.questions.map(kinds))].join(' + ')}</small></div>
 <section class="card pad gap breakdown"><h2>Chapter breakdown</h2>${rows}</section>
 <details class="card pad"><summary>Subject breakdown and more options</summary><div class="gap details-body">${details}
 <div class="line">${button('Mistake notebook','go:notebook','plain')}</div></div></details></main>`;
}
export function historyPage(exam,done,live,filter='all',page=0){
 const view=historyView([...done,...live],filter,page);
 const row=a=>{
  const active=a.status==='active',answered=a.answers.filter(x=>x!=null).length,total=a.questions.length;
  const label=active?(a.paused?'Paused':a.deadline?'Timer running':'In progress'):'Completed';
  return `<article class="history card pad between"><div class="history-info"><div class="history-title"><h3>${esc(a.title)}</h3><span class="attempt-status ${active?'pending':'completed'}">${label}</span></div>
  <small>${esc(showSubject(a))} · ${new Date(a.completed||a.started).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})} · ${mode(a)}</small>
  <small>${answered} of ${total} answered · ${fmt(elapsed(a))} elapsed</small>${active?`<div class="history-progress" role="progressbar" aria-label="Questions answered" aria-valuenow="${answered}" aria-valuemin="0" aria-valuemax="${total}"><span style="width:${total?answered/total*100:0}%"></span></div>`:''}</div>
  <div class="history-actions row">${!active?`<b class="history-score">${totalMarks(a)}</b>`:''}${button((active?'Resume':'Results')+' '+ic('arrow'),(active?'resume:':'review:')+a.id,active?'primary':'plain')}${button(ic('trash',17),'delete-a:'+a.id,'flat delete','aria-label="Delete attempt" title="Delete attempt"')}</div></article>`;
 };
 const tabs=[['all','All tests'],['completed','Completed tests'],['pending','Pending tests']].map(([key,label])=>button(esc(label)+` <span class="history-count">${view.counts[key]}</span>`,'history-filter:'+key,filter===key?'on':'',`aria-pressed="${filter===key}"`)).join('');
 const empty=filter==='pending'?['No pending tests','Unfinished and paused attempts will appear here.']:filter==='completed'?['No completed tests','Submit a test to see your results here.']:['No test history yet','Start a test to save your progress here.'];
 return `<main class="wrap history-page"><h1>Test history</h1><p class="sub">${esc(exam||'All exams')} · ${view.counts.all} saved attempts</p>
 <div class="history-filters tabs" role="group" aria-label="Filter test history">${tabs}</div>
 <div class="history-list">${view.rows.map(row).join('')||`<div class="history card pad gap"><h3>${empty[0]}</h3><p>${empty[1]}</p>${button('Browse tests','go:home','primary')}</div>`}</div>
 ${view.pages>1?`<div class="history-pagination between"><small>Page ${view.page+1} of ${view.pages} · ${view.total} attempts</small><div class="row">${button('Previous','history-page:'+(view.page-1),'plain',view.page===0?'disabled':'')}${button('Next','history-page:'+(view.page+1),'plain',view.page===view.pages-1?'disabled':'')}</div></div>`:''}</main>`;
}
