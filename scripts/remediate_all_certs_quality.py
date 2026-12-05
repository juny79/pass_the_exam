# -*- coding: utf-8 -*-
"""
PassForge Content Quality Remediation Pipeline (v2.3.0)
- Fixes fragmented/particle-polluted `related_terms` across all 800 topics (IS, IND_SAFETY, CPPG)
- Replaces boilerplate `youtube_tips.lecture_summary` with topic-specific structured exam coaching notes
- Synchronizes `data/processed_exam_data.json`, `data/seed_data.json`, `data/ind_safety_cert.json`,
  and `frontend/src/data/exam_data.json`
"""

import json
import os
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Genuine Sino-Korean / technical nouns ending in syllables that look like particles
SINO_NOUN_WHITELIST = {
    "정의", "주의", "동의", "심의", "회의", "협의", "고의", "모의", "선의", "항의",
    "제의", "발의", "결의", "합의", "논의", "건의", "질의", "이의", "편의", "명의",
    "의의", "강의", "실의", "창의", "경의", "예의", "성의", "본의", "진의",
    "범위", "행위", "지위", "단위", "부위", "수위", "경위", "진위", "허위", "방위",
    "전위", "변위", "품위", "권위", "우위", "하위", "상위", "중위", "고위", "열위",
    "효과", "결과", "부과", "초과", "경과", "통과", "병과", "인과", "학과", "분과",
    "전과", "과부하", "과전류", "과전압", "과속", "과열", "과충전", "과산화물",
    "강화", "약화", "변화", "산소화", "암호화", "복호화", "가상화", "자동화", "최적화",
    "초기화", "활성화", "비활성화", "무결성", "가용성", "기밀성", "식별성", "연결성",
    "접근성", "안전성", "위험성", "취약성", "독립성", "투명성", "책임성", "정확성",
    "최신성", "완전성", "다양성", "근접성", "익명성", "효율성", "유효성", "정합성",
    "보안로", "전송로", "회로", "경로", "통로", "진로", "과로", "근로", "폭로",
    "유도", "속도", "온도", "습도", "농도", "강도", "빈도", "심도", "각도", "고도",
    "조도", "채도", "명도", "밀도", "점도", "경도", "연도", "한도", "제도", "용도",
    "시도", "의도", "태도", "정도", "별도", "과도", "중도",
    "정보", "경보", "통보", "확보", "보호", "보조", "보수", "보관", "보존", "보완",
    "차이", "전이", "변이", "추이", "높이", "깊이", "넓이", "길이", "풀이", "먹이",
}

# Generic meta-words / stopwords that carry zero standalone exam value
STOPWORDS = {
    "및", "등", "위한", "따른", "관한", "대한", "통한", "의한", "인한", "경우",
    "형태", "기준", "절차", "방법", "원리", "개념", "이해", "구조", "분석", "체계",
    "유형", "특징", "비교", "설정", "운영", "구성", "역할", "직무", "요건", "대상",
    "종류", "차이", "판단", "산출", "공식", "적용", "수립", "구축", "방안", "대책",
    "조치", "상세", "핵심", "기본", "일반", "주요", "기타", "관련", "해당", "의미",
    "성질", "기능", "목적", "시공", "설치", "현상", "조건", "비율", "시간", "기간",
    "수준", "방법론", "프로세스", "가이드", "제도", "법적", "근거", "특수", "계산",
    "메커니즘", "정의", "개요", "사항", "내용", "요소", "단계", "과정", "방식",
    "모델", "기법", "도구", "기술", "장비", "시설", "장치", "시스템", "서비스",
    "업무", "처리", "관리", "보호", "보안", "안전", "예방", "대응", "점검", "평가",
    "확인", "제한", "금지", "의무", "원칙", "규정", "법률", "법령", "수칙", "지침",
    "사용", "이용", "활용", "제공", "수집", "보관", "저장", "파기", "삭제", "변경",
    "부여", "말소", "승인", "통지", "신고", "고지", "공개", "작성", "실시", "수행",
    "발생", "방지", "차단", "탐지", "우회", "공격", "방어", "취약점", "위험", "재해",
    "사고", "오류", "문제", "해결", "개선", "유지", "확보", "보장", "강화", "완화",
    "구분", "분류", "선정", "지정", "선임", "배치", "적용범위", "판단기준", "선택기준",
    "장단점", "서술", "쓰기", "계산문제", "단답형", "서술형", "실기", "필기",
    "높음", "낮음", "이상", "이하", "미만", "초과", "이내", "최소", "최대", "전면",
    "별도", "즉시", "지체", "없이", "매우", "가장", "모든", "특정", "다른", "각각",
    "여부", "관계", "영향", "배경", "동향", "사례", "판례", "쟁점", "특례", "예외",
    "밖의", "자의", "받은", "제공받은", "높은", "낮은", "작은", "많은", "적은", "초기화되지", "않은",
    "변환", "사용자", "기계", "자격", "폴트", "부분", "부분과", "전체", "내부", "외부", "입력값", "출력값",
    "번호", "항목", "부분", "영역", "구간", "계층", "레벨", "모드", "상태", "위치",
    "경로", "주소", "크기", "개수", "횟수", "주기", "연간", "분기", "매월", "일일",
    "vs", "or", "and", "the", "of", "in", "to", "for", "with", "by", "on", "at",
    "from", "as", "is", "are", "type", "mode", "rate", "point", "system", "data",
    "file", "user", "code", "key", "log", "set", "get", "new", "old", "all", "etc",
}

