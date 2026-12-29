/* ============================================================
   6. Построение результата сравнения
   ============================================================ */
function splitPara(text) {
  return String(text || '').replace(/\r\n/g, '\n').split(/\n{1,}/).map(t => t.trim()).filter(Boolean);
}

function paragraphsToBlocks(text, secName) {
  return splitPara(text).map((t, i) => ({ kind: 'p', sec: secName || '', num: '', text: t, page: Math.floor(i / 15) + 1 }));
}

function buildResult(demo, opts, ui) {
  const res = {
    title: demo.title || 'Сравнение документов',
    type: demo.type || 'text',
    demoLabel: 'демонстрационные данные',
    docA: demo.a || { name: 'Документ 1', size: null, meta: '' },
    docB: demo.b || { name: 'Документ 2', size: null, meta: '' },
    changes: [], par: null, renums: [], formal: null, excel: null, code: null,
    lang: demo.lang || '', date: Date.now(), opts: Object.assign({}, opts)
  };
  if (demo.kind === 'blocks') {
    const r = Engines.text.blockCompare(demo.blocks.a, demo.blocks.b, opts);
    res.changes = r.changes; res.par = r.par; res.renums = r.renums;
    res.blocks = demo.blocks;
  } else if (demo.kind === 'excel') {
    const r = Engines.table.compare(demo.excel.head, demo.excel.a, demo.excel.b, demo.excel.key || 0, { formulas: ui.xlFormulas, values: ui.xlValues });
    res.changes = r.changes; res.excel = demo.excel;
  } else if (demo.kind === 'code') {
    const r = Engines.code.compare(demo.code.a, demo.code.b, demo.code.lang, { ws: !opts.ws ? true : false });
    res.changes = r.changes; res.code = { rows: r.rows, lang: demo.code.lang, a: demo.code.a, b: demo.code.b };
  } else if (demo.kind === 'cross') {
    const r = Engines.ml.compare(demo.cross.pairs, opts);
    res.changes = r.changes; res.formal = r.formal;
    res.cross = demo.cross;
  }
  res.changes.forEach((c, i) => { c.n = i + 1; });
  res.stats = statsOf(res.changes);
  return res;
}

function statsOf(changes) {
  const s = { all: changes.length, add: 0, del: 0, mod: 0, mov: 0 };
  changes.forEach(c => { s[c.type] = (s[c.type] || 0) + 1; });
  return s;
}

