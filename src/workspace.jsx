import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, ChartNoAxesColumn, ClipboardCheck, FileUp, GraduationCap, House, Languages, Layers, Menu, Moon, Search, Settings2, Sparkles, Sun, X } from 'lucide-react';
import { ChapterList, labels } from './views.jsx';
import { PetDock } from './visuals.jsx';
import { cnDate, dayDiff, flatten } from './core.js';
import './workspace.css';

const navigation = [
  ['today', House, true], ['library', Layers, true], ['vocab', Languages, true],
  ['practice', ClipboardCheck, true], ['wrong', ChartNoAxesColumn], ['plan', CalendarDays], ['ai', Sparkles]
];

export function WorkspaceNav({ current, closed, dark, onSearch, onSettings, toggleTheme, toggleClosed, pet }) {
  const [expanded, setExpanded] = useState(false);
  const drawer = useRef(null);
  const more = useRef(null);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = event => {
      if (event.key === 'Escape') { setExpanded(false); more.current?.focus(); }
      if (event.type === 'pointerdown' && !drawer.current?.contains(event.target) && !more.current?.contains(event.target)) setExpanded(false);
    };
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [expanded]);
  function link([id, Icon]) {
    return <a key={id} href={'#/'+id} onClick={()=>setExpanded(false)} aria-current={current===id?'page':undefined}>
      <Icon size={19}/><span>{labels[id]}</span>
    </a>;
  }
  return <>
    <aside className="workspace-rail">
      <a className="workspace-brand" href="#/today"><span className="brand-mark"><GraduationCap size={23}/></span><strong>研习册</strong></a>
      <nav className="desktop-nav" aria-label="主导航">{navigation.map(link)}</nav>
      <PetDock {...pet}/>
    </aside>
    <header className="workspace-header">
      <a className="mobile-brand workspace-brand" href="#/today"><span className="brand-mark"><GraduationCap size={19}/></span><strong>研习册</strong></a>
      <span className="workspace-location">{labels[current] || '学习台'}</span>
      <div className="workspace-tools">
        <button className="workspace-search" aria-label="全局搜索" onClick={onSearch}><Search size={17}/><span>搜索笔记与题目</span><kbd>Ctrl K</kbd></button>
        {['practice','wrong'].includes(current)&&<button className="icon-button" aria-label="闭卷模式" title="闭卷模式" aria-pressed={closed} onClick={toggleClosed}><ClipboardCheck size={17}/></button>}
        <button className="icon-button" aria-label="AI 设置" title="AI 设置" onClick={onSettings}><Settings2 size={17}/></button>
        <button className="icon-button" aria-label={dark?'切换浅色模式':'切换夜间模式'} title="切换主题" onClick={toggleTheme}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button>
      </div>
    </header>
    <nav className="mobile-nav" aria-label="主导航">
      {navigation.filter(([, , primary])=>primary).map(link)}
      <button ref={more} className="mobile-more" onClick={()=>setExpanded(!expanded)} aria-label="更多学习工具" aria-expanded={expanded} aria-controls={expanded?'mobile-more-list':undefined}><Menu size={20}/><span>更多</span></button>
      {expanded&&<div ref={drawer} className="surface mobile-drawer" id="mobile-more-list">
        <button className="icon-button" aria-label="关闭更多学习工具" onClick={()=>{setExpanded(false);more.current?.focus();}}><X size={17}/></button>
        {navigation.filter(([, , primary])=>!primary).map(link)}
      </div>}
    </nav>
  </>;
}

