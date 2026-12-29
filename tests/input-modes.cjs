const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out='tests/results/input-modes';fs.mkdirSync(out,{recursive:true});const results=[];
(async()=>{
for(const [name,executablePath] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']]){
 const browser=await chromium.launch({executablePath,headless:true});const r={name,version:browser.version(),date:'2026-12-11',checks:[],requests:[],errors:[]};results.push(r);
 try{
  const c=await browser.newContext({viewport:{width:1280,height:900}});await c.route(/^https?:/,route=>{r.requests.push(route.request().url());return route.abort();});
  const p=await c.newPage();p.on('pageerror',e=>r.errors.push(e.message));await p.goto(pathToFileURL(path.resolve('View&Detect.html')).href);
  const top=type=>p.locator(`.type-chip[data-type="${type}"]`).click();
  const source=(side,mode)=>p.locator(`.src-tab[data-side="${side}"][data-src="${mode}"]`).click();
  const state=async(mode)=>{for(const side of ['a','b']){const t=p.locator(`.src-tab[data-side="${side}"][data-src="${mode}"]`);assert.equal(await t.getAttribute('aria-pressed'),'true');assert.equal(await p.locator(`#card${side.toUpperCase()} [data-pane="${mode}"]`).isVisible(),true);}};
  await top('text');await state('text');await p.locator('#txtA').fill('ORIGINAL draft');await p.locator('#txtB').fill('MODIFIED draft');
  for(const side of ['a','b']){await source(side,'file');await p.locator('#inp'+side.toUpperCase()).setInputFiles({name:side+'.js',mimeType:'text/plain',buffer:Buffer.from(side==='a'?'A':'a')});}
  for(const type of ['word','pdf','excel','text','code','word','text']){await top(type);await state(['text','code'].includes(type)?'text':'file');assert.equal(await p.locator('#txtA').inputValue(),'ORIGINAL draft');assert.equal(await p.locator('#txtB').inputValue(),'MODIFIED draft');assert.match(await p.locator('#fileA').textContent(),/a\.js/);assert.equal(await p.locator('#inpA').getAttribute('accept'),await p.locator('#inpB').getAttribute('accept'));}
  r.checks.push('all explicit types select default panes; drafts and files preserved; symmetric filters');
  await source('a','file');await top('auto');assert.equal(await p.locator('.src-tab[data-side="a"][data-src="file"]').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.src-tab[data-side="b"][data-src="text"]').getAttribute('aria-pressed'),'true');assert.match(await p.locator('#inputSelectionSummary').innerText(),/Авто → Код/);
  await source('a','text');assert.match(await p.locator('#inputSelectionSummary').innerText(),/Авто → Текст/);r.checks.push('auto preserves asymmetric panes; hidden code files do not affect detection');
  await top('text');for(const side of ['a','b'])await source(side,'file');await p.locator('#btnCompare').click();await p.locator('#screen-results.on').waitFor();assert.match(await p.locator('#resRoot').innerText(),/Различия не обнаружены/);
  await p.locator('.side-link[data-screen="new"]').click();await top('code');for(const side of ['a','b'])await source(side,'file');await p.locator('#btnCompare').click();await p.locator('#screen-results.on').waitFor();assert.equal(await p.locator('[data-filter="all"] .sn').innerText(),'1');r.checks.push('explicit Text ignores JS extension; Code compares case exactly');
  await p.locator('.side-link[data-screen="new"]').click();await top('word');for(const side of ['a','b'])await source(side,'text');assert.match(await p.locator('#inputSelectionSummary').innerText(),/Структура, страницы/);await p.locator('#btnCompare').click();await p.locator('#screen-results.on').waitFor();r.checks.push('Word extracted-text alternative works with structure warning');
  await p.locator('.side-link[data-screen="new"]').click();await top('excel');for(const side of ['a','b'])await source(side,'text');await p.locator('#btnCompare').click();assert.match(await p.locator('#newState').innerText(),/разбор вставленных таблиц/);r.checks.push('Excel pasted-table parser not simulated');
  await top('auto');for(const side of ['a','b'])await source(side,'file');await p.locator('#inpA').setInputFiles({name:'table.csv',mimeType:'text/csv',buffer:Buffer.from('id,v\n1,a')});await p.locator('#btnCompare').click();assert.match(await p.locator('#newState').innerText(),/Несовместимая пара/);r.checks.push('mixed CSV and code rejected in Auto');
  await top('code');const codeAccept=await p.locator('#inpA').getAttribute('accept');await top('pdf');assert.notEqual(await p.locator('#inpA').getAttribute('accept'),codeAccept);await top('auto');assert.match(await p.locator('#inpB').getAttribute('accept'),/\.xlsx/);r.checks.push('file filters restored when leaving Code');
  for(const theme of ['light','dark']){
   await p.locator('.side-link[data-screen="settings"]').click();await p.locator(`[data-theme-val="${theme}"]`).click();await p.locator('.side-link[data-screen="new"]').click();await top('text');
   const colors=await p.locator('.src-tab[data-side="a"][data-src="text"]').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,accent:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()}));assert.notEqual(colors.bg,colors.color);
   await p.locator('#cardA').screenshot({path:`${out}/${name}-${theme}-text.png`});await source('a','file');await p.locator('#cardA').screenshot({path:`${out}/${name}-${theme}-file.png`});r.checks.push({theme,colors});
  }
  assert.deepEqual(r.errors,[]);assert.deepEqual(r.requests,[]);await c.close();
 }catch(e){r.failure=e.message.split('Call log:')[0];process.exitCode=1;}finally{await browser.close();}
}
fs.writeFileSync(out+'/checks.json',JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exitCode=1;});
