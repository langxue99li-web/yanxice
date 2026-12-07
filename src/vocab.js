const fields = ['phonetic','meaning','root','homophone','association','sentence','translation'];
const idPattern = /^[a-z][a-z'’-]*(?: [a-z][a-z'’-]*){0,4}$/i;
const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g,' ') : '';
export const wordKey = value => clean(value).toLowerCase().replace(/[’]/g,"'");

export function normalizeWord(input) {
  if (!input || typeof input !== 'object') return null;
  const word = clean(input.word);
  if (word.length > 72 || !idPattern.test(word)) return null;
  const card = { word };
  for (const field of fields) card[field] = clean(input[field]).slice(0,field === 'phonetic' ? 90 : 800);
  card.family = Array.isArray(input.family) ? [...new Map(input.family.map(clean).filter(w=>w.length<=72 && idPattern.test(w) && wordKey(w)!==wordKey(word)).map(w=>[wordKey(w),w])).values()].slice(0,12) : [];
  if (Number.isInteger(input.page) && input.page > 0) card.page = input.page;
  return card;
}

export function mergeWord(original, supplement) {
  const merged={...original};
  for (const field of fields) if (!merged[field] && supplement[field]) merged[field]=supplement[field];
  if (!merged.family?.length && supplement.family?.length) merged.family=supplement.family;
  return merged;
}

export function normalizeWords(items) {
  const words=new Map();
  for (const input of items) {
    const card=normalizeWord(input);
    if (!card) continue;
    const key=wordKey(card.word);
    words.set(key,words.has(key)?mergeWord(words.get(key),card):card);
  }
  return [...words.values()];
}

const headings = {
  '音标':'phonetic', '英音':'phonetic', '美音':'phonetic', '释义':'meaning', '词义':'meaning', '中文':'meaning',
  '词根':'root', '词根词缀':'root', '词根串记':'root', '拆解':'root', '同根词':'family', '串记':'family', '相关词':'family',
  '谐音':'homophone', '谐音记忆':'homophone', '联想':'association', '智慧关联':'association', '场景联想':'association',
  '例句':'sentence', '对应例句':'sentence', '句子':'sentence', '例句翻译':'translation', '译文':'translation', '翻译':'translation'
};
const pos = /^(?:(?:n|v|vt|vi|adj|adv|prep|pron|conj|det|interj|num|phr)\.?\s+|[名动形副介代连]词[：: ]*)/i;
const ipa = /^(\/[\s\S]{1,86}?\/|\[[^\]\n]{1,86}\])\s*/;
const numbered = /^\s*(?:\(?\d{1,4}\s*[.)、:：-]\s*|\d{1,4}\s+|[-•*]\s+)/;
const han = /\p{Script=Han}/u;

export function parseWordList(text) {
  const items=[];
  let card=null, page=0;
  for (const raw of text.split(/\r?\n/)) {
    const mark=/^###\s*第\s*(\d+)\s*页\s*$/.exec(raw.trim());
    if(mark){card=null;page=Number(mark[1]);continue;}
    const line=raw.replace(/[\u200b\u00ad]/g,'').trim().replace(numbered,'').trim();
    if (!line) continue;
    const field=/^([^:：]{1,12})\s*[:：]\s*(.+)$/.exec(line);
    if (field && Object.hasOwn(headings,field[1].trim())) {
      if (card) {
        const key=headings[field[1].trim()];
        if (key==='family') card.family=field[2].split(/[,，、;；→/]+/);
        else if (!card[key]) card[key]=field[2];
      }
      continue;
    }
    if (card && !card.phonetic && ipa.test(line)) {
      const [token,phonetic]=ipa.exec(line); card.phonetic=phonetic;
      const tail=line.slice(token.length);
      if (!card.meaning && (han.test(tail)||pos.test(tail))) card.meaning=tail;
      continue;
    }
    if (card && /^(?:[\p{Script=Han}]|[（(](?:\d+|[名动形副])[）)]|(?:n|v|adj|adv|vt|vi|prep)\.)/u.test(line)) {
      if (!card.meaning && (han.test(line)||pos.test(line))) card.meaning=line;
      continue;
    }
    const separated=/^([a-z][a-z'’-]*(?: [a-z][a-z'’-]*){0,4})\s*(?:[|｜\t]+|\s+[-–—]\s+|[:：])\s*(.+)$/i.exec(line);
    const first=/^([a-z][a-z'’-]*)(.*)$/i.exec(line);
    if (!first) continue;
    const word=separated?.[1]||first[1];
    let rest=(separated?.[2]||first[2]).trim();
    const matches=ipa.exec(rest);
    const phonetic=matches?.[1]||'';
    if (matches) rest=rest.slice(matches[0].length);
    rest=rest.replace(/^\s*[|｜:：–—]\s*/,'');
    if (rest && !separated && !phonetic && !pos.test(rest) && !/^[（(\p{Script=Han}]/u.test(rest)) continue;
    if (!rest && !phonetic && ['v','a','an','n','vi','vt','adj','adv','prep','pron','page','unit','lesson','word','words','vocabulary'].includes(word.toLowerCase())) continue;
    card={word,phonetic,meaning:rest,page}; items.push(card);
  }
  return normalizeWords(items);
}

export function readAIWords(content) {
  let result;
  try { result=JSON.parse(content.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); }
  catch { throw new Error('模型未返回有效 JSON，请重试或调整模型。'); }
  if (!Array.isArray(result?.words)) throw new Error('模型返回的内容缺少单词数组。');
  const cards=normalizeWords(result.words);
  if (!cards.length) throw new Error('没有识别到可用的英文单词。');
  return cards;
}

export const hasMemory = word => Boolean(word.phonetic && word.meaning && word.root && word.homophone && word.association && word.sentence && word.translation);

export function reviewWord(previous, remembered, today) {
  const intervals=[1,3,7,14,30];
  const streak=remembered?Math.min((previous?.streak||0)+1,intervals.length):0;
  const date=new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (remembered?intervals[streak-1]:0));
  return {streak,due:date.toISOString().slice(0,10)};
}
