const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),src=path.join(root,'src');
const template=fs.readFileSync(path.join(src,'shell.html'),'utf8');
const css=fs.readFileSync(path.join(src,'styles.css'),'utf8')+fs.readFileSync(path.join(src,'shell-overrides.css'),'utf8');
const vendor=fs.readFileSync(path.join(root,'node_modules/diff/dist/diff.min.js'),'utf8');
const license=fs.readFileSync(path.join(root,'node_modules/diff/LICENSE'),'utf8');
const core=fs.readFileSync(path.join(src,'core.js'),'utf8');
const worker=vendor+'\n'+core+'\nonmessage=e=>{try{postMessage({result:ViewDetectCore.compare(e.data.a,e.data.b,e.data.type,e.data.options)});}catch(error){postMessage({error:error.message});}};';
const prefix='/* JsDiff license:\n'+license+'\n*/\n'+vendor+'\n'+core+'\nconst VIEW_DETECT_WORKER_SOURCE='+JSON.stringify(worker).replace(/</g,'\\u003c')+';\n';
const js=prefix+JSON.parse(fs.readFileSync(path.join(src,'manifest.json'),'utf8')).map(f=>fs.readFileSync(path.join(src,f),'utf8')).join('');
new vm.Script(js); // Fail the build rather than deliver invalid JavaScript.
const html=template.replace('/* VIEW_DETECT_STYLES */',()=>css).replace('/* VIEW_DETECT_SCRIPT */',()=>js);
if(/<script[^>]+src=|<link[^>]+href=/i.test(html))throw Error('External executable/style dependency in standalone build');
if(process.argv.includes('--check')){if(fs.readFileSync(path.join(root,'View&Detect.html'),'utf8')!==html)throw Error('Build differs from source');}
else fs.writeFileSync(path.join(root,'View&Detect.html'),html);
console.log('Standalone HTML build verified');
