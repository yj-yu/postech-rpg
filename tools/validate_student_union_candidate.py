"""Validate the staged student-union portal independently of Blender.
Usage: python tools/validate_student_union_candidate.py smoke-output/student-union-plan.json smoke-output/student-union-candidate
Not a full building or a runtime/visual verification.
"""
import json
import math
import struct
import sys
from pathlib import Path


def validate(plan, manifest, raw, blend):
    assert plan['id'] == 135973505 and plan['scope'] == 'portal-only-not-runtime'
    assert len(plan['panels']) == 35
    assert plan['materialRevision'] == 'student-union-pbr-v2'
    assert plan['planVersion'] in ('student-union-portal-candidate-v1', 'student-union-upper-portal-candidate-v1')
    if plan['planVersion'] == 'student-union-upper-portal-candidate-v1':
        grade = plan['grade']
        assert grade['entranceOsm'] == 1494285192
        assert .5 <= grade['lift'] <= 6 and .60 <= grade['upperScale'] <= 1
        assert grade['stairStatus'] == 'unverified-dem-does-not-establish-stairs'
        assert math.isclose(grade['threshold'], grade['baseY'] + grade['lift'] + .21, abs_tol=1e-6)
        stone = next(p for p in plan['panels'] if p['part'] == 'stone-base')
        assert math.isclose(min(v[1] for v in stone['vertices']), grade['lift'], abs_tol=1e-6)
        assert math.isclose(max(v[1] for v in stone['vertices']), grade['lift'] + 2.8, abs_tol=1e-6)
        assert max(v[1] for p in plan['panels'] for v in p['vertices']) <= plan['height'] - .15
    else:
        assert 'grade' not in plan
    assert sum(p['part'].endswith('mullion') for p in plan['panels']) == 31
    assert len(manifest['models']) == 1
    model = manifest['models'][0]
    assert model['osm'] == plan['id'] and model['center'] == plan['center']
    assert model['ring'] == plan['ring'] and model['planVersion'] == plan['planVersion']
    assert model['status'] == 'reference-informed-schematic'
    assert model['panels'] == len(plan['panels']) and model['bytes'] == len(raw)
    assert blend.startswith(b'BLENDER')
    magic, version, size, json_size, kind = struct.unpack_from('<4sIIII', raw)
    assert (magic, version, size, kind) == (b'glTF', 2, len(raw), 0x4E4F534A)
    gltf = json.loads(raw[20:20 + json_size])
    assert not gltf.get('images') and not gltf.get('textures'), 'Unexpected photo or texture'
    assert all(not any(k in n for k in ('matrix', 'translation', 'rotation', 'scale')) for n in gltf['nodes']), 'Unexpected node transform'
    primitives = [p for m in gltf['meshes'] for p in m['primitives']]
    assert len(gltf['meshes']) == 6 and len(gltf['materials']) == 6
    # Independent PBR check: a flat, brighter lower door and dark frames,
    # while the existing upper atrium tint and geometry remain unchanged.
    expected = {
        'glass #716c70': (.32, 0), 'glass #788990': (.28, .12),
        'glass #b1bcc0': (.34, .08), 'metal #785d65': (.76, 0),
        'metal #3e4546': (.76, 0), 'wall #cbb8aa': (.90, 0),
    }
    assert {m['name'] for m in gltf['materials']} == set(expected)
    for material in gltf['materials']:
        pbr = material['pbrMetallicRoughness']
        rough, metal = expected[material['name']]
        assert math.isclose(pbr.get('roughnessFactor', 1), rough, abs_tol=1e-6)
        assert math.isclose(pbr.get('metallicFactor', 1), metal, abs_tol=1e-6)
        hexcolour = material['name'].split('#')[1]
        srgb = [int(hexcolour[i:i+2], 16)/255 for i in (0,2,4)]
        linear = [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in srgb]
        assert all(math.isclose(a,b,abs_tol=1e-6) for a,b in zip(pbr['baseColorFactor'],linear+[1]))
    assert all(p.get('mode', 4) == 4 for p in primitives)
    triangles = sum(gltf['accessors'][p['indices']]['count'] // 3 for p in primitives)
    assert triangles == model['triangles'] and 0 < triangles <= 5000
    assert all('pbrMetallicRoughness' in m for m in gltf['materials'])
    vertices = [(x-plan['center'][0], y, z-plan['center'][1]) for p in plan['panels'] for x,y,z in p['vertices']]
    accessors = [gltf['accessors'][p['attributes']['POSITION']] for p in primitives]
    bounds = [[min(a['min'][i] for a in accessors), max(a['max'][i] for a in accessors)] for i in range(3)]
    expected = [[min(v[i] for v in vertices), max(v[i] for v in vertices)] for i in range(3)]
    assert all(math.isfinite(v) for row in bounds+expected for v in row)
    error = max(abs(a-b) for row, target in zip(bounds, expected) for a,b in zip(row,target))
    assert error <= .02, f'Portal local bounds drift: {error:.3f}m'
    return {'triangles': triangles, 'bounds': bounds, 'maxBoundsErrorM': error, 'scope': plan['scope']}


def main():
    plan_path, directory = map(Path, sys.argv[1:])
    plans = json.loads(plan_path.read_text(encoding='utf-8'))
    assert len(plans) == 1
    manifest = json.loads((directory/'manifest.json').read_text(encoding='utf-8'))
    raw = (directory/'135973505.glb').read_bytes()
    blend = (directory/'135973505.blend').read_bytes()[:12]
    print('STUDENT_UNION_CANDIDATE', json.dumps(validate(plans[0], manifest, raw, blend)))
    # Regression: a one-metre plan drift with unchanged identity must be rejected.
    shifted = dict(plans[0], panels=[dict(p, vertices=[[x+1,y,z] for x,y,z in p['vertices']]) for p in plans[0]['panels']])
    try:
        validate(shifted, manifest, raw, blend)
    except AssertionError as e:
        assert 'bounds drift' in str(e)
    else:
        raise AssertionError('Shifted portal accepted')
    print('Student union shifted-plan regression passed')


if __name__ == '__main__':
    main()
