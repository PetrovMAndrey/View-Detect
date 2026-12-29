/* ============================================================
   15. Инициализация
   ============================================================ */
function init() {
  Store.load();
  applyTheme();
  S.opts = Object.assign({}, Store.d.defOpts);
  S.parPane = window.innerWidth <= 820 ? 'a' : null;
  $$('.src-tab[data-side="a"]')[0].classList.add('on');
  bindShell();
  const sidebarToggle = $('#sidebarToggle');
  const syncSidebar = () => {
    document.documentElement.classList.toggle('sidebar-collapsed', !!Store.d.sidebarCollapsed);
    sidebarToggle.setAttribute('aria-expanded', String(!Store.d.sidebarCollapsed));
    sidebarToggle.setAttribute('aria-label', Store.d.sidebarCollapsed ? 'Развернуть панель' : 'Свернуть панель');
    sidebarToggle.title = sidebarToggle.getAttribute('aria-label');
    sidebarToggle.querySelector('use').setAttribute('href', Store.d.sidebarCollapsed ? '#i-panel-left-open' : '#i-panel-left-close');
  };
  syncSidebar();
  sidebarToggle.onclick = () => { Store.d.sidebarCollapsed = !Store.d.sidebarCollapsed; Store.save(); syncSidebar(); };
  $$('.side-link[data-screen]').forEach(b => b.title = b.textContent.trim());
  ['A','B'].forEach(side => {
    const area = $('#txt' + side), card = $('#card' + side);
    const button = document.createElement('button'); button.className = 'btn btn-sm editor-toggle';
    button.textContent = 'Увеличить поле'; button.setAttribute('aria-expanded','false');
    area.parentElement.appendChild(button);
    button.onclick = () => { const open = card.classList.toggle('editor-expanded'); button.textContent = open ? 'Свернуть поле' : 'Увеличить поле'; button.setAttribute('aria-expanded',String(open)); if (open) area.focus(); };
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.editor-expanded .editor-toggle').forEach(b => b.click()); });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (Store.d.theme === 'system') applyTheme(); });
  bindNew();
  ['a','b'].forEach(side=>setSourceMode(side,S.srcMode[side]));
  bindSettings();
  bindHistory();
  renderHistBadge();
  renderSettings();
  refreshNewState();
  $('#apiUrl').value = Store.d.api.url;
  $('#apiProv').value = Store.d.api.provider;
  $('#apiModel').value = Store.d.api.model;
  if (Store.d.api.saved) {
    $('#apiStatus').innerHTML = 'Подключение сохранено: <b>' + esc(Store.d.api.provider) + '</b> · модель ' + esc(Store.d.api.model) + '. Ключ не сохранён.';
  }
  /* состояние «первое открытие» */
  if (Store.d.welcomeSeen) { const w = $('#welcome'); if (w) w.remove(); }
  const closeWelcome = $('#welcomeClose');
  if (closeWelcome) closeWelcome.onclick = () => { Store.d.welcomeSeen = true; Store.save(); $('#welcome').remove(); };
  $('#histSave').checked = !!Store.d.histSave;
  $('#xlValues').checked = S.xlValues;
  $('#xlFormulas').checked = S.xlFormulas;
  goScreen('new');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
