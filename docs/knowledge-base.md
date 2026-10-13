# 지식 베이스: 용어 · 트리 · 차트 · 기법 · 문헌 · 툴

> `docs/service-design.md`(마스터 설계)와 `docs/llm-tuning-plan.md`(LLM 튜닝)의 근거 자료.
>
> **근거 표기**
> - ✓ = 이번 조사에서 웹 검색으로 확인한 내용 (링크 있음)
> - △ = 기존 지식 기반. **보고서·논문에 인용하기 전에 서지(저자·연도·게재지)를 반드시 직접 확인할 것**

---

## 1. 핵심 용어집

### 1.1 가치평가·밸류업

| 용어 | 영문 | 정의 / 수식 | 이 시스템에서의 쓰임 |
|---|---|---|---|
| 주가순자산비율 | PBR | 시가총액 / 자기자본. `PBR = (ROE − g)/(COE − g)` (정률성장 가정) | 저평가 진단의 1차 지표 |
| 주가수익비율 | PER | 시가총액 / 순이익. `PER = PBR / ROE` | 성장·위험 기대의 반영 |
| 자기자본이익률 | ROE | 지배주주순이익 / 평균 지배주주지분. DuPont 분해 대상 | 목표 설정(예: 3년 내 ROE 15%) |
| 투하자본수익률 | ROIC | `NOPAT / 투하자본` | 사업 단위 가치창출 판단의 핵심 |
| 신규투자수익률 | RONIC | 신규 투자에서 기대되는 ROIC | 성장의 가치 기여 판단 |
| 가중평균자본비용 | WACC | `E/V·COE + D/V·Kd·(1−t)` | 할인율, ROIC 허들 |
| 자기자본비용 | COE (Ke) | CAPM: `rf + β·ERP (+ 국가·규모 프리미엄)` | PBR/PER 해석 |
| 경제적 이익 | EVA / Economic Profit | `(ROIC − WACC) × 투하자본` | 가치창출 지표, 성과보상 연계 |
| 시장부가가치 | MVA | 시장가치 − 투하자본 | 누적 가치창출 |
| 잉여현금흐름 | FCFF / FCFE | `NOPAT − 순투자`(FCFF) | DCF 입력 |
| 영구성장가치 | Terminal Value (TV) | `FCFF_{n+1}/(WACC − g)` | DCF 민감도의 핵심 |
| 잔여이익모형 | RIM | `V = B0 + Σ (ROE_t − COE)·B_{t−1}/(1+COE)^t` | PBR 관점 가치평가 |
| 부문합산가치 | SOTP | 사업부별 가치의 합 − 순차입금 ± 지분 | 복합기업·지주사 할인 분석 |
| 기업가치 | EV | 시가총액 + 순차입금 + 소수주주지분 − 비영업자산 | EV/EBITDA 멀티플 |
| 코리아 디스카운트 | Korea Discount | 유사 기업 대비 낮은 밸류에이션. 지배구조·주주환원·정보공개 등이 거론됨 | 진단 가설의 출발점 |
| 총주주환원율 | Total Payout Ratio | `(배당 + 자사주 매입·소각) / 순이익` | 자본배분 진단 |
| 자본배분 | Capital Allocation | 재투자·M&A·부채상환·주주환원 간 배분 | 밸류업 계획의 중심축 |
| 현금전환주기 | CCC | `DIO + DSO − DPO` | 운전자본 효율 |
| 레버리지 | Leverage | 순차입금/EBITDA, 부채비율, 이자보상배율 | 자본구조 진단 |

### 1.2 제조업·운영

