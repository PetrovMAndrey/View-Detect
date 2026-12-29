/* ============================================================
   11. Настройки
   ============================================================ */
const PACKS = [
  { code: 'ru', flag: 'RU', name: 'Русский', size: '—', base: true, note: 'встроен в интерфейс' },
  { code: 'en', flag: 'EN', name: 'Английский', size: '~ 92 МБ' },
  { code: 'zh', flag: 'ZH', name: 'Китайский', size: '~ 134 МБ' },
  { code: 'de', flag: 'DE', name: 'Немецкий (план)', size: '~ 88 МБ' }
];

function renderPacks() {
  $('#packList').innerHTML = PACKS.map(p => '<div class="pack"><div class="p-flag">' + esc(p.flag) + '</div><div class="p-main"><div class="p-name">' + esc(p.name) + '</div><div class="p-sub">' + (p.base ? 'Язык интерфейса; модель перевода не установлена' : 'Модель перевода пока недоступна. Размер будет указан после выбора пакета.') + '</div></div><div class="p-acts"><button class="btn btn-sm" disabled>Недоступно</button></div></div>').join('');
}

function renderSettings() {
  applyTheme();
  const btns = $$('#themeSeg .seg');
  btns.forEach(b => b.classList.toggle('on', b.dataset.themeVal === Store.d.theme));
  $$('#densSeg .seg').forEach(b => b.classList.toggle('on', b.dataset.dens === Store.d.density));
  $$('[data-defopt]').forEach(c => { c.checked = !!Store.d.defOpts[c.dataset.defopt]; });
  $('#histSave').checked = !!Store.d.histSave;
  $('#histLimit').value = String(Store.d.histLimit);
  renderPacks(); renderHistBadge();
  const api = Store.d.api;
  $('#apiProv').value = api.provider; $('#apiUrl').value = api.url; $('#apiModel').value = api.model;
  $('#apiStatus').innerHTML = api.saved
    ? 'Подключение сохранено: <b>' + esc(api.provider) + '</b> · модель ' + esc(api.model) + '. Ключ не сохранён.'
    : 'Подключение не настроено. Интеллектуальные функции недоступны, интерфейс работает полностью.';
}

function applyTheme() {
  const t = Store.d.theme;
  let real = t;
  if (t === 'system') real = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', real);
  document.documentElement.setAttribute('data-density', Store.d.density || 'normal');
  const use = $('#themeIco use');
  if (use) use.setAttribute('href', real === 'dark' ? '#i-sun' : '#i-moon');
}

