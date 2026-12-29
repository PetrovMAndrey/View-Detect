/* ============================================================
   3. Движки сравнения (сменные адаптеры)
   Engines.text   — текстовое сравнение (в прототипе — учебный LCS-diff)
   Engines.table  — сравнение таблиц
   Engines.code   — сравнение кода
   Engines.ml     — межъязыковое сопоставление
   Каждый движок можно заменить реальной библиотекой (JsDiff, Daff,
   Transformers.js, Linguist) без изменения интерфейса.
   ============================================================ */
const Diff = {
  tokens(s) { return s.match(/\S+\s*|\s+/g) || []; },
  norm(t, o) {
    let x = t;
    if (!o.case) x = x.toLowerCase();
    if (!o.punct) x = x.replace(/[.,;:!?«»"'()\[\]{}—–\-]/g, '');
    if (!o.ws) x = x.replace(/\s+/g, ' ').trim();
    return x;
  },
  lcs(ak, bk) {
    const n = ak.length, m = bk.length, ops = [];
    if (n * m > 260000) {
      let p = 0; while (p < n && p < m && ak[p] === bk[p]) p++;
      let s = 0; while (s < n - p && s < m - p && ak[n - 1 - s] === bk[m - 1 - s]) s++;
      for (let i = 0; i < p; i++) ops.push(['eq', i, i]);
      for (let i = p; i < n - s; i++) ops.push(['del', i, -1]);
      for (let j = p; j < m - s; j++) ops.push(['add', -1, j]);
      for (let k = 0; k < s; k++) ops.push(['eq', n - s + k, m - s + k]);
      return ops;
    }
    const dp = [];
    for (let i = 0; i <= n; i++) dp.push(new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = ak[i] === bk[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (ak[i] === bk[j]) { ops.push(['eq', i, j]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push(['del', i, -1]); i++; }
      else { ops.push(['add', -1, j]); j++; }
    }
    while (i < n) { ops.push(['del', i, -1]); i++; }
    while (j < m) { ops.push(['add', -1, j]); j++; }
    return ops;
  },
  merge(segs) {
    const out = [];
    segs.forEach(s => {
      const last = out[out.length - 1];
      if (last && last.chg === s.chg) last.s += s.s; else out.push({ s: s.s, chg: s.chg });
    });
    return out;
  },
  words(aText, bText, o) {
    const A = this.tokens(aText || ''), B = this.tokens(bText || '');
    const ak = A.map(t => this.norm(t, o)), bk = B.map(t => this.norm(t, o));
    const ops = this.lcs(ak, bk);
    const oldS = [], newS = [];
    let changed = false;
    ops.forEach(op => {
      if (op[0] === 'eq') { oldS.push({ s: A[op[1]], chg: false }); newS.push({ s: B[op[2]], chg: false }); }
      else if (op[0] === 'del') { changed = true; oldS.push({ s: A[op[1]], chg: true }); }
      else { changed = true; newS.push({ s: B[op[2]], chg: true }); }
    });
    return { oldSegs: this.merge(oldS), newSegs: this.merge(newS), changed: changed };
  }
};

function txtOf(bl) {
  if (!bl) return '';
  if (bl.kind === 'table') return bl.text + ' ' + (bl.table.rows || []).map(r => r.join(' ')).join(' ');
  return bl.text || '';
}
function normWords(s) {
  return (s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}
function sim(a, b) {
  const A = new Set(normWords(a)), B = new Set(normWords(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach(x => { if (B.has(x)) inter++; });
  return inter / (A.size + B.size - inter);
}

const Engines = {
  /* ---- сравнение документов, разбитых на структурные блоки ---- */
  text: {
    id: 'builtin-lcs',
    blockCompare(dsA, dsB, opts) {
      const A = dsA || [], Br = dsB || [];
      const usedA = new Set(), usedB = new Set(), pairs = [], renums = [];
      const mapA = new Map();
      A.forEach((b, i) => { if (b.num) mapA.set(b.num, i); });
      Br.forEach((b, j) => {
        if (!b.num || !mapA.has(b.num)) return;
        const i = mapA.get(b.num);
        if (usedA.has(i) || usedB.has(j)) return;
        if (b.kind !== A[i].kind) return;
        if (sim(txtOf(A[i]), txtOf(b)) < 0.3) return;
        usedA.add(i); usedB.add(j);
        pairs.push({ ia: i, ib: j, s: sim(txtOf(A[i]), txtOf(b)) });
      });
      const restA = A.map((_, i) => i).filter(i => !usedA.has(i));
      const restB = Br.map((_, j) => j).filter(j => !usedB.has(j));
      const cands = [];
      restA.forEach(i => restB.forEach(j => {
        if (A[i].kind !== Br[j].kind) return;
        const s = sim(txtOf(A[i]), txtOf(Br[j]));
        if (s >= 0.5) cands.push({ i: i, j: j, s: s, dist: Math.abs(i - j) });
      }));
      cands.sort((x, y) => y.s - x.s);
      cands.forEach(c => {
        if (usedA.has(c.i) || usedB.has(c.j)) return;
        usedA.add(c.i); usedB.add(c.j);
        pairs.push({ ia: c.i, ib: c.j, s: c.s, dist: c.dist, moved: (c.s > 0.96 && c.dist >= 3) });
      });
      const leftA = A.map((_, i) => i).filter(i => !usedA.has(i));
      const leftB = Br.map((_, j) => j).filter(j => !usedB.has(j));
      const mc = [];
      leftA.forEach(i => leftB.forEach(j => {
        const s = sim(txtOf(A[i]), txtOf(Br[j]));
        if (s > 0.8) mc.push({ i: i, j: j, s: s });
      }));
      mc.sort((x, y) => y.s - x.s);
      const movedA = {}, movedB = {};
      mc.forEach(c => {
        if (movedA[c.i] != null || movedB[c.j] != null) return;
        if (usedA.has(c.i) || usedB.has(c.j)) return;
        movedA[c.i] = c.j; movedB[c.j] = c.i;
        usedA.add(c.i); usedB.add(c.j);
        pairs.push({ ia: c.i, ib: c.j, s: c.s, moved: true, dist: Math.abs(c.i - c.j) });
      });
      const pairByB = {};
      pairs.forEach(p => { pairByB[p.ib] = p; });
      const delSet = A.map((_, i) => i).filter(i => !usedA.has(i));

      /* последовательность изменений в порядке проверяемой версии */
      const changes = [];
      const par = [];
      let di = 0;
      const lastAOf = j => { const p = pairByB[j]; return p ? p.ia : -1; };

      const pushDel = (i) => {
        const bl = A[i];
        par.push({ type: 'del', ia: i, ib: null, aText: txtOf(bl), bText: '', aBl: bl });
        changes.push({
          type: 'del', loc: locOf(bl, 'a'), oldText: txtOf(bl), newText: '',
          oldSegs: [{ s: txtOf(bl), chg: true }], newSegs: [], bl: bl
        });
      };
      const pushAdd = (j) => {
        const bl = Br[j];
        par.push({ type: 'add', ia: null, ib: j, aText: '', bText: txtOf(bl), bBl: bl });
        changes.push({
          type: 'add', loc: locOf(bl, 'b'), oldText: '', newText: txtOf(bl),
          oldSegs: [], newSegs: [{ s: txtOf(bl), chg: true }], bl: bl
        });
      };
      const pushPair = (p) => {
        const a = A[p.ia], b = Br[p.ib];
        const ren = (a.num && b.num && a.num !== b.num) ? { from: a.num, to: b.num } : null;
        if (p.moved) {
          par.push({ type: 'mov', ia: p.ia, ib: p.ib, aText: txtOf(a), bText: txtOf(b), aBl: a, bBl: b });
          changes.push({
            type: 'mov', loc: locOf(b, 'b'), oldText: txtOf(a), newText: txtOf(b),
            oldSegs: [{ s: txtOf(a), chg: false }], newSegs: [{ s: txtOf(b), chg: false }],
            renum: ren, bl: b, movedFrom: locOf(a, 'a')
          });
          if (ren) renums.push({ from: a.num, to: b.num, sec: b.sec });
          return;
        }
        if (a.kind === 'table') {
          const tr = tableDiff(a, b);
          tr.forEach(ch => changes.push(ch));
          par.push({ type: 'mod', ia: p.ia, ib: p.ib, aText: txtOf(a), bText: txtOf(b), aBl: a, bBl: b });
          return;
        }
        const d = Diff.words(txtOf(a), txtOf(b), opts);
        if (!d.changed && !ren) { par.push({ type: 'eq', ia: p.ia, ib: p.ib, aText: txtOf(a), bText: txtOf(b), aBl: a, bBl: b }); return; }
        if (ren) renums.push({ from: a.num, to: b.num, sec: b.sec });
        par.push({ type: 'mod', ia: p.ia, ib: p.ib, aText: txtOf(a), bText: txtOf(b), aBl: a, bBl: b, oldSegs: d.oldSegs, newSegs: d.newSegs });
        changes.push({
          type: 'mod', loc: locOf(b, 'b'), oldText: txtOf(a), newText: txtOf(b),
          oldSegs: d.oldSegs, newSegs: d.newSegs, renum: ren, bl: b, blA: a
        });
      };

      Br.forEach((b, j) => {
        while (di < delSet.length && delSet[di] < lastAOf(j) && !pairByB[j]) { pushDel(delSet[di]); di++; }
        const p = pairByB[j];
        if (p) {
          while (di < delSet.length && delSet[di] < p.ia) { pushDel(delSet[di]); di++; }
          pushPair(p);
        } else {
          pushAdd(j);
        }
      });
      while (di < delSet.length) { pushDel(delSet[di]); di++; }
      /* блоки, удалённые в конце, но стоящие раньше — не критично для порядка отображения */
      changes.forEach((c, k) => { c.n = k + 1; });
      return { changes: changes, par: par, renums: renums };
    }
  },

  /* ---- сравнение кода ---- */
  code: {
    id: 'builtin-line-diff',
    compare(linesA, linesB, lang, opts) {
      const A = linesA, B = linesB;
      const ak = A.map(l => opts.ws ? l.replace(/\s+/g, ' ').trim() : l.trim());
      const bk = B.map(l => opts.ws ? l.replace(/\s+/g, ' ').trim() : l.trim());
      const ops = Diff.lcs(ak, bk);
      const rows = [];
      let ia = 0, ib = 0;
      ops.forEach(op => {
        if (op[0] === 'eq') { rows.push({ type: 'eq', a: op[1], b: op[2], textA: A[op[1]], textB: B[op[2]] }); }
        else if (op[0] === 'del') { rows.push({ type: 'del', a: op[1], b: null, textA: A[op[1]], textB: '' }); }
        else { rows.push({ type: 'add', a: null, b: op[2], textA: '', textB: B[op[2]] }); }
      });
      /* внутристрочное сравнение для пар «удалено + добавлено» */
      for (let k = 0; k < rows.length; k++) {
        if (rows[k].type !== 'del') continue;
        let e = k; while (e + 1 < rows.length && rows[e + 1].type === 'del') e++;
        let s2 = e + 1; let e2 = s2;
        while (e2 < rows.length && rows[e2].type === 'add') e2++;
        const dels = rows.slice(k, e + 1), adds = rows.slice(s2, e2);
        const cnt = Math.min(dels.length, adds.length);
        for (let q = 0; q < cnt; q++) {
          const d = Diff.words(dels[q].textA, adds[q].textB, { case: true, ws: opts.ws, punct: true });
          dels[q].type = 'mod'; dels[q].segsA = d.oldSegs;
          adds[q].type = 'mod'; adds[q].segsB = d.newSegs;
        }
        k = e2 - 1;
      }
      /* группировка в изменения */
      const changes = [];
      let grp = null;
      rows.forEach(r => {
        if (r.type === 'eq') { grp = null; return; }
        if (!grp) { grp = { rows: [], type: null }; changes.push(grp); }
        grp.rows.push(r);
        if (r.type === 'mod') grp.type = 'mod';
        else if (r.type === 'add') grp.type = grp.type === 'del' ? 'mod' : (grp.type || 'add');
        else if (r.type === 'del') grp.type = grp.type === 'add' ? 'mod' : (grp.type || 'del');
      });
      changes.forEach((g, idx) => {
        const aLines = g.rows.filter(r => r.a != null).map(r => r.a + 1);
        const bLines = g.rows.filter(r => r.b != null).map(r => r.b + 1);
        g.n = idx + 1;
        g.loc = {
          label: aLines.length && bLines.length ? 'Строки ' + aLines[0] + '–' + aLines[aLines.length - 1] + ' → ' + bLines[0] + '–' + bLines[bLines.length - 1]
            : bLines.length ? 'Строки ' + bLines[0] + '–' + bLines[bLines.length - 1] + ' (новые)'
              : 'Строки ' + aLines[0] + '–' + aLines[aLines.length - 1] + ' (удалены)',
          file: '', sec: '', num: ''
        };
        g.oldText = g.rows.filter(r => r.a != null).map(r => r.textA).join('\n');
        g.newText = g.rows.filter(r => r.b != null).map(r => r.textB).join('\n');
      });
      return { rows: rows, changes: changes };
    }
  },

  /* ---- сравнение таблиц ---- */
  table: {
    id: 'builtin-table-diff',
    compare(head, rowsA, rowsB, keyIdx, opts) {
      const keyOf = r => (r[keyIdx] || '').toString().trim().toLowerCase();
      const mapB = {}, mapA = {};
      rowsB.forEach((r, j) => { mapB[keyOf(r)] = j; });
      rowsA.forEach((r, i) => { mapA[keyOf(r)] = i; });
      const changes = [];
      const usedB = new Set();
      const stat = { add: 0, del: 0, mod: 0, mov: 0 };
      rowsA.forEach((ra, i) => {
        const k = keyOf(ra);
        const j = mapB[k];
        if (j == null) {
          changes.push({ type: 'del', loc: { label: 'Строка ' + (i + 2) + ' · код ' + ra[keyIdx], sec: 'Лист «Реестр»', num: ra[keyIdx] }, rowOld: ra, rowNew: null, col: '' });
          return;
        }
        usedB.add(j);
        const rb = rowsB[j];
        head.forEach((h, c) => {
          if (c === keyIdx) return;
          const va = (ra[c] || '').toString().trim(), vb = (rb[c] || '').toString().trim();
          if (va === vb) return;
          const isFormula = /^=/.test(va) || /^=/.test(vb);
          if (isFormula && !opts.formulas) return;
          changes.push({
            type: 'mod',
            loc: { label: 'Код ' + ra[keyIdx] + ' · ' + h, sec: 'Лист «Реестр»', num: ra[keyIdx], cell: cellRef(c, j) },
            oldText: va, newText: vb, col: h, rowOld: ra, rowNew: rb,
            oldSegs: [{ s: va, chg: true }], newSegs: [{ s: vb, chg: true }]
          });
        });
        if (i !== j) {
          changes.push({ type: 'mov', loc: { label: 'Код ' + ra[keyIdx] + ' · строка', sec: 'Лист «Реестр»', num: ra[keyIdx] }, oldText: 'строка ' + (i + 2), newText: 'строка ' + (j + 2), rowOld: ra, rowNew: rb, col: 'Порядок строк' });
        }
      });
      rowsB.forEach((rb, j) => {
        if (!usedB.has(j)) {
          changes.push({ type: 'add', loc: { label: 'Строка ' + (j + 2) + ' · код ' + rb[keyIdx], sec: 'Лист «Реестр»', num: rb[keyIdx] }, rowOld: null, rowNew: rb, col: '' });
        }
      });
      changes.forEach((c, k) => { c.n = k + 1; });
      return { changes: changes, rowsA: rowsA, rowsB: rowsB, head: head };
    }
  },

  /* ---- межъязыковое сопоставление ---- */
  ml: {
    id: 'demo-gloss',
    compare(pairs, opts) {
      const changes = [], formal = [];
      pairs.forEach(p => {
        const num = p[0], ru = p[1], target = p[2], gloss = p[3];
        const d = Diff.words(gloss, target, { case: false, ws: true, punct: true });
        if (d.changed) {
          changes.push({
            type: 'mod', loc: { label: 'Пункт ' + num, sec: 'Соглашение об оказании услуг', num: num },
            oldText: ru + '\n[перевод демо-пакета] ' + gloss,
            newText: target,
            oldSegs: [{ s: ru + ' ', chg: false }].concat(d.oldSegs.map(s => ({ s: s.s, chg: s.chg }))),
            newSegs: d.newSegs, cross: true, langA: 'ru', langB: 'en'
          });
        }
        formal.push(formalCheck(num, ru, target));
      });
      changes.forEach((c, i) => { c.n = i + 1; });
      return { changes: changes, formal: formal };
    }
  }
};

function cellRef(colIdx, rowIdx) {
  let s = '', n = colIdx;
  do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
  return s + (rowIdx + 2);
}

function locOf(bl, side) {
  const label = bl.num ? 'Пункт ' + bl.num : (bl.kind === 'h' ? 'Заголовок' : 'Абзац');
  return {
    label: label, sec: bl.sec || '', num: bl.num || '',
    page: bl.page, kind: bl.kind,
    table: bl.kind === 'table' ? (bl.text || 'Таблица') : ''
  };
}

/* сравнение встроенной таблицы: построчные изменения по первому столбцу */
function tableDiff(a, b) {
  const head = (b.table && b.table.head) || (a.table && a.table.head) || [];
  const rowsA = (a.table ? a.table.rows : []), rowsB = (b.table ? b.table.rows : []);
  const out = [];
  const mapB = {};
  rowsB.forEach((r, j) => { mapB[(r[0] || '').toLowerCase()] = j; });
  const usedB = new Set();
  rowsA.forEach((ra, i) => {
    const j = mapB[(ra[0] || '').toLowerCase()];
    if (j == null) {
      out.push({
        type: 'del', loc: { label: 'Таблица · строка «' + ra[0] + '»', sec: a.text, num: '' },
        oldText: ra.join(' · '), newText: '', oldSegs: [{ s: ra.join(' · '), chg: true }], newSegs: [],
        tbl: { head: head, oldRow: ra, newRow: null }
      });
      return;
    }
    usedB.add(j);
    const rb = rowsB[j];
    const flags = head.map((_, c) => (ra[c] || '') !== (rb[c] || ''));
    if (flags.some(Boolean)) {
      out.push({
        type: 'mod', loc: { label: 'Таблица · строка «' + rb[0] + '»', sec: b.text, num: '' },
        oldText: ra.join(' · '), newText: rb.join(' · '),
        oldSegs: ra.map((v, c) => ({ s: v, chg: flags[c] })), newSegs: rb.map((v, c) => ({ s: v, chg: flags[c] })),
        tbl: { head: head, oldRow: ra, newRow: rb, flags: flags }
      });
    }
  });
  rowsB.forEach((rb, j) => {
    if (!usedB.has(j)) {
      out.push({
        type: 'add', loc: { label: 'Таблица · строка «' + rb[0] + '»', sec: b.text, num: '' },
        oldText: '', newText: rb.join(' · '), oldSegs: [], newSegs: [{ s: rb.join(' · '), chg: true }],
        tbl: { head: head, oldRow: null, newRow: rb }
      });
    }
  });
  return out;
}

/* проверка формализованных данных для межъязыкового сравнения */
function formalCheck(num, ru, target) {
  const grab = s => {
    const nums = (s.match(/\d[\d\s.,]*\d|\d/g) || []).map(x => x.replace(/\s/g, '').replace(',', '.'));
    const dates = s.match(/\d{2}[./]\d{2}[./]\d{4}/g) || [];
    const pct = (s.match(/(\d+([.,]\d+)?)\s*%/) || [])[1];
    const money = (s.match(/(\d[\d\s]*)\s*(руб|₽|rub)/i) || [])[1];
    const unit = (s.match(/(\d+([.,]\d+)?)\s*(мм|cm|см|mm)/i) || [0]);
    return { nums: nums, dates: dates, pct: pct, money: money ? money.replace(/\s/g, '') : null, unit: unit[0] || null };
  };
  const A = grab(ru), Bt = grab(target);
  const items = [];
  if (A.money && Bt.money && A.money !== Bt.money) items.push({ what: 'Денежная сумма', a: A.money + ' ₽', b: Bt.money + ' RUB' });
  if (A.pct && Bt.pct && A.pct.replace(',', '.') !== Bt.pct.replace(',', '.')) items.push({ what: 'Процент / НДС', a: A.pct + ' %', b: Bt.pct + ' %' });
  if (A.dates.length && Bt.dates.length && A.dates[0] !== Bt.dates[0]) items.push({ what: 'Дата', a: A.dates[0], b: Bt.dates[0] });
  const ua = A.unit, ub = Bt.unit;
  if (ua && ub) {
    const va = parseFloat(ua.replace(',', '.')), vb = parseFloat(ub.replace(',', '.'));
    const toMm = (v, u) => /см|cm/i.test(u) && !/мм|mm/i.test(u) ? v * 10 : v;
    if (Math.abs(toMm(va, ua) - toMm(vb, ub)) < 0.001 && ua !== ub) items.push({ what: 'Единица измерения', a: ua, b: ub, equal: true });
    else if (Math.abs(toMm(va, ua) - toMm(vb, ub)) >= 0.001) items.push({ what: 'Единица измерения / значение', a: ua, b: ub });
  }
  const daysA = (ru.match(/(\d+)\s*(календарных|рабочих)\s*дн/) || [])[1];
  const daysB = (target.match(/(\d+)\s*(calendar|business)\s*days/i) || [])[1];
  if (daysA && daysB && daysA !== daysB) items.push({ what: 'Срок (дней)', a: daysA, b: daysB });
  return { num: num, items: items };
}
