let comparisonSequence = 0;
/* ============================================================
   9. Экран нового сравнения: источники, файлы, состояния
   ============================================================ */
const TEXT_EXT = /\.(txt|md|csv|json|log|xml|yaml|yml|ini|sql)$/i;
const CODE_EXT = /\.(js|mjs|ts|tsx|jsx|py|java|cs|php|go|rb|rs|c|cpp|h|html|css|scss|sql)$/i;
const BIN_EXT = /\.(docx?|pdf|xlsx?|pptx?)$/i;
const LIMIT = 25 * 1024 * 1024;

function fileInfo(el) { return el; }

function detectExt(name) {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}
function formatOf(name) {
  const e = detectExt(name);
  if (/^docx?$/.test(e)) return { kind: 'word', label: 'Word (DOCX)' };
  if (e === 'pdf') return { kind: 'pdf', label: 'PDF' };
  if (/^(xlsx?|csv)$/.test(e)) return { kind: 'excel', label: 'Excel (' + e.toUpperCase() + ')' };
  if (CODE_EXT.test(name)) return { kind: 'code', label: 'Код (' + e + ')' };
  if (TEXT_EXT.test(name)) return { kind: 'text', label: 'Текст (' + e + ')' };
  return { kind: 'unknown', label: e ? '.' + e + ' — не поддерживается' : 'неизвестный формат' };
}

function setFile(side, file) {
  const info = formatOf(file.name);
  const box = side === 'a' ? $('#fileA') : $('#fileB');
  const drop = side === 'a' ? $('#dropA') : $('#dropB');
  if (info.kind === 'unknown') {
    drop.classList.add('err');
    if (side === 'a') { S.fileA = null; } else { S.fileB = null; }
    box.hidden = true;
    drop.hidden = false;
    const hint = side === 'a' ? $('#dzHintA') : $('#dzHintB');
    hint.innerHTML = '<b style="color:var(--del)">Формат не поддерживается.</b> Допустимы DOCX, PDF, XLSX, XLS, CSV, TXT и файлы кода.';
    toast('Формат файла не поддерживается: ' + esc(info.label), 'err');
    refreshNewState();
    return;
  }
  if (file.size > LIMIT) {
    drop.classList.add('err');
    toast('Файл больше 25 МБ — обработка невозможна', 'err');
    if (side === 'a') S.fileA = null; else S.fileB = null;
    box.hidden = true; drop.hidden = false;
    refreshNewState();
    return;
  }
  drop.classList.remove('err');
  const rec = { file: file, name: file.name, size: file.size, kind: info.kind, format: info.label };
  if (side === 'a') S.fileA = rec; else S.fileB = rec;
  if (info.kind === 'code' && side === 'a') {
    const ext = detectExt(file.name).replace('jsx', 'js');
    const map = { js: 'js', mjs: 'js', ts: 'ts', tsx: 'ts', py: 'py', java: 'java', cs: 'cs', php: 'php', sql: 'sql', html: 'html', css: 'css', scss: 'css', go: 'go' };
    if (map[ext]) { S.progLang = map[ext]; const sel = $('#langProg'); if (sel) sel.value = map[ext]; }
  }
  box.hidden = false; drop.hidden = true;
  box.innerHTML = '<div class="file-ico">' + ico(docIcon(file.name)) + '</div>' +
    '<div class="file-meta"><div class="file-name" title="' + esc(file.name) + '">' + esc(file.name) + '</div>' +
    '<div class="file-size">' + fmtBytes(file.size) + ' · ' + esc(info.label) + '</div></div>' +
    '<button class="icon-btn sm" data-freplace="' + side + '" title="Заменить файл">' + ico('i-upload') + '</button>' +
    '<button class="icon-btn sm" data-fdel="' + side + '" title="Удалить файл">' + ico('i-x') + '</button>';
  const fa = side === 'a' ? $('#fmtA') : $('#fmtB');
  if (fa) { fa.textContent = info.label; fa.style.borderStyle = 'solid'; }
  if (info.kind === 'code') { $('#codeOpts').hidden = false; }
  if (info.kind === 'excel') { $('#excelOpts').hidden = false; }
  refreshNewState();
}

