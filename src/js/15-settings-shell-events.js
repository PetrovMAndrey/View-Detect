/* ============================================================
   14. Обработчики настроек, истории и служебные
   ============================================================ */
function bindSettings() {
  $$('.set-btn').forEach(b => {
    b.onclick = () => {
      $$('.set-btn').forEach(x => x.classList.toggle('on', x === b));
      $$('.set-panel').forEach(p => p.classList.toggle('on', p.dataset.panel === b.dataset.cat));
      $('#screen-settings').scrollTop = 0;
    };
  });
  $$('#themeSeg .seg').forEach(b => {
    b.onclick = () => { Store.d.theme = b.dataset.themeVal; Store.save(); applyTheme(); renderSettings(); };
  });
  $$('#densSeg .seg').forEach(b => {
    b.onclick = () => { Store.d.density = b.dataset.dens; Store.save(); applyTheme(); renderSettings(); };
  });
  $$('[data-defopt]').forEach(c => {
    c.onchange = () => {
      Store.d.defOpts[c.dataset.defopt] = c.checked;
      Store.save();
      if (c.dataset.defopt !== 'ctx') {
        S.opts[c.dataset.defopt] = c.checked;
        const inp = $('[data-opt="' + c.dataset.defopt + '"]');
        if (inp) inp.checked = c.checked;
      }
    };
  });
  $('#uiLang').onchange = e => { Store.d.uiLang = e.target.value; Store.save(); toast('Интерфейс доступен на русском языке', 'ok'); };

  const provUrl = {
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    gemini: 'https://generativelanguage.googleapis.com/v1beta/models',
    deepseek: 'https://api.deepseek.com/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    custom: ''
  };
  $('#apiProv').onchange = e => {
    Store.d.api.provider = e.target.value;
    $('#apiModel').value = '';
    $('#apiStatus').textContent = 'Параметры изменены. Подключение не проверено.';
    const u = provUrl[e.target.value];
    if (u !== undefined) $('#apiUrl').value = u || '';
  };
  $('#apiEye').onclick = () => {
    const inp = $('#apiKey');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    $('#apiEye').innerHTML = ico(show ? 'i-eye-off' : 'i-eye');
  };
  $('#apiTest').onclick = () => { $('#apiStatus').textContent = 'Проверка API пока недоступна. Запрос не отправлен, подключение не проверено.'; };
  $('#apiSave').onclick = () => {
    Store.d.api.provider = $('#apiProv').value;
    Store.d.api.url = $('#apiUrl').value;
    Store.d.api.model = $('#apiModel').value;
    Store.d.api.saved = true;
    Store.save();
    $('#apiKey').value = '';
    $('#apiStatus').innerHTML = '<b style="color:var(--ok)">Настройки подключения сохранены.</b> Ключ не сохранён — при реальном использовании он будет запрашиваться заново.';
    toast('Настройки подключения сохранены (без ключа)', 'ok');
  };
  $('#apiDel').onclick = () => {
    Store.d.api.saved = false; Store.save();
    $('#apiKey').value = ''; $('#apiStatus').textContent = 'Подключение удалено. Интеллектуальные функции недоступны, интерфейс работает полностью.';
    toast('Подключение удалено', 'ok');
  };

  $('#histSave').onchange = e => { Store.d.histSave = e.target.checked; Store.save(); toast(e.target.checked ? 'История будет сохраняться' : 'Сохранение истории отключено', 'ok'); };
  $('#histLimit').onchange = e => { Store.d.histLimit = parseInt(e.target.value, 10); Store.save(); };
  $('#histClear2').onclick = clearHistory;
  $('#btnWipeLocal').onclick = () => {
    if (!confirm('Удалить все локальные данные приложения: настройки, историю сравнений и статусы пакетов?')) return;
    try { localStorage.removeItem(KEY); } catch (e) { }
    Store.load();
    applyTheme(); renderSettings(); renderHistBadge(); renderHistory();
    toast('Локальные данные удалены', 'ok');
  };
  $('#btnResetSettings').onclick = () => {
    if (!confirm('Сбросить все настройки к значениям по умолчанию? История сравнений будет удалена.')) return;
    const keepTheme = Store.d.theme;
    Store.d = Store.defaults();
    Store.d.theme = keepTheme;
    Store.save();
    applyTheme(); renderSettings(); renderHistBadge(); renderHistory();
    S.opts = Object.assign({}, Store.d.defOpts);
    toast('Настройки сброшены', 'ok');
  };
  $('#btnDemoTour').onclick = () => { goScreen('new'); runCompare('contract'); };
}

