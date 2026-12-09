"""Review-only comparison of the published game DEM with a licensed local raster.

Requires rasterio and numpy. Never changes campus.json or infers floor heights.
Reference: https://www.data.go.kr/data/15059920/fileData.do (NGII DEM).
Alternative: https://registry.opendata.aws/copernicus-dem/ (DSM, not bare earth).
Example: python tools/compare_public_grade.py campus.json reference.img 639992759 \
  --source-url https://www.data.go.kr/data/15059920/fileData.do \
  --license 'Public data, unrestricted' --vertical-datum 'documented datum' --surface dtm --vertical-unit m
"""
import argparse
import json
import math
from pathlib import Path
from statistics import median

import numpy as np
import rasterio
from rasterio.warp import transform

# Explicit public campus targets already included in the Blender grade audit.
PUBLIC_IDS = {136242911, 136240952, 136187755, 136188889, 136182168,
              397201294, 136961863, 136179047, 942763731, 136189135,
              136961597, 136186601, 136961695, 137110020, 639992759}


# Vertical sample units are independent of the horizontal CRS units.
UNIT_FACTORS = {'m': 1.0, 'ft': 0.3048, 'us-ft': 1200 / 3937,
                'cm': 0.01, 'mm': 0.001}
UNIT_ALIASES = {'m': 'm', 'meter': 'm', 'meters': 'm', 'metre': 'm', 'metres': 'm',
                'ft': 'ft', 'foot': 'ft', 'feet': 'ft', 'international foot': 'ft',
                'us-ft': 'us-ft', 'us survey foot': 'us-ft', 'us survey feet': 'us-ft',
                'cm': 'cm', 'centimeter': 'cm', 'centimetre': 'cm',
                'mm': 'mm', 'millimeter': 'mm', 'millimetre': 'mm'}


def reference_encoding(raster, vertical_unit=None):
    """Require known band elevation units, never infer them from the CRS."""
    raw_unit = raster.units[0]
    metadata_unit = UNIT_ALIASES.get(raw_unit.strip().lower()) if raw_unit else None
    if vertical_unit is not None and vertical_unit not in UNIT_FACTORS:
        raise ValueError('Unsupported explicit vertical unit')
    if raw_unit and not metadata_unit:
        raise ValueError('Unsupported raster band elevation unit; verify source metadata')
    if metadata_unit and vertical_unit and metadata_unit != vertical_unit:
        raise ValueError('Explicit vertical unit conflicts with raster band metadata')
    unit = metadata_unit or vertical_unit
    if not unit:
        raise ValueError('Reference elevation unit missing; provide --vertical-unit from source documentation')
    scale, offset = float(raster.scales[0]), float(raster.offsets[0])
    if not math.isfinite(scale) or scale == 0 or not math.isfinite(offset):
        raise ValueError('Invalid reference band scale/offset')
    return unit, 'band_metadata' if metadata_unit else 'explicit_source_documentation', scale, offset