function clearFile(side) {
  if (side === 'a') S.fileA = null; else S.fileB = null;
  const box = side === 'a' ? $('#fileA') : $('#fileB');
  const drop = side === 'a' ? $('#dropA') : $('#dropB');
  box.hidden = true; box.innerHTML = ''; drop.hidden = false; drop.classList.remove('err');
  const hint = side === 'a' ? $('#dzHintA') : $('#dzHintB');
  hint.innerHTML = '<b>DOCX, PDF, XLSX, CSV, TXT</b> · до 25 МБ';
  const fa = side === 'a' ? $('#fmtA') : $('#fmtB');
  if (fa) { fa.textContent = side === 'a' ? 'исходный документ' : 'новая редакция'; fa.style.borderStyle = 'dashed'; }
  refreshNewState();
}

function setSourceMode(side, mode) {
  S.srcMode[side] = mode;
  $$('.src-tab[data-side="' + side + '"]').forEach(tab => {
    const active = tab.dataset.src === mode;
    tab.classList.toggle('on', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  $$('[data-pane]', $('#card' + side.toUpperCase())).forEach(p => { p.hidden = p.dataset.pane !== mode; });
}

function resolveInputSelection() {
  const files = ['a','b'].map(side => S.srcMode[side] === 'file' ? S['file'+side.toUpperCase()] : null);
  const active = files.filter(Boolean);
  const plain = f => !f || ['text','code'].includes(f.kind) || /\.csv$/i.test(f.name);
  const csvPair = active.length === 2 && active.every(f => /\.csv$/i.test(f.name));
  if(S.crossLang)return {type:'cross',message:'Межъязыковая сверка пока недоступна.'};
  let type=S.type,warning='';
  if(type==='auto'){
    if(active.some(f=>f.kind==='excel')){
      if(active.some(f=>f.kind!=='excel') || S.srcMode.a==='text' || S.srcMode.b==='text')return {message:'Несовместимая пара для автоматического табличного сравнения. Выберите два табличных файла или режим «Текст» для сравнения их текстового содержимого.'};
      type='excel';
    }else if(active.some(f=>['word','pdf'].includes(f.kind))){
      if(active.some(f=>f.kind==='code'))return {message:'Не удалось определить совместимый тип пары: документ и программный код. Выберите подходящий режим и источники.'};
      type=active.some(f=>f.kind==='word')?'word':'pdf';
    }else type=active.some(f=>f.kind==='code')?'code':'text';
  }
  if(['word','pdf'].includes(type)){
    if(active.every(plain)&&(active.length||S.srcMode.a==='text'||S.srcMode.b==='text')){
      type='text';warning='Сравнивается только текстовое содержимое. Структура, страницы и оформление исходного Word/PDF отсутствуют.';
    }else return {type,message:'Обработка файлов Word/PDF пока недоступна. Можно сравнить извлечённый текст, переключив соответствующие источники на «Текст».'};
  }
  if(type==='excel'&&!csvPair)return {type,message:'Этот способ табличного сравнения пока недоступен. Сейчас работают простые пары CSV; XLSX и разбор вставленных таблиц ещё не подключены.'};
  if(['text','code'].includes(type)&&!active.every(plain))return {type,message:'Активный файл несовместим с выбранным режимом. Для Word/PDF/XLSX требуется отдельное извлечение содержимого, которое пока недоступно.'};
  return {type,warning};
}

function syncInputControls() {
  const all='.docx,.doc,.pdf,.xlsx,.xls,.csv,.txt,.md,.json,.log,.xml,.yaml,.yml,.ini,.js,.mjs,.ts,.tsx,.jsx,.py,.java,.cs,.php,.go,.rb,.rs,.c,.cpp,.h,.html,.css,.scss,.sql';
  const plain=all.split(',').filter(x=>!/^\.(docx?|pdf|xlsx?)$/.test(x)).join(',');
  const filters={auto:all,word:'.docx,.doc,.txt,.md',pdf:'.pdf,.txt,.md',excel:'.xlsx,.xls,.csv',text:plain,code:plain};
  ['A','B'].forEach(side=>$('#inp'+side).setAttribute('accept',filters[S.type]||all));
  ['a','b'].forEach(side=>{
    const file=S['file'+side.toUpperCase()],badge=$('#fmt'+side.toUpperCase());
    badge.textContent=S.srcMode[side]==='text'?'Прямой ввод':file?file.format:side==='a'?'исходный документ':'новая редакция';
    badge.style.borderStyle=S.srcMode[side]==='text'||file?'solid':'dashed';
  });
  const resolved=resolveInputSelection();
  $('#codeOpts').hidden=resolved.type!=='code';
  $('#excelOpts').hidden=S.type!=='excel'&&resolved.type!=='excel';
}

function refreshNewState() {
  const box = $('#newState');
  const btn = $('#btnCompare');
  syncInputControls();
  if(S.comparing){btn.disabled=true;return;}
  const readyA = S.srcMode.a === 'text' ? S.textA.trim().length > 0 : !!S.fileA;
  const readyB = S.srcMode.b === 'text' ? S.textB.trim().length > 0 : !!S.fileB;
  btn.disabled = !(readyA && readyB);
  let h = '';
  if (!readyA && !readyB) {
    h = '<div class="notice" style="margin-top:12px">' + ico('i-info') + '<div>Не выбраны документы. Загрузите файлы, вставьте текст или откройте отдельный демонстрационный пример ниже.</div></div>';
  } else if (readyA !== readyB) {
    h = '<div class="notice warn" style="margin-top:12px">' + ico('i-alert') + '<div>Выбран только один документ. Для сравнения нужны оба: ' + (readyA ? 'добавьте проверяемую версию' : 'добавьте оригинал') + '.</div></div>';
  } else {
    h = '<div class="notice" style="margin-top:12px">' + ico('i-check') + '<div>Оба документа готовы. Проверьте параметры сравнения и нажмите «Сравнить».</div></div>';
  }
  const selection=resolveInputSelection();
  const label={text:'Текст',code:'Код',excel:'Excel',word:'Word',pdf:'PDF',cross:'Межъязыковая сверка'}[selection.type];
  const awaiting=S.type==='auto'&&!S.fileA&&!S.fileB&&S.srcMode.a==='file'&&S.srcMode.b==='file';
  const summary=awaiting?'Авто: тип будет определён после выбора активных источников.':selection.message || ((S.type==='auto'?'Авто → ':'Режим сравнения: ')+(label||'тип не определён')+'. '+(selection.warning||''));
  box.innerHTML = h + '<div class="notice'+(selection.message||selection.warning?' warn':'')+'" id="inputSelectionSummary">'+esc(summary)+'</div>';
}

function showProcessing() {
  $('#newState').innerHTML = '<div class="notice">' + ico('i-info') + '<div>Выполняется сравнение…</div></div>';
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(fr.error || new Error('read error'));
    fr.readAsText(file, 'utf-8');
  });
}

function parseCSV(text) {
  const lines = String(text).replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) return [];
  const delim = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  return lines.map(l => l.split(delim).map(c => c.replace(/^"|"$/g, '').trim()));
}

