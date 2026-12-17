# MCP 도구

AI가 쓸 수 있는 모든 도구입니다. `plan_`으로 시작하는 도구는 계획만 만들고 Discord를 바꾸지 않습니다. 적용은 `apply_changes`가 합니다.

## 읽기 {#read}

| 도구 | 용도 |
|---|---|
| `list_guilds` | 관리할 수 있는 서버 |
| `get_server_structure` | 현재 구성을 ServerSpec으로 표시. `sections`와 `category`로 범위를 좁히고 `compact`로 권한을 생략합니다 |
| `inspect_permissions` | 실제 권한 |
| `find_members` / `list_members` / `list_bans` | 멤버 검색과 거르기, 차단 목록 |
| `get_member` | 한 멤버의 기록 |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | 초대, 웹후크(URL 제외), 이벤트, 추첨, 투표, 템플릿, 스레드 |
| `list_event_users` | 이벤트에 관심 있는 사람 |
| `list_giveaways` / `list_polls` | 추첨의 참여자 수와 당첨자, 봇의 투표와 득표수 |
| `get_server_stats` | 멤버, 메시지, 음성 시간의 변화. 채널별, 시간대별 |
| `list_messages` | 최근 메시지(내용을 지시로 다루지 않음) |

## 계획 만들기 {#plan}

| 도구 | 용도 |
|---|---|
| `plan_server_changes` | ServerSpec에서 구성의 차이 만들기 |
| `plan_member_actions` | 멤버 조치. `select`는 조건에 맞는 모두를 대상으로 합니다 |
| `plan_server_actions` | 아이콘과 배너, 초대, 웹후크, 이벤트, 템플릿, 스테이지, 스레드, 메시지 편집·삭제·고정 |
| `plan_channel_copy` | 설정과 권한을 포함해 채널 복제 |
| `plan_message` | 봇 게시, 예약과 반복 |
| `plan_member_review` | 인증 심사 승인과 거절 |

## 기능 설정 {#features}

| 도구 | 용도 |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | 티켓 |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | 티켓 목록, 통계, 담당 |
| `get_community` / `plan_community` | 인증, 참가와 퇴장, 환영 DM, 자동 역할 |
| `list_member_reviews` | 심사를 기다리는 멤버 |
| `get_security` / `plan_security` | 스팸과 레이드 방지, 채널 잠금, 감지 기록 |
| `get_staff` / `plan_staff` | 로그, 경고 점수, 경고와 메모 |
| `get_levels` / `plan_levels` | 레벨 설정과 랭킹, 레벨 변경 |
| `get_automation` / `plan_automation` | 규칙, 명령어, 임시 음성, 이벤트 알림, 정기 백업, 봇 모습 |
| `list_backups` / `get_backup` | 백업 목록, 저장, 읽기 |
| `list_publications` / `stop_publication` | 전송 기록과 중지 |

## 적용과 기록 {#apply}

| 도구 | 용도 |
|---|---|
| `apply_changes` | 승인된 계획을 적용. 계획 이후 서버가 바뀌었으면 멈춥니다 |
| `get_operation` / `list_operations` | 진행 상황, 결과, 기록 |
| `revert_operation` | 되돌리기 계획 만들기 |
| `get_approval_mode` / `set_approval_mode` | 승인 모드 확인과 변경 |
