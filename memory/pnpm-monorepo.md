# pnpm 모노레포 구성

2026-10-15, epic #46에서 서비스·데모·공유 기능을 분리했다. pnpm 9.15.5를 사용한다.

| 위치 | 패키지 | 책임 |
|---|---|---|
| `apps/collector` | `@pixel-office/collector` | Claude hook 수신·상태 정규화·로컬 SSE 제공 |
| `apps/asset-gallery` | `@pixel-office/asset-gallery` | 공용 에셋 파일 카테고리·검색·갤러리·상세 미리보기 |
| `apps/web` | `@pixel-office/web` | 에이전트 이벤트 수신, 상태 목록, 오피스 화면 |
| `packages/office-core` | `@pixel-office/core` | 순수 타입·점유 검사·A*·가구 카탈로그·레이아웃 생성 |
| `packages/office-engine` | `@pixel-office/engine` | Phaser 캐릭터·말풍선·이동 controller·좌석·React 캔버스·이벤트 버스 |
| `packages/office-assets` | `@pixel-office/assets` | 에셋 단일 원본, 생성 스크립트, Vite 에셋 설정 |
| `demo/shared` | `@pixel-office/demo-shared` | 데모 전용 시나리오·씬·탐색·초기화. 제품 앱에서 사용 금지 |
| `demo/<이름>` | `@pixel-office/demo-<이름>` | 데모별 독립 실행·빌드 진입점 |

```mermaid
flowchart TD
    Web["apps/web"] --> Engine["office-engine"]
    Web --> Core["office-core"]
    Demo["demo/* 앱"] --> Scenarios["demo/shared"]
    Scenarios --> Engine
    Scenarios --> Core
    Engine --> Core
    Web -. "빌드·정적 파일" .-> Assets["office-assets"]
    Demo -. "빌드·정적 파일" .-> Assets
```

## 실행·검증

- 설치: `pnpm install --frozen-lockfile`
- 서비스: `pnpm dev` → `http://localhost:5199/`
- 에셋 갤러리: `pnpm dev:assets` → `http://localhost:5210/`
- 모든 데모: `pnpm dev:demos`
- 개별 데모: `pnpm --filter @pixel-office/demo-agent-collision dev`
- 전체 검사: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`
- 에셋 생성: `pnpm assets:build` (`uv` 필요)
- 서비스 preview: `pnpm preview`
- 개별 데모 preview: `pnpm --filter @pixel-office/demo-agent-collision preview`

| 데모 디렉터리 | 개발 포트 | 배포 경로 |
|---|---|---|
| `demo/pixel-agents-office` | 5200 | `/demo/pixel-agents-office/` |
| `demo/interior-assets` | 5201 | `/demo/interior-assets/` |
| `demo/obstacle-walking` | 5202 | `/demo/obstacle-walking/` |
| `demo/agent-collision` | 5203 | `/demo/agent-collision/` |
| `demo/agent-crowd-collision` | 5204 | `/demo/agent-crowd-collision/` |
| `demo/depth-sorting` | 5205 | `/demo/depth-sorting/` |
| `demo/speech-bubble` | 5206 | `/demo/speech-bubble/` |
| `demo/speech-bubble-font` | 5207 | `/demo/speech-bubble-font/` |
| `demo/random-office-chatter` | 5208 | `/demo/random-office-chatter/` |

각 앱의 `dist`가 독립 배포 산출물이다. 같은 호스트에 배포할 때 `apps/web/dist`는 `/`, 각 `demo/<이름>/dist`는 표의 경로에 배치한다. 데모 간 탐색은 개발 환경에서는 포트별 URL, 배포 환경에서는 동일 호스트의 `/demo/<이름>/`을 사용한다. 한 데모만 실행한 경우 다른 데모 링크의 서버는 별도로 실행해야 한다. 과거 서비스의 `/#/demo/*` 라우트는 제거했다.

## 패키지 사용 계약

