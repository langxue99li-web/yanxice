const fail = message => { throw new Error(message); };
const text = value => typeof value === 'string' ? value.trim() : '';
const required = (value, field) => text(value) || fail(`缺少${field}`);
const list = (value, field) => value === undefined ? [] : Array.isArray(value) ? value : fail(`${field}必须是数组`);
const object = (value, field) => value && typeof value === 'object' && !Array.isArray(value) ? value : fail(`${field}格式不正确`);

export function normalizeSubject(input, id = globalThis.crypto.randomUUID()) {
  const s = object(input, '科目');
  const name = required(s.name, '科目名称 name');
  const chapters = list(s.chapters, '章节 chapters').map((entry, i) => {
    const chapter = object(entry, `第 ${i+1} 章`);
    const prefix = `${id}-${i+1}`;
    const title = required(chapter.title, `第 ${i+1} 章标题`);
    const lessons = list(chapter.lessons, '小节 lessons').map((entry, j) => {
      const lesson = object(entry, `「${title}」第 ${j+1} 节`);
      return { id: `${prefix}-l${j+1}`, title: required(lesson.title, '小节标题'), content: required(lesson.content, '小节正文') };
    });
    const questions = list(chapter.questions, '习题 questions').map((entry, j) => {
      const q = object(entry, `「${title}」第 ${j+1} 道题`);
      const context = `「${title}」第 ${j+1} 道题`;
      const options = list(q.options, `${context}选项`).map(option => required(option, `${context}选项内容`));
      if (options.length === 1) fail(`${context}至少需要两个选项`);
      const answer = options.length ? q.answer : required(q.answer, `${context}参考答案`);
      if (options.length && (!Array.isArray(answer) || !answer.length || new Set(answer).size !== answer.length || answer.some(a => !Number.isInteger(a) || a < 0 || a >= options.length))) {
        fail(`${context}的答案必须是从 0 开始、互不重复的选项下标数组`);
      }
      return { id: `${prefix}-q${j+1}`, prompt: required(q.prompt, `${context}题干`), options, answer, explanation: text(q.explanation) };
    });
    if (!lessons.length && !questions.length) fail(`「${title}」至少要有一个小节或一道题`);
    return { id: prefix, title, summary: text(chapter.summary), lessons, questions };
  });
  if (!chapters.length) fail('科目至少需要一个章节');
  return { id, name: name.slice(0, 48), description: text(s.description), chapters };
}

export const example = { name: '数学一', description: '个人复习资料', chapters: [{
  title: '极限与连续', summary: '用极限描述函数的局部行为。',
  lessons: [{ title: '可去间断点', content: '如果函数在该点的极限存在但函数值缺失或不等于极限，就可以重新定义该点函数值来消除间断。' }],
  questions: [{ prompt: '极限存在就一定连续吗？', options: ['是', '否'], answer: [1], explanation: '还要看该点函数值是否存在并等于极限。' }]
}] };

export function textSubject(name, source) {
  const chapters = [];
  let chapter = { title: '导入笔记', lessons: [] }, title = '资料正文', lines = [];
  function flushLesson() {
    const content = lines.join('\n').trim();
    if (content) chapter.lessons.push({ title, content });
    lines = [];
  }
  for (const line of source.split(/\r?\n/)) {
    const heading = /^(#{1,6})\s+(.+?)\s*$/.exec(line.trim());
    if (!heading) { lines.push(line); continue; }
    flushLesson();
    if (heading[1].length <= 2) {
      if (chapter.lessons.length) chapters.push(chapter);
      chapter = { title: heading[2], lessons: [] };
      title = '章节笔记';
    } else title = heading[2];
  }
  flushLesson();
  if (chapter.lessons.length) chapters.push(chapter);
  return { name, description: '由个人资料导入。纯文本导入为笔记；可使用 JSON 或 AI 补充题库。', chapters };
}

export function parseImport(source, name, kind) {
  const clean = source.replace(/^\uFEFF/, '').trim();
  if (!clean) fail('未读取到可用文字');
  if (kind === 'json' || (kind === 'auto' && /^[{[]/.test(clean))) {
    let parsed;
    try { parsed = JSON.parse(clean); } catch { fail('JSON 解析失败，请检查格式'); }
    const subjects = Array.isArray(parsed) ? parsed : parsed?.subjects ?? [parsed];
    if (!Array.isArray(subjects) || !subjects.length) fail('没有可导入的科目');
    return subjects.map(subject => normalizeSubject(subject));
  }
  return [normalizeSubject(textSubject(name, clean))];
}

export const flatten = (subject, key) => subject.chapters.flatMap(c => c[key].map(item => ({ ...item, chapter: c.title, chapterId: c.id })));
export const petFor = model => /claude/i.test(model) ? 'fox' : /gemini/i.test(model) ? 'rabbit' : /deep[\s_-]*seek/i.test(model) ? 'whale' : /gpt|chatgpt|(?:^|[/ _-])o[134](?:$|[-:])/i.test(model) ? 'turtle' : 'fox';
export const matchChoice = (selected, answer) => selected.length === answer.length && answer.every(a => selected.includes(a));

export function completionURL(base) {
  let url;
  try { url = new URL(base.trim()); } catch { fail('请填写完整 Base URL，例如 https://你的中转站/v1'); }
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) || url.username || url.password || url.search || url.hash) fail('Base URL 只支持 HTTPS 或本机 HTTP，不要包含账号、查询参数或片段');
  url.pathname = url.pathname.replace(/\/+$/, '');
  if (!url.pathname.endsWith('/chat/completions')) url.pathname += url.pathname === '/' ? 'chat/completions' : '/chat/completions';
  return url.href;
}

export const cnDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
export const dayDiff = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
export const addDays = (date, days) => new Date(Date.parse(date) + 86_400_000 * days).toISOString().slice(0, 10);

export function makePlan(subject, learned, answers, minutes, days) {
  const wrong = flatten(subject, 'questions').filter(q => answers[q.id] === 'wrong').map(item => ({ ...item, type: 'wrong', minutes: 5 }));
  const lessons = flatten(subject, 'lessons').filter(l => !learned[l.id]).map(item => ({ ...item, type: 'lesson', minutes: 15 }));
  const practice = subject.chapters.filter(c => c.questions.some(q => !answers[q.id])).map(c => ({ id: c.id, title: c.title, type: 'practice', minutes: 10 }));
  const schedule = [];
  for (const task of [...wrong, ...lessons, ...practice]) {
    let day = schedule.at(-1);
    if (!day || day.minutes + task.minutes > minutes) {
      day = { minutes: 0, tasks: [] };
      schedule.push(day);
    }
    day.minutes += task.minutes;
    day.tasks.push(task);
  }
  return { days: schedule.slice(0, days), unscheduled: schedule.slice(days).reduce((total, day) => total + day.tasks.length, 0) };
}
