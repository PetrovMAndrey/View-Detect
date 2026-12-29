const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve('tests/results');fs.mkdirSync(out,{recursive:true});
const url=p=>pathToFileURL(path.resolve(p)).href;
const configurations=[['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']];
(async()=>{
 const results=[];
 for(const [name,executablePath] of configurations){
  if(!fs.existsSync(executablePath)){results.push({name,status:'unavailable'});continue;}
  const browser=await chromium.launch({executablePath,headless:true});
  const record={name,version:browser.version(),os:process.platform,mode:'headless installed browser; desktop and viewport emulation; no physical mobile device',checks:[],requests:[],errors:[]};results.push(record);
  try{
   console.log(name,'startup');
   const context=await browser.newContext({acceptDownloads:true});
   await context.route(/^https?:/,route=>{record.requests.push(route.request().url());return route.abort();});
   const page=await context.newPage();page.on('pageerror',e=>record.errors.push(e.message));
   await page.goto(url('tests/fixtures/prototype-stage1.html'));await page.waitForTimeout(500);
   assert.ok(await page.locator('#txtA').count());
   record.checks.push({startup:await page.title(),bodyVisible:await page.locator('body').isVisible()});
   for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:768,height:1024},{width:1080,height:2340}]){
    await page.setViewportSize(viewport);await page.screenshot({path:path.join(out,`${name}-${viewport.width}.png`),fullPage:true});
    record.checks.push({viewport,documentWidth:await page.evaluate(()=>document.documentElement.scrollWidth)});
   }
   await page.setViewportSize({width:1440,height:900});
   for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();
   await page.locator('#txtA').fill('hello world');await page.locator('#txtB').fill('hello there');
   const buttons=await page.locator('button').evaluateAll(bs=>bs.filter(b=>/Сравнить/.test(b.textContent)).map(b=>({id:b.id,text:b.textContent.trim()})));
   record.compareButtons=buttons;
   const compare=page.locator('button').filter({hasText:/^\s*Сравнить/}).filter({visible:true}).first();
   await compare.click();await page.waitForTimeout(2500);
   assert.ok((await page.locator('#resRoot').innerText()).includes('hello'));
   record.checks.push({comparisonVisible:true});
   for(const mode of await page.locator('#resRoot [data-mode]').evaluateAll(es=>es.map(e=>e.dataset.mode))){await page.locator(`#resRoot [data-mode="${mode}"]`).first().click();assert.ok((await page.locator('#resRoot').innerText()).includes('hello'));record.checks.push({resultMode:mode});}
   // Exercise actual download via existing UI, using UI-generated controls.
   const exp=page.locator('[data-act="export"]');
   if(await exp.count()){await exp.first().click();await page.locator('#expFmt').selectOption('TXT');const pending=page.waitForEvent('download');await page.locator('#expGo').click();const d=await pending;await d.saveAs(path.join(out,`${name}-report.txt`));record.checks.push({download:d.suggestedFilename(),bytes:fs.statSync(path.join(out,`${name}-report.txt`)).size});}
   else record.checks.push({export:'control not located; not verified'});
   await context.setOffline(true);await page.reload();await page.waitForTimeout(300);record.checks.push({offlineStartup:await page.locator('#txtA').count()===1});
   for(const side of ['a','b'])await page.locator(`.src-tab[data-side="${side}"][data-src="text"]`).click();
   await page.locator('#txtA').fill('offline original');await page.locator('#txtB').fill('offline modified');await page.locator('#btnCompare').click();await page.waitForTimeout(2400);assert.ok((await page.locator('#resRoot').innerText()).includes('offline'));record.checks.push({offlineComparison:true});
   await context.setOffline(false);
   await page.goto(url('tests/probe.html'));
   record.probe=await page.evaluate(()=>window.runProbe());
   console.log(name,'basic probe passed; testing PDF');
   await page.reload();record.persistence=await page.evaluate(()=>window.readProbe());
   assert.equal(record.probe.worker,42);assert.equal(record.probe.wasm,42);assert.equal(record.persistence,'persisted');
   const pdfSource=fs.readFileSync('node_modules/pdfjs-dist/build/pdf.mjs','utf8');
   const workerSource=fs.readFileSync('node_modules/pdfjs-dist/build/pdf.worker.mjs','utf8');
   record.pdf=await Promise.race([page.evaluate(async({pdfSource,workerSource})=>{
    const blobURL=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}));
    const main=blobURL(pdfSource),worker=blobURL(workerSource.replace('export { WorkerMessageHandler };','').replaceAll('import.meta.url','self.location.href'));
    let task;
    try{
     const pdfjs=await import(main);pdfjs.GlobalWorkerOptions.workerSrc=worker;
     const content='BT /F1 12 Tf 10 100 Td (View Detect stage one) Tj ET';
     const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
     let pdf='%PDF-1.4\n',offsets=[0];objs.forEach((s,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${s}\nendobj\n`;});const xref=pdf.length;pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
     const workerInstance=new Worker(worker);
     await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('PDF worker ready timeout')),5000);workerInstance.onmessage=()=>{clearTimeout(timeout);workerInstance.onmessage=null;resolve();};workerInstance.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};});
     const pdfWorker=pdfjs.PDFWorker.create({port:workerInstance});
     try{task=pdfjs.getDocument({data:new TextEncoder().encode(pdf),worker:pdfWorker,useSystemFonts:true});const doc=await Promise.race([task.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('PDF timeout')),12000))]);const text=(await(await doc.getPage(1)).getTextContent()).items.map(x=>x.str).join(' ');return {version:pdfjs.version,pages:doc.numPages,text,worker:'explicit classic Blob Worker; export removed and import.meta.url adapted'};}
     finally{if(task)task.destroy().catch(()=>{});pdfWorker.destroy();workerInstance.terminate();}
    }finally{URL.revokeObjectURL(main);URL.revokeObjectURL(worker);}
   },{pdfSource,workerSource}),new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('PDF probe exceeded 20 seconds')),20000);t.unref();})]);
   assert.equal(record.pdf.text,'View Detect stage one');
   await context.close();
  }catch(e){record.failure=e.stack;process.exitCode=1;}
  finally{await browser.close();fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2));}
 }
 console.log(JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