- 의존성은 `workspace:*`, import는 `package.json`의 명시적 `exports`를 사용한다. 앱 소스 상대 경로나 TS alias로 패키지 경계를 우회하지 않는다.
- `@pixel-office/core`는 브라우저·React·Phaser 없이 실행된다. `/pathfinding`, `/agentOccupancy`, `/pixelAgents`에서 이동·점유·자동 레이아웃 기능을 제공한다.
- `apps/web/src/office/AgentOffice`는 창 크기에 맞춰 서비스 오피스를 자동 생성한다. Fit은 기본 2배, 한 변이 384px 미만이면 1배이며 타일 수에 따라 회의실·휴게 공간·책상 수가 달라진다. 고정 배치는 `demo/shared/src/game/scenes/PixelAgentsOfficeScene.ts`에서 독립 픽셀 오피스 데모가 소유한다.
- `@pixel-office/engine/react`는 공통 `GameCanvasToolbar`를 제공한다. 샘플 맵을 띄우는 `PhaserGame`, `BootScene`, 데모용 `OfficeScene`은 `demo/shared/src/game`에서 소유한다. 공용 `/movement`는 `game/systems/officeMovement.ts`의 이동·충돌 controller를 제공하며 씬이나 샘플 맵을 로드하지 않는다.
- `/character`, `/speech`, `/movement`, `/pathfinding`, `/events`, `/pixel-assets` 등으로 개별 기능을 소비한다. 기본 `gameBus`를 사용하는 캔버스는 앱 문서당 하나를 전제로 한다.
- 공통 CSS는 `/fonts.css`, `/styles.css`를 사용한다. 데모 스타일과 시나리오는 `demo/shared`에 둔다. 서비스 오피스 씬과 연결 전 미리보기 정책은 `apps/web/src/office`에서 소유한다. 공용 엔진에는 제품 샘플 생성 정책을 넣지 않는다.
- 공유 패키지는 TypeScript 소스를 export하며 Vite가 소비 앱에서 번들링한다. 패키지 `build`는 타입 검사다. 별도 Node 배포용 JS 라이브러리 산출물은 만들지 않는다.
- 앱의 Vite 설정은 `@pixel-office/assets/vite`의 `officeViteConfig`를 사용한다. `publicDir`을 공용 원본에 연결하며 빌드 시 각 앱 `dist`에 복사한다. 에셋 URL은 각 앱의 `BASE_URL`을 따른다. 원본 PNG를 앱마다 복제해 관리하지 않는다.

## 서비스 이벤트 계약

서비스는 연결 전 샘플 캐릭터 최대 10명(생성된 업무 좌석 우선, 나머지는 빈 통행 타일)을 표시하고 상태 패널에 미리보기임을 명시한다. 첫 실제 upsert를 받으면 샘플·이동 타이머를 정리하고 실제 캐릭터로 전환한다. 이후 실제 에이전트가 모두 제거되어도 샘플을 다시 만들지 않는다. 샘플은 실제 에이전트 목록에 등록하지 않으며 무작위 대화는 생성하지 않는다.

같은 origin의 현재 창 또는 부모 창에서 아래 메시지를 전달한다.

```ts
window.postMessage({
  channel: 'pixel-office',
  event: {
    type: 'agent:upsert',
    agent: { id: 'worker-1', name: 'Worker', status: 'idle', updatedAt: Date.now() },
  },
}, window.location.origin);
```

이벤트 타입은 `@pixel-office/core`의 `AgentEvent`를 따른다. `agent:status`, `agent:move`, `agent:seat`, `agent:say`, `agent:remove`를 지원한다. 최초 upsert 이후 상태·이동·발화 이벤트를 보낸다. 표시 목록은 마지막 수신 상태를 보여주며 자동 시뮬레이션 상태를 생성하지 않는다.

- `game:ready` 전 수신 이벤트는 최대 1024개까지 순서대로 대기한다. 초과·잘못된 형식·외부 origin 메시지는 무시한다.
- 준비 후 부모 창에 `{ channel: 'pixel-office', type: 'ready' }`를 보낸다. 재접속 시 호스트는 현재 스냅샷을 upsert로 다시 전송한다.
- HMR 해제 시 메시지·버스 구독과 캔버스를 정리한다.
- 브라우저 메시지 외에 #33에서 Claude Code hook 기반 로컬 수집기를 추가했다. 실행 방법은 [local-agent-collector.md](local-agent-collector.md)를 따른다. Codex 수집기와 VS Code 확장 자체 구현은 포함하지 않는다.

