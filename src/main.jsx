import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, ClipboardCheck, FileUp, Layers, Moon, Search, Settings2, Sun } from 'lucide-react';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/noto-serif-sc';
import 'katex/dist/katex.min.css';
import { politics } from './data.js';
import { demoWords } from './vocab-data.js';
import { wordKey } from './vocab.js';
import { cnDate, dayDiff, flatten } from './core.js';
import { ChapterList, Empty, Finder, ImportBox, Modal, Practice, Rich, Roadmap, SectionTitle, Settings, Tutor, fmt, labels, presets } from './views.jsx';
import { ParticleBanner, PetDock } from './visuals.jsx';
import './styles.css';

const Vocabulary = lazy(() => import('./Vocabulary.jsx'));
const defaultConfig = {base:presets[0][1],model:presets[0][2]};
const initial = { books:[demoWords], currentBook:demoWords.id, wordProgress:{}, subjects:[politics], current:'politics', learned:{}, answers:{}, plans:{}, config:defaultConfig, pet:'auto', closed:true, dark:false };
const storage = 'yanxice.v1';
function initialStore() {
  try { const saved = JSON.parse(localStorage.getItem(storage)); return saved?.subjects?.length ? {...initial,...saved,pet:saved.pet==='penguin'?'whale':saved.pet??initial.pet} : initial; }
  catch { return initial; }
}
const getRoute = () => location.hash.replace(/^#\/?/,'') || 'today';

function Overview({ subject, learned, answers, plan, openImport, go }) {
  const lessons=flatten(subject,'lessons'), questions=flatten(subject,'questions');
  const learnedCount=lessons.filter(l=>learned[l.id]).length, correct=questions.filter(q=>answers[q.id]==='correct').length, wrong=questions.filter(q=>answers[q.id]==='wrong').length;
  const start=lessons.find(l=>!learned[l.id]) || lessons[0];
  const days=plan ? dayDiff(cnDate(),plan.date) : null;
  const [metric,setMetric] = useState('reading');
  const mastery = subject.chapters.map(c => {
    const total=metric==='reading'?c.lessons.length:c.questions.length;
    const done=metric==='reading'?c.lessons.filter(l=>learned[l.id]).length:c.questions.filter(q=>answers[q.id]==='correct').length;
    return { total, done, percent:total?Math.round(done*100/total):0 };
  });
  return <>
    <div className="edition"><span><i/> 《{subject.name}》备考手册</span><span>{subject.chapters.length} 章笔记 · {lessons.length} 个知识小节 · {questions.length} 道练习</span></div>
    <ParticleBanner/>
    <section className="intro" aria-label="备考工作台概览">
      <span className="folio" aria-hidden="true">01</span>
      <div className="intro-copy">
        <h1>把知识读懂，<br/><em>把考点练熟。</em></h1>
        <p className="english">Read with purpose. Practice with intent.</p>
        <p className="intro-desc">把讲义、笔记和题库放进同一本备考手册。从章节精读到闭卷自测，按自己的节奏，一科一科往前走。</p>
        <div className="button-row"><button className="pill primary" onClick={()=>go(start?'lesson/'+start.id:'practice')}>{start?(learnedCount?'继续精读':'开始第 1 节精读'):'开始刷题'} <ArrowRight size={16}/></button><button className="pill" onClick={()=>go('practice')}><ClipboardCheck size={16}/> 刷题自测</button><button className="pill" onClick={openImport}><FileUp size={16}/> 导入资料</button></div>
      </div>
      <div className="surface stats">
        <div className="stats-heading"><span>备考倒计时</span><button className="text-button" onClick={()=>go('plan')}><CalendarDays size={14}/>{plan?'调整计划':'设置日期'}</button></div>
        <div className="timer"><b>{days===null?'—':String(Math.max(0,days)).padStart(2,'0')}</b><span>天</span><small>{plan ? `${plan.date} · 北京时间` : '尚未设置考试日期'}</small></div>
        <div className="stats-grid"><button onClick={()=>go('library')}><span><b>{learnedCount}</b> / {lessons.length}</span><small>精读完成</small></button><button onClick={()=>go('practice')}><span><b>{correct}</b> / {questions.length}</span><small>题库掌握</small></button><button onClick={()=>go('wrong')}><span><b>{wrong}</b> 题</span><small>错题待回练</small></button></div>
      </div>
    </section>
    <section className="overview-section"><div className="section-id">02 — 进度索引</div><div className="line-heading"><h2>每一章，都有<em>迹可循。</em></h2><div className="segmented compact"><button aria-pressed={metric==='reading'} onClick={()=>setMetric('reading')}>精读进度</button><button aria-pressed={metric==='practice'} onClick={()=>setMetric('practice')}>刷题掌握</button></div></div><p className="helper">点击章节，跳到对应笔记或练习。</p><div className="surface mastery">{subject.chapters.map((c,i)=><button key={c.id} title={c.title} aria-label={`第${i+1}章 ${c.title}，${mastery[i].percent}%`} onClick={()=>go(metric==='practice'&&c.questions.length?'practice/'+c.id:c.lessons.length?'lesson/'+c.lessons[0].id:'practice/'+c.id)}><span className="mastery-top"><span>第 {fmt(i+1)} 章</span><span>{mastery[i].done}/{mastery[i].total}</span></span><span className="bar"><i style={{width:`${mastery[i].percent}%`}}/></span><strong>{c.title}</strong></button>)}</div></section>
    <section className="overview-section"><div className="section-id">03 — 章节目录</div><div className="line-heading"><h2>从目录，走进<em>这一科。</em></h2><button className="pill" onClick={()=>go('library')}><Layers size={15}/> 管理科目</button></div><p className="helper">{subject.description || '展开章节开始学习。'}</p><ChapterList subject={subject} learned={learned} answers={answers} toLesson={id=>go('lesson/'+id)} toPractice={id=>go('practice/'+id)}/></section>
  </>;
}

function Lesson({ subject, id, learned, toggle, go }) {
  const lessons = flatten(subject,'lessons'), at = lessons.findIndex(l=>l.id===id), data=lessons[at];
  if (!data) return <Empty title="没有找到该小节" text="请确认当前科目，或返回章节目录。"><button className="pill" onClick={()=>go('library')}>章节目录</button></Empty>;
  const questionCount=subject.chapters.find(c=>c.id===data.chapterId).questions.length;
  return <div className="lesson-layout"><aside className="surface lesson-sidebar"><button className="text-button" onClick={()=>go('library')}><ArrowLeft size={15}/> 科目目录</button><h2>{subject.name}</h2>{lessons.map((l,i)=><button className="chapter-link" key={l.id} aria-current={l.id===id?'page':undefined} onClick={()=>go('lesson/'+l.id)}><span>{fmt(i+1)} · {l.title}</span>{learned[l.id] && <Check size={14}/>}</button>)}</aside><article><SectionTitle title={data.title}>{data.chapter} · 第 {at+1}/{lessons.length} 节</SectionTitle><div className="surface reading"><Rich>{data.content}</Rich></div><div className="button-row lesson-actions"><button className="pill primary" aria-pressed={!!learned[id]} onClick={()=>toggle(id)}><Check size={16}/> {learned[id]?'已完成精读（撤销）':'标记为已读'}</button>{lessons[at+1]&&<button className="pill" onClick={()=>go('lesson/'+lessons[at+1].id)}>下一小节 <ArrowRight size={15}/></button>}{questionCount>0&&<button className="pill" onClick={()=>go('practice/'+data.chapterId)}>本章练习</button>}</div></article></div>;
}

function App() {
  const [store,setStore] = useState(initialStore), [route,setRoute] = useState(getRoute), [dialog,showDialog] = useState(null), [apiKey,setKey] = useState(''), [notice,setNotice] = useState(''), [storageFailed,setStorageFailed] = useState(false);
  const subject = store.subjects.find(s=>s.id===store.current) || store.subjects[0];
  const savedPlan = store.plans[subject.id];
  const plan = Number.isFinite(Date.parse(savedPlan?.date)) && Number.isInteger(savedPlan.minutes) && savedPlan.minutes >= 15 ? savedPlan : null;
  const [page,arg,item] = route.split('/');
  const highlighted=page==='lesson'?'library':page;
  useEffect(()=>{ try {localStorage.setItem(storage,JSON.stringify(store)); setStorageFailed(false);} catch {setStorageFailed(true);} },[store]);
  useEffect(()=>{ document.documentElement.dataset.theme = store.dark ? 'dark' : 'light'; },[store.dark]);
  useEffect(()=>{ const listener=()=>{setRoute(getRoute());window.scrollTo(0,0);}; window.addEventListener('hashchange',listener); return ()=>window.removeEventListener('hashchange',listener); },[]);
  useEffect(()=>{ const listener=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showDialog(old=>old===null||old==='search'?'search':old);}}; window.addEventListener('keydown',listener); return ()=>window.removeEventListener('keydown',listener); },[]);
  useEffect(()=>{if(!notice)return;const timeout=setTimeout(()=>setNotice(''),4200);return ()=>clearTimeout(timeout);},[notice]);
  function go(next) { if(getRoute()===next) window.scrollTo(0,0); else location.hash='#/'+next; }
  const update = (field,value) => setStore(old=>({...old,[field]:value}));
  function select(id,where) { update('current',id); go(where); }
  function record(id,correct) {setStore(old=>({...old,answers:{...old.answers,[id]:correct?'correct':'wrong'}}));}
  function openSettings() {showDialog('settings');}
  function openImport() {showDialog('import');}
  function toPractice(id) {go('practice/'+id);}
  function toLesson(id) {go('lesson/'+id);}
  function toWrong(id) {go('wrong/q/'+id);}
  function saveConfig(config,key) {setStore(old=>({...old,config,pet:'auto'}));setKey(key);showDialog(null);setNotice('AI 设置已保存，桌宠已切换为跟随模型。');}
  const quiz = <Practice key={subject.id+route} subject={subject} closed={store.closed} answers={store.answers} record={record} wrong={page==='wrong'} startChapter={arg==='q'?null:arg} startQuestion={arg==='q'?item:null}/>;
  return <>
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="#/today"><BookOpen size={21}/><strong>研习册</strong><span>考研全科备考</span></a>
      <nav aria-label="主导航">{Object.entries(labels).map(([id,label])=><a key={id} href={'#/'+id} aria-current={highlighted===id?'page':undefined}>{label}</a>)}</nav>
      <div className="tools"><button className="pill search" aria-label="全局搜索" onClick={()=>showDialog('search')}><Search size={15}/><span>搜索</span><kbd>Ctrl K</kbd></button><button className="pill closed-tool" aria-pressed={store.closed} onClick={()=>update('closed',!store.closed)} title="闭卷模式：主观题先写下答案再揭晓"><ClipboardCheck size={15}/><span>闭卷模式</span></button><button className="pill settings-tool" aria-label="AI 设置" onClick={openSettings}><Settings2 size={16}/><span>AI 设置</span></button><button className="icon-button theme-tool" aria-label={store.dark?'切换浅色模式':'切换夜间模式'} onClick={()=>update('dark',!store.dark)}>{store.dark?<Sun size={16}/>:<Moon size={16}/>}</button></div>
    </div></header>
    <main className={`main ${page==='today'?'home':'inner'}`}>
      {page!=='today' && page!=='vocab' && <div className="context-line"><span><i/> 当前科目</span><label><span className="sr-only">切换科目</span><select value={subject.id} onChange={e=>select(e.target.value,page==='lesson'?'library':page)}>{store.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button className="pill small" onClick={openImport}><FileUp size={14}/> 导入资料</button></div>}
      {page==='today' ? <Overview key={subject.id} subject={subject} learned={store.learned} answers={store.answers} plan={plan} go={go} openImport={openImport}/>
      : page==='library' ? <><SectionTitle title="科目与" accent="笔记">每门科目都有独立的章节、题库、错题和进度。{subject.description ? ` ${subject.description}` : ''}</SectionTitle><div className="subject-row">{store.subjects.map(s=><button className="pill" key={s.id} aria-pressed={s.id===subject.id} onClick={()=>select(s.id,'library')}><BookOpen size={15}/> {s.name}</button>)}<button className="pill" onClick={openImport}><FileUp size={15}/> 新增科目</button></div><ChapterList subject={subject} learned={store.learned} answers={store.answers} toLesson={toLesson} toPractice={toPractice}/></>
      : page==='lesson' ? <Lesson subject={subject} id={arg} learned={store.learned} toggle={id=>setStore(old=>({...old,learned:{...old.learned,[id]:!old.learned[id]}}))} go={go}/>
      : page==='practice'||page==='wrong' ? quiz
      : page==='vocab' ? <Suspense fallback={<p className="helper">正在打开单词记忆…</p>}><Vocabulary books={store.books} current={store.currentBook} progress={store.wordProgress} onBook={id=>update('currentBook',id)} onAdd={book=>setStore(old=>({...old,books:[...old.books,book],currentBook:book.id}))} onRate={(id,value)=>setStore(old=>({...old,wordProgress:{...old.wordProgress,[id]:value}}))} onUpdate={(id,items)=>setStore(old=>{
        const replacements=new Map(items), wordProgress={...old.wordProgress};
        for(const [previous,next] of items) {const key=wordKey(next.word), from=`${id}:${previous}`; if(key!==previous && wordProgress[from]) {wordProgress[`${id}:${key}`]=wordProgress[from];delete wordProgress[from];}}
        return {...old,wordProgress,books:old.books.map(b=>b.id===id?{...b,words:b.words.map(w=>replacements.get(wordKey(w.word))||w)}:b)};
      })} config={store.config} apiKey={apiKey} openSettings={openSettings}/></Suspense>
      : page==='plan' ? <Roadmap key={subject.id} subject={subject} plan={plan} learned={store.learned} answers={store.answers} onUpdate={value=>setStore(old=>({...old,plans:{...old.plans,[subject.id]:value}}))} toLesson={toLesson} toPractice={toPractice} toWrong={toWrong}/>
      : page==='ai' ? <Tutor key={subject.id} subject={subject} config={store.config} apiKey={apiKey} openSettings={openSettings}/>
      : <Empty title="没有找到这个页面" text="可以回到课程总览继续学习。"><button className="pill" onClick={()=>go('today')}>返回总览</button></Empty>}
    </main>
    <footer className="footer"><span>研习册 · 个人备考手册</span><span>进度保存在当前浏览器 · Ctrl / ⌘ + K 全局搜索</span></footer>
    <PetDock model={store.config.model} mode={store.pet} onMode={value=>update('pet',value)} onSettings={openSettings}/>
    {storageFailed&&<p className="toast" role="alert">无法写入浏览器存储，本次变更可能在刷新后丢失。</p>}
    {notice&&!dialog&&!storageFailed&&<p className="toast" role="status">{notice}</p>}
    {dialog && <Modal key={dialog} title={{search:'全局搜索',settings:'AI 连接设置',import:'导入备考资料'}[dialog]} dismiss={()=>showDialog(null)}>
      {dialog==='search' ? <Finder subjects={store.subjects} open={(id,next)=>{select(id,next);showDialog(null);}}/>
      : dialog==='settings' ? <Settings config={store.config} apiKey={apiKey} save={saveConfig}/>
      : <ImportBox config={store.config} apiKey={apiKey} openSettings={openSettings} onImport={items=>{setStore(old=>({...old,subjects:[...old.subjects,...items],current:items[0].id}));showDialog(null);setNotice(`已导入 ${items.length} 个科目`);go('library');}}/>}
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