# Multi-word or special-character technical patterns to preserve intact
INTACT_PATTERNS = [
    r"/(?:etc|var|proc|usr|bin|sbin|tmp|dev|home|root)(?:/[a-zA-Z0-9_.*-]+)+",
    r"\b(?:sshd_config|vsftpd\.conf|login\.defs|rsyslog\.conf|pam_wheel\.so|pam_faillock|pam_tally2|sysctl\.conf|tw\.pol|rc\.local|secpol\.msc)\b",
    r"(?:산안법|개인정보보호법|정보통신망법|신용정보법|위치정보법|전자상거래법|통신비밀보호법)\s*제\d+조(?:의\d+)?",
    r"\bEvent\s*ID\s*\d+\b",
    r"\bLogon\s*Type\s*\d+\b",
    r"\b(?:SQL\s+Injection|Stack\s+Buffer\s+Overflow|Buffer\s+Overflow|Heap\s+Overflow|Use-After-Free|Format\s+String\s+Bug|Race\s+Condition|Return-to-libc|Stack\s+Canary|Sticky\s+Bit|Active\s+Directory|Brute\s+Force|SYN\s+Flooding|SYN\s+Cookie|ARP\s+Spoofing|DNS\s+Spoofing|IP\s+Spoofing|ICMP\s+Redirect|Session\s+Hijacking|Directory\s+Traversal|Command\s+Injection|PreparedStatement|Cyber\s+Kill\s+Chain|Zero\s+Trust|Supply\s+Chain)\b",
    r"\b(?:Nip\s+Point|Squeeze\s+Point|Safety\s+Factor|Flare\s+Stack|Knock-out\s+Drum|Stacker\s+Crane|Pipe\s+Support|Fail-safe|Fool-proof|Lock-out|Tag-out|KOSHA\s+GUIDE|C5-dip|H-Pile)\b",
    r"\b1:29:300\b",
    r"\b1:10:30:600\b",
    r"\b(?:ISMS-P|CSAP|GDPR|CCPA|CPRA|CBPR|OECD|PIPC|DSAR|BYOK|HYOK|WORM|SIEM|SOAR|CSPM|CWPP|CASB|SASE|PBKDF2|SHA-256|SHA-512|AES-256|TLS\s*1\.[23]|IPsec|OAuth\s*2\.0|SAML\s*2\.0|X\.509|k-익명성|l-다양성|t-근접성|라인·스태프형|직계·참모식)\b",
    r"\bU-\d{2}\b",
    r"\b(?:SetUID|SetGID|chattr|lsattr|umask|chmod|chown|chage|visudo|sudoers|chkrootkit|rkhunter|Tripwire|auditd|auditctl|iptables|Snort|Wireshark|nmap|tcpdump|Mimikatz|Kerberos|Heartbleed|EternalBlue|WannaCry|BLEVE|UVCE|HAZOP|LOPA|FTA|ETA|FMEA|THERP|NIOSH|RULA|REBA|OWAS|NRTL|ELCB|GFCI|MSDS|GHS|PSM|WPS|NDT|NATM|SCW|CIP)\b",
]


