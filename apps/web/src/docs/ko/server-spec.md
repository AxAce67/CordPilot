# ServerSpec

서버 구성을 나타내는 JSON입니다. `get_server_structure`가 돌려주고 `plan_server_changes`가 받습니다. 보통은 AI가 작성하며, 문제가 생기거나 세밀하게 다루고 싶을 때 이 페이지를 참고하세요.

## 예시 {#example}

```json title="ServerSpec"
{
  "roles": [
    { "name": "Staff", "color": "#2f5bd3", "hoist": true, "permissions": ["ManageMessages", "ModerateMembers"] },
    { "name": "Member" }
  ],
  "categories": [
    {
      "name": "Support",
      "channels": [
        { "name": "help", "type": "text", "topic": "Ask here" },
        {
          "name": "staff-log",
          "type": "text",
          "overwrites": [
            { "target": "@everyone", "deny": ["ViewChannel"] },
            { "target": "Staff", "allow": ["ViewChannel"] }
          ]
        }
      ]
    }
  ]
}
```

## 키 {#keys}

| 키 | 의미 |
|---|---|
| `guild` | 서버 전체 설정 |
| `roles` | 역할. 적은 순서(위에서부터)가 서열이 됩니다 |
| `categories` | 카테고리와 그 안의 `channels` |
| `channels` | 카테고리에 속하지 않은 채널 |
| `emojis` / `stickers` / `soundboard` | 이모지, 스티커, 사운드 |
| `automod` | AutoMod 규칙. ID나 이름으로 맞춥니다 |
| `welcomeScreen` / `onboarding` | 환영 화면과 온보딩(커뮤니티 서버만, 전체 교체) |
| `delete` | 삭제할 역할, 채널, 이모지 등의 이름이나 ID |

권한 이름은 `ViewChannel`, `SendMessages`, `ManageRoles`처럼 Discord의 이름을 씁니다.

## 맞추는 방법 {#matching}

- `id`가 있으면 그 ID의 항목과 맞춥니다. `name`이 다르면 이름을 바꿉니다
- `id`가 없으면 역할은 이름으로, 채널은 이름, 종류, 카테고리로 맞춥니다
- 후보가 여러 개면 CordPilot은 추측하지 않고 거부합니다
- `get_server_structure`에는 ID가 있어 이름이 같은 채널도 구별됩니다

## 순서 {#order}

**적은 순서가 표시 순서가 됩니다.** 적은 항목끼리만 순서가 바뀌고 적지 않은 항목은 그대로 있습니다.

## 권한 덮어쓰기 {#overwrites}

- 채널의 `overwrites`는 역할의 덮어쓰기를 모두 교체합니다
- 멤버의 덮어쓰기(`member:<user ID>`)는 적은 것만 바뀝니다. allow와 deny를 비우면 제거됩니다
- `syncPermissions: true`는 카테고리와 동기화합니다

## 삭제 {#delete}

`delete`에 적은 것만 삭제됩니다. spec에서 빼도 삭제되지는 않습니다.

## 검사 {#validation}

다음은 계획 단계에서 실패합니다.

- 나나 봇보다 위의 역할 관리
- 나에게 없는 권한 부여
- 나보다 위의 멤버에 대한 조치
- Discord가 거부하는 설정(환영 화면과 온보딩의 조건 등)

## 이미지와 사운드 {#media}

아이콘, 이모지, 스티커, 사운드는 URL로 지정하면 서버가 가져옵니다. https만 쓸 수 있으며 내부 네트워크 주소, 너무 큰 파일, 잘못된 형식은 거부됩니다.
