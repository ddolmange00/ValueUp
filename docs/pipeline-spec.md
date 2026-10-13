# 처리 파이프라인 명세 (pipeline-0.3.0 · engine-0.4.1 · verifier-0.2.0)

데이터가 들어와서 리포트 문장이 되기까지의 처리 단계, 계약(스키마), 실패 정책, 그리고 이번 세션에서 실제로 돌린 결과를 정리한다. 화면은 [`studio-screens.md`](studio-screens.md), 모델 설계는 [`llm-tuning-plan.md`](llm-tuning-plan.md)를 본다.

---

## 0. 전체 구조

```
[원본] PDF·HTML·공시 API
   │  services/valueup/pipeline   (문서 파이프라인, CPU)
   ▼
DocumentRecord + Chunk ──► 임베딩·인덱스 (GPU0, 대기) ──► 근거 검색(S4)
   │
   ├─► 주장 레지스터 (Claim) ─── 사람 주석 → 이후 추출 모델
   │
[재무·시세] OpenDART·KRX (대기)
   │  services/valueup/engine     (계산 엔진, CPU)
   ▼
RUN-… 실행 결과 (분포·브릿지·민감도) ──► 툴 실행(S5)
   │
   ▼
문장 작성(S6) ──► services/valueup/verifier (S7) ──► 리포트 · 감사 기록
```

원칙은 세 가지다.
1. **숫자는 엔진에서만 나온다.** 언어 모델은 숫자를 계산하거나 기억에서 꺼내지 않고, 실행 결과(`RUN-…`)나 등록된 근거(`FIN-…`, `CLM-…`)에서 복사한다.
2. **사실은 검색으로, 행동은 튜닝으로.** 회사 수치는 모델 가중치에 넣지 않는다.
3. **모든 단계는 기록된다.** 입력 해시, 구현 버전, 소요 시간, 실패 사유를 남겨 같은 입력으로 같은 결과를 재현한다.

## 1. 문서 파이프라인

`python -m valueup.pipeline.run --in ../data/raw/kz --out ../data/processed/kz`

| # | 단계 | 구현(현재) | 입력 → 출력 | 실패·예외 처리 |
|---|---|---|---|---|
| 1 | receive | 파일 메타데이터 | 파일 → 크기·이름 | 어느 단계든 예외가 나면 그 문서만 실패로 기록하고 나머지는 계속 |
| 2 | hash | SHA-256 | 바이트 → `sha256`, `DOC-<앞 6자리>` | 해시가 문서 ID와 감사 계보의 기준. 중복 수집 제거는 수집기 연결 때 추가 |
| 3 | parse | poppler `pdftotext -layout`, `pdfinfo` | PDF → 페이지별 텍스트, 문서 정보 | 스캔본(텍스트 없음) OCR은 로컬 단계에서 추가 |
| 4 | clean | 규칙 v0.3 | 페이지 → 머리글·바닥글·URL·페이지 번호 제거 | 제거 줄 수 기록(`boilerplate_lines_removed`) |
| 5 | detect_lang | 한글·라틴 문자 비율 | 텍스트 → `ko`/`en` | — |
| 6 | column_fix | 줄 끝 한글 잔여 토큰 제거 | 2단 편집 PDF의 옆 단 조각 제거 | 저작권 고지 줄은 건드리지 않음(고지 탐지 보존) |
| 7 | classify | 규칙 v0.3 | 텍스트·메타 → 문서 유형, 발행 주체, 발행 주체 유형 | 판단 불가 시 `unknown` |
| 8 | disclosures | 규칙 v0.2 | 정제 페이지 → 고지 목록(근거 문구·페이지) | 공매도 포지션, AI 학습 금지, 재배포 금지, 의견 고지, 전망 고지, 투자 권유 아님 |
| 9 | date | 규칙 v0.2 | 본문·문서 정보 → 발행일과 그 근거 | 본문에 없으면 파일 메타데이터 날짜를 쓰고 근거를 표시 |
| 10 | entities | 사전 + 정규식 v0.2 | 텍스트 → 기업·인물·기관·금액·날짜 빈도 | — |
| 11 | chunk | 문단 묶기 v0.2(목표 700자, 최대 1,200자) | 페이지 → `Chunk`(문서·페이지·순번) | 페이지 경계를 넘지 않음 |
| 12 | grade_route | 증거 정책 v0.3 | 분류·고지 → 등급, 등급 사유, 라우팅 | 아래 1.2 |
| 13 | embed | GPU0 임베딩 모델 | Chunk → 벡터 | **대기**: 후보 평가 후 확정 |
| 14 | index | pgvector + BM25 | 벡터·토큰 → 하이브리드 인덱스 | **대기** |

### 1.1 계약 (`services/valueup/contracts.py`)

