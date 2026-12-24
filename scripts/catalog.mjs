import {existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';

const catalog = process.argv[2];
const versions = Object.fromEntries(readFileSync('gradle.properties','utf8').trim().split(/\r?\n/).map(line=>line.split('=')));
const {minecraftVersion: mc, modVersion: version} = versions;
const source = 'https://github.com/ScryHat/vitals';
const stem = `vitals_${mc}_`;
const java = {name:'Java',min:'25'};
const requirements = {
  fabric: [{name:'Fabric Loader', min:versions.fabricLoaderVersion}, {name:'Fabric API', min:versions.fabricApiVersion}, java],
  neoforge: [{name:'NeoForge', min:versions.neoForgeVersion}, java]
};
const projects = [
  ['mods','both','Friendly and hostile health bars, tier frames and effect timers. Install one loader jar on both sides.', [
    `mods/${stem}fabric_${version}.jar`, `mods/${stem}neoforge_${version}.jar`, `${stem}both_${version}.zip`]],
  ['datapacks','server','Default tier tags, entity ranks and effect groups. Put the ZIP in the world datapacks folder.', [`datapack/${stem}${version}.zip`]],
  ['resourcepacks','client','Facet HUD layout. Enable the ZIP in Resource Packs with Vitals installed.', [`resourcepack/${stem}${version}.zip`]]
];
for (const [kind,side,description,files] of projects) {
  const dir = join(catalog,kind,'vitals'), release = join(dir,mc);
  mkdirSync(release,{recursive:true});
  const meta = join(dir,kind==='mods' ? 'mod.json' : 'pack.json');
  const spec = existsSync(meta) ? JSON.parse(readFileSync(meta,'utf8')) : {};
  Object.assign(spec,{name:'Vitals',description,source,side});
  if (kind==='mods') spec.requirements = {...spec.requirements,[mc]:requirements};
  writeFileSync(meta,JSON.stringify(spec,null,2)+'\n');
  const readme = join(dir,'README.md');
  if (!existsSync(readme)) writeFileSync(readme,`# Vitals\n\n${description}\n\n[Source](${source}) · [Layout editor](https://scryhat.github.io/vitals/)\n`);
  const changelog = join(release,'README.md');
  let text = existsSync(changelog) ? readFileSync(changelog,'utf8') : `# Vitals for Minecraft ${mc}\n\n${description}\n\n## Changelog\n`;
  const links = [];
  for (const file of files) {
    const name = file.split('/').pop();
    copyFileSync(join('build/release',file),join(release,name));
    links.push(`[${name}](${name}?raw=1)`);
  }
  if (!text.split('\n').includes(`### ${version}`)) {
    text = text.replace('## Changelog\n', `## Changelog\n\n### ${version}\n\n${description}\n\n${links.join(' · ')}\n`);
    writeFileSync(changelog,text);
  }
}
