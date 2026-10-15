# stockbot-v3 데이터 연결 설계

> 상태: 설계 + ValueUp 쪽 어댑터 1차 구현(`services/valueup/adapters/stockbot.py`, 테스트 4건). 실 API 호출은 미실행.
> 대상 레포: `ddolmange00/stockbot-v3` (HEAD 26f8aa9 기준 조사)
>
> **원칙: stockbot-v3는 읽기만 한다.** 코드·설정·env·데이터·스케줄을 바꾸지 않는다. 주식 데스크는 지금처럼 따로 돌고, ValueUp이 필요한 정보만 단방향으로 가져온다.

밸류업 엔진의 기업 팩(`contracts/kz-agm-pack.json`)은 지금 프로토타입 입력과 언론 보도 수치(B·D등급)로 채워져 있다. stockbot-v3에는 KIS·OpenDART·SEC 수집기가 이미 있으므로, 새로 만들지 않고 그 모듈을 가져다 기업 팩을 A등급 공시 값으로 바꾸는 것이 목표다.

## 1. stockbot-v3에 이미 있는 것

| 영역 | 위치 | 밸류업 엔진에 쓸 수 있는 것 |
|---|---|---|
| KIS 공통 | `trade/shared/kis/` (`client.py` 범용 `query`, `auth.py` 토큰 캐시·발급 제한 준수, `rate_limiter.py`, `transport.py` 재시도) | 인증·속도 제한을 그대로 재사용 |
| KIS 시세 | `trade/observe/feed/kis_feed.py` (`FHKST01010100`), `kis_daily_records.py` (`FHKST03010100`, 100건씩 페이지) | 010130 현재가·PER·PBR·EPS·BPS, 일봉 이력 |
| KIS 재무 | `trade/observe/providers/kis_fundamentals.py` (`FHKST66430100…0600`) | 대차·손익·재무/수익성/안정성 비율, 연간·분기 |
| KIS 수급 | `kis_research_axes.py` (`FHPTJ04160001`, 대체 `FHKST01010900`) | 기관 유형별·외국인 순매수 (30행/호출, 긴 이력은 페이지) |
| OpenDART | `dart_company_fundamentals.py` (`fnlttSinglAcntAll`, 연결·별도), `dart_deep_financials.py` (TTM, 지배주주 자본), `dart_governance_events.py`, `dart_business_report.py` | 재무제표, 지배주주 자기자본·순이익, 5% 보유·자사주·증자 공시, 사업보고서 |
| KRX | `krx_openapi_client.py`, pykrx | 시가총액, 일별 거래 |
| SEC | `us_trade/observe/providers/sec_nport.py` (SQLite: holdings·identifiers), `sec_13f.py`, `sec_schedule13.py` | 고려아연·피어를 보유한 미국 펀드 (ISIN 조회 경로 추가 필요) |
| 저장 | `trade/application/company_analysis_store.py`, 스키마 `trade/shared/contracts/company_analysis.py` (`FinancialPeriod`, `ValuationSnapshot`, `InvestorFlowSeries`, `GovernanceEvents`) | 종목별 `CompanyAnalysis` JSON |
| 서버 | `dashboard/app.py` (FastAPI, 127.0.0.1:9101) | 차트·시세 API. 재무 조회 API는 없음 |

없는 것: 과거 PBR·ROE 시계열 저장, 피어 목록, LME 아연·은 가격, 외국인 보유비율 파싱.

## 2. 밸류업 엔진이 필요로 하는 값과 출처

| 기업 팩 항목 | 지금 | 연결 후 출처 | 등급 |
|---|---|---|---|
| `B0` 지배주주 자기자본, `NI0` 지배순이익, `OP0` 영업이익, `REV0` 매출 | DART 집계(밸류라인) B | OpenDART `fnlttSinglAcntAll` TTM (`dart_deep_financials`) | A |
| `SH` 발행주식수, `PX` 주가 | 프로토타입 입력 | KIS 현재가 / KRX | A |
| `LEAKX` 이자 외 영업외 유출, `RATE` 이자율 | B | DART 손익 주석 (파생·금융자산 분해는 사업보고서 원문) | A |
| `BATREV`, `BATOP` 2차전지 소재 | 기획서 보도 수치 B | DART 사업보고서 종속회사 요약재무 (켐코·한국전구체·케이잼) | A |
| `BATIC`, `BATCAP`, `BATM` | D 가정 | 종속회사 자산·출자 공시로 투하자본, 설비 공시로 생산능력. 마진은 벤치마크(D 유지) | A/D |
| `PPIC`, `PPOP` 페달포인트 | B | 종속회사 요약재무 | A |
| 크루서블 `CI`, `CD`, `CG`, `GUAR` | 보도 B | 주요사항보고서·채무보증 공시 (`dart_governance_events`) | A |
| 주가·PBR·ROE 이력 (가치 진단 화면) | 없음 | KIS 일봉 + DART BPS로 PBR 시계열 계산 | A |
| 투자자 수급 (시나리오 설명용) | 없음 | KIS `FHPTJ04160001` | A |
| 미국 펀드 보유 (주주 구성 참고) | 없음 | SEC N-PORT, ISIN `KR7010130003` 조회 추가 | A |

