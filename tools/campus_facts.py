"""Official facility facts, separate from photo-derived facade observations."""
import re

LIBRARY_SOURCE = "https://libguides.postech.ac.kr/tour"
DORM_SOURCE = "https://postech.ac.kr/kor/college-life/dormitory.do"
C5_SOURCE = "https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4680&mode=view"
RC_SOURCE = "https://freshman.postech.ac.kr/freshman/rc-program/about_rc.do"
MUEUNJAE_SOURCE = "https://tjpark.postech.ac.kr/news/press-items/669.html"


def normalize(name):
    return re.sub(r"[^0-9a-z가-힣]", "", str(name or "").lower())


# Names and IDs from the generated public Pages map, restricted to ordinary
# dorms explicitly listed in the university's current housing table.
_DORM_WAYS = {
    136242985: ("남자", 1), 136242966: ("남자", 2),
    136242986: ("남자", 3), 136242984: ("남자", 4),
    136243002: ("남자", 5), 136243004: ("남자", 6),
    136243003: ("남자", 7), 136243005: ("남자", 8),
    136187758: ("남자", 9), 136187757: ("남자", 10),
    136187756: ("남자", 11), 136188129: ("남자", 12),
    136187868: ("남자", 13), 136187761: ("남자", 15),
    136188127: ("남자", 17), 136187759: ("남자", 19),
    136242801: ("여자", 1), 136242803: ("여자", 2),
    136242805: ("여자", 3),
}
_DORM_WAYS = {str(k): v for k, v in _DORM_WAYS.items()}


def documented_dorm(name, english, osm_id):
    entry = _DORM_WAYS.get(str(osm_id))
    if entry is None:
        return None
    sex, number = entry
    en = "male" if sex == "남자" else "female"
    names = {normalize(name), normalize(english)} - {""}
    aliases = {f"{sex}기숙사{number}", f"{sex}기숙사{number}동", f"{en}dormitory{number}"}
    # Reject contradictory nonempty labels, not just a coincidental match.
    if not names or not names <= aliases:
        return None
    # The official table mentions floor 5 in these two specific buildings;
    # the stated general maximum is also five. All other counts are estimates.
    if entry in {("남자", 19), ("여자", 3)}:
        return 5, {"floor_source": "official", "floor_source_url": DORM_SOURCE}
    return 4, {"floor_source": "estimated_official_range", "floor_range": [3, 5], "floor_source_url": DORM_SOURCE}


def fallback_floors(name, english, tags, default, osm_id=None):
    """Only called when OSM does not supply a height or level count."""
    names = {normalize(name), normalize(english)}
    # Public Pages map identifies C5 as OSM way 397201294. Require both identity
    # and an exact name; the documented basement is not an exterior floor.
    if str(osm_id) == "397201294" and names & {"c5", "융합연구동c5", "c5융합연구동"}:
        return 7, {"floor_source": "official", "floor_source_url": C5_SOURCE}
    if names & {"박태준학술정보관", "태준박학술정보관", "taejoonparkdigitallibrary"}:
        return 6, {"floor_source": "official", "floor_source_url": LIBRARY_SOURCE}
    # A university-hosted press article describes the memorial hall as five stories.
    if names & {"무은재기념관", "mueunjaememorialhall"}:
        return 5, {"floor_source": "published_report", "floor_source_url": MUEUNJAE_SOURCE}
    # RC is a documented exception to the ordinary dormitory floor range.
    if tags.get("building") == "dormitory" and names & {
        "rc", "residentialcollege", "rcresidentialcollege", "기숙대학", "기숙대학rc",
        "생활관21동", "21동생활관", "기숙사21동", "21동기숙사", "rc동", "생활관21동rc",
    }:
        return 13, {"floor_source": "official", "floor_source_url": RC_SOURCE}
    # 2026 housing guide p11 identifies Building 14 as the four-floor community centre.
    guide = "https://www.postech.ac.kr/_res/postech/kor/etc/dormitory%20guide_20260224.pdf"
    special = {
        "136187755": ({"남자기숙사14", "maledormitory14"}, 4, "official"),
        "136187867": ({"기숙사16dice", "dormitory16dice"}, 4, "estimated_official_range"),
        "136242421": ({"남자기숙사18", "maledormitory18"}, 4, "estimated_official_range"),
        "136240952": ({"기숙사20동lg상남관", "dormitory20lgsangnamdormitory"}, 4, "estimated_official_range"),
    }
    entry = special.get(str(osm_id))
    if entry and tags.get("building") == "dormitory" and (names - {""}) and (names - {""}) <= entry[0]:
        _, floors, source = entry
        provenance = {"floor_source": source, "floor_source_url": guide if source == "official" else DORM_SOURCE}
        if source == "estimated_official_range":
            provenance["floor_range"] = [3, 5]
        return floors, provenance
    documented = documented_dorm(name, english, osm_id)
    if documented is not None:
        return documented
    # The official 3–5 floor range is not a floor count for an individual block.
    if tags.get("building") == "dormitory" and any(re.fullmatch(
        r"(?:포스텍|포항공과대학교)?(?:남학생|여학생|남|여)?(?:생활관|기숙사)\d+동|(?:남학생|여학생|남|여)?\d+동(?:생활관|기숙사)", n
    ) for n in names):
        return 4, {"floor_source": "estimated_official_range", "floor_range": [3, 5], "floor_source_url": DORM_SOURCE}
    return default, {}
