import json
from pathlib import Path
from zipfile import ZipFile

root = Path('build/release')
props = dict(line.split('=', 1) for line in Path('gradle.properties').read_text().splitlines() if '=' in line)
stem = 'vitals_' + props['minecraftVersion'] + '_'
version = props['modVersion']
layout = Path('resourcepack/assets/vitals/layout.json').read_bytes()
rules = json.loads(Path('datapack/data/vitals/vitals/labels.json').read_bytes())
appearance = json.loads(Path('resourcepack/assets/vitals/labels.json').read_bytes())
assert len(rules) == len(appearance['labels'])
assert {rule['id'] for rule in rules} == set(appearance['labels'])
for style in appearance['labels'].values():
    assert style['border'] == 'none' or style['border'] in appearance['borders']
with ZipFile(root / f'{stem}both_{version}.zip') as bundle:
    assert bundle.testzip() is None
    assert len([name for name in bundle.namelist() if not name.endswith('/')]) == 2
    for loader, descriptor in [('fabric', 'fabric.mod.json'), ('neoforge', 'META-INF/neoforge.mods.toml')]:
        jar = root / 'mods' / f'{stem}{loader}_{version}.jar'
        assert bundle.read(jar.name) == jar.read_bytes()
        with ZipFile(jar) as archive:
            assert archive.testzip() is None
            assert version in archive.read(descriptor).decode()
            assert archive.read('assets/vitals/fallback.json') == layout
            assert 'assets/vitals/layout.json' not in archive.namelist()
            assert not any(name.endswith('/labels.json') for name in archive.namelist())
            for mixin in json.loads(archive.read('vitals.mixins.json'))['client']:
                assert f'com/scryhat/vitals/mixin/{mixin}.class' in archive.namelist()
for pack, fmt in [('datapack', [107, 1]), ('resourcepack', [88, 0])]:
    with ZipFile(root / pack / f'{stem}{version}.zip') as archive:
        assert archive.testzip() is None
        meta = json.loads(archive.read('pack.mcmeta'))['pack']
        assert meta['min_format'] == meta['max_format'] == fmt
        for path in Path(pack).rglob('*.json'):
            content = archive.read(path.relative_to(pack).as_posix())
            assert content == path.read_bytes()
            json.loads(content)
print('Verified both jars, combined ZIP, datapack and resource pack.')
