import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, Minus, Plus } from 'lucide-react';
import { explainPDFError, getPDF } from './pdf-library.js';
import { openPdf } from './pdf.js';
import { Empty } from './views.jsx';
import './pdf-reader.css';

export default function PDFReader({ entry, onPage, goBack }) {
  const [pdf,setPDF]=useState(null);
  const [page,setPage]=useState(entry?.page||1);
  const [loadingError,setLoadingError]=useState('');
  const [renderResult,setRenderResult]=useState(null);
  const [width,setWidth]=useState(0), [zoom,setZoom]=useState(1);
  const [downloading,setDownloading]=useState(false);
  const sheet=useRef(null), stage=useRef(null);
  const id=entry?.id;
  useEffect(()=>{
    if(!id)return;
    const controller=new AbortController();
    void (async()=>{
      try {
        const file=await getPDF(id);
        if(!file)throw new Error('找不到保存在此浏览器的 PDF。请重新导入原件。');
        if(controller.signal.aborted)return;
        const {pdf}=await openPdf(file,controller.signal);
        if(!controller.signal.aborted)setPDF(pdf);
      } catch(error) {if(!controller.signal.aborted)setLoadingError(explainPDFError(error));}
    })();
    return ()=>controller.abort();
  },[id]);
  useEffect(()=>{
    if(!sheet.current)return;
    let lastWidth=0;
    const observer=new ResizeObserver(([item])=>{
      const next=Math.max(1,Math.floor(item.contentRect.width));
      if(next!==lastWidth){lastWidth=next;setWidth(next);}
    });
    observer.observe(sheet.current);
    return ()=>observer.disconnect();
  },[id]);
  useEffect(()=>{
    if(!pdf||!width)return;
    let cancelled=false, pageRef, render;
    const target=stage.current;
    void (async()=>{
      try {
        pageRef=await pdf.getPage(page);
        if(cancelled)return;
        const base=pageRef.getViewport({scale:1});
        const scale=Math.min(width/base.width,1.75)*zoom;
        const viewport=pageRef.getViewport({scale});
        const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4_000_000/(viewport.width*viewport.height)));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.ceil(viewport.width*ratio));
        canvas.height=Math.max(1,Math.ceil(viewport.height*ratio));
        canvas.style.width=`${viewport.width}px`;
        render=pageRef.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
        await render.promise;
        if(!cancelled){target.replaceChildren(canvas);setRenderResult({page,width,zoom});}
      } catch(error) {if(!cancelled)setRenderResult({page,width,zoom,error:explainPDFError(error)});}
      finally {pageRef?.cleanup();}
    })();
    return ()=>{cancelled=true;render?.cancel();};
  },[pdf,page,width,zoom]);
  if(!entry)return <Empty title="没有找到这份 PDF" text="请返回科目资料，或重新导入 PDF 原件。"><button className="pill" onClick={goBack}>返回科目资料</button></Empty>;
  const max=pdf?.numPages||entry.pages;
  const currentResult=renderResult?.page===page&&renderResult?.width===width&&renderResult?.zoom===zoom?renderResult:null;
  const renderError=currentResult?.error;
  const ready=!!currentResult&&!renderError;
  function turn(value) {
    const next=Math.min(max,Math.max(1,Number(value)));
    if(!Number.isInteger(next)||next===page)return;
    setPage(next);
    onPage(id,next);
    window.scrollTo(0,0);
  }
  async function download() {
    setDownloading(true);
    try {
      const file=await getPDF(id);
      if(!file)throw new Error('当前浏览器里没有这份原件。');
      const url=URL.createObjectURL(file), link=window.document.createElement('a');
      link.href=url;link.download=entry.fileName;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch(error) {setLoadingError(explainPDFError(error));}
    finally {setDownloading(false);}
  }
  return <article className="pdf-reader">
    <header><div><button className="text-button" onClick={goBack}><ArrowLeft size={16}/> 科目资料</button><h1>{entry.title}</h1></div><button className="pill" onClick={download} disabled={downloading}><ArrowDownToLine size={16}/> 下载原件</button></header>
    <div className="pdf-pagination surface" aria-label="PDF 翻页">
      <button className="icon-button" aria-label="上一页" disabled={page<=1} onClick={()=>turn(page-1)}><ArrowLeft size={17}/></button>
      <form onSubmit={e=>{e.preventDefault();turn(new FormData(e.currentTarget).get('page'));}}><label><span className="sr-only">跳到第几页</span><input key={page} name="page" type="number" min="1" max={max} defaultValue={page} required/></label><span> / {max} 页</span><button className="pill small">跳转</button></form>
      <button className="icon-button" aria-label="下一页" disabled={page>=max} onClick={()=>turn(page+1)}><ArrowRight size={17}/></button>
      <div className="pdf-zoom" aria-label="页面缩放"><button className="icon-button" aria-label="缩小页面" disabled={zoom<=1} onClick={()=>setZoom(value=>value-.5)}><Minus size={16}/></button><span>{Math.round(zoom*100)}%</span><button className="icon-button" aria-label="放大页面" disabled={zoom>=2.5} onClick={()=>setZoom(value=>value+.5)}><Plus size={16}/></button></div>
    </div>
    <div className="pdf-sheet" ref={sheet}>
      {(loadingError||renderError)&&<p className="error-note" role="alert">{loadingError||renderError}</p>}
      {!ready&&!loadingError&&!renderError&&<p className="helper" role="status">正在读取第 {page} 页…</p>}
      <div className="pdf-stage" ref={stage} hidden={!ready} role="img" aria-label={`PDF 第 ${page} 页`}/>
    </div>
  </article>;
}