| 용어 | 정의 | 용도 |
|---|---|---|
| OEE | 설비종합효율 = 가동률 × 성능률 × 양품률 | AX 효과의 1차 운영 KPI |
| FPY / 수율 | 최초 양품률 / 투입 대비 양품 산출 | 품질·수율 개선 효과 |
| MTBF / MTTR | 평균 고장 간격 / 평균 수리 시간 | 예지보전 효과 측정 |
| 에너지 원단위 | 생산 단위당 에너지 사용량 | 비용·탄소 KPI |
| 재고회전율 | 매출원가 / 평균재고 | 운전자본·ROIC 연결 |
| 사이클타임 / 택트타임 | 공정 처리 시간 / 수요 기반 목표 시간 | 병목 분석 |
| ISA-95 | 기업 시스템(ERP)과 제조 운영(MES) 통합 모델(레벨 0~4) | 데이터 소스 매핑 |
| ISO 22400 | 제조 운영 관리 KPI 표준 (△ 정확한 조항 확인 필요) | KPI 정의 표준화 |
| TPM / Lean / Six Sigma (DMAIC) | 설비관리 / 낭비제거 / 변동 감소 방법론 | AX 과제의 운영 개선 분류 |
| 디지털 트윈, 예지보전(PdM), 가상계측, 공정제어(APC) | AX의 대표 유형 | AX 과제 분류 체계 |

### 1.3 컨설팅 용어

| 용어 | 뜻 |
|---|---|
| MECE | 중복 없이 빠짐없이 나누는 원칙 |
| 가설 주도 접근 | 초기에 답의 가설을 세우고 데이터로 검증·수정 |
| 피라미드 원칙 | 결론 먼저, 근거를 그 아래에 묶는 보고서 구조 |
| 가치 브릿지 | 현재 가치 → 목표 가치를 요인별 증감으로 분해한 워터폴 |
| 100일 계획 | PE의 인수 후 초기 실행 계획 |
| 가치창출 계획 (VCP) | EBITDA 성장·멀티플 변화·부채상환으로 수익을 분해한 PE의 실행 계획 |
| 소통 (IR) | 밸류업 공시의 구성 항목 중 하나. 계획의 시장 전달 |

---

## 2. 트리(분해) 프레임워크 카탈로그

### 2.1 PBR 로직 트리 (일본 거래소 요청 대응 공시에서 일반적으로 쓰인 구조 ✓)