def strip_korean_particle(token: str) -> str:
    """Safely strip trailing Korean particles while preserving Sino-Korean / technical stems."""
    t = token.strip(" ,.:;!?\"'()[]{}<>·•~`")
    if not t or len(t) <= 1:
        return ""
    if t in SINO_NOUN_WHITELIST:
        return t
    # If pure English/numbers/symbols, return as-is
    if re.match(r"^[A-Za-z0-9_./:-]+$", t):
        return t

    # Multi-char Korean particles first
    for p in ("에서는", "으로서", "으로써", "로부터", "에게서", "이라야", "이라는", "이라도", "에서의", "으로의", "과의", "와의", "에의"):
        if t.endswith(p) and len(t) - len(p) >= 2:
            cand = t[: -len(p)]
            return cand

    for p in ("에서", "으로", "부터", "까지", "처럼", "만큼", "보다", "마다", "조차", "마저", "에게", "한테", "께서는", "께서", "이나", "거나", "든지", "라도"):
        if t.endswith(p) and len(t) - len(p) >= 2:
            cand = t[: -len(p)]
            return cand

    # Strip subject particles '이'/'가' ONLY on clear noun endings (e.g. 입력값이 -> 입력값, 공격자가 -> 공격자, 근로자가 -> 근로자)
    if len(t) >= 3 and t.endswith("이") and re.search(r"[가-힣]", t[:-1]):
        # Check if previous char has final consonant (받침) -> subject particle '이'! (except Sino words ending in 이 like 차이, 전이, 변이, 추이, 높이, 깊이, 넓이, 길이, 걸이, 받침이->받침)
        prev_code = ord(t[-2]) - 0xAC00
        if 0 <= prev_code <= 11171 and (prev_code % 28) != 0 and t not in SINO_NOUN_WHITELIST:
            return t[:-1]
    if len(t) >= 3 and t.endswith("가") and re.search(r"[가-힣]", t[:-1]):
        prev_code = ord(t[-2]) - 0xAC00
        # If previous char has NO final consonant (무받침) and not Sino -가 noun (평가, 인가, 허가, 전문가, 국가, 단가, 원가, 추가, 증가, 불가)
        if 0 <= prev_code <= 11171 and (prev_code % 28) == 0 and not t.endswith(("평가", "인가", "허가", "전문가", "국가", "단가", "원가", "추가", "증가", "불가", "창가", "근거가")):
            return t[:-1]
    if len(t) >= 3 and t.endswith("은") and re.search(r"[가-힣]", t[:-1]):
        prev_code = ord(t[-2]) - 0xAC00
        # Strip topic particle '은' only if not verb/adj stem
        if 0 <= prev_code <= 11171 and (prev_code % 28) != 0 and not t.endswith(("받은", "남은", "갖춘", "높은", "낮은", "작은", "많은", "적은", "없는", "있는", "같은", "좋은", "넓은", "좁은", "깊은", "짧은", "얇은", "굵은", "밝은", "어두운", "않은")):
            return t[:-1]
    if len(t) >= 3 and t.endswith("는") and re.search(r"[가-힣]", t[:-1]):
        if not t.endswith(("하는", "되는", "있는", "없는", "받는", "갖는", "주는", "보는", "쓰는", "오는", "가는", "나는", "뜨는", "끄는", "열리는", "닫히는", "만드는", "거치는", "통하는", "인하는", "위하는")):
            prev_code = ord(t[-2]) - 0xAC00
            if 0 <= prev_code <= 11171 and (prev_code % 28) == 0:
                return t[:-1]

    # Single-char particles — check whitelist BEFORE stripping (only strip noun-attaching particles in titles/lists)
    for p in ("의", "와", "과", "을", "를", "에", "로", "도", "만"):
        if t.endswith(p) and len(t) - len(p) >= 2:
            if t in SINO_NOUN_WHITELIST:
                return t
            # Check common 2-char Sino endings that should NOT be stripped
            if p == "의" and t.endswith(("주의", "정의", "동의", "심의", "회의", "협의", "고의", "모의", "선의", "편의", "명의", "의의", "강의", "결의", "합의", "논의", "건의", "질의", "이의")):
                return t
            if p == "과" and (t.endswith(("효과", "결과", "부과", "초과", "경과", "통과")) or t in ("병과", "인과", "학과", "분과", "전과", "교과", "외과", "내과", "치과", "인사과", "총무과")):
                return t
            if p == "와" and t.endswith(("강화", "약화", "변화", "암호화", "복호화", "가상화", "자동화", "최적화", "초기화", "활성화", "동기화", "표준화", "정규화", "세분화", "일원화", "다양화", "난수화", "분산화", "고도화", "간소화", "최소화", "최대화", "현행화", "공식화", "문서화", "시각화", "구체화", "체계화", "상용화", "보편화", "전문화", "특성화", "일반화", "객관화", "정량화", "무력화", "가속화", "중화", "소화", "점화", "발화", "인화", "산화", "열화", "노화", "풍화", "경화", "연화", "액화", "기화", "고화")):
                return t
            if p == "로" and t.endswith(("경로", "회로", "통로", "전송로", "보안로", "근로", "피로", "과로", "폭로", "누출로", "유도로", "가열로", "반응로", "원자로", "용광로", "소각로", "건조로", "매크로", "마이크로", "제로", "프로")):
                return t
            if p == "이" and t.endswith(("차이", "전이", "변이", "추이", "높이", "깊이", "넓이", "길이", "속임수", "화이트", "게이트웨이", "릴레이", "어레이", "오버레이", "디스플레이", "플레이")):
                return t
            if p == "가" and t.endswith(("평가", "인가", "허가", "승인", "원가", "단가", "추가", "증가", "감가", "불가", "국가", "전문가")):
                return t
            if p == "에" and re.search(r"[가-힣]$", t[:-1]) is None:
                return t
            return t[:-1]

    return t


