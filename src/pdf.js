import { getDocument, GlobalWorkerOptions, PDFDataRangeTransport } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const resources=new URL('./pdfjs/',document.baseURI);

GlobalWorkerOptions.workerSrc = worker;

function vocabularyLines(items) {
  const lines=[];
  let line='', y, end;
  const flush=()=>{if(line.trim())lines.push(line.trim());line='';end=undefined;};
  for(const item of items) {
    if (!('str' in item)) continue;
    const [, , , , x, nextY]=item.transform;
    const size=Math.max(5,Math.abs(item.transform[3]));
    if (y!==undefined && Math.abs(nextY-y)>Math.max(2,size*.4)) flush();
    const gap=end===undefined?0:x-end;
    if (line && (/^\s*[a-z][a-z'’-]*\s+(?:[/\[]|\p{Script=Han})/iu.test(item.str) && gap>size*4)) flush();
    if (line&&!/\s$/.test(line)&&!/^\s/.test(item.str)&&gap>size*.23) line+=' ';
    line+=item.str; y=nextY; end=x+item.width;
    if(item.hasEOL)flush();
  }
  flush();
  return lines.join('\n');
}

// File and IndexedDB Blob inputs are read on demand, with no whole-file copy on the main thread.
export async function openPdf(file, signal) {
  const chunkSize=256*1024;
  const first=new Uint8Array(await file.slice(0,chunkSize).arrayBuffer());
  signal?.throwIfAborted();
  let stopped=false;
  const failed=Promise.withResolvers();
  const range=new PDFDataRangeTransport(file.size,first,true);
  const task=getDocument({range,rangeChunkSize:chunkSize,disableAutoFetch:true,disableStream:true,isEvalSupported:false,
    cMapUrl:new URL('cmaps/',resources).href, standardFontDataUrl:new URL('standard_fonts/',resources).href,
    wasmUrl:new URL('wasm/',resources).href, iccUrl:new URL('iccs/',resources).href});
  let closing;
  const close=()=>{
    stopped=true;
    signal?.removeEventListener('abort',abort);
    return closing??=task.destroy().catch(()=>{});
  };
  const abort=()=>{void close();};
  range.abort=()=>{stopped=true;};
  range.requestDataRange=(begin,end)=>{
    file.slice(begin,end).arrayBuffer().then(buffer=>{
      if(!stopped)range.onDataRange(begin,new Uint8Array(buffer));
    }).catch(error=>{
      if(!stopped){failed.reject(error);void close();}
    });
  };
  signal?.addEventListener('abort',abort,{once:true});
  try {
    const pdf=await Promise.race([task.promise,failed.promise]);
    return {pdf,close};
  } catch(error) {
    await close();
    throw error;
  }
}

export async function readPdf(file,{wordList=false,maxChars=750_000,onProgress,signal}={}) {
  const {pdf,close}=await openPdf(file,signal);
  try {
    const pages = [];
    let total=0;
    for(let n=1;n<=pdf.numPages;n++) {
      signal?.throwIfAborted();
      const page=await pdf.getPage(n);
      try {
        const {items}=await page.getTextContent();
        const content=wordList?vocabularyLines(items):items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':''):'').join('').trim();
        if(content) {
          const block=`### 第 ${n} 页\n${content}`;
          total+=block.length+2;
          if(total>maxChars)throw new Error(wordList?'词表文字过多，请按章节拆分后导入。':'全文超过笔记导入容量。可以直接保存 PDF 原件逐页阅读。');
          pages.push(block);
        }
      } finally {page.cleanup();}
      onProgress?.(n,pdf.numPages);
    }
    if(!pages.length)throw new Error(wordList?'这个 PDF 没有可提取文字。请先 OCR，再导入 PDF 或文本。':'这个 PDF 没有可提取文字。请选择「PDF 原件」，可直接阅读扫描页。');
    return pages.join('\n\n');
  } finally {await close();}
}
