# AGENTS.md — pixel-office 에이전트 지침

<!-- td-agent-instructions:start -->
<!-- td-agent-instructions:version=3 -->

## Working with td

td keeps task context durable across sessions. In a new context, run `td usage --new-session -q` to see current work.

Use your judgment about how much tracking a task needs. For substantive work: `td start <id>`, record progress with `td log`, hand off with `td handoff <id>`, then `td review <id>`.

Closing needs a review. Say who did it (default trusted mode; delegated/strict allow only the first):

- independent session: `td approve <id> --reason "..."`
- a sub-agent: `td approve <id> --reviewed-by "<who>"`
- you: `td approve <id> --self-review --reason "..."`

Prefer a reviewer with its own `TD_CONTEXT_ID`; never name one who did not review.

Run `td usage` or `td <command> --help`.

<!-- td-agent-instructions:end -->

이 문서는 이 프로젝트에서 작업하는 모든 AI 코딩 에이전트(Claude Code, Codex 등)가 따르는 단일 지침입니다. `CLAUDE.md`는 이 문서를 가리키는 포인터일 뿐이므로, 변경은 항상 이 파일에서 수행합니다.

## 프로젝트 개요

**pixel-office** — React + TypeScript + Vite 기반 브라우저 앱으로, **코딩 에이전트(Claude Code 등)의 상태를 픽셀 캐릭터로 시각화**합니다. 오피스·가구·경로 탐색·좌석·사회적 버블은 모두 에이전트 상태를 표현하는 도구이며, 게임이 아니라 **관찰(observability) 도구**입니다.

### 기술 스택
- pnpm 9.15.5 workspace (`apps/*`, `packages/*`, `demo/*`)
- React 19, TypeScript, Vite, Phaser 4
- 웹 앱 패키지: `@pixel-office/web`

### 디렉토리 개요
- `apps/web/src/app`, `apps/web/src/host` — 서비스 화면과 에이전트 이벤트 수신
- `demo/*` — 데모별 독립 앱, `demo/shared`는 데모 전용 시나리오
- `packages/office-core` — 순수 타입·이동 경로·점유·레이아웃 생성
- `packages/office-engine` — Phaser·말풍선·이동 controller·React 캔버스
- `packages/office-assets` — 공용 public 에셋·맵·폰트·생성 스크립트
- 각 패키지의 `tests/` — 해당 기능 회귀 검사
- `memory/`, `docs/` — 프로젝트 문서

루트에서 `pnpm dev`(서비스), `pnpm dev:demos`(데모), `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm typecheck`를 실행합니다. 패키지는 공개 exports로 소비하며 서비스·공유 코드에서 데모 소스를 import하지 않습니다.

v2의 새 디렉토리 구조는 [`memory/architecture.md`](memory/architecture.md) 참고.

## 작업 시작 전 반드시 읽어야 할 문서

중대한 작업을 시작하기 전에 항상 `memory/` 아래 문서를 먼저 확인하고, 사실이 바뀌면 함께 갱신합니다.

- [`memory/pnpm-monorepo.md`](memory/pnpm-monorepo.md) — pnpm workspace 구조·실행·의존성 관리 규칙.
- [`memory/project-goal.md`](memory/project-goal.md) — 프로젝트의 불변 목표와 모든 설계 결정에 미치는 함의.
- [`memory/project-constraints.md`](memory/project-constraints.md) — 규모(~100 에이전트), 배포 타깃, 맵 저작 모델, 마이그레이션 방침.
- [`memory/engine-research.md`](memory/engine-research.md) — Phaser / PixiJS / Excalibur 등 2D 엔진 평가와 현재 추천 순위.
- [`memory/architecture.md`](memory/architecture.md) — v2 재작성을 위한 디렉토리/레이어 구조(Host ↔ Bridge ↔ Game + Pure Domain 허브) 제안.
- [`memory/work-guide.md`](memory/work-guide.md) — v2 작업 순서와 우선순위. GitHub 이슈 번호와 일치하는 작업 목록 포함.
- [`memory/v2-gaps.md`](memory/v2-gaps.md) — v2 스택 머지 이후 계획 대비 갭 분석. 후속 GitHub 이슈의 원본.
- [`memory/tiled-schema.md`](memory/tiled-schema.md) — Tiled 맵 레이어·타일셋 규약 (v2 Phaser + Tiled 파이프라인).
- [`memory/stacked-pr-workflow.md`](memory/stacked-pr-workflow.md) — Stacked PR 머지 시 충돌 방지 가이드 (squash merge + chained branches 문제와 대응).
- [`memory/phaser-react-lifecycle-notes.md`](memory/phaser-react-lifecycle-notes.md) — React route/HMR/StrictMode와 Phaser Scene/Tween/Texture 생명주기 충돌 주의사항.
- [`memory/demo-routes-and-canvas-controls.md`](memory/demo-routes-and-canvas-controls.md) — demo route 목록, floating navigation, 공통 Phaser canvas toolbar 규칙.
- [`memory/phaser-depth-and-pathfinding-notes.md`](memory/phaser-depth-and-pathfinding-notes.md) — Phaser depth 정렬, 가구 footprint, 동적 장애물, 경로 재계산, 좌석 상태 규칙.
- [`memory/canvas-rendering.md`](memory/canvas-rendering.md) — 게임 캔버스 줌/픽셀 매치 현재 파이프라인과 한계, 관련 설정이 있는 파일 위치.
- [`memory/speech-bubble-and-random-demo-rules.md`](memory/speech-bubble-and-random-demo-rules.md) — 말풍선 렌더링·텍스트 스트리밍·랜덤 오피스 이동/resize 규칙.
- [`memory/fs-pixel-sans-sizing.md`](memory/fs-pixel-sans-sizing.md) — FS Pixel Sans의 내부 격자와 CSS/Phaser 폰트 크기 선정 기준.
- [`memory/munder-difflin-design-assets.md`](memory/munder-difflin-design-assets.md) — Munder Difflin의 목표·구조·디자인 자산·라이선스와 재사용 판단.
- [`memory/pixel-agents-assets.md`](memory/pixel-agents-assets.md) — Pixel Agents 원본 에셋 이관 범위와 기존 카탈로그의 형식 차이.

