import {readFileSync, readdirSync} from 'node:fs';

const read = path => Object.fromEntries(readFileSync(path,'utf8').split(/\r?\n/)
  .filter(line=>line.includes('=') && !line.startsWith('#')).map(line=>line.split('=')));

export const {modVersion} = read('gradle.properties');
// One entry per versions/<mc>.properties, newest Minecraft first.
export const minecraft = readdirSync('versions').filter(name=>name.endsWith('.properties'))
  .map(name=>read(`versions/${name}`))
  .map(v=>({...v,patches:v.patches?.split(',') ?? []}))
  .sort((a,b)=>b.minecraftVersion.localeCompare(a.minecraftVersion,'en',{numeric:true}));