def compare(data, raster, building_id, *, source_url, license_text, datum, surface, vertical_unit=None):
    if building_id not in PUBLIC_IDS:
        raise ValueError('Expected a reviewed public campus building ID')
    if not source_url.startswith('https://') or not license_text.strip() or not datum.strip():
        raise ValueError('Reference source, license and vertical datum are required')
    if surface not in ('dtm', 'dsm'):
        raise ValueError('Specify whether the reference is a DTM or DSM')
    if not raster.crs:
        raise ValueError('Reference raster has no horizontal CRS')
    unit, unit_source, scale, band_offset = reference_encoding(raster, vertical_unit)
    factor = UNIT_FACTORS[unit]
    lon0, lat0 = data['origin']
    x0, z0, x1, z1 = data['bounds']
    n, v = data['hm']['n'], data['hm']['v']
    if n < 2 or len(v) != n*n or not all(map(math.isfinite, v)):
        raise ValueError('Invalid rendered DEM grid')
    ring = next(b['p'] for b in data['b'] if b.get('osm') == building_id)
    # Compare raw grid vertices, not independently rescaled game heights. The
    # inverse projection matches tools/build_campus.py's P(lon, lat).
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    dx, dz = (x1-x0)/(n-1), (z1-z0)/(n-1)
    lo_x, hi_x = min(p[0] for p in ring)-24, max(p[0] for p in ring)+24
    lo_z, hi_z = min(p[1] for p in ring)-24, max(p[1] for p in ring)+24
    pts = [(x0+i*dx, z0+j*dz, v[j*n+i]) for j in range(n) for i in range(n)
           if lo_x <= x0+i*dx <= hi_x and lo_z <= z0+j*dz <= hi_z]
    if not pts:
        raise ValueError('No game DEM vertices in review extent')
    xs, ys = transform('EPSG:4326', raster.crs,
                       [lon0+x/kx for x, _, _ in pts], [lat0-z/ky for _, z, _ in pts])
    # One statistic per distinct reference pixel to avoid pseudoreplication
    # when a coarse reference raster covers several game grid vertices.
    groups = {}
    missing = 0
    for (x, y), (_, _, game), sample in zip(zip(xs, ys), pts, raster.sample(zip(xs, ys), indexes=1, masked=True)):
        row, col = raster.index(x, y)
        if not (0 <= row < raster.height and 0 <= col < raster.width) or np.ma.is_masked(sample[0]):
            missing += 1
            continue
        h = float(sample[0])
        if not math.isfinite(h):
            missing += 1
            continue
        # Rasterio sample returns raw stored values, not scaled elevations.
        metres = (h * scale + band_offset) * factor
        if not math.isfinite(metres):
            raise ValueError('Non-finite elevation after reference band conversion')
        groups.setdefault((row, col), []).append(metres-game)
    offsets = [median(values) for values in groups.values()]
    # Vertical datums of the mixed-source Terrarium DEM and the supplied
    # reference may differ; remove a common offset for shape diagnostics only.
    offset = median(offsets) if offsets else None
    residual = [d-offset for d in offsets] if offsets else []
    return {'buildingOsm': building_id, 'sourceUrl': source_url, 'license': license_text,
            'referenceVerticalDatum': datum, 'referenceSurface': surface,
            'referenceCrs': str(raster.crs), 'referencePixelSizeInCrsUnits': list(raster.res),
            'referenceVerticalUnit': unit, 'referenceVerticalUnitSource': unit_source,
            'referenceMetresPerUnit': factor, 'referenceBandScale': scale,
            'referenceBandOffsetInVerticalUnits': band_offset,
            'gameGridSpacingM': [dx, dz], 'candidateVertices': len(pts),
            'missingVertices': missing, 'uniqueReferencePixels': len(groups),
            'medianRawReferenceMinusGameM': offset,
            'offsetRemovedRmseM': math.sqrt(sum(d*d for d in residual)/len(residual)) if residual else None,
            'offsetRemovedRangeM': [min(residual), max(residual)] if residual else None,
            'decision': 'review-only; insufficient reference pixels' if len(groups)<4 else
                        'review-only; DSM includes structures/vegetation' if surface=='dsm' else
                        'review-only; confirm datum, coverage and field evidence before adjustment'}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('map', type=Path)
    p.add_argument('raster', type=Path)
    p.add_argument('building_id', type=int)
    p.add_argument('--source-url', required=True)
    p.add_argument('--license', required=True)
    p.add_argument('--vertical-datum', required=True)
    p.add_argument('--surface', choices=('dtm', 'dsm'), required=True)
    p.add_argument('--vertical-unit', choices=tuple(UNIT_FACTORS),
                   help='Required when the elevation band lacks unit metadata; use documented source units')
    a = p.parse_args()
    with rasterio.open(a.raster) as raster:
        report = compare(json.loads(a.map.read_text()), raster, a.building_id,
                         source_url=a.source_url, license_text=a.license,
                         datum=a.vertical_datum, surface=a.surface, vertical_unit=a.vertical_unit)
    print(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False))


if __name__ == '__main__':
    main()
