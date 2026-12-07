// Exercise the actual exporter policy without importing bpy or requiring Blender.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const code=`import ast
from pathlib import Path
source=ast.parse(Path('tools/model_residence_blender.py').read_text(encoding='utf-8'))
fn=next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name=='needs_chamfer')
ns={}
exec(compile(ast.Module(body=[fn],type_ignores=[]),'<chamfer-policy>','exec'),ns)
f=ns['needs_chamfer']
assert not f(397201294,'metal','#252c33')
assert not f('397201294','metal','#252c33')
assert f(397201294,'metal','#344b50')
assert f(397201294,'ledge','#777d82')
assert not f(397201294,'glass','#365967')
assert not f(397201294,'wall','#45474c')
for osm in (136242911,136186601,136961695):
    assert not f(osm,'metal','#252c33')
    assert f(osm,'ledge','#777d82')
for osm in (136182168,136188889,135973505,999):
    assert f(osm,'metal','#252c33')
    assert f(osm,'ledge','#777d82')
print('C5 scoped chamfer policy passed')`;
const run=spawnSync('python3',['-c',code],{encoding:'utf8'});
assert.equal(run.status,0,run.error?.message||run.stderr);
console.log(run.stdout.trim());
