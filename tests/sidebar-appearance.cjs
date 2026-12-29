const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');const {chromium}=require('playwright');
const out='tests/results/sidebar-appearance';fs.mkdirSync(out,{recursive:true});
const results=[];
(async()=>{
for(const [name,executablePath] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']]){
 const browser=await chromium.launch({executablePath,headless:true});const record={name,version:browser.version(),date:'2026-12-11',checks:[],requests:[],errors:[]};results.push(record);
 try{
 const context=await browser.newContext({viewport:{width:1280,height:900}});await context.route(/^https?:/,r=>{record.requests.push(r.request().url());return r.abort();});
 const page=await context.newPage();page.on('pageerror',e=>record.errors.push(e.message));await page.goto(pathToFileURL(path.resolve('View&Detect.html')).href);
 await page.locator('.side-link[data-screen="settings"]').click();
 for(const theme of ['light','dark']){
  await page.locator(`[data-theme-val="${theme}"]`).click();
  for(const collapsed of [false,true]){
   const toggle=page.locator('#sidebarToggle');if((await toggle.getAttribute('aria-expanded')==='false')!==collapsed)await toggle.click();
   const measurements=await page.evaluate(()=>{
    const b=document.querySelector('#sidebarToggle'),s=document.querySelector('.sidebar'),logo=document.querySelector('.side-brand .logo'),nav=document.querySelector('.side-nav');const r=e=>{const x=e.getBoundingClientRect();return {x:x.x,y:x.y,w:x.width,h:x.height};};
    const c=getComputedStyle(b);return {button:r(b),sidebar:r(s),logo:r(logo),nav:r(nav),parent:b.parentElement.className,icon:b.querySelector('use').getAttribute('href'),border:c.borderTopWidth,color:c.color,stroke:getComputedStyle(b.querySelector('svg')).stroke,font:getComputedStyle(document.querySelector('.side-link')).fontWeight,active:getComputedStyle(document.querySelector('.side-link.on')).boxShadow};
   });
   assert.equal(measurements.parent,'side-brand');assert.equal(measurements.button.w,32);assert.equal(measurements.button.h,32);assert.equal(measurements.border,'1px');assert.equal(measurements.stroke,measurements.color);assert.ok(Number(measurements.font)>=600);assert.notEqual(measurements.active,'none');
   const b=measurements.button,s=measurements.sidebar,l=measurements.logo;assert.ok(b.x>=s.x&&b.x+b.w<=s.x+s.w);assert.ok(b.y+b.h<=measurements.nav.y);
   if(!collapsed){assert.ok(b.x>l.x+l.w);assert.ok(Math.abs((b.y+b.h/2)-(l.y+l.h/2))<2);}
   const link=page.locator('.side-link[data-screen="history"]'),before=await link.evaluate(e=>getComputedStyle(e).backgroundColor);await link.hover();const after=await link.evaluate(e=>getComputedStyle(e).backgroundColor);assert.notEqual(before,after);await page.mouse.move(600,300);
   await page.locator('.sidebar').screenshot({path:`${out}/${name}-${theme}-${collapsed?'collapsed':'expanded'}.png`});record.checks.push({theme,collapsed,measurements});
  }
 }
 await page.setViewportSize({width:390,height:844});assert.equal(await page.locator('.sidebar').isVisible(),false);assert.equal(await page.locator('.tabbar').isVisible(),true);assert.equal(await page.locator('.tab').count(),4);record.mobile='sidebar hidden; four bottom navigation tabs preserved';
 assert.deepEqual(record.requests,[]);assert.deepEqual(record.errors,[]);await context.close();
 }catch(e){record.failure=e.stack;process.exitCode=1;}finally{await browser.close();}
}
fs.writeFileSync(out+'/checks.json',JSON.stringify(results,null,2));console.log(results.map(r=>({name:r.name,states:r.checks.length,failure:r.failure||null,mobile:r.mobile})));
})().catch(e=>{console.error(e);process.exitCode=1;});
