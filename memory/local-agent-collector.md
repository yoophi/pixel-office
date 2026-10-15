# 로컬 에이전트 수집기

## 범위와 소유권

`apps/collector`는 Claude Code의 공식 command hook에서 세션 시작·작업·도구 호출·승인 대기·종료를 수신한다. `apps/web/src/host/local.ts`가 SSE를 받아 기존 inbox와 공유 엔진 이벤트 버스로 전달한다. 제품 오피스 씬은 `apps/web/src/office`, 데모 시나리오는 `demo/*`, 재사용 엔진·순수 계산은 `packages/*`에 유지한다.

```mermaid
flowchart LR
    Claude["Claude Code command hooks"] --> Hook["apps/collector hook.mjs"]
    Hook --> Collector["로컬 HTTP 수집기"]
    Collector --> Host["apps/web host/local"]
    Host --> Inbox["AgentEventInbox"]
    Inbox --> Office["apps/web office"]
    Office --> Engine["공용 엔진·core"]
```

## 실행

각 명령은 프로젝트 루트에서 실행한다. 서로 다른 터미널에서 수집기와 웹 앱을 실행한다.

```sh
pnpm dev:collector
pnpm dev:connected
```

웹은 `http://localhost:5199`에서 열고 `/api/agents`를 `127.0.0.1:5198`로 프록시한다. 일반 `pnpm dev`는 기존 브라우저/VS Code 메시지 모드이며 수집기에 자동 연결하지 않는다. 배포 빌드는 `VITE_AGENT_EVENTS_URL=/api/agents pnpm --filter @pixel-office/web build`로 만들고 같은 출처에서 해당 경로를 로컬 수집기로 프록시해야 한다. 호스팅된 원격 서버가 사용자 PC 파일에 접근하는 구조가 아니다.

추가 hook 설정을 생성한 뒤 새 Claude 세션에 지정한다. 기존 사용자·프로젝트 설정 파일을 덮어쓰지 않는다.

```sh
node apps/collector/src/hooks.mjs > /tmp/pixel-office-hooks.json
claude --settings /tmp/pixel-office-hooks.json
```

생성한 설정의 command에는 현재 Node 실행 파일과 hook 스크립트의 절대 경로가 들어가므로 다른 머신으로 복사하거나 저장소를 옮긴 경우 다시 생성한다. macOS/Linux 쉘 기준이다. 이미 실행 중인 세션의 과거 상태를 스캔하지 않으며 설정을 적용한 세션부터 관찰한다.

- 기본 연결 파일: `~/.local/state/pixel-office/connection.json` (인증 키 포함, 0600 권한)
- 연결 파일 변경: 수집기와 Claude 양쪽에 `PIXEL_OFFICE_CONNECTION_FILE` 지정
- 수집기 포트 변경: `PIXEL_OFFICE_PORT` (변경 시 웹 Vite 프록시 대상도 맞춰야 함)
- 다른 웹 포트 사용: `PIXEL_OFFICE_WEB_ORIGIN`에 허용할 정확한 origin 지정
- 수집기를 종료하면 자신이 생성한 연결 파일만 제거한다.

## 이벤트 의미

| Claude hook | 표시 상태 |
|---|---|
| SessionStart | 대기 |
| UserPromptSubmit | 생각 중 |
| PreToolUse | 작업 중 |
| PostToolUse / PostToolUseFailure | 생각 중 |
| PermissionRequest | 생각 중 |
| Stop / StopFailure | 대기 |
| SessionEnd | 에이전트 제거 |

현재 공용 상태 모델에 승인 대기·오류 전용 상태가 없어 위 상태로 표현한다. ID는 `claude:<session_id>`이며 이름은 프로젝트 디렉터리 이름을 쓴다. hook 수신 시각을 `updatedAt`으로 전달한다. 대화 본문·도구 인수·출력·transcript 파일 내용은 전송하거나 저장하지 않는다.

SSE 재연결 때 전체 스냅샷을 다시 전송하고 클라이언트는 이전 수집기 ID 중 사라진 항목을 제거한다. 연결이 끊기면 UI는 마지막 수신 상태임을 명시한다. 프로세스를 강제 종료해 SessionEnd hook이 오지 않으면 마지막 상태가 남을 수 있으며, 무응답 시간을 임의로 프로세스 종료로 추정하지 않는다. 수집기 상태는 메모리 안에만 있으며 재시작하면 초기화된다.

수집기는 127.0.0.1에만 bind한다. 쓰기는 Bearer 키가 필요하며 잘못된 Host/Origin·JSON·이벤트·과도한 요청 크기를 거절한다. SSE는 로컬 동일 출처 프록시를 전제로 하며 원격 공개 서버로 배포하는 용도가 아니다. hook 전달 시간은 1초로 제한하고 수집기 실패가 Claude 실행을 중단하지 않도록 0으로 종료한다. 실패는 stderr에만 출력하며 stdout으로 모델 context를 추가하지 않는다.

## 검증

- `pnpm --filter @pixel-office/collector test`: 상태 변환·민감 필드 제외·인증·Origin/Host·스냅샷·실제 hook 자식 프로세스 전달 검사
- `pnpm --filter @pixel-office/web test`: inbox·VS Code 선택·해제·SSE 재연결 정합성 검사
- 개발 서버 실행 후 `pnpm --filter @pixel-office/web test:browser`: Phaser 로딩 전에 이벤트를 보내 실제 캐릭터 생성·리사이즈·제거 확인
- 브라우저 검사는 macOS Chrome을 기본 사용하며 다른 환경은 Playwright Chromium 설치 또는 `CHROMIUM_EXECUTABLE` 지정, 서버 주소는 `OFFICE_TEST_URL`로 변경한다. 수집기 이벤트와 섞이지 않도록 일반 `pnpm dev` 서버를 대상으로 한다.

2026-10-15 Claude Code 2.1.300을 빈 임시 디렉터리에서 추가 hook 설정으로 실행하고 모델 프롬프트 없이 시작·종료했다. 실제 SessionStart → 수집기 → SSE → Chrome 오피스 캐릭터 1명 생성, SessionEnd → 목록·캐릭터 제거를 확인했다. VS Code 수신 어댑터는 단위 검사 범위이며 VS Code 확장 호스트 실기동 검증은 별도로 수행하지 않았다.

## 근거

[Claude Code 공식 hooks reference](https://code.claude.com/docs/en/hooks)의 command hook stdin 입력, lifecycle 이벤트와 settings 구성을 따른다. hook은 관찰만 수행하며 실행 허용·거절 결정을 반환하지 않는다.
