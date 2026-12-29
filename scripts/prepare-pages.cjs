// Hosting entry point only; do not modify the standalone application.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
fs.copyFileSync(path.join(root,'View&Detect.html'),path.join(root,'index.html'));
fs.writeFileSync(path.join(root,'.nojekyll'),'');
console.log('Pages entry point matches standalone HTML byte for byte');
