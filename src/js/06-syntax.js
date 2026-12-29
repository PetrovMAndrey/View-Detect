/* ============================================================
   5. Подсветка синтаксиса (без внешних библиотек)
   ============================================================ */
const KEYWORDS = {
  js: ('const let var function return if else for of in while do break continue new class extends import export from default async await try catch finally throw typeof instanceof delete void switch case yield static get set this super').split(' '),
  ts: ('const let var function return if else for of in while class extends import export from default async await try catch throw typeof interface type enum implements public private readonly as any string number boolean').split(' '),
  py: ('def class return if elif else for while in import from as try except finally with lambda None True False and or not pass raise yield global print self').split(' '),
  java: ('public private protected class interface extends implements return if else for while try catch finally throw new static void int String boolean final import package this super').split(' '),
  cs: ('using namespace public private protected class interface return if else for while try catch finally throw new static void int string bool var override async await').split(' '),
  php: ('function return if else elseif for foreach while class extends implements public private protected static new echo try catch throw namespace use').split(' '),
  sql: ('SELECT FROM WHERE JOIN LEFT RIGHT INNER ON GROUP BY ORDER HAVING INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER AS AND OR NOT NULL').split(' '),
  go: ('package import func return if else for range var const type struct interface map chan go defer select switch case default nil true false').split(' '),
  html: ('div class span id style script link meta body head href src').split(' '),
  css: ('color background border display flex grid position margin padding font size width height').split(' ')
};

function hl(code, lang) {
  const kw = KEYWORDS[lang] || KEYWORDS.js;
  const isPy = lang === 'py' || lang === 'sql';
  const pattern = isPy
    ? /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)\b/g
    : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)\b/g;
  let out = '', i = 0, m;
  while ((m = pattern.exec(code))) {
    out += esc(code.slice(i, m.index));
    if (m[1]) out += '<span class="tok-com">' + esc(m[1]) + '</span>';
    else if (m[2]) out += '<span class="tok-str">' + esc(m[2]) + '</span>';
    else if (m[3]) out += '<span class="tok-num">' + esc(m[3]) + '</span>';
    else out += kw.indexOf(m[4]) >= 0 ? '<span class="tok-kw">' + esc(m[4]) + '</span>' : esc(m[4]);
    i = pattern.lastIndex;
  }
  return out + esc(code.slice(i));
}

