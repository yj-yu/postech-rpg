import unittest
from tools.campus_facts import fallback_floors, documented_dorm, DORM_SOURCE


class DormWayFactsTests(unittest.TestCase):
    def test_fifth_floor_named_in_official_table(self):
        for way, name, english in [(136187759, '남자 기숙사 19', 'Male Dormitory 19'), (136242805, '여자 기숙사 3', 'Female Dormitory 3')]:
            self.assertEqual(fallback_floors(name, english, {}, 6, way), (5, {'floor_source': 'official', 'floor_source_url': DORM_SOURCE}))

    def test_other_named_dorms_use_estimated_range(self):
        self.assertEqual(fallback_floors('남자 기숙사 1', 'Male Dormitory 1', {}, 6, 136242985), (4, {'floor_source': 'estimated_official_range', 'floor_range': [3, 5], 'floor_source_url': DORM_SOURCE}))
        self.assertEqual(documented_dorm('', 'Female Dormitory 2', '136242803')[0], 4)

    def test_requires_matching_id_and_noncontradictory_names(self):
        for name, english, way in [('남자 기숙사 19', '', None), ('남자 기숙사 19', '', 1), ('남자 기숙사 19', 'Female Dormitory 3', 136187759), ('남자 기숙사 19 별관', '', 136187759), ('', '', 136187759), ('기숙사 16 DICE', '', 136187867), ('기숙사 20동 (LG 상남관)', '', 136240952), ('남자 기숙사 14', '', 136187755), ('남자 기숙사 18', '', 136242421), ('기숙사 21동', '', 136242911)]:
            self.assertIsNone(documented_dorm(name, english, way))


if __name__ == '__main__': unittest.main()
