/* ============================================================
   0. Утилиты
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.prototype.slice.call(r.querySelectorAll(s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
const ico = (id, cls) => '<svg class="' + (cls || '') + '"><use href="#' + id + '"></use></svg>';
const fmtBytes = n => { if (n == null) return '—'; if (n < 1024) return n + ' Б'; if (n < 1048576) return (n / 1024).toFixed(1).replace('.', ',') + ' КБ'; return (n / 1048576).toFixed(1).replace('.', ',') + ' МБ'; };
const pad2 = n => (n < 10 ? '0' : '') + n;
const fmtDate = ts => { const d = new Date(ts); return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const fmtDateShort = ts => { const d = new Date(ts); return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear(); };
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; if (m > 10 && m < 20) return c; if (k === 1) return a; if (k > 1 && k < 5) return b; return c; };

const ICONS = { add: 'i-plus', del: 'i-x', mod: 'i-edit', mov: 'i-move' };
const TNAMES = { add: 'добавлено', del: 'удалено', mod: 'изменено', mov: 'перемещено' };
const TCOLOR = { add: 'b-add', del: 'b-del', mod: 'b-mod', mov: 'b-mov' };

let toastId = 0;
function toast(msg, kind) {
  const box = $('#toasts');
  const id = 't' + (++toastId);
  const el = document.createElement('div');
  el.className = 'toast'; el.id = id;
  el.innerHTML = ico(kind === 'err' ? 'i-alert' : kind === 'ok' ? 'i-check' : 'i-info') + '<span>' + esc(msg) + '</span>';
  box.replaceChildren(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, kind === 'err' ? 5200 : 3200);
}

