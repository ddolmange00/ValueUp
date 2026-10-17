# ValueUp

제조 기업의 기존 강점에 AX(AI 전환)를 접목했을 때 기업가치(ROIC, PBR, PER)가 어떻게 달라지는지를 근거와 함께 정량화하는 컨설팅 시스템. 첫 대상은 고려아연이며, 교수님과 진행하는 기업가치 제고 연구와 함께 개발한다.

산출물은 경영 개선 분석이며 투자 권유가 아니다. 의뢰자와 목적은 모든 산출물에 표시한다.

## 구성

| 경로 | 내용 |
|---|---|
| `apps/studio` | ValueUp Studio 웹 앱(React + TypeScript). 데이터 입력부터 진단·시나리오·리포트·감사, LLM 런타임·평가·튜닝·인프라 화면까지 |
| `services/valueup/pipeline` | 문서 파이프라인: 해시, 파싱, 정제, 분류, 고지 탐지, 개체, 청크, 증거 등급·라우팅 |
| `services/valueup/engine` | 가치 동인 모형, 몬테카를로 시뮬레이션, 가치평가 도구 |
| `services/valueup/adapters` | stockbot-v3 읽기 전용 어댑터(DART TTM·KIS 시세 → 기업 팩 값) |
| `services/valueup/verifier` | 리포트 문장의 수치·인용·귀속 검증기 |
| `services/annotations` | 주장 골드 주석(평가 전용) |
| `contracts` | 엔진 입력·과제 카탈로그·Python/TS 패리티 테스트 벡터 |
| `prototype` | 주총 밸류업 엔진·가치 동인 트리 원본 프로토타입(단일 HTML) |
| `docs` | 설계 문서 |

## 빠른 시작

```bash
# 계산 엔진·파이프라인
cd services && pip install -e '.[dev]' && python -m pytest -q

# 스튜디오
cd apps/studio && npm install && npm run dev        # http://localhost:5173
npm run build:preview                               # dist-preview/index.html (단일 파일)
```

## 문서

| 문서 | 내용 |
|---|---|
| [`docs/system-map.html`](docs/system-map.html) | **전체 목표 구조도 (한 장)**: 데이터 → stockbot(읽기만) → 엔진 → A100 LLM → 화면, 데스크 쓰임, LLM 배치, 해외 피어·백테스트·예측 |
| [`docs/business-plan-v1.md`](docs/business-plan-v1.md) | **교수님 기획서 v1**: 제조업 포트폴리오 밸류업 엔진, 고려아연 데모, 5개 모듈, 사업 모델 |
| [`docs/data-integration-stockbot.md`](docs/data-integration-stockbot.md) | stockbot-v3(KIS·OpenDART·SEC) 데이터 연결 설계 |
| [`docs/engine-redesign-plan.md`](docs/engine-redesign-plan.md) | **주총 밸류업 엔진 재설계**: 교수님 피드백, 동인 선별, MBK 관점, 공약 카드, 스튜디오 구현 방식 |
| [`docs/system-specification.md`](docs/system-specification.md) | **서비스 기능·개발 명세서**: 설계 근거, 차별성, 정확성 장치, 기능·분석 방법론·AI 엔진·개발 명세, 구현 현황 |
| [`docs/service-design.md`](docs/service-design.md) | 마스터 설계: 완성 형태, 워크플로, 아키텍처, 모듈, 데이터, 거버넌스 |
| [`docs/studio-screens.md`](docs/studio-screens.md) | 스튜디오 화면 44개 경로 명세와 출처 표시 규칙 |
| [`docs/pipeline-spec.md`](docs/pipeline-spec.md) | 문서 파이프라인·계산 엔진·검증기·LLM 런타임 명세와 실행 결과 |
| [`docs/local-session-plan.md`](docs/local-session-plan.md) | 로컬 세션(A100 1장) 작업 순서와 완료 기준 |
| [`docs/knowledge-base.md`](docs/knowledge-base.md) | 용어, 프레임워크, 분석 기법, 문헌 |
| [`docs/llm-tuning-plan.md`](docs/llm-tuning-plan.md) | 로컬 LLM 선택·튜닝·평가 |
| [`docs/feasibility-and-demo-plan.md`](docs/feasibility-and-demo-plan.md) | 공개 데이터 가능성 평가, 인프라, 데모 계획 |
| [`docs/value-up-research-outline.md`](docs/value-up-research-outline.md) | 연구 설계 |

## 데이터 원칙

- 원본 자료는 `data/raw/`에 두고 저장소에 넣지 않는다(gitignore).
- 모든 수치는 출처 등급(A 공시·규제기관, B 언론·IR, C 이해관계 출처, D 팀 가정, SYN 합성)을 가진다. C등급 수치는 주장으로만 등록한다.
- `DEMO-S1`은 합성 데이터로 만든 시연 워크스페이스이며 실존 기업과 무관하다.

## 설계서와 서비스 화면 시안

| 파일 | 내용 |
|---|---|
| [`showcase/blueprint.html`](showcase/blueprint.html) | **통합 설계서 (한 페이지)**: 기획서, 설계 원칙, L0~L6 아키텍처, 공개 데이터 27종과 수집 경로, stockbot 관계(필요성·계층 매핑·쓰임), 엔진 수식, 알고리즘, LLM 런타임·튜닝 로직, 검증, 구현 현황 |
| [`showcase/index.html`](showcase/index.html) | 고려아연 밸류업 시나리오 화면 시안 11개: 본업 기준가치(크루서블 별도), 방안 다섯 가지, 성장형 AX(성과 공유), 중동 JV, 예측 시나리오, 함께 정할 질문. 숫자마다 근거(출처·계산 과정) 패널 |

두 파일 모두 `contracts/kz-agm-pack.json`을 인라인해 브라우저에서 엔진을 계산하는 단독 HTML이다. 설계서 11.1절에는 서비스 화면 시안, 분석 작업대(Studio), 전체 구조도, 원본 엔진·트리 프로토타입이 내장되어 있어 다른 파일 없이 탭으로 바로 실행된다. 수정은 `showcase/template.html`, `showcase/blueprint.template.html`에서 하고, Studio를 최신으로 넣으려면 `apps/studio`에서 `npm run build:preview`를 먼저 실행한 뒤 `python3 showcase/build.py`로 다시 만든다.
