import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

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

export async function readPdf(file,{wordList=false}={}) {
  const task = getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      const content=wordList?vocabularyLines(items):items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim();
      if (content) pages.push(`### 第 ${n} 页\n${content}`);
      page.cleanup();
    }
    if (!pages.length) throw new Error('这个 PDF 没有可提取文字。请先 OCR，再导入 PDF 或文本。');
    return pages.join('\n\n');
  } finally { await task.destroy(); }
}
