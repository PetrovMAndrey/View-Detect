// Worker uses the same bundled library/core as Node tests, without remote resources.
let currentComparison=null;
function cancelComparison(){if(currentComparison){currentComparison.cancel();currentComparison=null;}}
function compareInWorker(a,b,type,options){
 cancelComparison();
 return new Promise((resolve,reject)=>{
  const workerURL=URL.createObjectURL(new Blob([VIEW_DETECT_WORKER_SOURCE],{type:'text/javascript'}));
  let worker;const cleanup=()=>{if(worker)worker.terminate();URL.revokeObjectURL(workerURL);currentComparison=null;};
  const timer=setTimeout(()=>{cleanup();reject(Error('Сравнение превысило время ожидания. Результат не сформирован.'));},60000);
  try{
   worker=new Worker(workerURL);
   currentComparison={cancel:()=>{clearTimeout(timer);cleanup();reject(new DOMException('Сравнение отменено','AbortError'));}};
   worker.onmessage=e=>{clearTimeout(timer);cleanup();if(e.data.error)reject(Error(e.data.error));else resolve(e.data.result);};
   worker.onerror=()=>{clearTimeout(timer);cleanup();reject(Error('Ошибка рабочего потока сравнения.'));};
   worker.postMessage({a,b,type,options});
  }catch(e){clearTimeout(timer);cleanup();reject(Error('Рабочий поток недоступен: '+e.message));}
 });
}
function coreResult(result,fileA,fileB){
 result.title=(fileA?.name||'Оригинал')+' / '+(fileB?.name||'Проверяемая версия');
 result.docA={name:fileA?.name||'Вставленный текст 1'};result.docB={name:fileB?.name||'Вставленный текст 2'};
 result.date=Date.now();result.opts=result.options;result.isDemo=false;result.demoLabel='';
 result.lang=S.progLang;
 return result;
}
function renderCoreDocument(res,mode){
 return '<div class="core-document'+(res.type==='code'?' is-code':'')+'">'+res.alignment.map(r=>{
  if(mode==='unified'&&r.type==='move-source')return '<div class="notice" data-change-id="'+r.changeId+'">Перемещено из строки '+(r.a+1)+'</div>';
  const type=r.type==='move-source'?'mov':r.type;
  if(mode==='unified'&&type==='eq')return '<div class="core-row"><span class="hint">'+(r.b+1)+'</span> <pre class="core-text">'+(res.type==='code'?hl(r.textB,res.lang):esc(r.textB))+'</pre></div>';
  const ch=res.changes.find(c=>c.id===r.changeId);
  const tag=type==='eq'?'':('<span class="badge '+TCOLOR[type]+'">'+TNAMES[type]+'</span>');
  const oldDisplay=r.type==='mov'?'':r.textA,newDisplay=r.textB;
  const detail=ViewDetectCore.spans(oldDisplay,newDisplay,res.options);
  const box=(side,text)=>'<div class="frag-box '+side+'"><div class="frag-lbl">'+(side==='old'?'Было — оригинал':'Стало — проверяемая версия')+'</div><pre class="core-text">'+(type==='eq'?(res.type==='code'?hl(text,res.lang):esc(text)) : segsHTML(side==='old'?detail.oldSegs:detail.newSegs,side,type))+'</pre></div>';
  return '<article class="core-row"'+(ch?' data-change-id="'+ch.id+'"':'')+'>'+tag+'<span class="hint">'+(r.a!==null?' '+(r.a+1):'')+' → '+(r.b!==null?r.b+1:'—')+'</span><div class="frag">'+box('old',oldDisplay)+box('new',newDisplay)+'</div></article>';
 }).join('')+'</div>';
}
