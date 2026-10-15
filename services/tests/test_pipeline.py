from valueup.contracts import DocType, Grade, PublisherType
from valueup.pipeline import chunk as chunk_mod
from valueup.pipeline import classify as cls
from valueup.pipeline import clean as clean_mod
from valueup.pipeline import disclosures as disc
from valueup.pipeline.ingest import parse_pdf_date


def test_browser_header_footer_removed_and_url_captured():
    pages = [
        "26. 10. 8. 오후 7:53 [Press Release] Title…\nBody line one.\nhttps://cori.re.kr/en/?p=371 1/4",
        "26. 10. 8. 오후 7:53 [Press Release] Title…\nBody line two.\nhttps://cori.re.kr/en/?p=371 2/4",
    ]
    r = clean_mod.clean_pages(pages)
    assert r.source_url == "https://cori.re.kr/en/?p=371"
    assert r.pages == ["Body line one.", "Body line two."]
    assert r.removed == 4


def test_column_residue_stripped_only_on_latin_lines():
    pages = ["widespread market attention involving Korea Zinc, MBK Partners drew 전국농부\n"
             "In 2024, the fierce battle involving Korea Zinc ended in 2024\n한국어 본문은 그대로"]
    out, fixed = clean_mod.strip_column_residue(pages)
    lines = out[0].splitlines()
    assert fixed == 1
    assert lines[0].endswith("drew")
    assert lines[1].endswith("in 2024")  # digits alone are never treated as residue
    assert lines[2] == "한국어 본문은 그대로"


def test_language_detection():
    assert cls.detect_lang("The Fair Trade Commission has concluded") == "en"
    assert cls.detect_lang("공정거래위원회는 잠정 결론을 내렸다") == "ko"


def test_party_statement_is_grade_c_and_claims_only():
    text = "[Statement]\nNPS Withholds Support\n... MBK Partners and Young Poong believe that this meeting ..."
    c = cls.classify(text, None, "")
    assert c.publisher_type is PublisherType.party and c.doc_type is DocType.statement
    d = cls.grade_and_route(c, [])
    assert d.grade is Grade.C and d.routing == ["claims-register"]


def test_unsigned_statement_is_flagged():
    c = cls.classify("[Statement]\nAllegations of something", None, "")
    assert c.publisher == "발행 주체 미표기" and c.publisher_type is PublisherType.unknown


def test_short_seller_forced_to_c_and_ai_ban_excluded_from_training():
    research = cls.classify("x", "https://iceberg-research.com/2025/06/26/koreazinc/", "")
    found = disc.detect(["Iceberg (along with affiliates) has a short position in the securities covered."])
    assert {d.kind for d in found} == {"short_position"}
    assert cls.grade_and_route(research, found).grade is Grade.C

    news = cls.classify("x", "https://news.kbs.co.kr/news/pc/view/view.do?ncd=1", "")
    found = disc.detect(["Copyright ⓒ KBS. All rights reserved. 무단 전재, 재배포 및 이용(AI 학습 포함) 금지"])
    decision = cls.grade_and_route(news, found)
    assert decision.grade is Grade.B
    assert "exclude-from-training" in decision.routing


def test_dates():
    assert cls.published_date("입력 2026.06.11 (00:15)", None) == ("2026-06-11", "본문 '입력' 일자")
    assert cls.published_date("2025년 09월 24일 Author", None)[0] == "2025-09-24"
    assert cls.published_date("no date", "https://iceberg-research.com/2025/06/26/koreazinc/")[0] == "2025-06-26"
    assert parse_pdf_date("Thu Oct  8 10:32:38 2026 UTC") == "2026-10-08T10:32:38Z"


def test_chunker_respects_pages_and_size():
    para = "Sentence one is here. " * 80
    chunks = chunk_mod.chunk_pages("DOC-X", [para, "short page"], target=700, hard_max=1200)
    assert all(c.chars <= 1200 for c in chunks)
    assert chunks[-1].page == 2 and chunks[-1].text == "short page"
    assert len({c.id for c in chunks}) == len(chunks)
