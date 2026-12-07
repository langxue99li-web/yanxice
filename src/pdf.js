import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;
export async function readPdf(file) {
  const task = getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      const content = items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join('').trim();
      if (content) pages.push(`### 第 ${n} 页\n${content}`);
      page.cleanup();
    }
    if (!pages.length) throw new Error('这个 PDF 没有可提取文字。请先 OCR，再导入 PDF 或文本。');
    return pages.join('\n\n');
  } finally { await task.destroy(); }
}