## 3. 연결 방식

권장: **stockbot의 순수 파서·프로바이더를 라이브러리로 가져다 쓰는 어댑터.** 이 모듈들은 `query_fn`/`get_json`을 주입받게 되어 있어 네트워크 없이 테스트할 수 있다.

```
services/valueup/adapters/stockbot.py        # 새로 만들 어댑터
  ├─ fetch_kr_fundamentals(ticker)  → DART TTM, 종속회사 요약재무
  ├─ fetch_kr_price(ticker)         → KIS 현재가·일봉
  ├─ fetch_flows(ticker)            → KIS 투자자별 수급
  └─ to_pack_values(...)            → kz-agm-pack.json의 data[] 항목(값·등급·출처·기준일)
services/scripts/refresh_pack.py             # 팩 갱신 → 기준 벡터 재생성 → 테스트
```

- stockbot-v3는 경로만 지정해 읽기 전용으로 import한다(`sys.path`). 설치·수정·복사하지 않는다.
- API 키(`KIS_APP_KEY`, `DART_API_KEY` 등)는 stockbot의 `env/trade.env`에 그대로 두고 밸류업 저장소에는 넣지 않는다. 계좌가 필요 없는 시세 전용 키(`KIS_QUOTE_*`)를 쓴다.
- 팩 값을 바꾸면 화면 수치가 바뀌므로, 갱신할 때마다 기준일(`asof`)과 출처를 함께 기록하고 감사 추적에 남긴다.
- 대안: stockbot이 이미 만든 종목별 `CompanyAnalysis` JSON을 읽기만 하는 방식. 가장 빠르지만 stockbot 런타임 데이터가 있어야 하고 스키마 변경에 약하다.

## 4. stockbot에 없는 것은 ValueUp 쪽에서 (stockbot 수정 없음)

| 필요 | stockbot 현황 | ValueUp에서 하는 방법 |
|---|---|---|
| 고려아연·해외 피어를 보유한 미국 펀드 | N-PORT SQLite에 ISIN은 저장, ISIN 조회 함수 없음 | 어댑터가 stockbot의 N-PORT SQLite 파일을 **읽기 전용**(`mode=ro`)으로 열어 `identifiers.isin` 조인 쿼리를 직접 실행 |
| 외국인 보유비율 | KIS 응답의 `hts_frgn_ehrt`를 파싱하지 않음 | 어댑터가 stockbot의 read-only KIS 클라이언트로 현재가를 조회해 응답 원문에서 직접 읽음 (stockbot 코드 변경 없음, 계좌 없는 시세 키) |
| PBR·ROE 시계열 | 저장 안 함 | ValueUp 팩트 저장소에서 KIS 일봉 × DART BPS로 계산해 ValueUp 쪽에 저장 |
| 피어 목록, LME 가격, 해외 공시 | 없음 | ValueUp 피어 모듈이 따로 수집 (EDINET·EDGAR·연차보고서, §설계 문서 system-map) |

## 5. 공개정보 원칙과의 관계

KIS·OpenDART·KRX·SEC는 모두 공개 시장·공시 데이터라 기획서의 "인수 전 모듈은 공개정보만" 원칙에 맞는다. 다만 KIS 이용약관상 데이터 재배포 범위를 확인하고, 데모 리포트에는 원 공시(DART 접수번호)를 출처로 적는다.

## 6. 순서

1. 어댑터로 DART TTM 재무 → `B0`·`NI0`·`OP0`·`REV0` A등급 교체, 프로토타입 벡터와 차이 기록 (`services/scripts/refresh_pack.py`, 기본은 차이만 출력, `--write`일 때만 팩 갱신)
2. 종속회사 요약재무 → 2차전지·페달포인트 값 교체 (데모 본론의 근거)
3. KIS 일봉 + BPS → 가치 진단 화면의 PBR·ROE 이력
4. N-PORT ISIN 조회(읽기 전용 SQLite) → 주주 구성 참고 자료
