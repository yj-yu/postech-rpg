import json
import unittest
from tools.mapillary_preflight import probe

class PreflightTests(unittest.TestCase):
    def test_missing(self):
        r = probe({}, lambda *args: self.fail('unexpected network request'), [129.323,36.015])
        self.assertIsNone(r['selected_secret'])
        self.assertEqual([c['status'] for c in r['checks']], ['missing','missing'])
    def test_fallback(self):
        def query(token, *coords):
            if token == 'first-test-token': raise RuntimeError('Mapillary HTTP 401')
            return []
        r = probe({'MAPILLARY_ACCESS_TOKEN':'first-test-token','MAPILLARY_TOKEN':'second-test-token'}, query, [129.323,36.015])
        self.assertEqual(r['selected_secret'], 'MAPILLARY_TOKEN')
        self.assertEqual([c['status'] for c in r['checks']], ['http_401','authorized'])
        self.assertNotIn('test-token', json.dumps(r))
    def test_redaction(self):
        def query(*args): raise RuntimeError('exception containing test-secret')
        r = probe({'MAPILLARY_TOKEN':'test-secret'}, query, [129.323,36.015])
        self.assertEqual(r['checks'][-1]['status'], 'request_failed')
        self.assertNotIn('test-secret', json.dumps(r))

if __name__ == '__main__': unittest.main()