- `DocumentRecord`: `id, sha256, file_name, title, publisher, publisher_type, doc_type, lang, published_at, published_at_source, retrieved_at, source_url, pages, bytes, chars, boilerplate_lines_removed, grade, grade_reasons, routing, disclosures, entities, chunks, stages`
- `Chunk`: `id, doc_id, page, ordinal, text, chars`
- `Claim`: `id, doc_id, page, kind, speaker, subject, text_ko, quote, numbers, status, status_note, primary_evidence, topics, hypotheses, related, annotator`
- `StageResult`: `stage, status(ok|warn|skipped|failed|pending), ms, impl, detail`

### 1.2 증거 등급과 라우팅

| 조건 | 등급 | 라우팅 |
|---|---|---|
| 규제기관 발행 또는 공시 원문 | A | facts-store, claims-register |
| 언론 보도 | B | claims-register, context |
| 회사 IR(감사 전 수치 가능) | B | facts-store, claims-register |
| 분쟁 당사자, 옹호 단체, 투자 리서치, 발행 주체 미표기 | C | claims-register |
| 발행자 공매도 포지션 고지 | C로 강제 | — |
| AI 학습 금지 고지 | 유지 | + exclude-from-training |
| 팀 가정 | D | 가정 표 |
| 합성 시연 데이터 | SYN | 시연 워크스페이스 전용 |

C등급 수치는 사실 저장소(facts-store)에 들어가지 않는다. 리포트에서는 발화 주체를 밝힌 문장으로만 쓰고, 검증기가 이를 강제한다.

### 1.3 주장 레지스터

- 유형: 사실 주장(fact), 의혹 제기(allegation), 해석(interpretation), 의견(opinion), 전망(forecast), 요구(demand), 당사자 입장(position)
- 상태: 1차 근거 미확보(unverified), 검증 가능·수집 대기(verifiable), 확인됨(confirmed, A등급 근거 연결), 상충(conflicting), 절차 진행 중(pending_proceeding), 판단 유보(reserved), 검증 대상 아님(not_verifiable)
- 현재는 애널리스트 골드 주석(`services/annotations/kz_claims.gold.json`, kz-gold-0.1)이다. 이 주석은 이후 추출 모델의 **평가 전용** 정답으로 쓰고 학습에는 넣지 않는다.

### 1.4 이번 세션 실행 결과 (`PIPE-261013-1023`)

문서 5건, 청크 66개(평균 551자), 실패 0건, 임베딩·인덱스 단계는 대기.

| 문서 ID | 발행 | 유형 | 등급 | 탐지된 고지 | 라우팅 | 청크 |
|---|---|---|---|---|---|---|
| DOC-C1E473 | Iceberg Research | 리서치 | C | 공매도 포지션, 의견, 전망, 투자 권유 아님, 재배포 금지 | claims-register | 34 |
| DOC-974F77 | 발행 주체 미표기 | 성명서 | C | — | claims-register | 7 |
| DOC-CA130B | 영풍·MBK파트너스 | 성명서 | C | — | claims-register | 6 |
| DOC-7F7097 | KBS 뉴스 | 보도 | B | AI 학습 금지, 재배포 금지 | claims-register, context, exclude-from-training | 9 |
| DOC-A13662 | CORI | 보도자료 | C | 재배포 금지 | claims-register | 10 |

주장 24건 중 상충 1쌍: TMC 투자 금액(CLM-017 8,500만 달러 vs CLM-021 약 1,800억원). 원 단위 환산 시 1,148–1,190억원으로 51–57% 차이가 나며, 원인을 확인하기 전까지 어느 쪽도 분석 입력으로 쓰지 않는다.

원본 파일은 저장소에 넣지 않는다(`data/raw/`는 gitignore). 저장소에는 처리 결과의 메타데이터와 짧은 인용만 들어간다.

## 2. 계산 엔진

### 2.1 가치 모형

- 가치 동인 공식: `EV = IC × (ROIC − g) / (WACC − g)`
- 내재 PBR: `(EV + 비영업자산 × 인식률 − 순차입금) / 자기자본 장부가`
- 원가 라인 동인 모형: AX 과제는 원가 항목(전력·원료·약품·정비·물류), 생산량, 부산물 회수, 가격 프리미엄, 재고일수(DIO)에 작용한다.
- 진단 도구: DuPont 5요소와 ROE 변화 로그 분해, EVA, 역DCF(시가가 내재한 ROIC), RIM, SOTP, 풋볼필드, WACC×g 민감도, 피어 PBR–ROE 회귀.

### 2.2 몬테카를로 (`engine/simulate.py`)

| 항목 | 설정 |
|---|---|
| 표본 | N=10,000, seed 42, 10년 + 영구가치 |
| 과제 성공 | 과제별 베르누이 |
| 효과·투자비 | 삼각분포(최소·최빈·최대) |
| 시간 구조 | 도입 지연, 램프업, 도입 첫해 조정 비용(J-curve) |
| 시장 여건(선택) | 마진·WACC·g 변동을 AX 효과와 분리해 추가 |
| 산출 | 가치 증분·NPV·PBR 분포, P(PBR≥1), P(NPV>0), 가치 브릿지(과제별 + 자본배분·자본비용·시장), 토네이도(1변수), 스피어만 순위 상관, 연도별 ROIC 팬, 수렴 진단 |