export function Overview({ subject, subjects, selectSubject, learned, answers, plan, wordBook, files, wordProgress, openImport, go }) {
  const lessons=flatten(subject,'lessons'), questions=flatten(subject,'questions');
  const read=lessons.filter(l=>learned[l.id]).length;
  const correct=questions.filter(q=>answers[q.id]==='correct').length;
  const wrong=questions.filter(q=>answers[q.id]==='wrong').length;
  const next=lessons.find(l=>!learned[l.id]) || lessons[0];
  const today=cnDate();
  const days=plan?Math.max(0,dayDiff(today,plan.date)):null;
  const due=wordBook.words.filter(word=>!wordProgress(word)||wordProgress(word).due<=today).length;
  const percentage=lessons.length?Math.round(read/lessons.length*100):0;
  return <>
    <div className="dashboard-heading">
      <div><h1>今天学什么？</h1><p>打开下一节，或选一项练习。</p></div>
      <div className="dashboard-controls">
        <label><span className="sr-only">切换科目</span><select value={subject.id} onChange={e=>selectSubject(e.target.value)}>{subjects.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
        <button className="pill" onClick={openImport}><FileUp size={16}/> 导入资料</button>
      </div>
    </div>
    <div className="dashboard-focus">
      <section className="resume-card" aria-label="继续学习">
        <div className="resume-copy"><span className="resume-subject"><BookOpen size={15}/> {subject.name}</span>
          <h2>{next?.title || '从一道题开始'}</h2><p>{next?.chapter || '打开当前科目的练习题'}</p>
          <button className="pill resume-button" onClick={()=>go(next?'lesson/'+next.id:'practice')}>{next?'继续精读':'开始刷题'}<ArrowRight size={16}/></button>
        </div>
        <div className="resume-orbit" aria-hidden="true"><span><BookOpen size={57} strokeWidth={1.25}/></span></div>
        <div className="resume-progress"><label htmlFor="home-reading">章节精读 <strong>{read} / {lessons.length}</strong></label><progress id="home-reading" value={percentage} max="100"/></div>
      </section>
      <section className="exam-card" aria-label="备考倒计时">
        <div className="exam-caption"><CalendarDays size={19}/> 考研倒计时</div>
        <div className="exam-count"><strong>{days??'—'}</strong><span>天</span></div>
        <p>{plan?plan.date+' · 北京时间':'设置考试日期，安排每天的任务。'}</p>
        <button className="text-button" onClick={()=>go('plan')}>{plan?'调整目标':'设置考试日期'} <ArrowRight size={15}/></button>
      </section>
    </div>
    <section className="dashboard-section" aria-label="快速开始">
      <h2>快速开始</h2>
      <div className="quick-grid">
        <button onClick={()=>go('vocab')}><span className="quick-icon language"><Languages size={21}/></span><span><strong>背单词</strong><small>{due} 词待复习</small></span><ArrowRight size={17}/></button>
        <button onClick={()=>go('practice')}><span className="quick-icon practice"><ClipboardCheck size={21}/></span><span><strong>刷题自测</strong><small>{correct} / {questions.length} 题已掌握</small></span><ArrowRight size={17}/></button>
        <button onClick={()=>go('wrong')}><span className="quick-icon mistakes"><ChartNoAxesColumn size={21}/></span><span><strong>错题回练</strong><small>{wrong} 题待回练</small></span><ArrowRight size={17}/></button>
      </div>
    </section>
    {files.length>0&&<section className="dashboard-section" aria-label="科目 PDF"><div className="dashboard-section-head"><h2>科目 PDF</h2><button className="text-button" onClick={()=>go('library')}>查看全部 <ArrowRight size={15}/></button></div><div className="pdf-files">{files.slice(-3).reverse().map(file=><button key={file.id} className="surface pdf-file-row" onClick={()=>go('pdf/'+file.id)}><BookOpen size={18}/><span><strong>{file.title}</strong><small>读到第 {file.page} / {file.pages} 页</small></span><ArrowRight size={16}/></button>)}</div></section>}
    <section className="dashboard-section" aria-label="章节目录">
      <div className="dashboard-section-head"><h2>章节目录</h2><button className="text-button" onClick={()=>go('library')}>管理科目 <ArrowRight size={15}/></button></div>
      <ChapterList subject={subject} learned={learned} answers={answers} toLesson={id=>go('lesson/'+id)} toPractice={id=>go('practice/'+id)}/>
    </section>
  </>;
}
