/* View&Detect text/code core. JsDiff supplies sequence and character algorithms. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('diff'));
 else root.ViewDetectCore=factory(root.Diff);
})(globalThis,function(JsDiff){
 'use strict';
 function material(text,id,type,options){
  text=String(text);const records=[];let line=1,paragraph=1;
  const pattern=type==='text'&&options.nl===false?/[\s\S]+?(?:\r\n[ \t]*\r\n|\n[ \t]*\n|$)/g:/[^\r\n]*(?:\r\n|\r|\n|$)/g;
  for(const match of text.matchAll(pattern)){
   if(!match[0])continue;
   const raw=match[0],start=match.index;
   records.push({id:id+':'+start,text:raw,start,end:start+raw.length,line,paragraph});
   line+=(raw.match(/\r\n|\r|\n/g)||[]).length;
   if(/\r?\n[ \t]*\r?\n/.test(raw)||!raw.trim())paragraph++;
  }
  return {id,type,text,records,length:text.length};
 }
 function normalize(text,o){
  const chars=[],map=[];let offset=0;
  for(const char of text){
   if(o.nl===false&&char==='\r'&&text[offset+1]==='\n'){offset++;continue;}
   let s=char;
   if(!o.case)s=s.toLowerCase();
   if(!o.punct&&/\p{P}/u.test(char))s='';
   if(o.nl===false&&/[\r\n]/.test(char))s=' ';
   for(const c of s){
    if(!o.ws&&/\s/u.test(c)){
     if(chars.length&&chars[chars.length-1]!==' '){chars.push(' ');map.push({start:offset,end:offset+char.length});}
     else if(map.length)map[map.length-1].end=offset+char.length;
    }else{chars.push(c);map.push({start:offset,end:offset+char.length});}
   }
   offset+=char.length;
  }
  if(!o.ws&&chars[chars.length-1]===' '){chars.pop();map.pop();}
  return {value:chars.join(''),map};
 }
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16);};
 function spans(a,b,o){
  const A=normalize(a,o),B=normalize(b,o);
  const parts=JsDiff.diffArrays(Array.from(A.value),Array.from(B.value));
  let ai=0,bi=0;const ar=[],br=[];
  for(const p of parts){
   if(!p.added){if(p.removed&&p.count)ar.push([A.map[ai].start,A.map[ai+p.count-1].end]);ai+=p.count;}
   if(!p.removed){if(p.added&&p.count)br.push([B.map[bi].start,B.map[bi+p.count-1].end]);bi+=p.count;}
  }
  const segments=(text,ranges)=>{let pos=0;const out=[];for(const [start,end] of ranges){if(start>pos)out.push({s:text.slice(pos,start),chg:false});out.push({s:text.slice(start,end),chg:true});pos=end;}if(pos<text.length)out.push({s:text.slice(pos),chg:false});return out;};
  return {oldSegs:segments(a,ar),newSegs:segments(b,br),oldRanges:ar,newRanges:br,wordDiff:JsDiff.diffWordsWithSpace(A.value,B.value)};
 }
 function compare(a,b,type='text',opts={}){
  const options=type==='code'?{case:true,ws:true,punct:true,nl:true,moves:opts.moves!==false}:{case:false,ws:true,punct:true,nl:true,moves:true,...opts};
  const A=material(a,'a',type,options),B=material(b,'b',type,options);
  if(type==='code'&&(A.records.length>1000||B.records.length>1000))throw Error('Код превышает 1000 строк. Сравнение не выполнено; исходники не обрезались.');
  const keys=m=>m.records.map(r=>{r.normalized=normalize(r.text,options);return r.normalized.value;});
  const ak=keys(A),bk=keys(B),parts=JsDiff.diffArrays(ak,bk);
  const rows=[];let ia=0,ib=0;
  for(const p of parts)for(let k=0;k<p.count;k++){
   if(p.added)rows.push({type:'add',a:null,b:ib++});
   else if(p.removed)rows.push({type:'del',a:ia++,b:null});
   else rows.push({type:'eq',a:ia++,b:ib++});
  }
  // Only unique nonempty exact normalized fragments become moves; repeated content is ambiguous.
  const freq=keys=>{const m=new Map();keys.forEach(k=>m.set(k,(m.get(k)||0)+1));return m;},fa=freq(ak),fb=freq(bk);
  if(options.moves){
   const removed=new Map();rows.filter(r=>r.type==='del').forEach(r=>{const key=ak[r.a];if(key.trim()&&fa.get(key)===1&&fb.get(key)===1)removed.set(key,r);});
   rows.filter(r=>r.type==='add').forEach(r=>{const old=removed.get(bk[r.b]);if(old){old.type='move-source';r.type='mov';r.a=old.a;old.target=r;}});
  }
  // Adjacent remaining deletions/insertions form one deterministic replacement group.
  const groups=[];let group=null;
  for(const r of rows){
   if(r.type==='eq'||r.type==='move-source'){group=null;continue;}
   if(r.type==='mov'){groups.push({type:'mov',rows:[r]});group=null;continue;}
   if(!group){group={type:r.type,rows:[]};groups.push(group);}group.rows.push(r);
   if(group.type!==r.type)group.type='mod';
  }
  const pos=(m,indices)=>indices.length?{materialId:m.id,start:m.records[indices[0]].start,end:m.records[indices.at(-1)].end,lineStart:m.records[indices[0]].line,lineEnd:m.records[indices.at(-1)].line}:null;
  const changes=groups.map((g,index)=>{
   const oldIndices=g.rows.filter(r=>r.a!==null).map(r=>r.a),newIndices=g.rows.filter(r=>r.b!==null).map(r=>r.b);
   const oldText=oldIndices.map(i=>A.records[i].text).join(''),newText=newIndices.map(i=>B.records[i].text).join('');
   const oldPosition=pos(A,oldIndices),newPosition=pos(B,newIndices);
   const id='chg-'+index+'-'+hash(JSON.stringify([g.type,oldPosition,newPosition,oldText,newText]));
   g.rows.forEach(r=>r.changeId=id);
   const location=p=>p?'Строки '+p.lineStart+'–'+p.lineEnd:'нет фрагмента';
   const detail=spans(oldText,newText,options);
   return {id,n:index+1,type:g.type,oldText,newText,oldPosition,newPosition,...detail,
    loc:{label:location(oldPosition)+' → '+location(newPosition)+(oldText!==newText&&oldText.replace(/\s/g,'')===newText.replace(/\s/g,'')?' · изменены пробелы или переносы строк':'')},
    movedFrom:g.type==='mov'?{label:location(oldPosition)}:null,
    flags:{moved:g.type==='mov',edited:oldText!==newText},
    evidence:{algorithm:'JsDiff',alignment:g.type==='mov'?'unique-exact-fragment':'sequence',confidence:g.type==='mov'?'exact':'sequence'},
    context:{beforeOld:oldIndices.length?A.records.slice(Math.max(0,oldIndices[0]-1),oldIndices[0]).map(x=>x.text).join(''):'',afterOld:oldIndices.length?A.records.slice(oldIndices.at(-1)+1,oldIndices.at(-1)+2).map(x=>x.text).join(''):'',beforeNew:newIndices.length?B.records.slice(Math.max(0,newIndices[0]-1),newIndices[0]).map(x=>x.text).join(''):'',afterNew:newIndices.length?B.records.slice(newIndices.at(-1)+1,newIndices.at(-1)+2).map(x=>x.text).join(''):''}};
  });
  const replacement=new Map();
  for(const g of groups)if(g.type==='mod'){
   const old=g.rows.filter(r=>r.a!==null),next=g.rows.filter(r=>r.b!==null),paired=[];
   for(let i=0;i<Math.max(old.length,next.length);i++)paired.push({type:old[i]&&next[i]?'mod':old[i]?'del':'add',a:old[i]?.a??null,b:next[i]?.b??null,changeId:g.rows[0].changeId});
   g.rows.forEach((r,i)=>replacement.set(r,i===0?paired:[]));
  }
  const alignment=rows.flatMap(r=>replacement.get(r)||[r]);
  for(const r of alignment){if(r.type==='move-source')r.changeId=r.target.changeId;delete r.target;r.textA=r.a===null?'':A.records[r.a].text;r.textB=r.b===null?'':B.records[r.b].text;}
  return {schemaVersion:1,engine:'jsdiff',type,materials:{a:A,b:B},options,changes,alignment,
   stats:changes.reduce((s,c)=>(s.all++,s[c.type]++,s),{all:0,add:0,del:0,mod:0,mov:0})};
 }
 return {compare,material,normalize,spans};
});
