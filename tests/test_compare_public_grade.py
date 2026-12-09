import unittest
import numpy as np
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from tools.compare_public_grade import compare

META = dict(source_url='https://example.org/synthetic', license_text='synthetic fixture', datum='fixture', surface='dtm')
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

if __name__ == '__main__': unittest.main()
