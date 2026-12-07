import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoWords } from '../src/vocab-data.js';
import { hasMemory, mergeWord, normalizeWord, parseWordList, readAIWords, reviewWord } from '../src/vocab.js';

test('extracts numbered vocabulary, IPA, translations, memory aids, and source pages', () => {
  const items=parseWordList(`### 第 1 页
Unit 01
1. abandon /əˈbændən/ v. 放弃
词根：历史词源待核对
同根词：abandonment、abandoned
谐音：记忆钩子
智慧关联：场景
例句：They abandoned the plan.
译文：他们放弃了这个计划。
This is not a headword.
### 第 2 页
2 account for | 解释，占比
3. ABANDON   放弃`);
  assert.deepEqual(items.map(({word,page})=>[word,page]),[['abandon',1],['account for',2]]);
  assert.equal(items[0].phonetic,'/əˈbændən/');
  assert.equal(items[0].meaning,'v. 放弃');
  assert.deepEqual(items[0].family,['abandonment','abandoned']);
  assert.equal(items[0].sentence,'They abandoned the plan.');
  assert.equal(items[0].translation,'他们放弃了这个计划。');
  assert.ok(hasMemory(items[0]));
});

test('recognizes separately positioned word, pronunciation, and definition rows', () => {
  const [entry]=parseWordList('### 第 3 页\nmaintain\n[meɪnˈteɪn]\nvt. 维持');
  assert.deepEqual([entry.word,entry.phonetic,entry.meaning,entry.page],['maintain','[meɪnˈteɪn]','vt. 维持',3]);
});

test('model suggestions add only missing fields and leave original source untouched', () => {
  const [ai]=readAIWords('```json\n{"words":[{"word":"inspect","meaning":"changed","root":"spect: look","family":["inspect","respect","respect"],"page":8}]}\n```');
  const pdf=normalizeWord({word:'inspect',meaning:'检查',page:2});
  const merged=mergeWord(pdf,ai);
  assert.deepEqual([merged.meaning,merged.page,merged.root,merged.family],['检查',2,'spect: look',['respect']]);
  assert.throws(()=>readAIWords('no valid JSON'),/JSON/);
});

test('remembered words move to future dates; missed words are due today', () => {
  const day='2026-12-31';
  const first=reviewWord(null,true,day);
  assert.deepEqual(first,{streak:1,due:'2027-01-01'});
  assert.deepEqual(reviewWord(first,true,'2027-01-01'),{streak:2,due:'2027-01-04'});
  assert.deepEqual(reviewWord(first,false,day),{streak:0,due:day});
  assert.ok(demoWords.words.every(hasMemory));
});
