import json
import tomllib
from pathlib import Path
from zipfile import ZipFile

def properties(path):
    return dict(line.split('=', 1) for line in path.read_text().splitlines() if '=' in line and not line.startswith('#'))


version = properties(Path('gradle.properties'))['modVersion']
layout = Path('resourcepack/assets/vitals/layout.json').read_bytes()
rules = json.loads(Path('datapack/data/vitals/vitals/labels.json').read_bytes())
appearance = json.loads(Path('resourcepack/assets/vitals/labels.json').read_bytes())
assert len(rules) == len(appearance['labels'])
assert {rule['id'] for rule in rules} == set(appearance['labels'])
for style in appearance['labels'].values():
    assert style['border'] == 'none' or style['border'] in appearance['borders']
for path in sorted(Path('versions').glob('*.properties')):
    props = properties(path)
    mc = props['minecraftVersion']
    assert path.stem == mc
    root = Path('build') / mc / 'release'
    stem = f'vitals_{mc}_'
    with ZipFile(root / f'{stem}both_{version}.zip') as bundle:
        assert bundle.testzip() is None
        assert len([name for name in bundle.namelist() if not name.endswith('/')]) == 2
        for loader, descriptor in [('fabric', 'fabric.mod.json'), ('neoforge', 'META-INF/neoforge.mods.toml')]:
            jar = root / 'mods' / f'{stem}{loader}_{version}.jar'
            assert bundle.read(jar.name) == jar.read_bytes()
            with ZipFile(jar) as archive:
                assert archive.testzip() is None
                metadata = archive.read(descriptor).decode()
                if loader == 'fabric':
                    metadata = json.loads(metadata)
                    assert metadata['version'] == version
                    assert metadata['depends']['minecraft'] == '~' + mc
                    assert metadata['depends']['fabric-api'] == '>=' + props['fabricApiVersion']
                else:
                    metadata = tomllib.loads(metadata)
                    ranges = {dep['modId']: dep['versionRange'] for dep in metadata['dependencies']['vitals']}
                    assert metadata['mods'][0]['version'] == version
                    assert ranges['minecraft'] == f"[{mc},{props['nextMinecraftVersion']})"
                    assert ranges['neoforge'] == f"[{props['neoForgeVersion']},)"
                assert archive.read('assets/vitals/fallback.json') == layout
                assert 'assets/vitals/layout.json' not in archive.namelist()
                assert not any(name.endswith('/labels.json') for name in archive.namelist())
                for mixin in json.loads(archive.read('vitals.mixins.json'))['client']:
                    assert f'com/scryhat/vitals/mixin/{mixin}.class' in archive.namelist()
    # One pack for every Minecraft version: 107.1 and 88 are 26.2's formats, 129 and 104 are 26.4's.
    for pack, formats in [('datapack', ([107, 1], 129)), ('resourcepack', ([88, 0], 104))]:
        with ZipFile(root / pack / f'{stem}{version}.zip') as archive:
            assert archive.testzip() is None
            meta = json.loads(archive.read('pack.mcmeta'))['pack']
            assert (meta['min_format'], meta['max_format']) == formats
            for path in Path(pack).rglob('*.json'):
                content = archive.read(path.relative_to(pack).as_posix())
                assert content == path.read_bytes()
                json.loads(content)
    print(f'Verified both jars, combined ZIP, datapack and resource pack for Minecraft {mc}.')
