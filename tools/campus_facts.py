"""Official facility facts, separate from photo-derived facade observations."""
import re

LIBRARY_SOURCE = "https://libguides.postech.ac.kr/tour"
DORM_SOURCE = "https://postech.ac.kr/kor/college-life/dormitory.do"
C5_SOURCE = "https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4680&mode=view"


def normalize(name):
    return re.sub(r"[^0-9a-z가-힣]", "", str(name or "").lower())


def fallback_floors(name, english, tags, default, osm_id=None):
    """Only called when OSM does not supply a height or level count."""
    names = {normalize(name), normalize(english)}
    # Public Pages map identifies C5 as OSM way 397201294. Require both identity
    # and an exact name; the documented basement is not an exterior floor.
    if str(osm_id) == "397201294" and names & {"c5", "융합연구동c5", "c5융합연구동"}:
        return 7, {"floor_source": "official", "floor_source_url": C5_SOURCE}
    if names & {"박태준학술정보관", "태준박학술정보관", "taejoonparkdigitallibrary"}:
        return 6, {"floor_source": "official", "floor_source_url": LIBRARY_SOURCE}
    # The official 3–5 floor range is not a floor count for an individual block.
    if tags.get("building") == "dormitory" and any(re.fullmatch(
        r"(?:포스텍|포항공과대학교)?(?:남학생|여학생|남|여)?(?:생활관|기숙사)\d+동|(?:남학생|여학생|남|여)?\d+동(?:생활관|기숙사)", n
    ) for n in names):
        return 4, {"floor_source": "estimated_official_range", "floor_range": [3, 5], "floor_source_url": DORM_SOURCE}
    return default, {}