def is_valid_keyword(kw: str) -> bool:
    """Validate that a candidate keyword is a meaningful technical term."""
    if not kw or len(kw) < 2 or len(kw) > 26:
        return False
    low = kw.lower()
    if low in STOPWORDS or kw in STOPWORDS:
        return False
    # Reject pure numbers or percentages or bare units
    if re.match(r"^[\d.,%~+-]+(?:시간|일|개월|년|명|인|점|회|건|m|mm|cm|kg|ton|V|A|Hz|dB|℃|만원|억원)?$", kw):
        return False
    # Reject strings with dangling punctuation or unbalanced parens
    if any(ch in kw for ch in (":", ";", "?", "!", '"', "'", "[", "]", "{", "}", "<", ">", "=")):
        return False
    if kw.count("(") != kw.count(")"):
        return False
    # Reject verb/adjective adnominal/conjunctive endings or sentence fragments
    if kw.endswith((
        "하는", "되는", "있는", "없는", "같은", "위한", "따른", "관한", "대한", "통한", "의한", "인한",
        "할수", "해야", "함", "됨", "임", "받은", "않은", "높은", "낮은", "작은", "많은", "적은",
        "어려운", "쉬운", "가능한", "불가능한", "필요한", "중요한", "안전한", "취약한", "적절한", "명확한", "구체적인",
        "되어", "하여", "되며", "하며", "하고", "되고", "시켜", "시키고", "시키며", "시키는",
        "통해", "위해", "대해", "관해", "의해", "인해", "따라", "비해", "대비해", "인하여", "의하여", "통하여", "위하여",
        "면서", "으며", "거나", "지만", "는데", "므로", "니까", "도록", "게끔", "듯이", "다가",
        "이다", "한다", "된다", "있다", "없다", "같다", "않다", "받다", "주다", "보다",
        "들어가는", "나오는", "발생하는", "형성되는", "적용되는", "포함되는", "수행하는", "요구되는", "허용되는",
    )):
        return False
    # Reject tokens that still end with obvious attached particle
    if len(kw) >= 3 and kw.endswith(("조직의", "관리감독자의", "보건관리자의", "도급인의", "버드의", "관리와", "구조와", "체계와")):
        return False
    return True