function clearHistory() {
  if (!Store.d.hist.length) { toast('История уже пуста'); return; }
  if (!confirm('Удалить все записи истории сравнений? Содержимое документов не затрагивается.')) return;
  Store.d.hist = [];
  for (const k in SS) delete SS[k];
  Store.save();
  renderHistBadge(); renderHistory();
  toast('История очищена', 'ok');
}

function bindHistory() {
  $('#histSearch').oninput = e => { S.histQ = e.target.value; renderHistory(); };
  $('#histFilter').onchange = e => { S.histFilter = e.target.value; renderHistory(); };
  $('#btnClearHist').onclick = clearHistory;
  $('#histList').onclick = e => {
    const t = e.target.closest('[data-hopen],[data-hren],[data-hdel]');
    if (!t) return;
    if (t.dataset.hopen) openHist(t.dataset.hopen);
    if (t.dataset.hren) {
      const rec = Store.d.hist.filter(h => h.id === t.dataset.hren)[0];
      if (!rec) return;
      const v = prompt('Новое название записи:', rec.title);
      if (v && v.trim()) { rec.title = v.trim(); Store.save(); renderHistory(); toast('Запись переименована', 'ok'); }
    }
    if (t.dataset.hdel) {
      Store.d.hist = Store.d.hist.filter(h => h.id !== t.dataset.hdel);
      delete SS[t.dataset.hdel];
      Store.save(); renderHistBadge(); renderHistory();
      toast('Запись удалена', 'ok');
    }
  };
}

function bindShell() {
  $$('.side-link').forEach(b => { b.onclick = () => goScreen(b.dataset.screen); });
  $$('.tab').forEach(b => { b.onclick = () => goScreen(b.dataset.screen); });
  $('#curChip').onclick = () => { if (S.res) goScreen('results'); };
  $('#btnTheme').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme');
    Store.d.theme = cur === 'dark' ? 'light' : 'dark';
    Store.save(); applyTheme();
    toast(Store.d.theme === 'dark' ? 'Тёмная тема' : 'Светлая тема', 'ok');
  };
  $('#btnHelp').onclick = () => {
    openModal('О приложении и подсказки',
      '<div class="prose">' +
      '<p><b>View&Detect</b> — прототип рабочего приложения для сравнения документов, таблиц и кода. Обработка выполняется в браузере, без интернет-соединения.</p>' +
      '<p><b>Порядок работы:</b> загрузите оригинал и проверяемую версию, выберите параметры и нажмите «Сравнить». Готовый пример открывается одним нажатием в блоке «Демонстрационные примеры».</p>' +
      '<p><b>Режимы результатов:</b> реестр изменений, параллельное и совмещённое сравнение. Переключение — в верхней части экрана результатов.</p>' +
      '<p><b>Горячие клавиши:</b> <code>Alt+1…4</code> — разделы приложения, <code>Alt+←</code> / <code>Alt+→</code> — предыдущее и следующее изменение, <code>Ctrl+F</code> — поиск по изменениям, <code>Esc</code> — закрыть окно.</p>' +
      '<p><b>Демонстрационные данные.</b> Реестры различий формируются встроенным учебным движком на подготовленных примерах. Имитация не выдаётся за реальную обработку файлов.</p>' +
      '</div>',
      '<div class="grow"></div><button class="btn btn-primary" id="helpOk">Понятно</button>');
    $('#helpOk').onclick = closeModal;
  };
  $('#modalClose').onclick = closeModal;
  $('#drawerClose').onclick = closeModal;
  $('#overlay').onclick = closeModal;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const map = { '1': 'new', '2': 'results', '3': 'history', '4': 'settings' };
      if (map[e.key]) { e.preventDefault(); goScreen(map[e.key]); return; }
      if (e.key === 'ArrowLeft' && S.screen === 'results') { e.preventDefault(); moveCur(-1); return; }
      if (e.key === 'ArrowRight' && S.screen === 'results') { e.preventDefault(); moveCur(1); return; }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && S.screen === 'results') {
      e.preventDefault();
      const inp = $('#resSearch');
      if (inp) inp.focus();
    }
  });
  let rt = null;
  window.addEventListener('resize', () => {
    if (rt) clearTimeout(rt);
    rt = setTimeout(() => {
      if (window.innerWidth > 820) S.parPane = null;
      if (S.screen === 'results' && S.res && S.mode === 'parallel') renderResults();
    }, 220);
  });
}

