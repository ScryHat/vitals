import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const types = 'data/vitals/tags/entity_type';
const defaults = {
  layout: json('resourcepack/assets/vitals/layout.json'),
  appearance: json('resourcepack/assets/vitals/labels.json'),
  rules: json('datapack/data/vitals/vitals/labels.json'),
  groups: Object.fromEntries(readdirSync(`datapack/${types}`).filter(name=>name.endsWith('.json'))
    .map(name=>[name.slice(0,-5), json(`datapack/${types}/${name}`)]))
};
// Keep the downloadable local preview and the Pages build identical, including pack data.
const script = read('editor/studio.js').replace("import {pack} from './zip.js';", () => read('editor/zip.js'));
const html = read('editor/index.html')
  .replace('<link rel="stylesheet" href="studio.css">', () => `<style>${read('editor/studio.css')}</style>`)
  .replace('id="defaults"></script>', () => `id="defaults">${JSON.stringify(defaults).replaceAll('<','\\u003c')}</script>`)
  .replace('<script type="module" src="studio.js"></script>', () => `<script type="module">${script}</script>`);
mkdirSync('build/studio', {recursive:true});
writeFileSync('build/studio/index.html', html);
