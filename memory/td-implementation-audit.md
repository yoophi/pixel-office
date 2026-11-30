# td 구현 필요 여부 점검

2026-10-15 현재 코드 기준이다. 분류는 완료 승인과 다르며, 종료 전 해당 범위의 검증을 수행한다.

## 분리 원칙

- `apps/web`: 실제 에이전트 host 연결, 제품 오피스 씬·화면·미리보기 정책.
- `demo/*`: 데모 실행 앱과 샘플 시나리오. 제품이 import하지 않는다.
- `packages/office-core`: 순수 상태·경로·점유·레이아웃 계산.
- `packages/office-engine`: 재사용 가능한 캐릭터·말풍선·이동 controller·렌더링 도구.
- `packages/office-assets`: 공용 에셋 및 배포 연동.

## 최초 분류 (구현 전 기준)

| 이슈 | 분류 | 현재 근거 및 남은 범위 |
|---|---|---|
| gh-44 | `tracking:epic` | #35는 이미 해결됐고 #33 host 연동, #37 제품 오피스 소유권, #39 정리가 남습니다. Epic 자체에 중복 코드를 구현하지 않습니다. |
| gh-2 | `implementation:not-needed` | 초기 스캐폴딩은 PR #18 및 모노레포 PR #50으로 대체됐습니다. apps/web/src/app·host, packages/office-core·office-engine, demo/*가 현재 구조이며 빈 placeholder를 다시 만들지 않습니다. |
| gh-3 | `implementation:not-needed` | packages/office-engine/src/game/PhaserGame.tsx와 scenes/BootScene.ts에 Phaser 부트스트랩이 존재하고 패키지에 Phaser 4 의존성이 있습니다. |
| gh-4 | `implementation:not-needed` | packages/office-core/src/{agent,office,events,mapping}.ts와 office-engine/src/bridge/gameBus.ts에 구현되어 있습니다. core의 외부 의존 금지는 layout.test.mjs에서 검사합니다. |
| gh-5 | `implementation:not-needed` | packages/office-assets/public/maps/sample.tmj와 tilesets/office-warm.png·office-dark.png, memory/tiled-schema.md가 존재합니다. 제품 기본 화면은 #53 자동 생성으로 전환됐으며 Tiled 샘플은 공용 검사·데모용으로 유지합니다. |
| gh-6 | `implementation:not-needed` | packages/office-engine/src/game/tiled/{loader,tilesetVariants}.ts에 맵·타일셋 로더가 존재합니다. 중복 구현하지 않고 기존 렌더링 검증을 재확인합니다. |
| gh-7 | `implementation:not-needed` | packages/office-engine/src/game/scenes/OfficeScene.ts와 PhaserGame.tsx에 정수 줌·roundPixels·pixelArt 설정이 있습니다. 서비스 기본 레이아웃은 #53 구현을 사용합니다. |
| gh-8 | `implementation:not-needed` | packages/office-engine/src/game/entities/Character.ts에 방향별 걷기·대기·타이핑 애니메이션이 있습니다. 공용 엔티티를 유지합니다. |
| gh-9 | `implementation:not-needed` | packages/office-core/src/pathfinding.ts와 office-engine/src/game/systems/PathfindingSystem.ts에 A* 구현이 있습니다. 기존 충돌·점유 회귀 검사가 통과합니다. |
| gh-10 | `implementation:not-needed` | packages/office-engine/src/bridge/agentSync.ts가 upsert/remove/status/move/seat/say를 공용 controller에 전달합니다. 새 브릿지 구현은 불필요합니다. |
| gh-11 | `implementation:not-needed` | packages/office-engine/src/game/systems/SeatAssignmentSystem.ts와 OfficeScene controller에 좌석 배정·점유·경로 처리가 있으며 회귀 검사로 검사합니다. |
| gh-12 | `implementation:not-needed` | packages/office-engine/src/game/entities/SpeechBubble.ts와 systems/SocialSystem.ts가 구현되어 있습니다. 데모의 자동 잡담과 서비스 호스트 발화를 구분합니다. |
| gh-13 | `implementation:not-needed` | demo/shared/src/ui/TilesetSwitcher/TilesetSwitcher.tsx 및 OfficeScene의 ui:tileset-selected 구독이 존재합니다. UI 재구현은 불필요하며 상수 의존 수정은 #34에서 처리합니다. |
| gh-14 | `implementation:not-needed` | packages/office-engine/src/game/effects/MatrixEffect.ts 및 OfficeScene의 spawn/despawn 호출이 존재합니다. 초기 포팅을 반복하지 않습니다. |
| gh-15 | `implementation:not-needed` | 기존 src/office 에디터·Canvas 엔진은 제거됐으며 Phaser 엔진으로 이관됐습니다. 남은 Vite 템플릿은 별도 #39에서 처리합니다. |
| gh-16 | `implementation:not-needed` | 기존 default-layout.json은 폐기됐습니다. default-layout-1.json은 이관된 Pixel Agents 원본으로 별개 자산입니다. 제품은 #53 자동 생성이며 Tiled 단일 기본 레이아웃 강제는 현재 요구사항과 맞지 않아 대체된 기준으로 기록합니다. |
| gh-33 | `implementation:required` | 브라우저 동일 출처 AgentEventInbox는 구현됐지만 VS Code API 연결·환경별 host 선택·실제 소스 연동이 남습니다. apps/web/src/host에서 처리하고 공유 패키지는 호스트에 의존하지 않습니다. |
| gh-34 | `implementation:required` | 데모 UI가 아직 @pixel-office/engine/tilesets의 상수를 참조합니다. 순수 타일셋 메타데이터를 core로 옮기고 엔진에서 배포 base URL을 해석하여 계층 의존을 제거합니다. |
| gh-35 | `implementation:not-needed` | apps/web/src/app/main.tsx·App.tsx·app.css·index.ts가 구현되고 index.html의 src/main.tsx는 app/main.tsx를 호출하는 얇은 진입점입니다. PR #50으로 해결되어 추가 이동은 불필요합니다. |
| gh-36 | `implementation:not-needed` | 공용 상태는 packages/office-engine/src/shared/viewSettingsStore.ts의 실제 Zustand store, 순수 타입·계산은 office-core로 분리됐습니다. 빈 shared 레이어를 만들지 않습니다. 현재 아키텍처 문서에서 React 상태와 순수 core 역할을 명시하는 문서 정합성 작업만 필요합니다. |
| gh-37 | `implementation:required` | 데모 시나리오는 demo/shared에 분리됐으나 제품 전용 GeneratedOfficeScene·AgentOffice와 연결 전 미리보기 정책이 공용 엔진에 남아 있습니다. 이를 apps/web/src/office로 이동하며 실제 이벤트 inbox와 미리보기의 분리를 유지합니다. 기존 #33 선행은 이 이동 자체에는 필요하지 않습니다. |
| gh-38 | `implementation:required` | Phaser가 정적 import로 초기 서비스 JS에 포함됩니다. 서비스 셸과 엔진 로딩을 분리하고 배포 빌드·네트워크 로딩을 확인해야 합니다. 경고 임계치만 올려 해결하지 않습니다. |
| gh-39 | `implementation:required` | apps/web/src/assets/react.svg와 vscodeApi.ts 등 템플릿/이관 대상이 남아 있습니다. #33에서 API를 이관한 뒤 참조 검사로 미사용 항목만 정리합니다. |
| gh-43 | `tracking:epic` | 하위 #2~16은 초기 구현 이력입니다. 현재 산출물과 대체된 설계를 확인하고 구현 불필요 라벨 및 검증 근거를 기록하는 추적 Epic입니다. |
| gh-45 | `tracking:epic` | #34 메타데이터 의존 수정, #36 공용 상태 문서 정합성, #38 로딩 개선을 관리합니다. Epic 자체에 중복 코드를 구현하지 않습니다. |