def split_outside_parens(text: str, seps=(",", ";", "/", "·")) -> list[str]:
    out = []
    buf = []
    depth = 0
    for ch in text:
        if ch == "(":
            depth += 1
            buf.append(ch)
        elif ch == ")":
            depth = max(0, depth - 1)
            buf.append(ch)
        elif depth == 0 and ch in seps:
            s = "".join(buf).strip()
            if s:
                out.append(s)
            buf = []
        else:
            buf.append(ch)
    s = "".join(buf).strip()
    if s:
        out.append(s)
    return out


def extract_domain_keywords(topic: dict, cert_id: str) -> list[str]:
    """
    Extract 4 to 5 high-precision, self-contained technical terms for a topic
    from title, core_concepts, and practical_point.
    """
    # If CPPG already has clean curated related_terms, verify each one first; keep valid ones and supplement if needed
    existing = topic.get("related_terms", [])
    candidates: list[str] = []

    title = topic.get("title", "")
    core = topic.get("core_concepts", "")
    prac = topic.get("practical_point", "")
    full_text = f"{title} | {core} | {prac}"

    # 1. Extract intact technical patterns first (paths, legal articles, multi-word English terms, standards)
    for pat in INTACT_PATTERNS:
        for m in re.finditer(pat, full_text, flags=re.IGNORECASE):
            val = m.group(0).strip()
            if is_valid_keyword(val):
                candidates.append(val)

    # 2. Extract structured HeadTerm(Detail) heads from core_concepts (e.g. "라인형(100인 이하...)", "스태프형(...)")
    for m in re.finditer(r"([가-힣A-Za-z0-9·_-]{2,18})\s*\([^()]{2,60}\)", f"{title} {core}"):
        head = strip_korean_particle(m.group(1).strip())
        if is_valid_keyword(head):
            candidates.append(head)

    # 3. Extract slash/comma separated enumerations inside parentheses of `title` and `core`
    for paren_match in re.finditer(r"\(([^()]{2,50})\)", f"{title} {core}"):
        inner = paren_match.group(1)
        for part in re.split(r"[/,]|(?:\s+vs\s+)", inner):
            part_str = part.strip()
            # Keep clean English acronyms/terms or concise Korean technical terms inside parens
            if re.match(r"^[A-Za-z][A-Za-z0-9_.\s-]{1,22}$", part_str) or re.match(r"^[가-힣A-Za-z0-9·_-]{2,10}$", part_str):
                cleaned = strip_korean_particle(part_str)
                if is_valid_keyword(cleaned):
                    candidates.append(cleaned)

    # 4. Extract compound Korean noun phrases (2-word technical noun compounds) from title before parens
    title_no_paren = re.sub(r"\([^()]*\)", " ", title)
    # Split title on connectors ('및', '와', '과', '/', ',', 'vs', ':')
    title_chunks = re.split(r"\s+(?:및|와|과|vs|VS|또는)\s+|[/,:]", title_no_paren)
    for chunk in title_chunks:
        words = [strip_korean_particle(w) for w in chunk.split() if w.strip()]
        words = [w for w in words if w and w.lower() not in STOPWORDS and w not in STOPWORDS]
        if len(words) == 1 and is_valid_keyword(words[0]):
            candidates.append(words[0])
        elif len(words) >= 2:
            # Form clean 2-word technical compound if both are Korean/alphanumeric stems (e.g. "안전보건관리 조직" -> "안전보건관리조직" or "가상 메모리" -> "가상메모리")
            w1, w2 = words[0], words[1]
            compound = f"{w1} {w2}" if (re.search(r"[A-Za-z]", w1) and re.search(r"[A-Za-z]", w2)) else f"{w1}{w2}"
            if len(compound) <= 14 and is_valid_keyword(compound):
                candidates.append(compound)
            for w in words[:3]:
                if is_valid_keyword(w):
                    candidates.append(w)

    # 5. For CPPG, preserve existing curated terms if they pass strict validation
    if cert_id == "cppg":
        curated_clean = []
        for t in existing:
            st = strip_korean_particle(t)
            if is_valid_keyword(st):
                curated_clean.append(st)
        candidates = curated_clean + candidates

    # 6. Extract additional technical nouns/acronyms from core_concepts & practical_point if needed
    extra_tokens = re.findall(r"\b[A-Z][A-Za-z0-9_-]{2,15}\b|[가-힣·]{3,12}", f"{core} {prac}")
    for tok in extra_tokens:
        st = strip_korean_particle(tok)
        if is_valid_keyword(st):
            candidates.append(st)

    # Deduplicate case-insensitively & avoid redundant sub-words of multi-word English phrases
    deduped: list[str] = []
    seen_lower: set[str] = set()
    multi_word_parts: set[str] = set()
    for c in candidates:
        norm = c.lower().replace(" ", "")
        if norm in seen_lower or c.lower() in multi_word_parts:
            continue
        seen_lower.add(norm)
        if " " in c and re.match(r"^[A-Za-z0-9\s._-]+$", c):
            for sub_w in c.lower().split():
                multi_word_parts.add(sub_w)
        deduped.append(c)
        if len(deduped) >= 5:
            break

    # Ensure at least 3 keywords even for very concise topics
    if len(deduped) < 3:
        fallback_words = [strip_korean_particle(w) for w in re.split(r"[\s/,()]+", title) if len(w) >= 2]
        for fw in fallback_words:
            if fw and fw not in STOPWORDS and fw.lower() not in seen_lower and len(fw) >= 2:
                seen_lower.add(fw.lower())
                deduped.append(fw)
                if len(deduped) >= 4:
                    break

    return deduped[:5]


