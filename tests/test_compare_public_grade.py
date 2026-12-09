import unittest
import numpy as np
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from tools.compare_public_grade import compare

META = dict(source_url='https://example.org/synthetic', license_text='synthetic fixture', datum='fixture', surface='dtm', vertical_unit='m')
ID = 639992759

class GradeReferenceTests(unittest.TestCase):
    def test_offset_and_pixel_deduplication(self):
        # 5x5 game vertices collapse into four coarse reference pixels.
        d = dict(origin=[0, 0], bounds=[-20,-20,20,20], hm=dict(n=5,v=[10]*25),
                 b=[dict(osm=ID,p=[[-20,-20],[20,-20],[20,20],[-20,20]])])
        with MemoryFile() as mem, mem.open(driver='GTiff',width=2,height=2,count=1,dtype='float32',crs='EPSG:4326',
                transform=from_origin(-.0003,.0003,.0003,.0003),nodata=-9999) as ds:
            ds.write(np.array([[15,15],[15,15]],dtype='float32'),1)
            r=compare(d,ds,ID,**META)
            self.assertEqual(r['candidateVertices'],25)
            self.assertEqual(r['uniqueReferencePixels'],4)
            self.assertEqual(r['medianRawReferenceMinusGameM'],5)
            self.assertEqual(r['offsetRemovedRmseM'],0)
            ds.write(np.array([[15,-9999],[15,19]],dtype='float32'),1)
            r=compare(d,ds,ID,**META)
            self.assertEqual(r['uniqueReferencePixels'],3)
            self.assertGreater(r['missingVertices'],0)
            self.assertGreater(r['offsetRemovedRmseM'],0)
            self.assertIn('insufficient',r['decision'])
            with self.assertRaises(ValueError): compare(d,ds,1,**META)
            with self.assertRaises(ValueError): compare(d,ds,ID,**dict(META,datum=''))

    def test_encoded_feet_and_unit_conflicts(self):
        d = dict(origin=[0, 0], bounds=[-20,-20,20,20], hm=dict(n=5,v=[10]*25),
                 b=[dict(osm=ID,p=[[-20,-20],[20,-20],[20,20],[-20,20]])])
        with MemoryFile() as mem, mem.open(driver='GTiff',width=2,height=2,count=1,dtype='int16',crs='EPSG:4326',
                transform=from_origin(-.0003,.0003,.0003,.0003),nodata=-9999) as ds:
            ds.write(np.array([[100,100],[100,100]],dtype='int16'),1)
            ds.scales = (.5,)
            ds.offsets = (100,)
            ds.set_band_unit(1, 'ft')
            r = compare(d,ds,ID,**dict(META,vertical_unit=None))
            self.assertAlmostEqual(r['medianRawReferenceMinusGameM'], 35.72)
            self.assertEqual(r['referenceVerticalUnitSource'], 'band_metadata')
            self.assertEqual(r['referenceBandScale'], .5)
            self.assertEqual(r['referenceBandOffsetInVerticalUnits'], 100)
            self.assertEqual(r['offsetRemovedRmseM'], 0)
            with self.assertRaisesRegex(ValueError, 'conflicts'):
                compare(d,ds,ID,**META)
            ds.write(np.array([[100,-9999],[100,100]],dtype='int16'),1)
            r = compare(d,ds,ID,**dict(META,vertical_unit='ft'))
            self.assertEqual(r['uniqueReferencePixels'], 3)
            self.assertGreater(r['missingVertices'], 0)
            self.assertAlmostEqual(r['medianRawReferenceMinusGameM'], 35.72)

    def test_missing_unit_requires_documented_choice(self):
        d = dict(origin=[0, 0], bounds=[-20,-20,20,20], hm=dict(n=5,v=[10]*25),
                 b=[dict(osm=ID,p=[[-20,-20],[20,-20],[20,20],[-20,20]])])
        with MemoryFile() as mem, mem.open(driver='GTiff',width=2,height=2,count=1,dtype='float32',crs='EPSG:4326',
                transform=from_origin(-.0003,.0003,.0003,.0003)) as ds:
            ds.write(np.full((2,2), 15, dtype='float32'),1)
            with self.assertRaisesRegex(ValueError, 'unit missing'):
                compare(d,ds,ID,**dict(META,vertical_unit=None))
            r = compare(d,ds,ID,**META)
            self.assertEqual(r['referenceVerticalUnitSource'], 'explicit_source_documentation')
            self.assertEqual(r['medianRawReferenceMinusGameM'], 5)


if __name__ == '__main__': unittest.main()
