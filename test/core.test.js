import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, cnDate, completionURL, dayDiff, example, makePlan, matchChoice, normalizeSubject, parseImport, petFor } from '../src/core.js';
import { politics } from '../src/data.js';
import { pets } from '../src/pets.js';
import { exceedsFileLimit, PDF_LIMIT_MB, TEXT_LIMIT_MB } from '../src/pdf-library.js';

test('Markdown and text import produce subjects without inventing questions', () => {
  const [s] = parseImport('## 第一章\n### 第一节\n笔记\n## 第二章\n正文', '英语一', 'text');
  assert.deepEqual(s.chapters.map(c=>c.title), ['第一章','第二章']);
  assert.equal(s.chapters[0].lessons[0].title, '第一节');
  assert.deepEqual(s.chapters[0].questions, []);
});
test('JSON imports several subjects atomically with independent question IDs', () => {
  const result = parseImport(JSON.stringify({ subjects:[example,{...example,name:'数学二'}] }), '', 'json');
  assert.deepEqual(result.map(s=>s.name), ['数学一','数学二']);
  assert.notEqual(result[0].chapters[0].questions[0].id,result[1].chapters[0].questions[0].id);
  assert.throws(()=>normalizeSubject({ name:'X',chapters:[{title:'X',questions:[{prompt:'Q',options:['A','B'],answer:[2]}]}] }), /下标数组/);
  assert.throws(()=>parseImport('{oops', '', 'json'), /解析失败/);
});
test('multi-select grading is exact and independent of order', () => {
  assert.equal(matchChoice([2,0],[0,2]),true);
  assert.equal(matchChoice([2],[0,2]),false);
});
test('compatible API supports custom prefixes, full endpoints, and local development', () => {
  assert.equal(completionURL('https://example.com/proxy/v1/'),'https://example.com/proxy/v1/chat/completions');
  assert.equal(completionURL('https://api.deepseek.com'),'https://api.deepseek.com/chat/completions');
  assert.equal(completionURL('http://127.0.0.1:9999/v1/chat/completions'),'http://127.0.0.1:9999/v1/chat/completions');
  assert.throws(()=>completionURL('http://example.com/v1'),/HTTPS/);
});
test('four valid original sprites follow model families even under relay aliases', () => {
  assert.deepEqual(['anthropic/CLAUDE-sonnet','gemini-2.5-flash','openai/gpt-5','deepseek-v4-flash','relay/deep_seek-v3','Deep Seek'].map(petFor),['fox','rabbit','owl','whale','whale','whale']);
  for (const {art,colors} of Object.values(pets)) {
    const lines=art.trim().split('\n');
    assert.equal(lines.length,17);
    assert.ok(lines.every(l=>l.length===24 && [...l].every(c=>c==='.' || colors[c])));
  }
});
test('plans honor Beijing dates, available time, and wrong-answer priority', () => {
  assert.equal(cnDate(new Date('2026-12-07T16:01:00Z')),'2026-12-08');
  assert.equal(dayDiff('2026-12-31',addDays('2026-12-31',1)),1);
  const result=makePlan(politics,{'p1-l1':true},{'p1-q1':'wrong'},20,2);
  assert.equal(result.days.length,2);
  assert.equal(result.days[0].tasks[0].id,'p1-q1');
  assert.ok(result.days.every(d=>d.minutes<=20));
  assert.ok(result.unscheduled>0);
});


test('PDF size allowance is separate from text and JSON imports',()=>{
  const bytes=mb=>({size:mb*1024*1024});
  assert.equal(exceedsFileLimit(bytes(287),true),false);
  assert.equal(exceedsFileLimit(bytes(PDF_LIMIT_MB),true),false);
  assert.equal(exceedsFileLimit(bytes(PDF_LIMIT_MB+1),true),true);
  assert.equal(exceedsFileLimit(bytes(TEXT_LIMIT_MB+1),false),true);
});