def build_topic_specific_lecture_summary(topic: dict, cert_id: str, keywords: list[str]) -> dict:
    """
    Build a genuinely topic-specific, context-rich lecture summary for `youtube_tips`
    instead of generic 3-template boilerplate.
    """
    title = topic["title"]
    core = topic.get("core_concepts", "").strip()
    prac = topic.get("practical_point", "").strip()
    prob = topic.get("probability", "85%")

    # Channel mapping per certification & subject
    existing_channel = topic.get("youtube_tips", {}).get("channel", "")
    if not existing_channel:
        if cert_id == "is_engineer":
            existing_channel = "정보보안기사 핵심특강"
        elif cert_id == "ind_safety_engineer":
            existing_channel = "산업안전기사 필답·작업형 마스터"
        else:
            existing_channel = "CPPG 개인정보보호 실무특강"

    # Extract key numeric/formula/article/command highlights from core & prac
    highlights = []
    for m in re.finditer(
        r"(?:\d+(?:~\d+)?\s*(?:m/min|mm|cm|kg|억원|천만원|만원|개월|시간|인|명|일|년|세|회|건|점|m|%|배)(?![가-힣A-Za-z])|제\d+조(?:의\d+)?|1:\d+:\d+(?::\d+)?|/[a-z]+/[a-z0-9_./-]+|[A-Za-z0-9_]+\s*=\s*[^\s,)]+)",
        f"{core} {prac}",
    ):
        val = m.group(0).strip()
        if val not in highlights:
            highlights.append(val)
        if len(highlights) >= 4:
            break

    # Split core into top-level conceptual clauses
    clauses = [c.strip() for c in split_outside_parens(core, seps=(",", ";", ".")) if len(c.strip()) >= 4]

    if len(clauses) >= 2:
        focus_line = f"핵심 비교·구분 요점: {' / '.join(clauses[:3])}"
    else:
        focus_line = f"핵심 원리 요약: {core}"

    if highlights:
        metric_note = f" (빈출 기준·식별자: {', '.join(highlights[:3])})"
    else:
        metric_note = ""

    # Exam strategy point directly anchored to `practical_point`
    if cert_id == "ind_safety_engineer":
        prac_line = f"실기(필답·작업형) 급소: {prac} — 출제 비중({prob})이 높으므로 법정 기준과 핵심 용어를 정확히 대조해 암기하세요."
    elif cert_id == "is_engineer":
        prac_line = f"실기(단답·서술·실무) 급소: {prac} — 동작 메커니즘과 보안 설정·대응 방안을 세트로 정리하세요."
    else:
        prac_line = f"CPPG 조문·실무 급소: {prac} — 법정 요건(의무/예외)과 위반 시 제재·보호조치 기준을 구분하세요."

    kw_str = ", ".join(keywords[:4])
    summary = (
        f"💡 [{title}]\n"
        f"1. {focus_line}{metric_note}\n"
        f"2. {prac_line}\n"
        f"- 연계 핵심 키워드: {kw_str}"
    )

    return {
        "channel": existing_channel,
        "mnemonic": "",
        "lecture_summary": summary,
    }


