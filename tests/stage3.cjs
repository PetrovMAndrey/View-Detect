const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');const {chromium}=require('playwright');
const results=[];fs.mkdirSync('tests/results/stage3',{recursive:true});
(async()=>{
for(const [name,executablePath] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']]){
 const browser=await chromium.launch({executablePath,headless:true});const record={name,version:browser.version(),date:'2026-12-11',mode:'Windows headless; file://; mobile viewport emulation',checks:[],requests:[],errors:[],workers:0};results.push(record);
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route(/^https?:/,r=>{record.requests.push(r.request().url());return r.abort();});
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>record.errors.push(e.message));page.on('worker',()=>record.workers++);
  await page.goto(pathToFileURL(path.resolve('View&Detect.html')).href);
  async function prepare(a,b,type='code'){
   await page.locator('.side-link[data-screen="new"]').click({force:true});await page.locator('#btnReset').click();await page.locator(`.type-chip[data-type="${type}"]`).click();
   for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();
   if(a.length>10000){await page.locator('#txtA').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.locator('#txtB').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},b);}
   else{await page.locator('#txtA').fill(a);await page.locator('#txtB').fill(b);}
  }
  const f=JSON.parse(fs.readFileSync('tests/fixtures/calculator.json'));
  await prepare(f.original,f.modified);await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();
  const expected=JSON.parse(fs.readFileSync('tests/results/stage3/calculator.json'));
  for(const mode of ['registry','parallel','unified']){await page.locator(`[data-mode="${mode}"]`).first().click();assert.ok((await page.locator('#resRoot').innerText()).includes('перемещено'));assert.equal(await page.locator('[data-filter="all"] .sn').innerText(),String(expected.stats.all));}
  await page.locator('[data-nav="1"]').first().click();
  await page.screenshot({path:`tests/results/stage3/${name}-calculator.png`});record.checks.push({calculator:expected.stats,threeModes:true});
  await prepare('  const n=1;\r\n','    const n=2;\n');await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();await page.locator('[data-mode="registry"]').click();assert.equal(await page.locator('.chg').count(),1);assert.ok(await page.locator('.seg-mod-o').count());record.checks.push('indentation, value and line ending highlights');
  await prepare('!!!','!!!','text');await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();assert.match(await page.locator('#resRoot').innerText(),/Различия не обнаружены/);record.checks.push('identical punctuation has no false changes');
  await prepare(Array.from({length:1001},(_,i)=>'line '+i).join('\n'),'x');await page.locator('#btnCompare').click();await page.waitForFunction(()=>document.querySelector('#newState').textContent.includes('1000'));assert.equal(await page.locator('#screen-new.on').count(),1);record.checks.push('1001 lines rejected visibly');
  await prepare('a\n'.repeat(20000),'b\n'.repeat(20000),'text');await page.locator('#btnCompare').click();await page.locator('#cancelCompare').click();assert.equal(await page.locator('#cancelCompare').count(),0);assert.equal(await page.locator('#screen-new.on').count(),1);record.checks.push('cancel terminates operation without publishing partial result');
  await context.setOffline(true);await prepare('const x=1;','const x=2;');await page.locator('#btnCompare').click();await page.locator('#screen-results.on').waitFor();record.checks.push('comparison restarts successfully offline after cancellation');
  await page.setViewportSize({width:390,height:844});await page.locator('[data-mode="parallel"]').click();await page.screenshot({path:`tests/results/stage3/${name}-mobile.png`});
  assert.ok(record.workers>=6);assert.deepEqual(record.requests,[]);assert.deepEqual(record.errors,[]);await context.close();
 }catch(e){record.failure=e.message.split('Call log:')[0];process.exitCode=1;}finally{await browser.close();}
}
fs.writeFileSync('tests/results/stage3/browser.json',JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exitCode=1;});