function currentType() {
  return resolveInputSelection().type;
}

async function runCompare(forceDemo) {
  if (S.comparing) return;
  const sequence = ++comparisonSequence;
  const fileA = S.srcMode.a === 'file' ? S.fileA : null;
  const fileB = S.srcMode.b === 'file' ? S.fileB : null;
  const demoKey = typeof forceDemo === 'string' ? forceDemo : null;
  const opts = Object.assign({}, S.opts);
  const useText = S.srcMode.a === 'text' || S.srcMode.b === 'text';
  const readyA = S.srcMode.a === 'text' ? S.textA.trim().length > 0 : !!fileA;
  const readyB = S.srcMode.b === 'text' ? S.textB.trim().length > 0 : !!fileB;
  if (!demoKey && !(readyA && readyB)) {
    $('#newState').innerHTML = '<div class="notice warn" style="margin-top:12px">' + ico('i-alert') + '<div><b>Нужны оба документа.</b> Выберите файлы или вставьте текст в обе области.</div></div>';
    return;
  }
  if (!demoKey) {
    const selection=resolveInputSelection();
    if (selection.message) {
      $('#newState').innerHTML = '<div class="notice warn">' + ico('i-alert') + '<div>'+esc(selection.message)+'</div></div>';
      $('#newState').scrollIntoView({block:'nearest'});
      return;
    }
  }
  S.comparing = true;
  showProcessing();
  $('#btnCompare').disabled = true;
  const cancel = document.createElement('button'); cancel.id='cancelCompare'; cancel.className='btn'; cancel.textContent='Отменить';
  $('#newState').appendChild(cancel);
  cancel.onclick=()=>{++comparisonSequence;cancelComparison();S.comparing=false;refreshNewState();};
  await delay(0);
  if(sequence !== comparisonSequence)return;

  let res = null;
  if (demoKey) {
    const d = DEMO_MAP[demoKey];
    S.type = d.type === 'cross' ? 'auto' : d.type;
    S.crossLang = d.type === 'cross';
    res = buildResult(d.build(), opts, S);
    res.isDemo = true;
  } else {
    const t = S.crossLang ? 'cross' : currentType();
    try {
      if (t === 'text' || t === 'code') {
        let ta = S.srcMode.a === 'text' ? S.textA : await readFileText(fileA.file);
        let tb = S.srcMode.b === 'text' ? S.textB : await readFileText(fileB.file);
        if (sequence !== comparisonSequence) return;
        const type = t;
        const model = await compareInWorker(ta, tb, type, opts);
        if (sequence !== comparisonSequence) return;
        res = coreResult(model, fileA, fileB);
      } else if (t === 'excel') {
        let ra, rb, head;
        const exA = fileA && /csv/i.test(fileA.name), exB = fileB && /csv/i.test(fileB.name);
        if (exA && exB) {
          ra = parseCSV(await readFileText(fileA.file));
          rb = parseCSV(await readFileText(fileB.file));
          head = ra.shift(); rb.shift();
          res = buildResult({
            kind: 'excel', type: 'excel', title: 'Таблицы CSV',
            a: { name: fileA.name, size: fileA.size, meta: 'CSV' }, b: { name: fileB.name, size: fileB.size, meta: 'CSV' },
            excel: { sheet: 'CSV', head: head, a: ra, b: rb, key: 0 }
          }, opts, S);
        } else {
          throw new Error('Unsupported spreadsheet');
        }
      } else {
        throw new Error('Unsupported format');
      }
    } catch (err) {
      if (err.name === 'AbortError' || sequence !== comparisonSequence) return;
      S.comparing = false;refreshNewState();
      {
        $('#newState').innerHTML = '<div class="card" style="margin-top:12px"><div class="state-box">' +
          '<div class="sb-ico" style="background:var(--del-bg);border-color:var(--del-line)">' + ico('i-alert') + '</div>' +
          '<h3>Сравнение не выполнено</h3><p>' + esc(err.message || 'Ошибка чтения файла') + '</p>' +
          '<button class="btn" data-retry="1">Повторить</button></div></div>';
        return;
      }
    }
  }
  if(sequence !== comparisonSequence)return;
  S.comparing = false;refreshNewState();
  if (!res) return;
  res.isDemo = !!res.isDemo;
  if (!res.isDemo) res.demoLabel = ''; 
  finishCompare(res);
}

function finishCompare(res) {
  S.res = res; S.filter = 'all'; S.q = ''; S.cur = 0; S.mode = S.mode || 'registry';
  if (res.type === 'code') S.mode = 'unified';
  saveHistory(res, res.isDemo);
  $('#newState').innerHTML = '';
  $('#curChip').classList.add('show');
  $('#curChipTxt').textContent = res.stats.all + ' ' + plural(res.stats.all, 'изменение', 'изменения', 'изменений');
  const b1 = $('#navResBadge'); b1.hidden = false; b1.textContent = res.stats.all;
  const dot = $('#tabDot'); if (dot) dot.hidden = false;
  goScreen('results');
  if (!res.stats.all) toast('Различия не обнаружены — документы совпадают', 'ok');
  else toast('Сравнение завершено: ' + res.stats.all + ' ' + plural(res.stats.all, 'различие', 'различия', 'различий'), 'ok');
}

