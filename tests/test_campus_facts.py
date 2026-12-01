import unittest
from tools.campus_facts import fallback_floors

class CampusFactsTests(unittest.TestCase):
    def test_library(self):
        self.assertEqual(fallback_floors('박태준 학술정보관', '', {}, 4)[0], 6)
        self.assertEqual(fallback_floors('', 'Tae-Joon Park Digital Library', {}, 4)[1]['floor_source'], 'official')
    def test_dorm_range_is_not_exact(self):
        floors, provenance = fallback_floors('생활관 14동', '', {'building':'dormitory'}, 6)
        self.assertEqual(floors, 4)
        self.assertEqual(provenance['floor_range'], [3,5])
        self.assertEqual(provenance['floor_source'], 'estimated_official_range')
    def test_no_generic_or_unrelated_match(self):
        for name,tags in [('도서관',{}),('생활관 14동',{'building':'apartments'}),('박태준학술정보관 별관',{}),('POSCO',{})]:
            self.assertEqual(fallback_floors(name, '', tags, 3), (3,{}))

if __name__ == '__main__': unittest.main()
