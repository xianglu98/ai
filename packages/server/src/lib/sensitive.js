import { prisma } from './db.js';

// 内存缓存敏感词
let wordCache = [];
let lastLoad = 0;
const CACHE_TTL = 60_000;

async function loadWords() {
  if (Date.now() - lastLoad < CACHE_TTL && wordCache.length) return wordCache;
  const rows = await prisma.sensitiveWord.findMany();
  wordCache = rows.map(w => ({ ...w, enabled: true }));
  lastLoad = Date.now();
  return wordCache;
}

export async function checkSensitive(text) {
  if (!text) return { hit: false, words: [], level: null };
  const words = await loadWords();
  const hits = [];
  let maxLevel = null;
  for (const w of words) {
    if (text.includes(w.word)) {
      hits.push({ word: w.word, level: w.level, category: w.category });
      if (w.level === 'BLOCK') maxLevel = 'BLOCK';
      else if (maxLevel !== 'BLOCK') maxLevel = 'WARN';
    }
  }
  return { hit: hits.length > 0, words: hits, level: maxLevel };
}

export function refreshCache() {
  lastLoad = 0;
}
