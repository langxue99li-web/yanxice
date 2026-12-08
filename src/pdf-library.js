export const PDF_LIMIT_MB = 300;
export const TEXT_LIMIT_MB = 20;
export const exceedsFileLimit = (file, isPDF) => file.size > (isPDF ? PDF_LIMIT_MB : TEXT_LIMIT_MB) * 1024 * 1024;

let opening;
function database() {
  if (!opening) opening = new Promise((resolve,reject)=>{
    const request = indexedDB.open('yanxice-documents',1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('catalog',{keyPath:'id'});
      request.result.createObjectStore('files');
    };
    request.onsuccess = () => {
      const db=request.result;
      db.onversionchange=()=>{db.close();opening=null;};
      resolve(db);
    };
    request.onerror = () => { opening=null; reject(request.error); };
  });
  return opening;
}

async function read(store, get) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const request=get(db.transaction(store).objectStore(store));
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

export const listPDFs=()=>read('catalog',catalog=>catalog.getAll());
export const getPDF=id=>read('files',files=>files.get(id));

async function write(stores, edit) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,'readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error||new Error('保存事务已取消'));
    edit(tx);
  });
}

export async function savePDF(file, title, subjectId, pages) {
  const entry={id:crypto.randomUUID(),subjectId,title,fileName:file.name,bytes:file.size,pages,page:1,addedAt:Date.now()};
  await write(['catalog','files'],tx=>{
    tx.objectStore('catalog').add(entry);
    tx.objectStore('files').add(file,entry.id);
  });
  return entry;
}

export function savePDFPage(id, page) {
  return write(['catalog'],tx=>{
    const store=tx.objectStore('catalog');
    const request=store.get(id);
    request.onsuccess=()=>{if(request.result)store.put({...request.result,page});};
  });
}

export const formatPDFSize=bytes=>`${(bytes/1024/1024).toFixed(bytes>=10*1024*1024?0:1)} MB`;
export const explainPDFError=error=>error?.name==='QuotaExceededError'
  ? '当前浏览器存储空间不足，PDF 没有保存。请释放一些空间后重试。'
  : error?.name==='PasswordException' ? '此 PDF 有密码，请先解锁后再导入。'
  : error?.name==='InvalidPDFException' ? '无法打开此 PDF，请检查文件是否完整。'
  : error?.message||'无法处理此 PDF。';