## 검증 위치

- `packages/office-core/tests`: 레이아웃 결정성·좌석·리사이즈 캐시
- `packages/office-engine/tests`: 캐릭터 충돌·예약·이동 재계산 controller 회귀
- `demo/shared/tests`: 랜덤·픽셀 오피스 데모의 점유 회귀
- `apps/web/tests`: 수신 이벤트 검증·ready 대기·구독 해제

기존 문서의 `src`, `public` 경로는 당시 앱 기준이다. 현재 위치는 위 패키지 책임 표를 따른다.

## 에셋 갤러리

`apps/asset-gallery`는 공용 `public`의 파일을 Vite 가상 모듈로 나열한다. 이미지·폰트·맵/메타데이터·라이선스 문서를 모두 포함하며, 실물 파일 기준이므로 동일한 원본 사본과 방향별 이미지도 각각 표시한다. 원본 스프라이트 시트와 개별 가구 카탈로그 항목은 구분한다. 이미지 상세에서 정수 배율·파일 크기·경로·원본 열기를 제공하며, PNG 크기는 헤더에서 읽는다. 파일 추가·삭제·변경 시 개발 화면을 갱신하고 배포 목록은 빌드 시 확정한다. 에셋은 복제하지 않고 기존 공용 디렉터리를 그대로 사용한다.

## 서비스 오피스 자동 생성

`GeneratedOfficeScene`은 기존 `generateOfficeLayout(cols, rows, seed, catalog)`를 사용한다. seed 0을 유지하므로 같은 창 크기·배율에서는 같은 배치를 얻는다. 리사이즈를 120ms 모아 처리하며, 타일 수가 달라질 때만 가구와 바닥을 다시 만든다. 에이전트 객체·호스트 상태는 유지하고 이전 이동 예약·tween·경로를 취소한 뒤 새 좌석/빈 타일로 재배치한다. 공간보다 인원이 많으면 빈 타일이 없는 캐릭터는 숨김 상태로 유지되며 창 확장 시 재배치한다. 자동 다층 확장은 아직 구현하지 않았다. 최소 논리 크기는 12×12타일이며 Fit 1배의 최소 화면은 192×192px다. 수동 정수 줌에서는 작은 창에 스크롤이 생길 수 있다.

## VS Code 호스트 어댑터

`apps/web/src/host/index.ts`는 `acquireVsCodeApi` 유무로 브라우저/VS Code 연결을 선택한다. VS Code에서는 확장이 `webview.postMessage({ channel: 'pixel-office', event })`로 기존 `AgentEvent`를 전달하고, 게임 준비 후 웹뷰가 같은 채널의 `ready`를 API의 `postMessage`로 회신한다. 준비 전 큐와 payload 검증은 동일한 inbox를 사용한다. API 객체는 창당 한 번만 획득하고 HMR에서도 보존하며 전역으로 노출하지 않는다.

[VS Code 공식 Webview API](https://code.visualstudio.com/api/extension-guides/webview)의 메시지 전달 계약을 따른다. 단위 검사는 확장 메시지 형태·준비 순서·잘못된 입력·해제/재연결·API 획득 횟수를 검증한다. 이는 웹뷰 수신 어댑터이며 실제 확장의 에이전트 수집 구현이나 VS Code 실기동 검증을 대신하지 않는다. #33의 실제 세션 연결은 별도 Claude hook 수집기로 구현·검증했다.

## 서비스 번들 로딩

서비스 화면은 React.lazy/Suspense로 `apps/web/src/office/AgentOffice`를 로드하며, 공통 Vite 설정은 Phaser를 별도 vendor 청크로 분리한다. 2026-10-15 빌드 기준 초기 JS 199.40KB(gzip 63.17KB), 오피스 34.99KB(gzip 13.27KB), Phaser 1387.51KB(gzip 371.58KB)이다. 전체 다운로드 용량을 줄인 것으로 해석하지 않는다. Phaser의 500KB 경고는 유지된다.

배포 브라우저 검증에서 Phaser 요청을 보류한 상태로 상태 패널·로딩 안내를 확인하고, 준비 전 이벤트를 보낸 뒤 다운로드 재개·캔버스 생성·리사이즈를 확인했다.
