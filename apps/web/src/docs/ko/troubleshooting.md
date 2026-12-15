# 문제 해결

## 목록에 서버가 없음 {#no-guild}

- CordPilot 봇이 그 서버에 있는지 확인하세요
- 그 서버에서 "서버 관리하기" 권한이 있는지 확인하세요

## DM이 오지 않음 {#no-dm}

- Discord의 개인정보 설정에서 그 서버 멤버의 다이렉트 메시지를 허용하세요
- CordPilot 봇을 차단하지 않았는지 확인하세요
- 셀프 호스팅이라면 봇(`pnpm bot`)이 실행 중이어야 합니다
- 10분의 승인 기한이 지났다면 AI에게 다시 부탁하세요. 대기 중인 변경은 대시보드의 "승인"에도 있습니다

## "권한이 없습니다"라고 나옴 {#permission}

- 바꾸려는 역할이 CordPilot의 역할보다 위에 있지 않은지 확인하세요
- 내 역할이 바꾸려는 역할보다 위에 있는지 확인하세요
- 주려는 권한을 내가 가지고 있는지 확인하세요

## "미리보기 이후 서버가 바뀌었습니다"라고 나옴 {#stale}

계획을 만든 뒤 누군가 서버를 바꿨습니다. AI에게 다시 부탁해 현재 상태로 계획을 만드세요.

## 읽기 전용이라 적용할 수 없음 {#readonly}

승인 모드가 "읽기 전용"입니다. 대시보드의 "서버 설정"에서 바꾸거나 대시보드에서 직접 적용하세요.

## AI 클라이언트가 연결되지 않음 {#connect}

- URL이 `{{mcp}}`인지 확인하세요
- 클라이언트에서 다시 로그인하세요(Claude Code는 `/mcp`, Codex는 `codex mcp login cordpilot`)
- [계정 설정](/dashboard/account)에서 연결을 해제하지 않았는지 확인하세요

## 멤버나 메시지 내용이 보이지 않음 {#intents}

Server Members Intent나 Message Content Intent가 필요합니다. [봇 권한과 인텐트](/docs/permissions#intents)를 참고하세요.

## 그래도 해결되지 않으면 {#contact}

[GitHub Issues](https://github.com/AxAce67/CordPilot/issues)에 알려 주세요. 서버 ID나 작업 ID가 있으면 도움이 됩니다. 토큰이나 웹후크 URL은 절대 올리지 마세요.
