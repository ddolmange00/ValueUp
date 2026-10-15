from valueup.verifier import Fact, extract_numbers, verify_sentence

FACTS = {
    "R-0417": [Fact("R-0417", 0.855, "multiple"), Fact("R-0417", 8630.9, "krw_eok"), Fact("R-0417", 0.35, "ratio")],
    "S-0012": [Fact("S-0012", 0.0629, "ratio"), Fact("S-0012", 0.078, "ratio"), Fact("S-0012", 0.0151, "ratio_pp")],
    "DOC-974F77": [Fact("DOC-974F77", 800.0, "krw_eok", grade="C")],
}


def test_extracts_korean_and_english_units():
    found = extract_numbers("ROIC 6.3%, 격차 1.5%p, PBR 0.86x, 8,631억원, 1조 2,000억원, KRW 80 billion, $85mn, 40bp")
    units = [(m.unit, m.value) for m in found]
    assert ("pct", 6.3) in units
    assert ("pp", 1.5) in units
    assert ("multiple", 0.86) in units
    assert ("krw_eok", 8631.0) in units
    assert ("krw_eok", 12000.0) in units
    assert ("krw_eok", 800.0) in units
    assert ("usd_mn", 85.0) in units
    assert ("bp", 40.0) in units


def test_years_and_ids_are_not_numbers():
    assert extract_numbers("2025년 사업보고서 기준 [RUN-261013-0417] N=10,000") == []


def test_pass_with_rounding():
    v = verify_sentence("현재 ROIC는 6.3%로 WACC 7.8%보다 1.5%p 낮다 [S-0012].", FACTS)
    assert v.ok and v.code == "PASS"


def test_no_citation():
    v = verify_sentence("PBR은 0.86x로 오른다.", FACTS)
    assert not v.ok and v.code == "NO_CITATION"


def test_mismatch():
    v = verify_sentence("런레이트 PBR 중앙값은 0.90x다 [R-0417].", FACTS)
    assert not v.ok and v.code == "MISMATCH"


def test_unknown_reference():
    v = verify_sentence("가치 증분은 8,631억원이다 [R-9999].", FACTS)
    assert not v.ok and v.code == "UNKNOWN_REF"


def test_grade_c_requires_attribution():
    bare = verify_sentence("회사 자금 800억원이 같은 회사들에 투자됐다 [DOC-974F77].", FACTS)
    assert not bare.ok and bare.code == "ATTRIBUTION"
    attributed = verify_sentence("성명서는 회사 자금 800억원이 같은 회사들에 투자됐다고 주장한다 [DOC-974F77].", FACTS)
    assert attributed.ok


def test_korean_dollar_notation_and_sign():
    found = extract_numbers("8,500만 달러, 1.5억 달러")
    assert [(m.unit, m.value) for m in found] == [("usd_mn", 85.0), ("usd_mn", 150.0)]
    facts = {"F-1": [Fact("F-1", -0.015, "ratio_pp")]}
    assert verify_sentence("격차는 1.5%p다 [F-1].", facts).ok


def test_more_attribution_forms():
    assert verify_sentence("성명서는 회사 자금 800억원이 투자됐다고 밝힌다 [DOC-974F77].", FACTS).ok
