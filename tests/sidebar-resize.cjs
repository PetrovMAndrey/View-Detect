const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const results=[];
(async()=>{
 for(const [name,executablePath] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']]){
  const browser=await chromium.launch({executablePath,headless:true});
  const record={name,version:browser.version(),date:'2026-12-11',mode:'Windows headless; viewport resize, not physical monitor transfer',checks:[],requests:[],errors:[]};results.push(record);
  try{
   const context=await browser.newContext({viewport:{width:1600,height:900}});
   await context.route(/^https?:/,r=>{record.requests.push(r.request().url());return r.abort();});
   const page=await context.newPage();page.on('pageerror',e=>record.errors.push(e.message));
   await page.goto(pathToFileURL(path.resolve('View&Detect.html')).href);
   async function verify(width,collapsed){
    await page.setViewportSize({width,height:900});
    const state=await page.evaluate(()=>{
     const sidebar=document.querySelector('.sidebar'),button=document.querySelector('#sidebarToggle');
     const rect=sidebar.getBoundingClientRect();
     return {visible:getComputedStyle(sidebar).display!=='none',width:rect.width,
      expanded:button.getAttribute('aria-expanded'),label:button.getAttribute('aria-label'),title:button.title,
      icon:button.querySelector('use').getAttribute('href'),
      textVisible:getComputedStyle(document.querySelector('.side-link[data-screen] .txt')).display!=='none',
      mobile:getComputedStyle(document.querySelector('.tabbar')).display!=='none',
      actionLeft:document.querySelector('.action-bar').getBoundingClientRect().left,
      preference:JSON.parse(localStorage.getItem('easycompare.v1')||'{}').sidebarCollapsed};
    });
    assert.equal(state.expanded,String(!collapsed));
    assert.equal(state.label,collapsed?'Развернуть панель':'Свернуть панель');assert.equal(state.title,state.label);
    assert.equal(state.icon,collapsed?'#i-panel-left-open':'#i-panel-left-close');
    if(width>820){assert.equal(state.visible,true);assert.equal(state.mobile,false);assert.equal(state.width,collapsed?68:238);assert.equal(state.textVisible,!collapsed);assert.equal(state.actionLeft,state.width);}
    else{assert.equal(state.visible,false);assert.equal(state.mobile,true);assert.equal(state.actionLeft,0);}
    if(state.preference!==undefined)assert.equal(state.preference,collapsed);
    record.checks.push({viewport:width,collapsed,actual:state});
   }
   // Both choices survive both directions and the 820/821 desktop/mobile boundary.
   for(const collapsed of [false,true]){
    await page.setViewportSize({width:1600,height:900});
    if((await page.locator('#sidebarToggle').getAttribute('aria-expanded')==='false')!==collapsed)await page.locator('#sidebarToggle').click();
    for(const width of [1600,1280,1181,1180,1024,900,821,820,390,820,821,900,1024,1180,1181,1280,1600])await verify(width,collapsed);
    await page.reload();await verify(1024,collapsed);
   }
   // Manual expansion must work on the notebook width where the original bug occurred.
   await page.locator('#sidebarToggle').click();await verify(1024,false);
   for(const width of [900,390,1600,1024])await verify(width,false);
   await page.screenshot({path:'tests/results/sidebar-notebook.png'});
   assert.deepEqual(record.requests,[]);assert.deepEqual(record.errors,[]);
   await context.close();
  }catch(e){record.failure=e.stack;process.exitCode=1;}
  finally{await browser.close();}
 }
 fs.writeFileSync('tests/results/sidebar-resize.json',JSON.stringify(results,null,2));
 console.log(results.map(r=>({name:r.name,checks:r.checks.length,failure:r.failure||null,requests:r.requests.length,errors:r.errors.length})));
})().catch(e=>{console.error(e);process.exitCode=1;});
