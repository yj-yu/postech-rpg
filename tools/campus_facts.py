"""Official facility facts, separate from photo-derived facade observations."""
import re

LIBRARY_SOURCE = "https://libguides.postech.ac.kr/tour"
DORM_SOURCE = "https://postech.ac.kr/kor/college-life/dormitory.do"
C5_SOURCE = "https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4680&mode=view"
RC_SOURCE = "https://freshman.postech.ac.kr/freshman/rc-program/about_rc.do"
GYM_SOURCE = "https://postech.ac.kr/kor/college-life/gym.do"
POSPLEX_SOURCE = "https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4371&mode=view"
MUEUNJAE_SOURCE = "https://tjpark.postech.ac.kr/news/press-items/669.html"
NINT_SOURCE = "https://nano.or.kr/new2025/page/intro/sub0102.php"
TIMES = "https://times.postech.ac.kr/news/articleView.html?idxno="
NAMU_CAMPUS = "https://namu.wiki/w/%ED%8F%AC%ED%95%AD%EA%B3%B5%EA%B3%BC%EB%8C%80%ED%95%99%EA%B5%90/%EC%BA%A0%ED%8D%BC%EC%8A%A4"

# Above-ground floor counts from university newspaper construction reports
# (and one community wiki line), keyed by OSM way and its current name so a
# re-tagged or renamed way falls back to the default instead of inheriting.
BUILDING_REGISTER_2025 = "https://postech.ac.kr/kor/newscenter/notice.do?articleNo=15699&attachNo=8823&mode=download#page=177"
_REPORTED = {
    # FAB I only: mapped way 639992759; official six above-ground floors.
    "639992759": ({"나노융합기술원", "나노융합기술원본원", "nationalinstitutefornanomaterialstechnology", "nationalinstituteofnanomaterialstechnology", "nanoconvergencetechnologyinstitute", "nint"}, 6, "official", NINT_SOURCE),
    "136189135": ({"제1공학관", "sciencebuilding1", "sciencebuildingi"}, 4, "official", BUILDING_REGISTER_2025),
    "136961597": ({"인공지능연구원", "postechinstituteofartificialintelligence"}, 4, "official", BUILDING_REGISTER_2025),
    "137110020": ({"포스텍철강대학원", "graduateinstituteofferroustechnology"}, 5, "published_report", TIMES + "4395"),
    "353251166": ({"포항금속소재산업진흥원", "pomia"}, 3, "published_report", TIMES + "4602"),
    # 2019 groundbreaking report said 3 floors; 2020 completion report confirms 4.
    "136186601": ({"바이오오픈이노베이션센터", "bioopeninnovationcenter"}, 4, "published_report", "https://www.yna.co.kr/view/AKR20201126051700053"),
    "137109713": ({"한국로봇융합연구원", "koreainstituteofrobotandconvergence"}, 4, "published_report", TIMES + "3524"),
    "135973462": ({"포스코국제관", "poscointernationalcenter"}, 5, "published_report", TIMES + "1647"),
    "631011000": ({"화학관"}, 4, "community_wiki", NAMU_CAMPUS),
    "631011001": ({"생명과학관"}, 3, "community_wiki", NAMU_CAMPUS),
}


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
# The public 2025 building register lists above-ground storeys; basement
# and estimated metre heights are separate. No contact information retained.
HOUSING_REGISTER = BUILDING_REGISTER_2025.split("#")[0]
_GRADUATE_WAYS = {"136243064": 1, "136243065": 2, "136243081": 3, "136243098": 4}


def documented_graduate(name, english, osm_id):
    number = _GRADUATE_WAYS.get(str(osm_id))
    if number is None:
        return None
    names = {normalize(name), normalize(english)} - {""}
    # Same identity gate as facade-models.js, not a generic apartment rule.
    aliases = {f"{prefix}{number}{suffix}"
               for prefix in ("대학원생아파트", "대학원아파트")
               for suffix in ("", "동")}
    aliases.update(f"{prefix}{number}" for prefix in (
        "graduatestudentsapartment", "graduatestudentapartment", "graduateapartment"))
    if not names or not names <= aliases:
        return None
    return 15, {"floor_source": "official", "floor_source_url": HOUSING_REGISTER + "#page=175"}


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
    # 2025 building register pp. 174–175: ordinary dorms 1–8 have three
    # above-ground floors, most other blocks four, and 19 / women's 3 five.
    floors = 3 if sex == "남자" and number <= 8 else 5 if entry in {("남자", 19), ("여자", 3)} else 4
    page = 174 if sex == "남자" and number <= 9 else 175
    return floors, {"floor_source": "official", "floor_source_url": HOUSING_REGISTER + f"#page={page}"}


def fallback_floors(name, english, tags, default, osm_id=None):
    """Only called when OSM does not supply a height or level count."""
    names = {normalize(name), normalize(english)}
    graduate = documented_graduate(name, english, osm_id)
    if graduate is not None:
        return graduate
    # Official 2011 opening release specifies three above-ground floors; basement excluded.
    if str(osm_id) == "136179047" and (names - {""}) and (names - {""}) <= {"posplex", "포스플렉스"}:
        return 3, {"floor_source": "official", "floor_source_url": POSPLEX_SOURCE}
    # Official gym page documents three above-ground storeys. Require the
    # mapped gym way and compatible names; this is only a missing-OSM fallback.
    if (str(osm_id) == "136961863" and tags.get("building") == "gymnasium"
            and (names - {""}) and (names - {""}) <= {
                "대학체육관", "체육관", "포스텍체육관", "gymnasium", "postechgymnasium",
                "universitygymnasium", "postechgym", "gym"}):
        return 3, {"floor_source": "official", "floor_source_url": GYM_SOURCE}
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
    # The 2025 building register p.175 also documents these four special
    # residence blocks; retain exact OSM way/name/type identity checks.
    special = {
        "136187755": {"남자기숙사14", "maledormitory14"},
        "136187867": {"기숙사16dice", "dormitory16dice"},
        "136242421": {"남자기숙사18", "maledormitory18"},
        "136240952": {"기숙사20동lg상남관", "dormitory20lgsangnamdormitory"},
    }
    entry = special.get(str(osm_id))
    if entry and tags.get("building") == "dormitory" and (names - {""}) and (names - {""}) <= entry:
        return 4, {"floor_source": "official", "floor_source_url": HOUSING_REGISTER + "#page=175"}
    reported = _REPORTED.get(str(osm_id))
    if reported and (names - {""}) and (names - {""}) <= reported[0]:
        _, floors, source, url = reported
        return floors, {"floor_source": source, "floor_source_url": url}
    documented = documented_dorm(name, english, osm_id)
    if documented is not None:
        return documented
    # The official 3–5 floor range is not a floor count for an individual block.
    if tags.get("building") == "dormitory" and any(re.fullmatch(
        r"(?:포스텍|포항공과대학교)?(?:남학생|여학생|남|여)?(?:생활관|기숙사)\d+동|(?:남학생|여학생|남|여)?\d+동(?:생활관|기숙사)", n
    ) for n in names):
        return 4, {"floor_source": "estimated_official_range", "floor_range": [3, 5], "floor_source_url": DORM_SOURCE}
    return default, {}
