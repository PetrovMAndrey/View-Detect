/* ============================================================
   4. Состояние приложения
   ============================================================ */
const DEF = Store.defaults().defOpts;
const S = {
  screen: 'new', type: 'auto', srcMode: { a: 'file', b: 'file' },
  fileA: null, fileB: null, textA: '', textB: '',
  opts: Object.assign({}, DEF),
  crossLang: false, langA: 'ru', langB: 'en', langAuto: true,
  progLang: 'js', codeView: 'uni',
  xlMode: 'records', xlSheet: 'Реестр', xlHeader: '1', xlKey: 'Код', xlValues: true, xlFormulas: false,
  res: null, mode: 'registry', filter: 'all', q: '', cur: 0,
  parPane: 'a', excelLook: 'records', hist: [], histQ: '', histFilter: ''
};