def remediate_dataset(data: dict) -> dict:
    stats = {}
    for cert in data.get("certifications", []):
        cid = cert["id"]
        count = 0
        for sub in cert.get("subjects", []):
            for cat in sub.get("subcategories", []):
                for topic in cat.get("topics", []):
                    kws = extract_domain_keywords(topic, cid)
                    topic["related_terms"] = kws
                    topic["youtube_tips"] = build_topic_specific_lecture_summary(topic, cid, kws)
                    count += 1
        stats[cid] = count
    print("[+] Remediated topic counts per certification:", stats)
    return data


def verify_remediated_dataset(data: dict) -> None:
    """Strict automated verification: zero particle-split fragments or stopwords allowed."""
    violations = []
    for cert in data.get("certifications", []):
        cid = cert["id"]
        for sub in cert.get("subjects", []):
            for cat in sub.get("subcategories", []):
                for t in cat.get("topics", []):
                    terms = t.get("related_terms", [])
                    if len(terms) < 2:
                        violations.append((cid, t["id"], "Too few terms", terms))
                    for w in terms:
                        if w in STOPWORDS or w.lower() in STOPWORDS:
                            violations.append((cid, t["id"], f"Stopword leaked: {w}", terms))
                        if any(ch in w for ch in (":", ";", ",")):
                            violations.append((cid, t["id"], f"Punctuation leaked: {w}", terms))
                        if len(w) >= 2 and w.endswith(("의", "와", "과", "을", "를")) and w not in SINO_NOUN_WHITELIST:
                            if not (
                                w.endswith(("주의", "정의", "동의", "심의", "회의", "협의", "고의", "모의", "선의", "편의", "명의", "의의", "강의", "결의", "합의", "논의", "건의", "질의", "이의", "효과", "결과", "부과", "초과", "경과", "통과", "강화", "약화", "변화", "암호화", "복호화", "가상화", "자동화", "최적화", "초기화", "활성화", "동기화", "표준화", "정규화", "세분화", "일원화", "다양화", "난수화", "분산화", "고도화", "간소화", "최소화", "최대화", "현행화", "공식화", "문서화", "시각화", "구체화", "체계화", "무력화", "중화", "소화", "점화", "발화", "인화", "산화", "열화", "경화", "연화", "액화", "기화"))
                                or w in ("병과", "인과", "학과", "분과", "전과", "교과", "외과", "내과", "치과", "인사과", "총무과")
                            ):
                                violations.append((cid, t["id"], f"Suspected particle ending: {w}", terms))
    if violations:
        print(f"[!] Found {len(violations)} potential keyword issues:")
        for v in violations[:20]:
            print("   ", v)
        raise AssertionError(f"Quality verification failed with {len(violations)} issues.")
    print("[✓] Automated Quality Gate PASSED: 0 stopwords, 0 particle fragments across all 800 topics!")


def main():
    processed_path = os.path.join(BASE_DIR, "data", "processed_exam_data.json")
    seed_path = os.path.join(BASE_DIR, "data", "seed_data.json")
    ind_path = os.path.join(BASE_DIR, "data", "ind_safety_cert.json")
    frontend_data_path = os.path.join(BASE_DIR, "frontend", "src", "data", "exam_data.json")

    with open(processed_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    data = remediate_dataset(data)
    verify_remediated_dataset(data)

    # Save to all data targets so backend & Next.js serverless routes stay 100% in sync
    for target in (processed_path, seed_path, frontend_data_path):
        if os.path.exists(os.path.dirname(target)):
            with open(target, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            print(f"[+] Updated: {target}")

    # Also update standalone ind_safety_cert.json if present
    ind_cert = next((c for c in data["certifications"] if c["id"] == "ind_safety_engineer"), None)
    if ind_cert and os.path.exists(ind_path):
        with open(ind_path, "w", encoding="utf-8") as f:
            json.dump(ind_cert, f, ensure_ascii=False, indent=2)
        print(f"[+] Updated: {ind_path}")


if __name__ == "__main__":
    main()
