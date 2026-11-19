import {mkdir,copyFile} from 'node:fs/promises';
const files=['index.html','style.css','main.mjs','sim.mjs','art.mjs','icons.mjs'];
await mkdir('dist',{recursive:true});for(const f of files)await copyFile(f,'dist/'+f);
console.log('Built '+files.length+' static files in dist/');
