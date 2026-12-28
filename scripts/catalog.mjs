import {existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {minecraft, modVersion as version} from './versions.mjs';

const catalog = process.argv[2];
const source = 'https://github.com/ScryHat/vitals';
const java = {name:'Java',min:'25'};
const notes = readFileSync('CHANGELOG.md','utf8').split(/^## /m).find(part=>part.startsWith(`${version}\n`))
  ?.slice(version.length).trim();
if (!notes) throw new Error(`Add a "## ${version}" section to CHANGELOG.md`);
const byVersion = (a,b) => a.localeCompare(b,'en',{numeric:true});

const projects = [
  {kind:'mods', side:'both', noun:'jar',
    description:'Health bars and effect timers with optional pack-defined Entity Labels and reusable borders. Install matching versions on client and server.',
    files:stem=>[`mods/${stem}fabric_${version}.jar`, `mods/${stem}neoforge_${version}.jar`, `${stem}both_${version}.zip`],
    setup:v=>`Use the same Vitals version on the server and every client.\n\nUse Java 25 with Fabric Loader ${v.fabricLoaderVersion}+ and Fabric API ${v.fabricApiVersion} or later for your Minecraft version, or NeoForge ${v.neoForgeVersion} or later. Extract the \`both\` ZIP and install only the matching JAR. Leave the optional [datapack](../../../datapacks/vitals/${v.minecraftVersion}/) and [resource pack](../../../resourcepacks/vitals/${v.minecraftVersion}/) zipped.`},
  {kind:'datapacks', side:'server', noun:'datapack',
    description:'Optional Entity Label rules for individual tags, entity types and type tags, plus effect groups. Pair with the Vitals resource pack.',
    files:stem=>[`datapack/${stem}${version}.zip`],
    setup:v=>`Install this ZIP in \`<world>/datapacks/\`, run \`/reload\`, and enable the matching [resource pack](../../../resourcepacks/vitals/${v.minecraftVersion}/) on each client. With the default pair, try \`/tag @e[type=vindicator,limit=1,sort=nearest] add wr.boss\`.`},
  {kind:'resourcepacks', side:'client', noun:'resource pack',
    description:'Optional Facet HUD layout, Entity Label text and border styles. Pair with the Vitals datapack.',
    files:stem=>[`resourcepack/${stem}${version}.zip`],
    setup:v=>`Put the ZIP in \`resourcepacks/\` and enable it on each client. Use the matching [datapack](../../../datapacks/vitals/${v.minecraftVersion}/) for Entity Labels. Enable [HUD Studio](https://scryhat.github.io/vitals/) exports above the defaults.`}
];

for (const {kind,side,noun,description,files,setup} of projects) {
  const dir = join(catalog,kind,'vitals');
  mkdirSync(dir,{recursive:true});
  const meta = join(dir,kind==='mods' ? 'mod.json' : 'pack.json');
  const spec = existsSync(meta) ? JSON.parse(readFileSync(meta,'utf8')) : {};
  Object.assign(spec,{name:'Vitals',description,source,side});

  for (const v of minecraft) {
    const mc = v.minecraftVersion, release = join(dir,mc);
    mkdirSync(release,{recursive:true});
    if (kind==='mods') spec.requirements = {...spec.requirements,[mc]:{
      fabric:[{name:'Fabric Loader',min:v.fabricLoaderVersion},{name:'Fabric API',min:v.fabricApiVersion},java],
      neoforge:[{name:'NeoForge',min:v.neoForgeVersion},java]
    }};
    // Patches this folder's releases also run on, so the site offers them there. Ones added by earlier releases stay.
    if (v.patches.length) spec.worksOn = {...spec.worksOn,
      [mc]:[...new Set([...(spec.worksOn?.[mc] ?? []),...v.patches])].sort(byVersion)};

    const links = files(`vitals_${mc}_`).map(file=>{
      const name = file.split('/').pop(), target = join(release,name), built = join('build',mc,'release',file);
      if (!existsSync(target)) copyFileSync(built,target);
      return `[${name}](${name}?raw=1)`;
    });
    // Everything above the changelog describes the latest release.
    const works = [mc,...(spec.worksOn?.[mc] ?? [])].join(', ').replace(/, (?!.*, )/,' and ');
    const readme = join(release,'README.md');
    const old = existsSync(readme) ? readFileSync(readme,'utf8') : '';
    let changelog = old.includes('## Changelog\n') ? old.slice(old.indexOf('## Changelog\n')) : '## Changelog\n';
    if (!changelog.split('\n').includes(`### ${version}`))
      changelog = changelog.replace('## Changelog\n',()=>`## Changelog\n\n### ${version}\n\n${notes}\n\n${links.join(' · ')}\n`);
    writeFileSync(readme,`# Vitals for Minecraft ${mc}\n\n**Latest: ${version}.** Works on Minecraft ${works}. ${setup(v)}\n\n${changelog}`);
  }
  writeFileSync(meta,JSON.stringify(spec,null,2)+'\n');

  const folders = minecraft.map(({minecraftVersion:mc})=>`[${mc}](${mc}/)`).join(', ').replace(/, (?!.*, )/,' or ');
  const downloads = `${version} ${noun} for Minecraft ${folders}`;
  const overview = join(dir,'README.md');
  const text = existsSync(overview) ? readFileSync(overview,'utf8')
    : `# Vitals\n\n${description} Get the ${downloads}.\n\n[Source](${source}) · [Layout editor](https://scryhat.github.io/vitals/)\n`;
  // Matches the phrase as written below, and as 0.2.0 had it: "[0.2.0 jar for Minecraft 26.2](26.2/)".
  const phrase = new RegExp(`\\[?[\\d.]+ ${noun} for Minecraft (?:[\\d.]+\\]\\([\\d.]+/\\)|\\[[\\d.]+\\]\\([\\d.]+/\\)(?:(?:,| or) \\[[\\d.]+\\]\\([\\d.]+/\\))*)`);
  if (!phrase.test(text)) throw new Error(`${overview} doesn't link its downloads like "${downloads}"`);
  writeFileSync(overview,text.replace(phrase,downloads));
}

// Only the Minecraft and Latest columns of our row change here; its description is written by hand.
const root = join(catalog,'README.md');
let rows = 0;
const index = readFileSync(root,'utf8').split('\n').map(line=>{
  if (!line.startsWith('| [Vitals](mods/vitals/)')) return line;
  rows++;
  const cells = line.split(' | ');
  cells[2] = minecraft.flatMap(v=>[...v.patches].reverse().concat(v.minecraftVersion)).join(', ');
  cells[cells.length-1] = `${version} |`;
  return cells.join(' | ');
});
if (rows !== 1) throw new Error(`Expected one Vitals row in ${root}, found ${rows}`);
writeFileSync(root,index.join('\n'));
