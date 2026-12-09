import unittest
from tools.campus_facts import fallback_floors, C5_SOURCE, RC_SOURCE, MUEUNJAE_SOURCE, GYM_SOURCE, POSPLEX_SOURCE

class CampusFactsTests(unittest.TestCase):
    def test_library(self):
        self.assertEqual(fallback_floors('박태준 학술정보관', '', {}, 4)[0], 6)
        self.assertEqual(fallback_floors('', 'Tae-Joon Park Digital Library', {}, 4)[1]['floor_source'], 'official')
    def test_dorm_range_is_not_exact(self):
        floors, provenance = fallback_floors('생활관 14동', '', {'building':'dormitory'}, 6)
        self.assertEqual(floors, 4)
        self.assertEqual(provenance['floor_range'], [3,5])
        self.assertEqual(provenance['floor_source'], 'estimated_official_range')
    def test_gym_official_floors_require_identity(self):
        tags = {'building': 'gymnasium'}
        expected = (3, {'floor_source': 'official', 'floor_source_url': GYM_SOURCE})
        self.assertEqual(fallback_floors('대학체육관', 'Gymnasium', tags, 4, 136961863), expected)
        self.assertEqual(fallback_floors('체육관', '', tags, 4, '136961863'), expected)
        for name, english, kind, way in [('체육관', '', tags, 1),
                ('체육관', 'Annex', tags, 136961863), ('체육관', '', {}, 136961863),
                ('별관', '', tags, 136961863)]:
            self.assertEqual(fallback_floors(name, english, kind, 4, way), (4, {}))
    def test_posplex_official_floors_require_identity(self):
        expected = (3, {'floor_source': 'official', 'floor_source_url': POSPLEX_SOURCE})
        self.assertEqual(fallback_floors('POSPLEX', '', {}, 4, 136179047), expected)
        self.assertEqual(fallback_floors('포스플렉스', 'POSPLEX', {}, 4, 136179047), expected)
        self.assertEqual(fallback_floors('POSPLEX', 'Annex', {}, 4, 136179047), (4, {}))
        self.assertEqual(fallback_floors('POSPLEX', '', {}, 4, 1), (4, {}))
    def test_c5_above_ground_floors_only(self):
        self.assertEqual(fallback_floors('C5', 'C5', {}, 4, '397201294'), (7, {'floor_source': 'official', 'floor_source_url': C5_SOURCE}))
        self.assertEqual(fallback_floors('융합연구동 C5', '', {}, 4, 397201294)[0], 7)
    def test_official_register_exact_way_and_name(self):
        for name, en, way in [('제1공학관', 'Science Building 1', 136189135), ('인공지능연구원', 'POSTECH Institute of Artificial Intelligence', 136961597)]:
            floors, provenance = fallback_floors(name, en, {}, 3, way)
            self.assertEqual(floors, 4)
            self.assertEqual(provenance['floor_source'], 'official')
            self.assertTrue(provenance['floor_source_url'].endswith('#page=177'))
            self.assertEqual(fallback_floors(name, en, {}, 3, 1), (3, {}))
            self.assertEqual(fallback_floors(name, 'Annex', {}, 3, way), (3, {}))
    def test_nint_fab1_identity(self):
        expected = (6, {'floor_source': 'official', 'floor_source_url': 'https://nano.or.kr/new2025/page/intro/sub0102.php'})
        self.assertEqual(fallback_floors('나노융합기술원', '', {}, 4, 639992759), expected)
        self.assertEqual(fallback_floors('나노융합기술원', 'National Institute for Nanomaterials Technology', {}, 4, 639992759), expected)
        for name, en, way in [('나노융합기술원', '', 1), ('첨단기술사업화센터', '', 639992759), ('나노융합기술원', 'FAB II', 639992759), ('나노융합기술원 별관', '', 639992759)]:
            self.assertEqual(fallback_floors(name, en, {}, 4, way), (4, {}))
    def test_reported_floors_need_way_and_name(self):
        self.assertEqual(fallback_floors('포스텍 철강대학원', 'Graduate Institute of Ferrous Technology', {}, 4, 137110020)[0], 5)
        self.assertEqual(fallback_floors('바이오오픈이노베이션센터', '', {}, 9, '136186601'), (4, {'floor_source': 'published_report', 'floor_source_url': 'https://www.yna.co.kr/view/AKR20201126051700053'}))
        self.assertEqual(fallback_floors('unrelated building', '', {}, 9, '136186601'), (9, {}))
        self.assertEqual(fallback_floors('화학관', '', {}, 4, 631011000), (4, {'floor_source': 'community_wiki', 'floor_source_url': fallback_floors('화학관', '', {}, 4, 631011000)[1]['floor_source_url']}))
        self.assertEqual(fallback_floors('생명과학관', '', {}, 4, 1), (4, {}))
        self.assertEqual(fallback_floors('다른 건물', '', {}, 4, 631011001), (4, {}))
    def test_c5_requires_matching_way_and_name(self):
        for name, way in [('C5', None), ('C5', 1), ('C5 별관', 397201294), ('다른 건물', 397201294)]:
            self.assertEqual(fallback_floors(name, '', {}, 4, way), (4, {}))
    def test_memorial_hall_report(self):
        expected = (5, {'floor_source': 'published_report', 'floor_source_url': MUEUNJAE_SOURCE})
        self.assertEqual(fallback_floors('무은재 기념관', '', {}, 4), expected)
        self.assertEqual(fallback_floors('', 'Mueunjae Memorial Hall', {}, 4), expected)
        self.assertEqual(fallback_floors('무은재기념관 별관', '', {}, 4), (4, {}))
    def test_rc_exception_precedes_dorm_range(self):
        expected = (13, {'floor_source': 'official', 'floor_source_url': RC_SOURCE})
        for name in ('RC(Residential College)', '기숙대학', '생활관 21동', '21동 기숙사'):
            self.assertEqual(fallback_floors(name, '', {'building':'dormitory'}, 4), expected)
        self.assertEqual(fallback_floors('생활관 20동', '', {'building':'dormitory'}, 4)[0], 4)
    def test_rc_does_not_match_other_buildings(self):
        for name,tags in [('RC',{}), ('RC 별관',{'building':'dormitory'}), ('생활관 21동',{'building':'apartments'})]:
            self.assertEqual(fallback_floors(name, '', tags, 4), (4, {}))
    def test_no_generic_or_unrelated_match(self):
        for name,tags in [('도서관',{}),('생활관 14동',{'building':'apartments'}),('박태준학술정보관 별관',{}),('POSCO',{})]:
            self.assertEqual(fallback_floors(name, '', tags, 3), (3,{}))

if __name__ == '__main__': unittest.main()
