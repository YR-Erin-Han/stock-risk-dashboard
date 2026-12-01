import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
function walk(path){return readdirSync(path,{withFileTypes:true}).flatMap(e=>e.isDirectory()?(e.name==='vendor'?[]:walk(join(path,e.name))):/\.(js|mjs)$/.test(e.name)?[join(path,e.name)]:[]);}
for(const path of walk(fileURLToPath(new URL('../web', import.meta.url)))){const r=spawnSync(process.execPath,['--check',path],{encoding:'utf8'});if(r.status){console.error(r.stderr);process.exit(1);}}
console.log('All application JavaScript syntax checks passed.');
