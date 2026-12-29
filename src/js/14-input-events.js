/* ============================================================
   13. Обработчики экрана нового сравнения
   ============================================================ */
function bindNew() {
  $$('.type-chip').forEach(chip => {
    chip.onclick = () => {
      $$('.type-chip').forEach(c => c.classList.remove('on'));
      chip.classList.add('on');
      ++comparisonSequence;cancelComparison();S.comparing=false;
      S.type = chip.dataset.type;
      if(S.type!=='auto') ['a','b'].forEach(side=>setSourceMode(side,['text','code'].includes(S.type)?'text':'file'));
      refreshNewState();
    };
  });
  $$('.src-tab').forEach(tab => {
    tab.onclick = () => {
      const side = tab.dataset.side, mode = tab.dataset.src;
      ++comparisonSequence;cancelComparison();S.comparing=false;
      setSourceMode(side,mode);
      refreshNewState();
    };
  });
  ['a', 'b'].forEach(side => {
    const drop = side === 'a' ? $('#dropA') : $('#dropB');
    const inp = side === 'a' ? $('#inpA') : $('#inpB');
    const pick = side === 'a' ? $('#btnPickA') : $('#btnPickB');
    const open = e => { if (e) { e.preventDefault(); e.stopPropagation(); } inp.click(); };
    drop.onclick = open;
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') open(e); };
    if (pick) pick.onclick = open;
    inp.onchange = () => { if (inp.files && inp.files[0]) setFile(side, inp.files[0]); inp.value = ''; };
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('hot'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('hot'); }));
    drop.addEventListener('drop', e => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) setFile(side, f);
    });
    const txt = side === 'a' ? $('#txtA') : $('#txtB');
    txt.oninput = () => {
      if (side === 'a') S.textA = txt.value; else S.textB = txt.value;
      const c = side === 'a' ? $('#cntA') : $('#cntB');
      const lines = txt.value ? txt.value.split(/\n/).length : 0;
      c.textContent = txt.value.length + ' ' + plural(txt.value.length, 'символ', 'символа', 'символов') + ' · ' + lines + ' ' + plural(lines, 'строка', 'строки', 'строк');
      if (S.type === 'code' || (S.fileA && S.fileA.kind === 'code')) { $('#codeOpts').hidden = false; }
      refreshNewState();
    };
  });
  $('#fileA').onclick = e => {
    const t = e.target.closest('[data-freplace],[data-fdel]');
    if (!t) return;
    if (t.dataset.fdel) clearFile(t.dataset.fdel);
    if (t.dataset.freplace) { const inp = t.dataset.freplace === 'a' ? $('#inpA') : $('#inpB'); inp.click(); }
  };
  $('#fileB').onclick = e => {
    const t = e.target.closest('[data-freplace],[data-fdel]');
    if (!t) return;
    if (t.dataset.fdel) clearFile(t.dataset.fdel);
    if (t.dataset.freplace) { const inp = t.dataset.freplace === 'a' ? $('#inpA') : $('#inpB'); inp.click(); }
  };
  $$('[data-paste]').forEach(b => {
    b.onclick = async () => {
      const side = b.dataset.paste;
      const ta = side === 'a' ? $('#txtA') : $('#txtB');
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const t = await navigator.clipboard.readText();
          if (t) { ta.value = t; ta.dispatchEvent(new Event('input')); toast('Текст вставлен из буфера', 'ok'); return; }
        }
        throw new Error('no clipboard');
      } catch (err) {
        ta.focus();
        toast('Буфер обмена недоступен — вставьте текст вручную (Ctrl+V / долгое нажатие)', 'err');
      }
    };
  });
  $('#btnSwap').onclick = () => {
    const fa = S.fileA, fb = S.fileB, ta = S.textA, tb = S.textB, ma = S.srcMode.a, mb = S.srcMode.b;
    S.fileA = fb; S.fileB = fa; S.textA = tb; S.textB = ta; S.srcMode.a = mb; S.srcMode.b = ma;
    $('#txtA').value = S.textA; $('#txtB').value = S.textB;
    $('#txtA').dispatchEvent(new Event('input')); $('#txtB').dispatchEvent(new Event('input'));
    /* tabs */
    ['a', 'b'].forEach(side => {
      setSourceMode(side,S.srcMode[side]);
    });
    const bA = S.fileA, bB = S.fileB;
    if (bA) setFile('a', bA.file); else clearFile('a');
    if (bB) setFile('b', bB.file); else clearFile('b');
    toast('Оригинал и проверяемая версия поменялись местами', 'ok');
    refreshNewState();
  };
  $('#optHead').onclick = () => { const open = $('#optBlock').classList.toggle('open'); $('#optHead').setAttribute('aria-expanded', String(open)); };
  $$('[data-opt]').forEach(c => {
    c.checked = !!S.opts[c.dataset.opt];
    c.onchange = () => { S.opts[c.dataset.opt] = c.checked; };
  });
  $('#optCrossLang').onchange = e => {
    S.crossLang = e.target.checked;
    $('#crossLangBox').hidden = !S.crossLang;
  };
  $('#langA').onchange = e => { S.langA = e.target.value; };
  $('#langB').onchange = e => { S.langB = e.target.value; };
  $('#langAuto').onchange = e => { S.langAuto = e.target.checked; };
  $('#langProg').onchange = e => { S.progLang = e.target.value; };
  $('#codeViewMode').onchange = e => { S.codeView = e.target.value; };
  $('#xlMode').onchange = e => { S.xlMode = e.target.value; };
  $('#xlKey').onchange = e => { S.xlKey = e.target.value; };
  $('#xlFormulas').onchange = e => { S.xlFormulas = e.target.checked; };
  $('#xlValues').onchange = e => { S.xlValues = e.target.checked; };
  $('#btnCompare').onclick = () => runCompare();
  $('#btnReset').onclick = () => {
    ++comparisonSequence;cancelComparison();S.comparing=false;
    clearFile('a'); clearFile('b');
    S.textA = ''; S.textB = ''; $('#txtA').value = ''; $('#txtB').value = '';
    $('#cntA').textContent = '0 символов'; $('#cntB').textContent = '0 символов';
    $$('.type-chip').forEach(c => c.classList.toggle('on', c.dataset.type === 'auto'));
    S.type = 'auto'; S.crossLang = false; $('#optCrossLang').checked = false; $('#crossLangBox').hidden = true;
    $('#codeOpts').hidden = true; $('#excelOpts').hidden = true;
    $('#newState').innerHTML = '';
    refreshNewState();
    toast('Форма очищена', 'ok');
  };
  $('#newState').onclick = e => {
    const t = e.target.closest('[data-retry]');
    if (t) runCompare();
  };

  /* демо-сценарии */
  $('#scnList').innerHTML = DEMOS.map(d =>
    '<button class="scn" data-demo="' + d.key + '">' + ico(d.type === 'code' ? 'i-code' : d.type === 'excel' ? 'i-xls' : d.type === 'pdf' ? 'i-pdf' : d.type === 'cross' ? 'i-globe' : d.type === 'word' ? 'i-doc' : 'i-text') +
    '<span>' + esc(d.label) + '</span><em>' + esc(d.note) + '</em></button>').join('');
  $('#scnList').onclick = e => {
    const b = e.target.closest('[data-demo]');
    if (b) runCompare(b.dataset.demo);
  };
}
