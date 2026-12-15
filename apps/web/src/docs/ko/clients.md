# AI 클라이언트 연결

CordPilot은 OAuth를 쓰는 원격 MCP(Streamable HTTP)를 지원합니다. URL을 추가하고 처음 연결하면 브라우저가 열려 Discord 로그인과 허용을 진행합니다.

## 서버 URL {#url}

:::mcp-url

## 클라이언트별 설정 {#clients}

:::clients

## 로그인 과정 {#auth}

1. 클라이언트가 연결하면 로그인이 필요함을 확인하고 브라우저를 엽니다
2. Discord로 로그인합니다. CordPilot이 계정과 속한 서버를 읽습니다
3. 허용 화면에서 어떤 앱인지 확인하고 허용합니다
4. 클라이언트로 돌아가면 도구를 쓸 수 있습니다

> CordPilot은 **봇이 있고 내가 "서버 관리하기" 권한을 가진 서버**에서만 작동합니다.

## 연결 해제 {#revoke}

[계정 설정](/dashboard/account)의 "연결된 AI 앱"에서 해제합니다. 접근이 바로 중단됩니다. 다시 쓰려면 새로 허용해야 합니다.

## 로컬에서 실행(stdio) {#stdio}

자신의 봇 토큰으로 MCP 서버를 로컬 명령으로 등록합니다. [셀프 호스팅](/docs/self-hosting#local-mcp)을 참고하세요.
