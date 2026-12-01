import unittest
from io import BytesIO
from urllib.parse import urlparse, parse_qs
from unittest.mock import patch
from tools import mapillary_evidence as m
class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.origin=[129.323,36.015]
    def test_roundtrip(self):
        x,z=m.xy(129.324,36.016,self.origin)
        lon,lat=m.gps(x,z,self.origin)
        self.assertAlmostEqual(lon,129.324);self.assertAlmostEqual(lat,36.016)
    def test_prototype_rejected(self):
        with self.assertRaises(ValueError): m.validate({"prototype":True,"origin":None})
    def test_query_uses_configured_radius(self):
        with patch.object(m, 'urlopen', return_value=BytesIO(b'{\"data\":[]}')) as opened:
            self.assertEqual(m.query('fake', *self.origin, 250), [])
            req=opened.call_args.args[0]
            bbox=list(map(float, parse_qs(urlparse(req.full_url).query)['bbox'][0].split(',')))
            width=(bbox[2]-bbox[0])*111320*__import__('math').cos(__import__('math').radians(self.origin[1]))
            self.assertAlmostEqual(width,500,delta=1)
    def test_roads(self):
        d={"r":[{"t":"footway","p":[[0,0],[70,0]]},{"t":"service","tu":True,"p":[[0,100],[70,100]]}]}
        self.assertEqual(m.sample_roads(d,[[0,0]]),[(0,0),(35,0),(70,0)])
    def test_candidate(self):
        row={"id":"123","geometry":{"coordinates":list(m.gps(10,0,self.origin))},"compass_angle":90}
        self.assertAlmostEqual(m.street_candidate(row,(0,0),self.origin)["distance_m"],10)
        self.assertIsNone(m.street_candidate(row,(100,0),self.origin,radius=50))
        self.assertIsNotNone(m.street_candidate(row,(100,0),self.origin,radius=150))
    def test_rank(self):
        row={"id":"123","geometry":{"coordinates":self.origin},"compass_angle":90}
        b={"c":[20,0],"p":[[15,-5],[25,-5],[25,5],[15,5]]}
        self.assertEqual(m.rank(row,b,self.origin)["heading_error_deg"],0)
        row["compass_angle"]=270
        self.assertIsNone(m.rank(row,b,self.origin))
if __name__=="__main__": unittest.main()
