/* ============================================================
   1. Сохранение настроек (localStorage, только несекретные данные)
   ============================================================ */
const KEY = 'easycompare.v1';
const Store = {
  d: null,
  defaults() {
    return {
      theme: 'light', density: 'normal', uiLang: 'ru',
      defOpts: { case: false, ws: true, punct: true, nl: true, fmt: false, moves: true, ctx: true },
      histSave: true, histLimit: 50, hist: [],
      packs: { en: 'absent', zh: 'absent' }, sidebarCollapsed: false,
      api: { provider: 'openai', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', saved: false }
    };
  },
  load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    this.d = Object.assign(this.defaults(), raw || {});
    this.d.defOpts = Object.assign(this.defaults().defOpts, (raw && raw.defOpts) || {});
    this.d.packs = Object.assign(this.defaults().packs, (raw && raw.packs) || {});
    this.d.api = Object.assign(this.defaults().api, (raw && raw.api) || {});
    this.d.packs = { en: 'absent', zh: 'absent' };
    if (!Array.isArray(this.d.hist)) this.d.hist = [];
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { } }
};