## 구현 순서

#34 타일셋 메타데이터 의존 수정 → #37 서비스 전용 오피스를 앱으로 이동 → #33 host 연동 → #39 레거시 정리 → #38 서비스 엔진 로딩 개선. #36은 현재 공용 React 상태 저장소의 역할을 문서에 명시한다. 초기 구현 항목은 재구현하지 않고 근거·라벨과 현재 기능 검증 결과를 기록한다.

## 이번 검증과 진행

- #34: `c6580f0`, 메타데이터를 core로 이동. 전체 타입·관련 lint·회귀 20개 통과.
- #37: `a474e01`, 제품 씬과 미리보기 정책을 apps/web으로 이동. 서비스 빌드·lint·회귀 20개, Chrome 미리보기→실제 연결·리사이즈·108명 복구 통과.
- #33: `5cc6399`, VS Code 수신 어댑터와 환경 감지 구현. host 검사 5개·lint·빌드 통과. 이후 실제 소스 수집은 아래 `5359cbb`에서 완료했으며 VS Code 확장 호스트 실기동은 별도 검증 범위다.
- #36: architecture.md에 core의 순수 계산과 engine의 React 상태 저장소를 구분했다. 추가 런타임 구현은 필요 없다.
- 초기 항목의 파일 존재만으로 시각적 완료를 승인하지 않는다. 현재 전체 workspace 빌드·타입 검사 통과는 구조 근거이며, 과거 기능의 추가 종료 검증과 td 리뷰는 별도로 진행한다.

