import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, BookOpen, Check, FileText, FileUp } from 'lucide-react';
import '@fontsource-variable/newsreader';
import 'katex/dist/katex.min.css';
import { politics } from './data.js';
import { demoWords } from './vocab-data.js';
import { wordKey } from './vocab.js';
import { formatPDFSize, listPDFs, savePDFPage } from './pdf-library.js';
import './pdf-reader.css';
import { flatten } from './core.js';
import { ChapterList, Empty, Finder, ImportBox, Modal, Practice, Rich, Roadmap, SectionTitle, Settings, Tutor, fmt, presets } from './views.jsx';
import { Overview, WorkspaceNav } from './workspace.jsx';
import './styles.css';

const PDFReader = lazy(() => import('./PDFReader.jsx'));
const Vocabulary = lazy(() => import('./Vocabulary.jsx'));
const defaultConfig = {base:presets[0][1],model:presets[0][2]};
const initial = { books:[demoWords], currentBook:demoWords.id, wordProgress:{}, subjects:[politics], current:'politics', learned:{}, answers:{}, plans:{}, config:defaultConfig, pet:'auto', closed:true, dark:false };
const storage = 'yanxice.v1';
function initialStore() {
  try { const saved = JSON.parse(localStorage.getItem(storage)); return saved?.subjects?.length ? {...initial,...saved,pet:({penguin:'whale',turtle:'owl'}[saved.pet]||saved.pet)??initial.pet} : initial; }
  catch { return initial; }
}
const getRoute = () => location.hash.replace(/^#\/?/,'') || 'today';

function Lesson({ subject, id, learned, toggle, go }) {
  const lessons = flatten(subject,'lessons'), at = lessons.findIndex(l=>l.id===id), data=lessons[at];
  if (!data) return <Empty title="没有找到该小节" text="请确认当前科目，或返回章节目录。"><button className="pill" onClick={()=>go('library')}>章节目录</button></Empty>;
  const questionCount=subject.chapters.find(c=>c.id===data.chapterId).questions.length;
  return <div className="lesson-layout"><aside className="surface lesson-sidebar"><button className="text-button" onClick={()=>go('library')}><ArrowLeft size={15}/> 科目目录</button><h2>{subject.name}</h2>{lessons.map((l,i)=><button className="chapter-link" key={l.id} aria-current={l.id===id?'page':undefined} onClick={()=>go('lesson/'+l.id)}><span>{fmt(i+1)} · {l.title}</span>{learned[l.id] && <Check size={14}/>}</button>)}</aside><article><SectionTitle title={data.title}>{data.chapter} · 第 {at+1}/{lessons.length} 节</SectionTitle><div className="surface reading"><Rich>{data.content}</Rich></div><div className="button-row lesson-actions"><button className="pill primary" aria-pressed={!!learned[id]} onClick={()=>toggle(id)}><Check size={16}/> {learned[id]?'已完成精读（撤销）':'标记为已读'}</button>{lessons[at+1]&&<button className="pill" onClick={()=>go('lesson/'+lessons[at+1].id)}>下一小节 <ArrowRight size={15}/></button>}{questionCount>0&&<button className="pill" onClick={()=>go('practice/'+data.chapterId)}>本章练习</button>}</div></article></div>;
}

function App() {
  const [store,setStore] = useState(initialStore), [route,setRoute] = useState(getRoute), [dialog,showDialog] = useState(null), [apiKey,setKey] = useState(''), [notice,setNotice] = useState(''), [storageFailed,setStorageFailed] = useState(false);
  const [documents,setDocuments]=useState(null), [documentError,setDocumentError]=useState('');
  const [page,arg,item] = route.split('/');
  const selectedPDF=page==='pdf'?documents?.find(entry=>entry.id===arg):null;
  const subject=store.subjects.find(s=>s.id===(selectedPDF?.subjectId||store.current))||store.subjects[0];
  const subjectPDFs=documents?.filter(entry=>entry.subjectId===subject.id)||[];
  useEffect(()=>{
    let active=true;
    listPDFs().then(files=>{if(active)setDocuments(old=>[...new Map([...files,...(old||[])].map(file=>[file.id,file])).values()]);})
      .catch(()=>{if(active){setDocumentError('无法读取浏览器里的 PDF 资料。');setDocuments(old=>old||[]);}});
    return ()=>{active=false;};
  },[]);
  const book = store.books.find(item=>item.id===store.currentBook) || store.books[0];
  const savedPlan = store.plans[subject.id];
  const plan = Number.isFinite(Date.parse(savedPlan?.date)) && Number.isInteger(savedPlan.minutes) && savedPlan.minutes >= 15 ? savedPlan : null;
  const highlighted=['lesson','pdf'].includes(page)?'library':page;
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
  function openPDF(entry) {setDocuments(old=>[...(old||[]),entry]);showDialog(null);setNotice('PDF 原件已保存在此浏览器');go('pdf/'+entry.id);}
  function recordPage(id,next) {
    setDocuments(old=>old.map(entry=>entry.id===id?{...entry,page:next}:entry));
    savePDFPage(id,next).catch(()=>setNotice('本次页码未能保存'));
  }
  function toPractice(id) {go('practice/'+id);}
  function toLesson(id) {go('lesson/'+id);}
  function toWrong(id) {go('wrong/q/'+id);}
  function saveConfig(config,key) {setStore(old=>({...old,config,pet:'auto'}));setKey(key);showDialog(null);setNotice('AI 设置已保存，桌宠已切换为跟随模型。');}
  const quiz = <Practice key={subject.id+route} subject={subject} closed={store.closed} answers={store.answers} record={record} wrong={page==='wrong'} startChapter={arg==='q'?null:arg} startQuestion={arg==='q'?item:null}/>;
  return <>
    <WorkspaceNav current={highlighted} closed={store.closed} dark={store.dark}
      onSearch={()=>showDialog('search')} onSettings={openSettings} toggleTheme={()=>update('dark',!store.dark)}
      toggleClosed={()=>update('closed',!store.closed)}
      pet={{model:store.config.model, mode:store.pet, onMode:value=>update('pet',value), onSettings:openSettings}}/>
    <main className={`main ${page==='today'?'home':'inner'}`}>
      {!['today','vocab','pdf'].includes(page) && <div className="context-line"><span><i/> 当前科目</span><label><span className="sr-only">切换科目</span><select value={subject.id} onChange={e=>select(e.target.value,page==='lesson'?'library':page)}>{store.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button className="pill small" onClick={openImport}><FileUp size={14}/> 导入资料</button></div>}
      {page==='today' ? <Overview subject={subject} subjects={store.subjects} selectSubject={id=>select(id,'today')} learned={store.learned} answers={store.answers}
        plan={plan} go={go} openImport={openImport} wordBook={book} files={subjectPDFs} wordProgress={word=>store.wordProgress[`${book.id}:${wordKey(word.word)}`]}/>
      : page==='library' ? <><SectionTitle title="科目与" accent="笔记">每门科目都有独立的章节、题库、错题和进度。{subject.description ? ` ${subject.description}` : ''}</SectionTitle><div className="subject-row">{store.subjects.map(s=><button className="pill" key={s.id} aria-pressed={s.id===subject.id} onClick={()=>select(s.id,'library')}><BookOpen size={15}/> {s.name}</button>)}<button className="pill" onClick={openImport}><FileUp size={15}/> 新增科目</button></div>{subjectPDFs.length>0&&<section className="pdf-files" aria-label="PDF 原件"><h2>PDF 原件</h2>{subjectPDFs.map(file=><button key={file.id} className="surface pdf-file-row" onClick={()=>go('pdf/'+file.id)}><FileText size={20}/><span><strong>{file.title}</strong><small>{file.pages} 页 · {formatPDFSize(file.bytes)} · 读到第 {file.page} 页</small></span><ArrowRight size={16}/></button>)}</section>}{documentError&&<p className="error-note" role="status">{documentError}</p>}<ChapterList subject={subject} learned={store.learned} answers={store.answers} toLesson={toLesson} toPractice={toPractice}/></>
      : page==='pdf' ? documents===null ? <p className="helper" role="status">正在读取 PDF 资料…</p> : <Suspense fallback={<p className="helper">正在打开阅读器…</p>}><PDFReader key={arg} entry={selectedPDF} onPage={recordPage} goBack={()=>select(subject.id,'library')}/></Suspense>
      : page==='lesson' ? <Lesson subject={subject} id={arg} learned={store.learned} toggle={id=>setStore(old=>({...old,learned:{...old.learned,[id]:!old.learned[id]}}))} go={go}/>
      : page==='practice'||page==='wrong' ? quiz
      : page==='vocab' ? <Suspense fallback={<p className="helper">正在打开单词记忆…</p>}><Vocabulary books={store.books} current={store.currentBook} progress={store.wordProgress} onBook={id=>update('currentBook',id)} onAdd={book=>setStore(old=>({...old,books:[...old.books,book],currentBook:book.id}))} onRate={(id,value)=>setStore(old=>({...old,wordProgress:{...old.wordProgress,[id]:value}}))} onUpdate={(id,items)=>setStore(old=>{
        const replacements=new Map(items), wordProgress={...old.wordProgress};
        for(const [previous,next] of items) {const key=wordKey(next.word), from=`${id}:${previous}`; if(key!==previous && wordProgress[from]) {wordProgress[`${id}:${key}`]=wordProgress[from];delete wordProgress[from];}}
        return {...old,wordProgress,books:old.books.map(b=>b.id===id?{...b,words:b.words.map(w=>replacements.get(wordKey(w.word))||w)}:b)};
      })} config={store.config} apiKey={apiKey} openSettings={openSettings}/></Suspense>
      : page==='plan' ? <Roadmap key={subject.id} subject={subject} plan={plan} learned={store.learned} answers={store.answers} onUpdate={value=>setStore(old=>({...old,plans:{...old.plans,[subject.id]:value}}))} toLesson={toLesson} toPractice={toPractice} toWrong={toWrong}/>
      : page==='ai' ? <Tutor key={subject.id} subject={subject} config={store.config} apiKey={apiKey} openSettings={openSettings}/>
      : <Empty title="没有找到这个页面" text="可以回到学习台继续学习。"><button className="pill" onClick={()=>go('today')}>返回总览</button></Empty>}
    </main>
    <footer className="footer"><span>研习册 · 个人备考手册</span><span>进度保存在当前浏览器 · Ctrl / ⌘ + K 全局搜索</span></footer>
    {storageFailed&&<p className="toast" role="alert">无法写入浏览器存储，本次变更可能在刷新后丢失。</p>}
    {notice&&!dialog&&!storageFailed&&<p className="toast" role="status">{notice}</p>}
    {dialog && <Modal key={dialog} title={{search:'全局搜索',settings:'AI 连接设置',import:'导入备考资料'}[dialog]} dismiss={()=>showDialog(null)}>
      {dialog==='search' ? <Finder subjects={store.subjects} open={(id,next)=>{select(id,next);showDialog(null);}}/>
      : dialog==='settings' ? <Settings config={store.config} apiKey={apiKey} save={saveConfig}/>
      : <ImportBox subject={subject} onPDF={openPDF} config={store.config} apiKey={apiKey} openSettings={openSettings} onImport={items=>{setStore(old=>({...old,subjects:[...old.subjects,...items],current:items[0].id}));showDialog(null);setNotice(`已导入 ${items.length} 个科目`);go('library');}}/>}
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