- [`memory/interior-assets-compatibility.md`](memory/interior-assets-compatibility.md) — Downloads/Interior 에셋 크기 실측과 16px 타일 호환성 조사.

- [`memory/pixtuoid-agent-status-display.md`](memory/pixtuoid-agent-status-display.md) — Pixtuoid의 에이전트 상태 모델·포즈 파생·시각 채널과 pixel-office 비교.
- [`memory/pixtuoid-resize-relayout.md`](memory/pixtuoid-resize-relayout.md) — Pixtuoid의 리사이즈 감지, `(w, h, seed)` 레이아웃 memo, 비감소 수용 인원 규칙.
- [`memory/pixel-agents-assets-and-layout.md`](memory/pixel-agents-assets-and-layout.md) — pixel-agents 가구 manifest 해석·배치/이동 제약과 pixtuoid 규칙 기반 오피스 생성(`/demo/pixel-agents-office`).

미래의 에이전트가 알아야 할 프로젝트 수준의 사실(아키텍처 결정, 마이그레이션 상태, 외부 제약 등)을 새로 알게 되면 `memory/<topic>.md`를 추가하고 여기에 링크합니다.

- [`memory/plans/pixtuoid-feature-port.md`](memory/plans/pixtuoid-feature-port.md) — Pixtuoid 전체 기능 이식 계획, 웹 구현 제약, 호스트 구성과 단계별 수용 기준.

## 작업 규칙

- **문서는 한글, 파일명·디렉토리명은 영문**: 모든 문서(`.md`, 주석이 아닌 설명 텍스트, `memory/*.md`, PR·커밋 본문 설명 등)는 **한글로 작성**합니다. 반면 **파일명·디렉토리명·식별자·코드·커밋 메시지 제목**은 **영문**으로 유지합니다. (예: `memory/engine-research.md` ✅ / `memory/엔진-조사.md` ❌)
- **그래프·다이어그램은 Mermaid 사용**: 아키텍처, 데이터 흐름, 의존 관계, 시퀀스, 상태 머신 등 그래프가 필요한 경우 Markdown 코드블록( ```` ```mermaid ```` )에 **Mermaid 문법**으로 작성합니다. ASCII 아트나 이미지 파일은 꼭 필요한 경우(스크린샷 등)에만 사용.
- **대화 언어**: 사용자는 한글로 씁니다. 대화 응답도 한글로, 단 코드·식별자는 영문 유지.
- **간결한 응답**: 짧게 답하고, 마무리 요약이나 변경 사항 되풀이는 생략.
- **최소 범위**: 요청 범위만 수정, 요청하지 않은 리팩토링·추상화·일반화 금지.
- **이모지 지양**: 사용자가 명시적으로 요구하지 않는 한 코드나 대화에 이모지를 사용하지 않습니다.
- **꼭 필요한 주석만**: 식별자가 *무엇*을 하는지 설명하므로, 주석은 *왜*(숨겨진 제약, 우회 로직, 불변식 등)에만 씁니다.
- **파괴적 동작 전 확인**: `git reset --hard`, 강제 푸시, 요청 범위 밖의 파일 삭제 등은 반드시 사용자에게 먼저 확인합니다.

## Git / 브랜치

- 현재 활성 브랜치: `v2` (2026-04-21 생성, 엔진/맵 리팩토링용).
- `main`은 v2 이전의 안정 상태.
- 명시적 요청이 없으면 푸시·PR 생성 금지.

## 테스트 현실

충돌 이동의 최소 회귀 검사는 `pnpm test`로 실행합니다. Phaser tween·타이머를 대체한 controller 검사이므로 실제 렌더링 검증은 포함하지 않습니다. 시각적 검증은 `pnpm dev`로 브라우저에서 실행해 변경 사항을 사용해봅니다. 시각적으로 확인 불가능한 변경이라면 "성공"이라고 주장하지 말고 그 사실을 명시합니다.

- [`memory/td-implementation-audit.md`](memory/td-implementation-audit.md) — 열린 td 작업의 구현 필요 여부·현재 코드 근거·순차 구현 계획.

- [`memory/local-agent-collector.md`](memory/local-agent-collector.md) — Claude hook 수집기 실행·연결 계약·검증과 제한.