- #38: `ebacbbb`, 초기 셸과 오피스·Phaser 청크 분리. 배포 브라우저에서 Phaser 요청을 보류한 상태의 셸·초기 이벤트 수신과 재개 후 캔버스를 검증했다.
- #39: `e249a1f`, 참조 없는 React/Vite 로고 제거. VS Code API는 #33의 수신 어댑터 커밋에서 이관 완료했으며 Screenshot.jpg는 갤러리 참고 자산으로 유지한다. 갤러리 빌드 통과.

## 실제 소스 연결 구현 완료

#33은 `5359cbb`에서 Claude Code command hook → apps/collector → SSE → apps/web/host → 제품 오피스로 연결했다. 실제 Claude Code 2.1.300을 모델 프롬프트 없이 실행·종료하며 캐릭터 생성·제거를 검증했다. API 인증·정규화·재연결 스냅샷과 초기 씬 이벤트를 포함한 회귀 26개, 실제 브라우저 초기 이벤트 검사, 전체 타입·lint·workspace 빌드가 통과했다. VS Code 수신 어댑터는 단위 검사로 검증했으며 확장 호스트 실기동과 구분한다. [수집기 실행 가이드](local-agent-collector.md)를 따른다.

초기 v2 항목은 현재 기능과 대체된 설계를 본문에 기록하고 `implementation:not-needed` 라벨을 추가하는 요청 범위로 처리한다. 이력 Epic의 하위 작업 전체를 별도 시각 검증 없이 완료 승인하지 않는다.

## td 동기화

GitHub TLS 시간 초과 후 원격 상태를 재조회하여 미반영 단계만 진행했다. #35의 HTML 진입점 설명 정정과 #43·#45의 tracking:epic 라벨을 저장했다. 구현 불필요 17건(#2~16, #35, #36)의 본문·라벨을 원격 목록으로 확인했다. #33·#34·#36·#38·#39와 Epic #45는 자체 검토·인계·승인 후 종료됐다. #37은 최종 데모 경계 보완을 위해 재개한 뒤 다시 검증·자체 승인하여 종료했다.

전체 workspace 빌드·타입·lint 성공, collector 3 + core 4 + engine 10 + web 6 + demo 3 = 회귀 26개 통과. 모든 코드 변경은 작업별 커밋이며 푸시·PR은 수행하지 않았다.

## 최종 경계 감사 보완

제품 씬 이동 후 공용 엔진을 다시 점검해 고정 데모 씬과 샘플 맵 부트스트랩이 남은 것을 확인했다. #37을 재개하여 PixelAgentsOfficeScene, 샘플 BootScene·OfficeScene·PhaserGame을 demo/shared로 옮겼다. OfficeScene의 재사용 이동·충돌 controller는 office-engine/src/game/systems/officeMovement.ts로 분리하고 GameCanvasToolbar는 공용으로 유지했다. 타입·전체 빌드·lint·회귀 26개, Chrome 고정 오피스/충돌 데모 및 서비스 초기 이벤트 검사가 통과했다. 엔진 소스에는 sample/demo 구성·spawnWalkers가 남아 있지 않다.

서비스 브라우저 검사는 경계 이동 직후 실행 중이던 Vite의 이전 export 캐시로 처음에는 404/시간 초과가 발생했다. 최초 커밋 본문에 먼저 적힌 통과 기록은 td에 정정했다. 서버 재시작 후 동일 검사의 캐릭터 생성·이동·리사이즈·제거가 통과한 것을 확인했다.

## 최종 완료 감사

원격 td 목록을 새로 조회해 구현 필요 5건(#33, #34, #37, #38, #39)의 종료, 구현 불필요 17건의 본문·라벨, 추적 Epic 3건의 라벨 및 이동 경로 보완 기록을 확인했다. 열린 항목은 추가 구현이 불필요한 이력 작업과 추적 Epic뿐이다. #36 문서 정합성과 Epic #45도 종료됐다. 초기 이력 작업의 별도 완료 승인·원격 main 병합은 이번 요청에 포함하지 않는다. 현재 파일 위치와 소비 경로, 회귀·브라우저·빌드 검증을 대조하여 제품/데모/공용 패키지 경계를 확인했다.
