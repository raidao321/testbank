import {escapeHTML as esc,scoreAttempt} from './core.js';
import {renderMathText} from './math.js?v=26';
import {ic,logo} from './visuals.js?v=17';

const option=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
const qty=(n,label='question')=>n+' '+label+(n===1?'':'s');
const fmtDateTime=ts=>new Date(ts).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
const fmtDuration=ms=>{const s=Math.max(0,Math.floor((ms||0)/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
const elapsedOf=a=>(a.times||[]).reduce((sum,t)=>sum+(t||0),0);
const marksOf=(n,gain)=>Number((n*(gain||0)).toFixed(2));
const displayName=user=>{
 const email=String(user?.email||'').trim();
 if(user?.name&&String(user.name).trim())return String(user.name).trim();
 if(!email)return 'Student';
 const part=email.split('@')[0].replace(/[._-]+/g,' ').trim();
 return part?part.replace(/\b\w/g,c=>c.toUpperCase()):'Student';
};
const initials=user=>{
 const words=displayName(user).split(/\s+/).filter(Boolean);
 return (words.slice(0,2).map(w=>w[0].toUpperCase()).join('')||'S');
};
const normSubject=s=>{
 const v=String(s||'').trim()||'Unclassified';
 if(/math|quant|numerical|arithmetic/i.test(v))return 'Maths';
 if(/reason|general intelligence|logical ability/i.test(v))return 'Reasoning';
 if(/english/i.test(v))return 'English';
 if(/general awareness|general knowledge|general science|\bgk\b|\bgs\b|\bga\b/i.test(v))return 'General Awareness';
 return v;
};

export const TARGET_EXAMS=['SSC CGL','SSC CHSL','SSC CPO','SSC MTS','SSC GD','SSC Stenographer'];

export function sourceOfQuestion(q){
 return q?.demo||q?.kind==='Practice'?'Practice':q?.kind==='PYQ'?'PYQ':'Imported';
}

export function isTimeExpired(a){
 return Boolean(a?.status==='completed'&&(a.timeout||(a.deadline&&a.deadline===a.completed)));
}

export function classifyAttempt(a){
 const qs=a?.questions||[];
 const subjects=new Set(qs.map(q=>normSubject(q.subject)));
 const chapters=new Set(qs.map(q=>String(q.chapter||'').trim()).filter(Boolean));
 const title=String(a?.title||'');
 if((a?.sections?.length>=2)||subjects.size>=2||/\bfull\b/i.test(title))return {key:'full',label:'Full-length Test'};
 if(chapters.size===1&&!/\bsectional\b/i.test(title))return {key:'chapter',label:'Chapter Test'};
 return {key:'sectional',label:'Sectional Test'};
}

export function filterBookmarks(qs,filters={}){
 const bookmarked=(qs||[]).filter(q=>q.bookmarked);
 return bookmarked.filter(q=>{
  if(filters.exam&&String(q.exam||'')!==filters.exam)return false;
  if(filters.subject&&normSubject(q.subject)!==filters.subject)return false;
  if(filters.chapter&&String(q.chapter||'Unclassified')!==filters.chapter)return false;
  if(filters.source&&sourceOfQuestion(q)!==filters.source)return false;
  return true;
 });
}

export function leaderboardEntries({userName='You',exam='',attempts=[],range='all'}){
 const now=Date.now();
 const cutoff=range==='week'?now-7*86400000:range==='month'?now-30*86400000:0;
 const completed=attempts.filter(a=>a.status==='completed'&&(!cutoff||(a.completed||a.started)>=cutoff));
 let answered=0,correct=0,bestScore=0,bestMax=0;
 for(const a of completed){
  let right=0,wrong=0;
  a.questions.forEach((q,i)=>{
   const v=a.answers[i];
   if(v!=null){answered++;if(v===q.correct){correct++;right++;}else wrong++;}
  });
  const score=Math.round((right*(a.positive||2)-wrong*(a.negative||0.5))*100)/100;
  const max=a.questions.length*(a.positive||2);
  if(max&&score/max>=(bestMax?bestScore/bestMax:-1)){bestScore=score;bestMax=max;}
 }
 const accuracy=answered?Math.round(100*correct/answered):0;
 const mePct=bestMax?Math.round(100*Math.max(0,bestScore)/bestMax):0;
 const label=exam||'All exams';
 // Read-only benchmark peers provide ranking context inside this private single-owner workspace.
 const peers=[
  {name:'Aarav Sharma',exam:label,tests:14,accuracy:88,pct:86,benchmark:true},
  {name:'Priya Verma',exam:label,tests:11,accuracy:82,pct:79,benchmark:true},
  {name:'Rohan Nair',exam:label,tests:9,accuracy:76,pct:72,benchmark:true},
  {name:'Sneha Iyer',exam:label,tests:7,accuracy:71,pct:66,benchmark:true},
  {name:'Karan Patel',exam:label,tests:5,accuracy:64,pct:58,benchmark:true}
 ];
 const me={name:userName||'You',exam:label,tests:completed.length,accuracy,pct:mePct,isMe:true};
 return [...peers,me].sort((a,b)=>(b.pct-a.pct)||(b.accuracy-a.accuracy)||(b.tests-a.tests));
}

export function workspaceShell({route,content,exam,exams,dark,saved,user,profileOpen=false}){
 // Strict 5-item desktop sidebar as confirmed.
 const sidebarItems=[
  ['home','Home','home'],
  ['tests','My Tests','tests'],
  ['bookmarks','Bookmarks','bookmark'],
  ['leaderboard','Leaderboard','trophy'],
  ['preferences','Preferences','settings']
 ];
 const mobItems=[
  ['home','Home','home'],
  ['tests','My Tests','tests'],
  ['bookmarks','Bookmarks','bookmark'],
  ['leaderboard','Leaderboard','trophy'],
  ['more','More','more']
 ];
 const activeKey=route==='review'?'tests':route==='settings'?'preferences':route;
 const moreRoutes=['more','preferences','profile','help','notebook','progress'];
 const sideActive=key=>activeKey===key;
 const mobActive=key=>activeKey===key||(key==='more'&&moreRoutes.includes(activeKey));
 const name=displayName(user);
 const email=user?.email||'';

 return `<div class="ws-shell">
  <aside class="ws-sidebar" aria-label="Workspace navigation">
   <button type="button" class="side-brand" data-action="go:home" aria-label="SSC Flix home">${logo}</button>
   <nav class="side-nav" aria-label="Main">
    ${sidebarItems.map(([key,label,iconName])=>`<button type="button" class="side-link ${sideActive(key)?'on':''}" data-action="go:${key}" ${sideActive(key)?'aria-current="page"':''}>${ic(iconName,18)}<span>${label}</span></button>`).join('')}
   </nav>
  </aside>
  <div class="ws-body">
   <header class="ws-header">
    <div class="ws-header-left">
     <button type="button" class="brand-link mob-brand" data-action="go:home" aria-label="SSC Flix home">${logo}</button>
     <select id="target-exam" aria-label="Target exam">${option('','All exams',exam)}${exams.map(e=>option(e,e,exam)).join('')}</select>
    </div>
    <div class="ws-header-right">
     <button type="button" class="theme" data-action="theme" aria-label="Switch to ${dark?'light':'dark'} mode" title="Switch theme">${ic(dark?'sun':'moon',18)}</button>
     <div class="avatar-wrap">
      <button type="button" class="avatar-btn" data-action="toggle-profile" aria-haspopup="menu" aria-expanded="${profileOpen}" aria-label="Account and workspace menu" title="${esc(email||name)}">${esc(initials(user))}</button>
      ${profileOpen?`<div class="profile-menu card" role="menu" aria-label="Profile and study tools">
       <div class="profile-menu-head">
        <strong>${esc(name)}</strong>
        <small>${esc(email)}</small>
       </div>
       <hr>
       <button type="button" role="menuitem" data-action="go:profile">${ic('user',16)} Profile</button>
       <button type="button" role="menuitem" data-action="go:preferences">${ic('settings',16)} Preferences</button>
       <hr>
       <button type="button" role="menuitem" data-action="go:notebook">${ic('notebook',16)} Mistake Notebook</button>
       <button type="button" role="menuitem" data-action="go:progress">${ic('chart',16)} Progress</button>
       <hr>
       <button type="button" role="menuitem" data-action="go:help">${ic('help',16)} Help &amp; Support</button>
       <button type="button" role="menuitem" class="danger-item" data-action="signout-prompt">${ic('logout',16)} Sign out</button>
      </div>`:''}
     </div>
    </div>
   </header>
   <div class="ws-main">${content}</div>
  </div>
  <nav class="mob-bottom-nav" aria-label="Mobile navigation">
   ${mobItems.map(([key,label,iconName])=>`<button type="button" class="mob-nav-btn ${mobActive(key)?'on':''}" data-action="go:${key}" ${mobActive(key)?'aria-current="page"':''}>${ic(iconName,19)}<span>${label}</span></button>`).join('')}
  </nav>
 </div>`;
}

export function myTestsView({exam,done=[],live=[],statusFilter='all',sourceFilter='all'}){
 const all=[...live,...done].sort((a,b)=>(b.completed||b.started)-(a.completed||a.started));
 const bySource=sourceFilter==='all'?all:all.filter(a=>classifyAttempt(a).key===sourceFilter);
 const counts={
  all:bySource.length,
  'in-progress':bySource.filter(a=>a.status==='active').length,
  completed:bySource.filter(a=>a.status==='completed').length
 };
 const shown=bySource.filter(a=>statusFilter==='all'||(statusFilter==='in-progress'?a.status==='active':a.status==='completed'));
 const statusTabs=[
  ['all','All Attempts',counts.all],
  ['in-progress','In Progress',counts['in-progress']],
  ['completed','Completed',counts.completed]
 ];
 const sourceTabs=[
  ['all','All'],
  ['full','Full-length Test'],
  ['sectional','Sectional Test'],
  ['chapter','Chapter Test']
 ];
 const hasFilters=statusFilter!=='all'||sourceFilter!=='all';

 const row=a=>{
  const active=a.status==='active';
  const expired=isTimeExpired(a);
  const kind=classifyAttempt(a);
  const answered=(a.answers||[]).filter(x=>x!=null).length;
  const total=(a.questions||[]).length;
  const subjSet=new Set((a.questions||[]).map(q=>normSubject(q.subject)));
  const subjectLabel=subjSet.size===1?[...subjSet][0]:'All subjects';
  const examSet=[...new Set((a.questions||[]).map(q=>q.exam).filter(Boolean))];
  const modeLabel=a.mode==='practice'?'Practice':'Exam';
  const stateLabel=active?(a.paused?'Paused':a.deadline?'Timer running':'In progress'):'Completed';
  const s=!active?scoreAttempt(a):null;
  const max=marksOf(total,a.positive);
  const answeredCount=s?s.correct+s.wrong:answered;
  const accuracy=s&&answeredCount?Math.round(100*s.correct/answeredCount):null;
  const rightPct=s&&total?Math.round(1000*s.correct/total)/10:0;
  const wrongPct=s&&total?Math.round(1000*s.wrong/total)/10:0;
  const blankPct=s&&total?Math.max(0,Math.round(1000*(total-s.correct-s.wrong)/total)/10):0;
  const progPct=total?Math.round(100*answered/total):0;

  return `<article class="card attempt-card ${active?'is-active':'is-done'}">
   <div class="attempt-card-head">
    <div class="attempt-heading">
     <div class="attempt-title-line">
      <h3>${esc(a.title)}</h3>
      <span class="attempt-state ${active?'is-active':'is-done'}">${stateLabel}</span>
      ${expired?`<span class="time-expired-label" role="note">${ic('clock',13)} Time Expired</span>`:''}
     </div>
     <div class="attempt-meta tabular">
      <span>${esc(kind.label)}</span>
      <span aria-hidden="true">·</span>
      <span>${esc(examSet.length?examSet.join(', '):subjectLabel)}</span>
      <span aria-hidden="true">·</span>
      <span>${esc(subjectLabel)}</span>
      <span aria-hidden="true">·</span>
      <span>${esc(fmtDateTime(a.completed||a.started))}</span>
      <span aria-hidden="true">·</span>
      <span>${modeLabel}</span>
     </div>
    </div>
    ${!active?
     `<div class="attempt-score-box tabular">
      <strong>${s.score}<span class="score-max">/${max}</span></strong>
      <small>${accuracy==null?'No answers':accuracy+'% accuracy'}</small>
     </div>`:
     `<div class="attempt-score-box is-progress tabular">
      <strong>${answered}<span class="score-max">/${total}</span></strong>
      <small>answered</small>
     </div>`}
   </div>
   <div class="attempt-outcome">
    ${!active?
     `<div class="outcome-bar" role="img" aria-label="${s.correct} right, ${s.wrong} wrong, ${s.blank} skipped out of ${total} questions">
      ${rightPct?`<span class="seg-right" style="width:${rightPct}%"></span>`:''}
      ${wrongPct?`<span class="seg-wrong" style="width:${wrongPct}%"></span>`:''}
      ${blankPct?`<span class="seg-blank" style="width:${blankPct}%"></span>`:''}
     </div>
     <div class="outcome-legend tabular">
      <span class="leg-right"><i aria-hidden="true"></i><strong>${s.correct}</strong> right</span>
      <span class="leg-wrong"><i aria-hidden="true"></i><strong>${s.wrong}</strong> wrong</span>
      <span class="leg-blank"><i aria-hidden="true"></i><strong>${s.blank}</strong> skipped</span>
      <span class="leg-time">${fmtDuration(elapsedOf(a))} elapsed</span>
     </div>`:
     `<div class="attempt-progress-bar" role="progressbar" aria-label="Questions answered" aria-valuenow="${answered}" aria-valuemin="0" aria-valuemax="${total}"><span style="width:${progPct}%"></span></div>
     <div class="outcome-legend tabular">
      <span>${answered} of ${total} answered</span>
      <span class="leg-time">${fmtDuration(elapsedOf(a))} elapsed</span>
     </div>`}
   </div>
   <div class="attempt-card-foot">
    <div class="attempt-primary-actions">
     ${active?
      `<button type="button" class="primary" data-action="resume:${esc(a.id)}">Resume ${ic('arrow',15)}</button>`:
      `<button type="button" class="primary" data-action="review:${esc(a.id)}">View Result ${ic('arrow',15)}</button>
       <button type="button" class="attempt-subtle-btn" data-action="solutions:${esc(a.id)}">Review Answers</button>
       <button type="button" class="attempt-subtle-btn" data-action="reattempt:${esc(a.id)}">Reattempt</button>`}
    </div>
    <button type="button" class="icon-btn delete attempt-delete" data-action="delete-a:${esc(a.id)}" aria-label="Delete attempt" title="Delete attempt">${ic('trash',17)}</button>
   </div>
  </article>`;
 };

 return `<div class="ws-page tests-hub">
  <div class="page-heading">
   <div>
    <h1>My Tests</h1>
    <p>${esc(exam||'All exams')} · ${all.length} saved attempt${all.length===1?'':'s'} across full-length, sectional, and chapter tests.</p>
   </div>
  </div>
  <div class="attempt-controls">
   <div class="seg attempt-seg" role="tablist" aria-label="Attempt status">
    ${statusTabs.map(([key,label,count])=>`<button type="button" class="${statusFilter===key?'on':''}" role="tab" aria-selected="${statusFilter===key}" data-action="tests-status:${key}">${label} <span class="tab-count tabular">${count}</span></button>`).join('')}
   </div>
   <div class="source-filters" role="group" aria-label="Filter by test type">
    ${sourceTabs.map(([key,label])=>`<button type="button" class="chip-btn ${sourceFilter===key?'on':''}" aria-pressed="${sourceFilter===key}" data-action="tests-source:${key}">${label}</button>`).join('')}
   </div>
  </div>
  ${shown.length?`<div class="attempt-list">${shown.map(row).join('')}</div>`:
  `<div class="empty-inline">
   <h3>${all.length?'No matching attempts':'No test attempts yet'}</h3>
   <p>${all.length?'Adjust your status or test type filter to view other saved attempts.':'Start a paper, sectional set, or chapter drill from Home to track your attempts here.'}</p>
   <div class="line">
    ${hasFilters?`<button type="button" class="plain" data-action="tests-reset">Clear filters</button>`:''}
    <button type="button" class="primary" data-action="go:home">Open Home ${ic('arrow',15)}</button>
   </div>
  </div>`}
 </div>`;
}

export function bookmarksView({qs=[],exam='',filters={}}){
 const f={exam:filters.exam||'',subject:filters.subject||'',chapter:filters.chapter||'',source:filters.source||''};
 const bookmarked=qs.filter(q=>q.bookmarked);
 const exams=[...new Set(bookmarked.map(q=>String(q.exam||'').trim()).filter(Boolean))].sort();
 const examPool=f.exam?bookmarked.filter(q=>String(q.exam||'')===f.exam):bookmarked;
 const subjects=[...new Set(examPool.map(q=>normSubject(q.subject)))].sort();
 const subjPool=f.subject?examPool.filter(q=>normSubject(q.subject)===f.subject):examPool;
 const chapters=[...new Set(subjPool.map(q=>String(q.chapter||'Unclassified')))].sort();
 const sources=[...new Set(bookmarked.map(sourceOfQuestion))].sort();
 const shown=filterBookmarks(qs,f);
 const hasFilters=Boolean(f.exam||f.subject||f.chapter||f.source);

 return `<div class="ws-page">
  <div class="page-heading">
   <div>
    <h1>Bookmarks</h1>
    <p>${esc(exam||'All exams')} · ${qty(bookmarked.length)} saved${hasFilters?` · ${shown.length} matching`:''}</p>
   </div>
   ${shown.length?`<button type="button" class="primary" data-action="practice-bookmarks">${ic('arrow',16)} Practise saved (${shown.length})</button>`:''}
  </div>
  ${bookmarked.length?`<div class="bm-filter-bar card" role="region" aria-label="Filter bookmarks">
   <label class="field"><span>Exam</span><select id="bm-exam" aria-label="Filter bookmarks by exam">${option('','All exams',f.exam)}${exams.map(v=>option(v,v,f.exam)).join('')}</select></label>
   <label class="field"><span>Subject</span><select id="bm-subject" aria-label="Filter bookmarks by subject">${option('','All subjects',f.subject)}${subjects.map(v=>option(v,v,f.subject)).join('')}</select></label>
   <label class="field"><span>Chapter</span><select id="bm-chapter" aria-label="Filter bookmarks by chapter">${option('','All chapters',f.chapter)}${chapters.map(v=>option(v,v,f.chapter)).join('')}</select></label>
   <label class="field"><span>Source</span><select id="bm-source" aria-label="Filter bookmarks by source">${option('','All sources',f.source)}${sources.map(v=>option(v,v,f.source)).join('')}</select></label>
   ${hasFilters?`<button type="button" class="flat bm-clear-btn" data-action="clear-bm-filters">Clear filters</button>`:''}
  </div>`:''}
  ${shown.length?`<div class="card list-plain">${shown.map(q=>{
   const src=sourceOfQuestion(q);
   const meta=[q.exam,normSubject(q.subject),q.chapter,src,q.year].filter(Boolean).join(' · ');
   return `<article class="bm-row">
    <div class="bm-body">
     <div class="card-kicker">${esc(meta)}</div>
     <button type="button" class="bm-prompt-btn" data-action="preview-bookmark:${esc(q.id)}">${esc(q.prompt||'[Diagram question]')}</button>
    </div>
    <div class="row bm-actions">
     <button type="button" class="plain" data-action="preview-bookmark:${esc(q.id)}">Preview</button>
     <button type="button" class="icon-btn" data-action="bookmark:${esc(q.id)}" aria-label="Remove bookmark" aria-pressed="true" title="Remove bookmark">${ic('bookmark',18)}</button>
    </div>
   </article>`;
  }).join('')}</div>`:
  `<div class="empty-inline">
   <h3>${bookmarked.length?'No bookmarks match these filters':'No bookmarked questions'}</h3>
   <p>${bookmarked.length?'Try clearing one or more filters to see your saved questions.':'Tap the bookmark icon while attempting or reviewing any question to save it here for quick revision.'}</p>
   <div class="line">
    ${hasFilters?`<button type="button" class="plain" data-action="clear-bm-filters">Clear filters</button>`:''}
    <button type="button" class="primary" data-action="go:home">Browse tests ${ic('arrow',15)}</button>
   </div>
  </div>`}
 </div>`;
}

export function bookmarkPreviewContent({q}){
 const src=sourceOfQuestion(q);
 const meta=[q.exam,normSubject(q.subject),q.chapter,src,q.year,q.shift].filter(Boolean).join(' · ');
 const math=/math|quant|numerical|arithmetic/i.test(String(q.subject||''));
 const fmtText=t=>math?renderMathText(String(t||'')):esc(String(t||''));
 const opts=Array.isArray(q.options)?q.options:[];
 const correctIdx=Number.isInteger(q.correct)?q.correct:-1;
 return `<div class="bm-preview gap">
  <div class="bm-preview-meta">${esc(meta)}</div>
  <div class="bm-preview-prompt">${fmtText(q.prompt||'[Diagram question]')}</div>
  ${q.paperImages?.length?'<p class="sub">This question includes an original diagram. Open in Practice mode to view the full scan.</p>':''}
  <div class="bm-options" role="list" aria-label="Answer options">
   ${opts.map((opt,i)=>{
    const isCorrect=i===correctIdx;
    return `<div class="bm-option ${isCorrect?'is-correct':''}" role="listitem">
     <span class="bm-opt-key">${'ABCD'[i]}</span>
     <span class="bm-opt-text">${fmtText(opt)}</span>
     ${isCorrect?'<span class="bm-correct-tag">Correct</span>':''}
    </div>`;
   }).join('')}
  </div>
  <section class="bm-explanation" aria-label="Explanation">
   <h3>Explanation</h3>
   ${q.explanation?`<p>${fmtText(q.explanation)}</p>`:'<p class="muted">No explanation saved for this question yet.</p>'}
  </section>
  <div class="bm-preview-actions line">
   <button type="button" class="primary" data-action="practice-single:${esc(q.id)}">Practise this question ${ic('arrow',15)}</button>
   <button type="button" class="danger" data-action="bookmark:${esc(q.id)}">${ic('bookmark',16)} Remove bookmark</button>
  </div>
 </div>`;
}

export function leaderboardView({exam,done,user,range='all'}){
 const rows=leaderboardEntries({userName:displayName(user),exam,attempts:done,range});
 const ranges=[['all','All time'],['month','This month'],['week','This week']];
 return `<div class="ws-page">
  <div class="page-heading">
   <div><h1>Leaderboard</h1><p>${esc(exam||'All exams')} · Your real completed attempts alongside practice benchmarks.</p></div>
   <div class="seg compact-seg" role="group" aria-label="Timeframe">${ranges.map(([k,l])=>`<button type="button" class="${range===k?'on':''}" data-action="lb-range:${k}" aria-pressed="${range===k}">${l}</button>`).join('')}</div>
  </div>
  <div class="card lb-card">
   <div class="table-wrap"><table class="lb-table">
    <thead><tr><th>Rank</th><th>Student</th><th>Tests</th><th>Accuracy</th><th>Best Score %</th></tr></thead>
    <tbody>${rows.map((r,i)=>`<tr class="${r.isMe?'me-row':''}">
     <td class="tabular"><strong>#${i+1}</strong></td>
     <td><strong>${esc(r.name)}</strong>${r.isMe?' <span class="me-note">· You</span>':r.benchmark?' <span class="bench-note">· Benchmark</span>':''}</td>
     <td class="tabular">${r.tests}</td>
     <td class="tabular">${r.tests?r.accuracy+'%':'—'}</td>
     <td class="tabular"><strong>${r.tests?r.pct+'%':'—'}</strong></td>
    </tr>`).join('')}</tbody>
   </table></div>
  </div>
 </div>`;
}

export function preferencesView({user,prefs,exam,exams}){
 const allExams=[...new Set([...TARGET_EXAMS,...exams])].filter(Boolean);
 const name=displayName(user);
 return `<div class="ws-page ws-narrow">
  <div class="page-heading"><div><h1>Preferences</h1><p>Manage your exam focus, language, daily goal, appearance, and account.</p></div></div>
  <section class="card pad gap">
   <h2>Account</h2>
   <div class="between account-line">
    <div><strong>${esc(name)}</strong><small>${esc(user?.email||'')} · Private workspace</small></div>
    <div class="row"><button type="button" class="danger" data-action="signout-prompt">Sign out</button></div>
   </div>
  </section>
  <section class="card pad gap">
   <h2>Study preferences</h2>
   <form id="prefs-form" class="stack">
    <label class="field"><span>Default target exam</span><select name="targetExam">${option('','All exams',exam)}${allExams.map(e=>option(e,e,exam)).join('')}</select></label>
    <label class="field"><span>Question language</span><select name="lang"><option value="en" ${prefs.lang!=='hi'?'selected':''}>English</option><option value="hi" ${prefs.lang==='hi'?'selected':''}>Hindi when available</option></select></label>
    <label class="field"><span>Daily question goal</span><input name="goal" type="number" min="1" max="2000" value="${prefs.goal||25}" required></label>
    <label class="field"><span>Appearance</span><select name="theme">${[['system','System'],['light','Light'],['dark','Dark']].map(([v,l])=>option(v,l,prefs.theme||'system')).join('')}</select></label>
    <div class="actions"><button type="submit" class="primary">Save preferences</button></div>
   </form>
  </section>
  <section class="card pad gap">
   <h2>Install app</h2>
   <p class="sub">Use your browser’s Install or Add to Home Screen option for quick mobile access.</p>
   <div><button type="button" class="plain" data-action="install">Install SSC Flix</button></div>
  </section>
 </div>`;
}

export function profileView({user,prefs,qs,done,bookmarks}){
 const name=displayName(user);
 const lang=prefs.lang==='hi'?'Hindi (English fallback)':'English';
 return `<div class="ws-page ws-narrow">
  <div class="page-heading"><div><h1>Profile</h1><p>Your account summary and study totals.</p></div></div>
  <section class="card pad profile-card">
   <div class="profile-avatar">${esc(initials(user))}</div>
   <div><h2>${esc(name)}</h2><p class="sub">${esc(user?.email||'')}</p><small>Private cloud workspace</small></div>
  </section>
  <section class="card pad gap">
   <div class="metric-list">
    <div><span>Target exam</span><strong>${esc(prefs.targetExam||'All exams')}</strong></div>
    <div><span>Preferred language</span><strong>${esc(lang)}</strong></div>
    <div><span>Daily question goal</span><strong class="tabular">${prefs.goal||25} questions</strong></div>
    <div><span>Questions in bank</span><strong class="tabular">${qs.length}</strong></div>
    <div><span>Completed tests</span><strong class="tabular">${done.length}</strong></div>
    <div><span>Bookmarked questions</span><strong class="tabular">${bookmarks.length}</strong></div>
   </div>
   <div class="line"><button type="button" class="plain" data-action="go:preferences">Edit preferences</button><button type="button" class="danger" data-action="signout-prompt">Sign out</button></div>
  </section>
 </div>`;
}

export function helpView(){
 const faqs=[
  ['What is the difference between Home and My Tests?','Home contains the test catalogue with papers, chapter drills, and the mixed test builder. My Tests tracks all your saved attempts — filter by In Progress or Completed, inspect Time Expired auto-submissions, resume unfinished tests, view results, review answers, or reattempt.'],
  ['How do Exam Mode and Practice Mode differ?','Exam Mode runs a countdown timer and reveals answers after submission. Practice Mode is untimed and gives instant feedback and explanations on your first choice.'],
  ['Where are Mistake Notebook and Progress?','On desktop, open the avatar menu in the top-right header. On mobile, tap the More tab in the bottom navigation bar.'],
  ['How do Bookmarks work?','Tap the bookmark icon during any test or review to save a question. Open Bookmarks to filter by exam, subject, chapter, or source, preview the options and explanation in a modal, or practise your filtered set together.'],
  ['What are Benchmark rows on the Leaderboard?','Your row is calculated directly from your real completed attempts. Peer entries labeled Benchmark provide practice targets inside this private workspace.'],
  ['Can I use keyboard shortcuts during a test?','Yes. Press keys 1 to 4 to select options A to D, and Left/Right arrow keys to navigate between questions. Press Escape to close open menus or modals.']
 ];
 return `<div class="ws-page ws-narrow">
  <div class="page-heading"><div><h1>Help &amp; Support</h1><p>Quick answers about navigating SSC Flix, tests, and bookmarks.</p></div></div>
  <div class="faq-list">${faqs.map(([q,a],i)=>`<details class="faq-item" ${i===0?'open':''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  <div class="card pad gap">
   <h3>Need to manage your workspace?</h3>
   <div class="line">
    <button type="button" class="plain" data-action="go:preferences">Open Preferences</button>
    <button type="button" class="plain" data-action="go:tests">Open My Tests</button>
    <button type="button" class="plain" data-action="go:home">Back to Home</button>
   </div>
  </div>
 </div>`;
}

export function moreView({user}){
 const row=(label,sub,action,iconName,danger=false)=>`<button type="button" class="more-row ${danger?'danger-item':''}" data-action="${esc(action)}">${ic(iconName,19)}<div><strong>${label}</strong><small>${sub}</small></div>${ic('arrow',16)}</button>`;
 return `<div class="ws-page ws-narrow">
  <div class="page-heading"><div><h1>More</h1><p>${esc(user?.email||displayName(user))}</p></div></div>
  <div class="card more-list">
   ${row('Preferences','Target exam, language, theme and daily goal','go:preferences','settings')}
   ${row('Profile','Account details and study totals','go:profile','user')}
   ${row('Help / Support','FAQs and keyboard shortcuts','go:help','help')}
   ${row('Mistake Notebook','Revise wrong, skipped and slow items','go:notebook','notebook')}
   ${row('Progress','Streaks, daily goals and chapter trends','go:progress','chart')}
   ${row('Sign out','Leave your current session','signout-prompt','logout',true)}
  </div>
 </div>`;
}
