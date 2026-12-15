# 셀프 호스팅

자신의 봇과 데이터베이스로 CordPilot을 실행합니다. Node.js 22 이상과 Docker가 필요합니다.

## 설치 {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## 봇 만들기 {#bot}

1. [Discord Developer Portal](https://discord.com/developers/applications)에서 애플리케이션을 만들고 봇 토큰을 `.env`의 `DISCORD_TOKEN`에 넣습니다
2. OAuth2 → URL Generator에서 `bot`과 `applications.commands`를 고르고 필요한 권한을 추가해 초대합니다
3. 봇의 역할을 관리할 역할보다 위로 옮깁니다
4. 사용할 기능에 필요한 인텐트를 켭니다([봇 권한과 인텐트](/docs/permissions))

## 환경 변수 {#env}

| 변수 | 의미 |
|---|---|
| `DISCORD_TOKEN` | 봇 토큰 |
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `PUBLIC_URL` | `https://example.com` 같은 공개 URL. API와 봇에 같은 값을 씁니다 |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth2 클라이언트 ID와 시크릿 |
| `BETTER_AUTH_SECRET` | 로그인과 MCP 인증에 쓰는 시크릿. `openssl rand -base64 32`로 만들어 보관하세요 |
| `APPROVER_USER_ID` | 로컬 버전의 DM 승인에 쓰는 내 Discord 사용자 ID |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | 웹 인증에 쓰는 Cloudflare Turnstile 키 |

## 로컬 MCP(stdio) {#local-mcp}

혼자 쓸 때 가장 간단한 방법입니다. 봇 토큰의 권한으로 작동합니다.

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env`는 저장소 루트에서 읽습니다. 로컬 버전의 기본값은 전체 접근입니다.

## 원격 MCP와 대시보드 {#remote}

Discord로 로그인하며 다른 사람도 쓸 수 있습니다.

1. Developer Portal → OAuth2 → Redirects에 `{{origin}}/api/auth/callback/discord`를 추가합니다
2. `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET`, `PUBLIC_URL`을 설정합니다
3. 웹 앱을 빌드하고 API를 시작합니다

```sh
pnpm web:build
pnpm api
```

4. AI 클라이언트에 `{{origin}}/mcp`를 추가합니다

## 봇 프로세스 {#bot-process}

```sh
pnpm bot
```

DM 승인, 티켓, 인증, 자동 역할, 참가·퇴장 메시지, 보안, 규칙, 정기 백업에는 봇이 실행 중이어야 합니다.

## 공개 운영 {#production}

- 쿠키, 인증 헤더, OAuth 쿼리 문자열, 웹후크 URL을 로그에 남기지 마세요
- `BETTER_AUTH_SECRET`은 한 번 만들면 바꾸지 마세요. 바꾸면 모두 로그아웃되고 모든 AI 클라이언트 연결이 끊깁니다
- 공개로 운영하면 본인이 운영자가 됩니다. 자신의 이용약관과 개인정보 처리방침을 게시하세요