과제 간 상관은 아직 반영하지 않는다(독립 추출). 리포트 부록에 한계로 적는다.

### 2.3 이식과 패리티

브라우저 미리보기용 TypeScript 포트(`apps/studio/src/engine`)는 Python 엔진과 같은 테스트 벡터(`contracts/engine-vectors.json`)로 결과 일치를 확인한다. 이후 Rust 핫패스를 넣을 때도 같은 벡터를 기준으로 쓴다.

### 2.4 DEMO-S1 결과 (합성)

기준선: ROIC 6.29%, WACC 7.79%, 내재 PBR 0.684, 시장 PBR 0.60.

| 시나리오 | 실행 ID | 내재 PBR P50 | P(PBR≥1) |
|---|---|---|---|
| SC-01 AX 우선 과제 6개 | RUN-261013-0412 | 0.802 | 0% |
| SC-02 AX 전체 11개 | RUN-261013-0415 | 0.857 | 0% |
| SC-03 밸류업 통합안 | RUN-261013-0417 | 0.949 | 35% |
| SC-04 하방 점검 | RUN-261013-0419 | 0.820 | 9% |

AX만으로는 1배에 닿지 않고, 비영업자산 현금화와 자본비용 개선을 함께 해야 확률이 의미 있게 올라간다는 것이 합성 사례의 결론이다. 실제 기업에 대한 결론이 아니다.

## 3. 검증기 (`verifier/numeric.py`, TS 포트 동일 규칙)

문장 하나를 받아 수치 언급과 인용을 뽑고 등록된 근거와 대조한다.

| 판정 | 조건 |
|---|---|
| PASS | 수치가 모두 인용 근거의 값과 반올림 허용 범위 안에서 일치, 또는 수치 없이 귀속 요건 충족 |
| NO_CITATION | 수치가 있는데 인용이 없음 |
| UNKNOWN_REF | 등록되지 않은 근거 ID 인용 |
| MISMATCH | 인용 근거에 일치하는 값이 없음(예: 실제 6.29%를 "6.2%"로 쓴 경우) |
| ATTRIBUTION | C등급 근거만 인용했는데 발화 주체 표현("…라고 주장한다", "…에 따르면" 등)이 없음 |

수치 추출은 %, %p, bp, 배(x), 억원·조원·'조 억원', 만·억 달러, 영문 표기(KRW billion, $ mn/bn)를 인식한다. 허용 범위는 표기된 자릿수의 반올림 범위다. 차단된 문장은 S6로 돌아가 해당 문장만 재작성하고(최대 2회), 그래도 실패하면 삭제하고 "확인 불가"로 표기한다.

## 4. LLM 런타임 (S0–S9, 설계)

| 단계 | 역할 | 위치 | 지연 예산 p50 / p95 |
|---|---|---|---|
| S0 접수·권한 | 사용자·워크스페이스 권한, 테넌트 필터 고정 | CPU | 4ms / 9ms |
| S1 사전 정책 검사 | 매매 권유 요청, 비공개 정보 요구, 개인정보 판정 | CPU | 10ms / 22ms |
| S2 의도 라우팅 | 사실 조회·계산·해석·권고·문서 탐색·범위 밖 | GPU0 | 15ms / 30ms |
| S3 플래닝 | 하위 질문과 툴 호출 순서를 JSON 계획으로 | GPU0 | 450ms / 900ms |
| S4 근거 검색 | BM25 + 임베딩, 리랭커로 8개, 워크스페이스·등급·기간 필터 | GPU0 | 110ms / 220ms |
| S5 툴 실행 | 계산 엔진 호출, 결과에 실행 ID | CPU | 40ms / 6.0s |
| S6 작성 | 근거·툴 결과로만 문장 작성, 문장마다 근거 ID | GPU0 | 1.2s / 3.2s |
| S7 클레임 검증 | 결정적 검증기 + (선택) 함의 판정 | CPU | 20ms / 150ms |
| S8 사후 정책 | 투자 권유 표현, 단정 표현, 개인정보 마스킹 | CPU | 5ms / 12ms |
| S9 응답·기록 | 답변·근거 패널·실행 ID, 버전·해시 감사 기록 | CPU | 3ms / 8ms |

전체 예산은 p50 1.9초, p95 10.6초다. 시뮬레이션이 필요한 질문(S5 정식 실행)이 p95를 결정한다.

## 5. 재현 명령

```bash
cd services
pip install -e '.[dev]'
python -m pytest -q                                   # 29 tests
python -m valueup.pipeline.run --in ../data/raw/kz --out ../data/processed/kz
python scripts/build_fixtures.py                      # apps/studio/src/data/* 갱신
```

파이프라인을 다시 돌리면 실행 ID(`PIPE-…`)가 바뀌고, 감사 추적의 시각도 그 실행에 맞춰 다시 계산된다.