일본 상장사들의 PBR 개선 자료는 PBR을 ROE와 PER로 나누고 각 가지에 개선 수단을 붙인다 ([Tosei](https://toseicorp.co.jp/english/ir/policy/capital/), [Kyuden 통합보고서](https://www.kyuden.co.jp/var/rev0/0467/5098/en_integratedreport2023_24-26.pdf)). 한국 밸류업 설계에도 그대로 응용 가능하다.

```
PBR
├─ ROE (자본수익성)
│   ├─ 순이익률  ← 매출총이익률, 판관비율, 영업외손익, 세율
│   ├─ 총자산회전율 ← 운전자본, 설비 효율, 비효율 자산
│   └─ 재무레버리지 ← 자본구조(자사주 소각, 배당, 차입)
└─ PER (성장·위험 기대)
    ├─ 기대성장률 g ← 신사업, AX, 시장 성장
    └─ 자본비용 COE ← 지배구조, 정보공개(IR), 사업 변동성
```

### 2.2 ROIC 트리

```
ROIC = NOPAT / 투하자본
├─ NOPAT 마진 = NOPAT/매출
│   ├─ 매출총이익률 (가격, 믹스, 원가)
│   ├─ 판관비율
│   └─ 세율
└─ 투하자본 회전율 = 매출/투하자본
    ├─ 운전자본 회전 (재고, 매출채권, 매입채무)
    └─ 고정자산 회전 (가동률, 설비 생산성)
```

### 2.3 가치 동인 트리 (McKinsey 계열 VBM ✓ [참고](https://umbrex.com/resources/frameworks/organization-frameworks/mckinsey-value-based-management-framework/))

핵심: **성장은 `ROIC > WACC`일 때만 가치를 만든다.** 가치 = `NOPAT × (1 − g/RONIC) / (WACC − g)`.

### 2.4 Rappaport 주주가치 네트워크 (△)

가치 동인 7개: 매출 성장률, 영업이익률, 세율, 고정자본 투자, 운전자본 투자, 예측 기간, 자본비용. 의사결정을 이 7개로 환원해 평가한다.

### 2.5 DuPont 트리 (ROE)

```
ROE = 순이익률 × 총자산회전율 × 재무레버리지  (3단계)
확장: 세부담 × 이자부담 × 영업이익률 × 자산회전율 × 레버리지  (5단계)
```

### 2.6 KPI / OEE 트리 (운영 → 재무 연결용)

```
영업이익
├─ 매출 = 생산량 × 판매단가
│   └─ 생산량 = 설비능력 × OEE (가동률 × 성능률 × 양품률)
├─ 변동비 = 원료비 + 에너지비 + 소모품 (원단위 × 단가)
└─ 고정비 = 인건비 + 감가상각 + 보전비 (예지보전 → 보전비↓)
```

### 2.7 AX 과제 가치 사슬 트리 (이 시스템의 핵심 산출물)

```
AX 과제 (예: 예지보전)
 ├─ 운영 효과: 돌발 정지시간↓ → 가동률↑ → OEE↑
 ├─ 재무 효과: 매출↑ (판매량) / 보전비↓ / 재고(예비품)↓
 ├─ 투자·비용: 도입비, 운영비, 인력 전환비, 데이터 인프라
 ├─ 시간 구조: J-curve (초기 생산성·이익 저하 후 개선 ✓)
 └─ 가치 효과: ΔNOPAT, ΔIC, ΔRONIC → ΔV → ΔPBR 범위
```

### 2.8 이슈 트리 / 가설 트리

핵심 질문 "왜 저평가되는가?"를 MECE로 분해한다.

```
저평가 원인?
├─ 수익성 부족  (ROIC<WACC?)
├─ 성장 기대 부족 (투자 파이프라인·AX 신사업 부재?)
├─ 위험 프리미엄 과다 (지배구조·정보 불투명?)
├─ 자본배분 비효율 (유보 과다, 낮은 환원?)
└─ 구조적 요인 (복합기업·지주사 할인, 원자재가 변동?)
```
각 가지에 **검증 가능한 지표와 임계값**을 붙여, 데이터가 가설을 기각/채택하도록 한다.

### 2.9 전략 맵 / BSC (△)

Kaplan & Norton의 4관점(재무·고객·내부 프로세스·학습성장)으로 AX 과제가 재무 성과에 이르는 인과 경로를 시각화한다.

---

## 3. 차트 카탈로그

| 차트 | 보여주는 것 | 입력 데이터 | 구현 후보 |
|---|---|---|---|
| 가치 브릿지(워터폴) | 현재 → 목표 시총을 요인별로 분해 | 모듈 결과 | Plotly waterfall |
| 토네이도 | 변수별 가치 민감도 순위 | 시뮬레이션 | Plotly / matplotlib |
| 풋볼 필드 | 방법별(DCF·멀티플·RIM·SOTP) 가치 범위 비교 | 가치평가 결과 | 범위 막대 |
| ROE–PBR 회귀 산점도 | 동종사 대비 저평가 위치 | 피어 패널 | scatter + 회귀선 |
| ROIC–성장 버블 | 가치창출 위치(버블=시총) | 피어 패널 | bubble |
| Marimekko(경제적 이익) | 사업부 폭=투하자본, 높이=ROIC−WACC | 부문 데이터 | Plotly / D3 |
| 팬 차트 / 분포도 | 몬테카를로 결과(P10/P50/P90) | 시뮬레이션 | fan chart |
| 민감도 히트맵 | WACC×g, 가격×환율 등 2변수 | DCF/시뮬레이션 | heatmap |
| 이벤트 스터디 계수도 | 도입 시점 전후 효과 동학 | DiD 추정 | coefficient plot |
| 누적초과수익률(CAR) | 공시 전후 주가 반응 | 이벤트 스터디 | line |
| J-curve | AX 도입 후 시간별 성과 | 추정/시뮬레이션 | line + band |
| 레이더 | 피어 대비 KPI 프로필 | 피어 데이터 | radar |
| 파레토 | 손실 원인 상위 비중 | 운영 데이터 | bar + cumulative |
| 관리도(SPC) | 공정 변동 안정성 | 센서/MES | control chart |
| 샌키 | 에너지·원료·비용 흐름 | 원단위 데이터 | Sankey |
| KPI 캐스케이드 트리 | 운영→재무→밸류 인과 | 트리 정의 | 인터랙티브 트리 |

차트 설계 규칙은 별도 `dataviz` 가이드의 원칙(색 의미 일관성, 불확실성 표시, 라벨 직접 표기)을 따른다.

---

## 4. 분석 기법 카탈로그

### 4.1 가치평가
- DCF(FCFF, WACC, TV), 멀티플(PER/PBR/EV·EBITDA/EV·Sales), RIM, SOTP, 실물옵션(투자 유연성)
- **LBO 분석**: IRR/MOIC, 가치창출 요인 분해(EBITDA 성장 / 멀티플 확대 / 부채상환)
- 시장 기대 역산: 현재 주가가 내포하는 성장·ROIC 기대 추정 (reverse DCF)

### 4.2 재무 분석
- DuPont, ROIC 트리, 투하자본 계산(영업 접근법), 현금전환주기, 이익 품질(발생액), 비경상항목 정상화
- **회계 이슈**: 연결/별도, 지배주주 귀속, 리스·충당금, 환산손익, 재고평가 (비철금속은 재고평가 방식이 이익에 영향 — △ 도메인 전문가 확인)

### 4.3 인과추론 (AX → 성과)
| 기법 | 쓰임 | 비고 |
|---|---|---|
| 시차 도입 DiD (Callaway–Sant'Anna 등) | 도입 시점이 다른 기업 패널 | Python: `differences`, `diff-diff` ✓ ([설명](https://diff-diff.readthedocs.io/en/latest/index.html)); **R `did` 결과와 교차검증 필수** ✓ (한 비교에서 공변량 처리 차이로 계수가 크게 달랐다는 보고) |
| 이벤트 스터디 | 공시일 전후 초과수익률 | 시장모형·벤치마크 선택 민감 |
| 합성통제 / 합성 DiD | 도입 기업 소수일 때 | 단일 기업 사례 분석에 적합 |
| 매칭(PSM, IPW)·DML | 선택편향 완화 | 관측 변수 한계 명시 |
| Honest DiD | 평행추세 위반 민감도 | 결과 강건성 보고 |

### 4.4 예측·불확실성
- 시계열(ARIMA/ETS), 회귀 기반 시나리오, 원자재가·환율 확률과정, 몬테카를로, Sobol 민감도(SALib), 베이지안 업데이트(PyMC)

### 4.5 최적화
- 생산 스케줄링·자원배분(OR-Tools CP-SAT/MILP), AX 과제 포트폴리오 선택(예산 제약 하 NPV 최대화, 배낭 문제)

### 4.6 텍스트·NLP
- 공시·IR에서 AX/스마트팩토리 언급 추출, 밸류업 계획 항목 구조화, 컨퍼런스콜 톤 분석, 경쟁사 공시 비교

### 4.7 벤치마킹
- 동종업종·규모 매칭, 분위수 비교, 갭 분석(개선 여지 = 상위 사분위와의 차이)

---

## 5. 제조업 · 비철제련 도메인 (고려아연 계열 사례용 △)

> 도메인 사실은 전문가 검토와 회사 공시로 확인한 뒤에만 쓴다.

- 가치 민감 변수: **금속 시세(LME)**, **환율(원/달러)**, **제련수수료(TC/RC)**, **전력·연료비**, 부산물 가격
- 운영 KPI 후보: 금속 회수율, 부산물 회수, 전력 원단위, 설비 가동률, 정비 주기, 제품 품질 등급
- AX 후보 영역: 공정 모니터링·이상 탐지, 예지보전, 수율 최적화(공정제어), 에너지 최적화, 품질 예측
- 시뮬레이션 구조: `시세·환율·TC/RC 시나리오` × `AX 효과 분포` → NOPAT·FCF 분포 → 가치/PBR 범위 (시세 변동이 AX 효과보다 훨씬 클 수 있어 **분리 표시** 필요)

---

## 6. AX 효과에 대한 근거 현황 (서비스 기대치 설정용)

- **제조업 산업용 AI: J-curve** ✓ 미국 센서스 데이터 기반 연구는 도입 초기에 생산성·수익성이 오히려 떨어지고 이후 개선되는 패턴을 보고한다. 재고(WIP) 증가, 로봇 투자, 인력 조정 등 조정 비용이 원인으로 제시되며, 오래된 기업이 손실을 더 크게 겪는다. 예비(working paper) 단계. ([McElheran 외, Wharton Mack Institute PDF](https://mackinstitute.wharton.upenn.edu/wp-content/uploads/2025/04/McElheran-et-al.-Industrial_AI_April-20-2025.pdf))
- **혁신 채널** ✓ AI 투자 기업의 특허 증가를 보고한 Acharya 외 연구가 검색됨 ([PDF](https://w4.stern.nyu.edu/sternfin/vacharya/public_html/pdfs/working-papers/ai_innovation_public%20(1).pdf)). Babina 외 계열 연구(AI 투자와 기업 성장)는 검색에서 서지가 명확히 확인되지 않아 △.
- **국내 스마트공장** ✓(보도 기반)
  - 경남 439개사 분석: 품질 44.3%, 생산성 22.8% 향상, 원가 32.5% 감소 ([한국경제 2026](https://www.hankyung.com/amp/2026061600291)). 지자체 자체 분석이라 학술 엄밀성은 제한적.
  - 중소기업 패널(도입 302 vs 미도입 304) 분석에서 매출·부가가치가 더 크게 성장했다는 보도가 있으나 원 보고서 확인 필요(△).
  - 일부 연구는 영업이익에는 통계적 유의성이 부족하거나 부정적 영향을 보고 → **지표에 따라 결과가 갈림**.
- **공백**: 상장 제조사의 ROA·Tobin's Q·PBR에 대한 AX/스마트공장 효과를 직접 다룬 국내 논문은 이번 검색에서 확인되지 않음 → **본 프로젝트의 연구 기여 지점**(RISS·DBpia·KCI에서 추가 검색 필요).

**설계 시사점**: 서비스는 "AX는 반드시 가치를 올린다"가 아니라, **"어떤 조건에서 얼마나, 언제부터 효과가 나는지"를 분포와 시차로 제시**해야 한다. 초기 손실 구간(J-curve 하단)을 시나리오에 반영한다.

---

## 7. 한국 밸류업 제도 맥락 ✓

- 기업가치 제고 계획은 **자율 공시**이며 달성 실패에 제재는 없으나, 허위 공시는 일반 공시와 같이 불성실공시법인 지정 대상이다 ([신김 뉴스레터](https://shinkim.com/kor/media/newsletter/2475), [KRX FAQ](https://kind.krx.co.kr/external/dst/valueupNotice/11058/[%EB%B3%84%EC%B2%A83]%20%EA%B8%B0%EC%97%85%EA%B0%80%EC%B9%98%20%EC%A0%9C%EA%B3%A0%20%EA%B3%84%ED%9A%8D%20%EA%B0%80%EC%9D%B4%EB%93%9C%EB%9D%BC%EC%9D%B8%20FAQ.pdf)).
- 공시 구성은 대체로 **기업개요 → 현황진단 → 목표설정 → 계획 수립 및 이행평가 → 소통**이며, 현황진단에는 부문별 손익·재무지표 추이·경쟁사 비교가 담긴다 ([스마트투데이](https://www.smarttoday.co.kr/ko-kr/articles/51250)).
- 목표 예: 3년 내 ROE 15%·주주환원율 30%·PBR 1배 이상 (키움증권 사례, 위 기사).
- 위 자료는 2024년 전후 기준이므로 **현행 가이드라인·개정 여부를 거래소 최신 자료로 확인**한다.
- **설계 반영**: 리포트 구조를 이 5단 구성에 맞추면, 의뢰 기업이 결과를 곧바로 밸류업 공시 초안으로 쓸 수 있다.

---

## 8. 주요 문헌 목록

### 8.1 가치평가·가치경영
- △ Koller, Goedhart, Wessels (McKinsey), *Valuation: Measuring and Managing the Value of Companies* (Wiley, 최신판)
- △ Damodaran, *Investment Valuation*; 업종별 베타·ERP·멀티플 공개 데이터셋 (NYU Stern 개인 페이지)
- △ Stewart, *The Quest for Value* (EVA)
- △ Rappaport, *Creating Shareholder Value*
- △ Mauboussin & Rappaport, *Expectations Investing* (시장 기대 역산)
- △ Kaplan & Norton, *The Balanced Scorecard* / *Strategy Maps*
- △ Dixit & Pindyck, *Investment under Uncertainty* (실물옵션)
- △ Ohlson (1995), 잔여이익모형 논문 (*Contemporary Accounting Research*)

### 8.2 재무이론·지배구조
- △ Modigliani & Miller (1958); Jensen & Meckling (1976); Jensen (1986, 잉여현금흐름 대리비용)
- △ Black, Jang, Kim (2006), "Does Corporate Governance Predict Firms' Market Values? Evidence from Korea", *J. of Law, Economics, & Organization* — 한국 지배구조와 기업가치

### 8.3 인과추론
- △ Callaway & Sant'Anna (2021), "Difference-in-Differences with multiple time periods", *J. of Econometrics*
- △ Goodman-Bacon (2021), 시차 도입 TWFE 편의
- △ Sun & Abraham (2021); de Chaisemartin & D'Haultfœuille (2020)
- △ Abadie, Diamond, Hainmueller (2010), 합성통제
- △ Rambachan & Roth (2023), Honest DiD
- △ Chernozhukov 외 (2018), Double/Debiased ML
- △ MacKinlay (1997), 이벤트 스터디 리뷰 (*J. of Economic Literature*)

### 8.4 AI·디지털과 기업 성과
- △ Brynjolfsson, Rock, Syverson (2021), "The Productivity J-Curve", *AEJ: Macroeconomics*
- ✓ McElheran 외, 산업용 AI 도입과 생산성 (working paper, 위 링크)
- ✓ Acharya 외, AI와 혁신(특허) (working paper, 위 링크)
- △ Bloom & Van Reenen (2007), 경영 관행 측정, *QJE*
- △ Brynjolfsson & McElheran (2016), 데이터 기반 의사결정 확산, *AEA P&P*

### 8.5 운영·제조
- △ Nakajima, *TPM*; Womack & Jones, *Lean Thinking*; Goldratt, *The Goal*
- △ ISA-95, ISO 22400 표준 문서

### 8.6 LLM·평가
- ✓ RAGAS: Es 외, "Ragas: Automated Evaluation of Retrieval Augmented Generation" ([arXiv 2309.15217](https://arxiv.org/html/2309.15217v2))
- ✓ 금융 RAG 검색 개선 ([arXiv 2404.07221](https://arxiv.org/pdf/2404.07221))
- △ Hu 외 (2021) LoRA; Dettmers 외 (2023) QLoRA; Rafailov 외 (2023) DPO; Zhou 외 (2023) LIMA

---

## 9. 툴 · 라이브러리

| 영역 | 후보 | 비고 |
|---|---|---|
| 공시 수집 | OpenDartReader, dart-fss ✓ | DART API 키 필요. 요청 한도는 공식 공지 확인 ✓(문서마다 상이) |
| 시장 데이터 | pykrx, FinanceDataReader (△) | 라이선스·이용약관 확인 |
| 상용 데이터 | FnGuide, KIS-Value 등 | 라이선스·예산 |
| 분석 | pandas/polars, statsmodels, linearmodels, pyfixest(△), scipy | |
| 인과추론 | differences, diff-diff ✓, DoWhy/EconML(△); **R `did` 교차검증** | |
| 시뮬레이션 | numpy, SALib(Sobol), PyMC | |
| 최적화 | OR-Tools | |
| 저장 | PostgreSQL(+pgvector) 또는 DuckDB + Qdrant | 고객별 분리 |
| 오케스트레이션 | Dagster / Prefect / Airflow, dbt | 데이터 계보 |
| LLM 서빙 | vLLM(△) | 양자화 지원 |
| 튜닝 | PEFT, TRL, Unsloth, LLaMA-Factory, Axolotl (△) | `docs/llm-tuning-plan.md` |
| 임베딩·리랭커 | BGE-M3 및 bge-reranker 계열, 한국어 특화 임베딩(KURE 등) (△) | 한국어 검색 성능 자체 평가 |
| 평가 | RAGAS ✓, 자체 클레임 검증기 | |
| 실험관리 | MLflow, Weights & Biases | |
| 시각화 | Plotly, Altair, D3 | |
| 앱·리포트 | Streamlit/Dash/Next.js, Quarto, python-docx, WeasyPrint | |
| MCP/연동 | OpenDART MCP 서버 오픈소스 존재 ✓ (참고용) | 신뢰성 검증 전 사용 금지 |
