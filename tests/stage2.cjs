const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve('tests/results/stage2');fs.mkdirSync(out,{recursive:true});
const current=fs.readFileSync('View&Detect.html','utf8'),baseline=fs.readFileSync('tests/fixtures/prototype-stage1.html','utf8');
const engine=s=>s.slice(s.indexOf('const Diff ='),s.indexOf('const DEF ='));
assert.equal(engine(current),engine(baseline),'Legacy engines for demos and tables remain unchanged; text/code use the new core');
execFileSync(process.execPath,['scripts/build.cjs','--check']);
const file=pathToFileURL(path.resolve('View&Detect.html')).href;
const results=[];
async function textCompare(page,a,b){
 await page.locator('.side-link[data-screen="new"]').click({force:true});
 for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();
 await page.locator('#txtA').fill(a);await page.locator('#txtB').fill(b);await page.locator('#btnCompare').click();
 await page.locator('#screen-results.on').waitFor();
}
(async()=>{
 for(const [name,executablePath] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']]){
 const record={name,date:'2026-12-11',checks:[],requests:[],errors:[],mode:'Windows installed browser headless; viewport emulation, no physical mobile device'};results.push(record);
 const browser=await chromium.launch({executablePath,headless:true});record.version=browser.version();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
  await context.route(/^https?:/,r=>{record.requests.push(r.request().url());return r.abort();});
  const page=await context.newPage();page.setDefaultTimeout(7000);page.on('pageerror',e=>record.errors.push(e.message));
  await page.goto(file);assert.match(await page.title(),/View&Detect/);assert.equal(await page.locator('#optBlock').evaluate(e=>e.classList.contains('open')),false);
  await page.locator('#welcomeClose').click();await page.reload();assert.equal(await page.locator('#welcome').count(),0);record.checks.push('welcome persists; collapsed options; correct title');
  await page.locator('#sidebarToggle').click();assert.equal(await page.locator('.sidebar').evaluate(e=>Math.round(e.getBoundingClientRect().width)),68);await page.reload();assert.equal(await page.locator('#sidebarToggle').getAttribute('aria-expanded'),'false');await page.locator('#sidebarToggle').click();record.checks.push('sidebar collapse and persistence');
  await page.locator('#optHead').click();assert.equal(await page.locator('#optHead').getAttribute('aria-expanded'),'true');await page.locator('#optHead').click();
  for(const screen of ['settings','history','results','new']){await page.locator(`.side-link[data-screen="${screen}"]`).click();assert.equal(await page.locator(`#screen-${screen}`).evaluate(e=>e.classList.contains('on')),true);}
  await page.locator('.side-link[data-screen="settings"]').click();
  for(const theme of ['dark','light','system']){
   await page.locator(`[data-theme-val="${theme}"]`).click();
   if(theme!=='system')assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
  }
  await page.emulateMedia({colorScheme:'dark'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  for(const density of ['compact','normal']){await page.locator(`[data-dens="${density}"]`).click();assert.equal(await page.locator('html').getAttribute('data-density'),density);}
  record.checks.push('navigation; light/dark/system live change; density');
  await page.locator('.set-btn[data-cat="api"]').click();await page.locator('#apiTest').click();assert.match(await page.locator('#apiStatus').innerText(),/не проверено/);
  await page.locator('#apiProv').selectOption('groq');assert.equal(await page.locator('#apiModel').inputValue(),'');
  record.checks.push('API unavailable honestly; incompatible model cleared');
  await page.locator('.set-btn[data-cat="packs"]').click();
  assert.equal(await page.locator('#packList button:not([disabled])').count(),0);
  assert.equal(await page.locator('#packList .pk-progress').count(),0);
  record.checks.push('language packages have no fake installation');
  for(const [extension,a,b] of [['txt','hello world','hello there'],['js','const n=1;','const n=2;'],['csv','id,value\n1,old','id,value\n1,new']]){
   await page.locator('.side-link[data-screen="new"]').click();await page.locator('#btnReset').click();
   for(const [side,text] of [['a',a],['b',b]]){await page.locator(`.src-tab[data-side="${side}"][data-src="file"]`).click();await page.locator('#inp'+side.toUpperCase()).setInputFiles({name:'input.'+extension,mimeType:'text/plain',buffer:Buffer.from(text)});}
   await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();assert.doesNotMatch(await page.locator('#resRoot').innerText(),/Демонстрационные данные/);
  }
  record.checks.push('uploaded TXT, JS and simple CSV still compare');
  await textCompare(page,'hello world','hello there');
  assert.equal(await page.locator('#resRoot').getByText('Демонстрационные данные',{exact:false}).count(),0);
  for(const mode of ['registry','parallel','unified']){await page.locator(`[data-mode="${mode}"]`).first().click();assert.ok((await page.locator('#resRoot').innerText()).includes('hello'));}
  await page.locator('[data-act="export"]').first().click();await page.locator('#expFmt').selectOption('TXT');const pending=page.waitForEvent('download');await page.locator('#expGo').click();const dl=await pending;await dl.saveAs(path.join(out,name+'-report.txt'));assert.match(fs.readFileSync(path.join(out,name+'-report.txt'),'utf8'),/hello/);record.checks.push('real text results; three modes; TXT download');
  for(const extension of ['docx','pdf','xlsx']){
   await page.locator('.side-link[data-screen="new"]').click();await page.locator('#btnReset').click();
   for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="file"]`).click();
   for(const side of ['A','B'])await page.locator('#inp'+side).setInputFiles({name:'sample.'+extension,mimeType:'application/octet-stream',buffer:Buffer.from('not a parsed document')});
   await page.locator('#btnCompare').click();assert.match(await page.locator('#newState').innerText(),/пока недоступ/);assert.equal(await page.locator('#screen-new').evaluate(e=>e.classList.contains('on')),true);
  }record.checks.push('DOCX/PDF/XLSX never replaced with demo data');
  await page.locator('#btnReset').click();for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();await page.locator('#txtA').fill('x');await page.locator('#txtB').fill('y');assert.equal(await page.locator('#btnCompare').isEnabled(),true);
  await page.locator('#optHead').click();await page.locator('#optCrossLang').locator('..').click();await page.locator('#btnCompare').click();assert.match(await page.locator('#newState').innerText(),/пока недоступ/);await page.locator('#optCrossLang').locator('..').click();await page.locator('#optHead').click();record.checks.push('short texts accepted; cross-language unavailable honestly');
  const long=Array.from({length:50},(_,i)=>'paragraph '+i+' alpha beta').join('\n');
  for(const viewport of [{width:1440,height:900},{width:360,height:800},{width:390,height:844},{width:768,height:1024},{width:820,height:1180},{width:1080,height:800},{width:800,height:390}]){
   await page.setViewportSize(viewport);
   // Use bottom nav on mobile; desktop navigation on wide screens.
   const nav=viewport.width<=820?'.tab[data-screen="new"]':'.side-link[data-screen="new"]';await page.locator(nav).click();
   await page.screenshot({path:path.join(out,`${name}-${viewport.width}x${viewport.height}-input.png`)});
   const rect=await page.locator('#btnCompare').boundingBox();assert.ok(rect.y>=0&&rect.y+rect.height<=viewport.height- (viewport.width<=820?48:0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();
   await page.locator('#txtA').fill(long);await page.locator('#txtB').fill(long.replaceAll('alpha','modified'));
   await page.locator('#cardA .editor-toggle').click();assert.equal(await page.locator('#cardA').evaluate(e=>e.classList.contains('editor-expanded')),true);await page.keyboard.press('Escape');
   await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();
   if(viewport.width<=820){assert.equal(await page.locator('.res-body').evaluate(e=>getComputedStyle(e).overflowY),'visible');assert.equal(await page.locator('#screen-results').evaluate(e=>getComputedStyle(e).overflowY),'auto');assert.ok(await page.locator('.docchips').evaluate(e=>e.scrollWidth<=e.clientWidth));}
   await page.locator('[data-nav="1"]').first().click();
   await page.screenshot({path:path.join(out,`${name}-${viewport.width}x${viewport.height}-results.png`)});
   record.checks.push({viewport,compareVisible:true,editor:true,singleResultsScroll:viewport.width<=820});
  }
  await page.setViewportSize({width:1440,height:900});await page.locator('.side-link[data-screen="new"]').click();
  await page.locator('[data-demo="contract"]').click();await page.locator('#screen-results.on').waitFor();assert.match(await page.locator('#resRoot').innerText(),/Демонстрационные данные/);record.checks.push('explicit demo example preserved and labelled');
  await context.setOffline(true);await page.reload();await textCompare(page,'offline source','offline changed');record.checks.push('offline reload and real comparison');
  assert.deepEqual(record.requests,[]);assert.deepEqual(record.errors,[]);
  await context.close();
 }catch(e){record.failure=e.stack;process.exitCode=1;}
 finally{await browser.close();fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2));}
 }
 console.log(JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
