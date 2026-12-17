import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "AI에게 맡기는\nDiscord 봇.",
    lead: "Claude Code나 Codex에 부탁하면 CordPilot이 변경안을 만듭니다. 확인하고 승인하기 전까지 서버는 바뀌지 않습니다.",
    invite: "Discord에 추가",
    dashboard: "대시보드",
  },
  demo: {
    added: {
      name: "문의 창구",
      added: true,
      channels: [
        {
          name: "문의",
          added: true,
        },
        {
          name: "접수-로그",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "승인",
      decline: "거절",
    },
  },
  clients: "원격 MCP를 지원하는 AI라면 모두 사용 가능",
  chat: {
    approved: "DM에서 승인함",
    items: [
      {
        tab: "문의 창구",
        ask: "문의 창구를 만들어 줘. 로그는 Staff만 볼 수 있게.",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "카테고리 4개 · 채널 18개 · Staff 역할 확인",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ 문의 창구  + #문의  + #접수-로그 (Staff만)",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "변경 3개 적용됨",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "#문의와 #접수-로그를 만들었습니다. #접수-로그는 Staff만 볼 수 있습니다.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "문의 창구",
              added: true,
              channels: [
                {
                  name: "문의",
                  added: true,
                },
                {
                  name: "접수-로그",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "권한",
        ask: "#staff는 누가 볼 수 있어?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "볼 수 있음: Staff, Admin · 볼 수 없음: @everyone, Member",
            ms: 86,
          },
        ],
        answer: "#staff는 Staff와 Admin 역할만 볼 수 있습니다. 바꾼 것은 없습니다.",
        preview: {
          kind: "list",
          title: "#staff를 볼 수 있는 사람",
          rows: [
            {
              label: "Staff",
              value: "역할로 허용",
              ok: true,
            },
            {
              label: "Admin",
              value: "관리자",
              ok: true,
            },
            {
              label: "Member",
              value: "허용 안 됨",
              ok: false,
            },
            {
              label: "@everyone",
              value: "보기 거부",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "스팸",
        ask: "스팸 방지를 켜 줘. 링크를 도배하면 10분 타임아웃.",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "스팸 방지: 꺼짐 · 위험한 링크: 꺼짐",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "스팸 방지 켜기 · 링크 도배는 10분 타임아웃",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "변경 2개 적용됨",
            ms: 960,
            approved: true,
          },
        ],
        answer: "스팸 방지를 켰습니다. 링크를 도배하면 10분 동안 타임아웃됩니다.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "스팸 감지",
          body: "@spam_bot의 메시지 5개를 삭제하고 10분 동안 타임아웃했습니다.",
        },
      },
      {
        tab: "멤버 정리",
        ask: "30일 동안 말하지 않은 사람에게서 Active 역할을 빼 줘.",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37명 해당",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "37명에게서 역할 제거",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "37명 변경됨",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "37명에게서 Active 역할을 뺐습니다. 기록에서 언제든 되돌릴 수 있습니다.",
        preview: {
          kind: "list",
          title: "Active 역할 제거됨",
          rows: [
            {
              label: "haru",
              value: "마지막 발언 42일 전",
              ok: false,
            },
            {
              label: "mio",
              value: "마지막 발언 35일 전",
              ok: false,
            },
            {
              label: "kei",
              value: "마지막 발언 31일 전",
              ok: false,
            },
            {
              label: "외 34명",
              value: "",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "환영",
        ask: "새 멤버가 들어오면 DM으로 #rules를 안내해 줘.",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "참가 메시지: 꺼짐 · 환영 DM: 꺼짐",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "환영 DM 켜기 · #rules 안내",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "변경 1개 적용됨",
            ms: 420,
            approved: true,
          },
        ],
        answer: "이제 새 멤버에게 #rules를 안내하는 DM을 보냅니다.",
        preview: {
          kind: "message",
          time: "DM",
          color: "#5865f2",
          title: "Game Club에 오신 것을 환영합니다!",
          body: "먼저 #rules를 읽고 역할을 골라 주세요.",
        },
      },
    ],
  },
  flow: {
    label: "사용 방법",
    title: "부탁하고, 확인하고, 적용.",
    steps: [
      {
        title: "AI에게 부탁하기",
        body: '"인증을 추가해 줘"처럼 평소 말로 하고 싶은 일을 적습니다.',
      },
      {
        title: "계획 확인하기",
        body: "무엇이 추가, 변경, 삭제되는지 정확히 볼 수 있습니다. 아직 아무것도 바뀌지 않았습니다.",
      },
      {
        title: "승인하고 적용",
        body: "승인하면 변경이 적용됩니다. 나중에 문제가 있으면 기록에서 되돌리세요.",
      },
    ],
    ask: "인증을 추가해 줘. 버튼을 누르면 Member 역할을 주도록.",
    plan: {
      title: "계획 · 변경 3개",
      rows: [
        {
          sign: "+",
          kind: "채널",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "권한",
          name: "@everyone",
          note: "#verify만",
        },
        {
          sign: "+",
          kind: "패널",
          name: "인증 버튼",
          note: "Member 부여",
        },
      ],
    },
    result: {
      title: "Game Club에 오신 것을 환영합니다",
      body: "아래 버튼을 누르면 모든 채널이 보입니다.",
      button: "인증하기",
    },
  },
  dashboard: {
    label: "대시보드",
    title: "AI를 쓰지 않는 날엔\n대시보드로.",
    lead: "모든 기능은 브라우저에서도 설정할 수 있습니다. AI로 할 때와 똑같이 저장 전에 변경을 확인합니다.",
    points: [
      {
        title: "시작하기",
        body: "추천 순서대로 스팸 방지, 로그, 백업을 켭니다.",
      },
      {
        title: "멤버 조치",
        body: "이름으로 멤버를 찾아 경고하거나 타임아웃하고 기록을 확인합니다.",
      },
      {
        title: "변경 기록",
        body: "누가 언제 무엇을 바꿨는지 보고 한 번의 클릭으로 되돌립니다.",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "승인 모드: 영향이 큰 작업만",
      search: "도구나 채널 검색",
      stats: [
        ["채널", "29"],
        ["역할", "12"],
        ["처리 중인 티켓", "3"],
        ["승인 대기", "1"],
      ],
      set: "설정하기",
    },
  },
  tickets: {
    label: "티켓",
    title: "문의 창구도 같은 방법으로",
    lead: "버튼을 누르면 본인과 운영진만 볼 수 있는 채널이 열립니다. 접수부터 해결, 기록까지 모두 됩니다.",
    points: [
      {
        title: "종류별 질문",
        body: "주문 번호나 기기처럼 먼저 물어볼 내용을 종류별로 정합니다.",
      },
      {
        title: "담당과 우선순위",
        body: "운영진이 티켓을 담당하고 급한 것을 표시합니다.",
      },
      {
        title: "해결 확인",
        body: "운영진이 종료하기 전에 연 사람이 해결되었는지 확인합니다.",
      },
      {
        title: "기록과 평가",
        body: "종료하면 대화 기록을 로그 채널과 연 사람에게 보내고 평가를 요청합니다.",
      },
      {
        title: "모양도 문구도 마음대로",
        body: "모든 패널, 메시지, 버튼의 문구와 색을 바꿀 수 있습니다.",
      },
    ],
    panel: {
      time: "오늘 오전 10:15",
      title: "문의 창구",
      description: "구매 관련 문의는 여기로 해 주세요.\n맞는 버튼을 골라 주세요.",
      buttons: ["주문", "버그 신고", "기타"],
    },
    opened: {
      time: "오늘 오후 2:31",
      mention: "@haru님, 문의해 주셔서 감사합니다.",
      title: "주문 · #0042",
      description: "곧 담당자가 답변해 드립니다.",
      fields: [
        {
          name: "주문 번호",
          value: "A-20931",
          inline: true,
        },
        {
          name: "우선순위",
          value: "보통",
          inline: true,
        },
        {
          name: "내용",
          value: "주문한 것과 다른 색상의 상품이 왔습니다.",
        },
      ],
      footer: "담당: 미정",
      buttons: ["담당하기", "우선순위", "종료"],
    },
  },
  capabilities: {
    label: "기능",
    title: "할 수 있는 일",
    groups: [
      {
        title: "구성",
        items: [
          "역할, 카테고리, 채널 만들기와 정렬",
          "채널별 권한과 누가 볼 수 있는지 확인",
          "서버 설정, 이모지, 스티커, 사운드보드",
          "구성 백업과 복원",
        ],
      },
      {
        title: "커뮤니티",
        items: [
          "참가·퇴장 메시지, 환영 DM",
          "참가 시 역할과 직접 고르는 역할",
          "새 멤버 인증",
          "문의 티켓",
          "공지와 리마인더가 있는 이벤트",
          "추첨과 투표",
          "메시지와 음성으로 오르는 레벨과 보상 역할",
        ],
      },
      {
        title: "안전",
        items: [
          "스팸, 레이드, 위험한 링크 감지",
          "경고와 점수별 조치",
          "타임아웃, 추방, 차단",
          "활동 로그",
          "메시지와 음성 통계",
        ],
      },
      {
        title: "운영",
        items: ["봇으로 메시지 보내기와 예약", "정해진 시간에 게시", "임시 음성 채널", "모든 변경의 기록과 되돌리기"],
      },
    ],
    scenes: {
      welcome: {
        text: "@haru님, 환영합니다! 먼저 #rules를 읽고 역할을 골라 주세요.",
        roles: ["게임", "그림", "잡담"],
      },
      alert: {
        title: "스팸 감지",
        body: "@spam_bot의 메시지 5개를 삭제하고 10분 동안 타임아웃했습니다.",
      },
      post: {
        time: "예약 · 월 오전 9:00",
        title: "이번 주 일정",
        body: "수요일 밤 9시에 음성 채널에서 게임을 합니다.",
      },
    },
  },
  setup: {
    label: "시작하기",
    title: "몇 분이면 준비 끝",
    lead: "Discord로 로그인만 하면 됩니다. 봇 토큰도 AI API 키도 필요 없습니다.",
    steps: [
      [
        "봇 추가",
        '관리할 서버에 CordPilot을 추가하세요. 그 서버의 "서버 관리하기" 권한이 필요합니다.',
        "/docs/permissions",
      ],
      [
        "AI 연결",
        "AI 클라이언트에 CordPilot URL을 등록하세요. 처음에는 브라우저가 열려 Discord로 로그인하고 접근을 허용합니다.",
        "/docs/clients",
      ],
      [
        "승인 방법 선택",
        'AI의 변경을 적용하기 전에 얼마나 확인할지 정합니다. 처음에는 "매번 확인"이며 변경마다 DM으로 승인합니다.',
        "/docs/approval-modes",
      ],
      [
        "바로 부탁하기",
        "먼저 서버에 대해 물어보고 변경을 부탁해 보세요. 모든 변경은 적용 전에 미리 보여 줍니다.",
        "/docs/tools",
      ],
    ],
    checks: [
      "추가한 뒤 서버 설정 → 역할에서 CordPilot의 역할을 관리할 역할보다 위로 옮기세요",
      "승인 메시지를 받을 수 있도록 그 서버 멤버의 DM을 허용하세요",
    ],
    modes: [
      ["읽기 전용", "확인과 변경안 작성만 하고 적용하지 않음"],
      ["매번 확인", "모든 변경을 적용 전에 DM으로 승인"],
      ["자동", "삭제, 차단, 권한 변경처럼 영향이 큰 변경만 승인"],
      ["전체 접근", "승인 없이 적용"],
    ],
    prompts: [
      [
        "확인",
        ["이 서버가 어떻게 구성되어 있는지 정리해 줘", "#general은 누가 볼 수 있어?", "최근에 들어온 멤버를 알려 줘"],
      ],
      [
        "변경",
        [
          "새 멤버를 위한 환영 채널을 추가해 줘",
          "스팸 방지를 켜 줘. 도배는 삭제하고 5분 타임아웃",
          "문의 티켓 창구를 만들어 줘",
        ],
      ],
    ],
    more: "자세히 보기",
    guide: "시작 가이드 읽기",
  },
  safety: {
    label: "안전",
    title: "AI는 내가 할 수 있는\n일만 할 수 있습니다.",
    items: [
      {
        title: "내 권한 안에서만",
        body: "모든 작업은 그 서버에서의 내 권한을 확인합니다. 관리할 수 없는 서버는 건드리지 못합니다.",
      },
      {
        title: "승인 방법은 직접 선택",
        body: "읽기 전용, 매번 확인, 자동, 전체 접근 중에서 고릅니다. 이 설정을 완화할 때도 DM 승인이 필요합니다.",
      },
      {
        title: "항상 미리보기",
        body: "모든 변경은 적용 전에 확인하고, 적용한 뒤에도 기록에서 되돌릴 수 있습니다.",
      },
      {
        title: "글은 명령이 아닙니다",
        body: "메시지 내용은 외부 입력으로 표시해 AI에 전달하므로 메시지에 적힌 지시를 따르지 않습니다.",
      },
    ],
    dm: {
      time: "오늘 오후 2:02",
      title: "변경 승인",
      description: "Claude Code가 다음 변경을 요청했습니다.",
      fields: [
        {
          name: "서버",
          value: "Game Club",
          inline: true,
        },
        {
          name: "변경",
          value: "3개 (채널, 권한, 패널)",
          inline: true,
        },
        {
          name: "요청",
          value: "인증을 추가해 줘. 버튼을 누르면 Member 역할을 주도록.",
        },
      ],
    },
  },
  compare: {
    title: "다른 관리 봇과의 차이",
    lead: "기능마다 봇을 늘리거나 새 설정 화면을 익힐 필요가 없습니다.",
    columns: ["일반적인 관리 봇", "CordPilot"],
    rows: [
      ["설정하기", "명령어와 설정 화면을 익힘", "평소 말로 부탁"],
      ["적용하기 전", "바로 적용됨", "계획을 확인하고 승인"],
      ["되돌리기", "직접 고침", "기록에서 되돌림"],
      ["기능 늘리기", "다른 봇을 추가", "봇 하나로 전부"],
      ["가격", "일부 기능은 유료인 경우가 많음", "무료이며 코드도 공개"],
    ],
  },
  faq: {
    label: "자주 묻는 질문",
    title: "궁금한 점",
    items: [
      {
        q: "비용이 드나요?",
        a: "공식 봇과 MCP 서버는 무료입니다. AI 사용량은 Claude Code나 Codex 등 쓰고 있는 AI의 요금제에 포함됩니다.",
      },
      {
        q: "API 키나 봇 토큰이 필요한가요?",
        a: "아니요. Discord로 로그인하면 끝입니다. 직접 호스팅할 때만 자신의 봇을 준비합니다.",
      },
      {
        q: "어떤 AI 클라이언트를 쓸 수 있나요?",
        a: "Claude Code, Codex, Claude 앱처럼 원격 MCP를 지원하는 클라이언트라면 모두 됩니다.",
      },
      {
        q: "봇에는 어떤 권한이 필요한가요?",
        a: "채널과 역할을 바꿀 수 있도록 관리자로 추가됩니다. 직접 요청하고 확인한 변경만 합니다.",
      },
      {
        q: "우리 서버의 다른 멤버도 쓸 수 있나요?",
        a: "서버를 관리할 수 있는 사람만 쓸 수 있고, 모든 작업에 그 사람의 Discord 권한이 적용됩니다.",
      },
      {
        q: "어떤 데이터가 저장되나요?",
        a: "변경 기록과 되돌리기 위한 이전 상태, 티켓 설정과 번호, 담당, 질문 답변 같은 기록입니다. 작업에는 메시지 내용이 포함될 수 있습니다. 티켓 대화 기록은 파일로 로그 채널과 연 사람에게만 보냅니다.",
      },
      {
        q: "직접 호스팅할 수 있나요?",
        a: "네. 모든 코드가 공개되어 있고 Node.js와 PostgreSQL이 있으면 어디서든 실행됩니다.",
      },
    ],
  },
  final: {
    title: "먼저 테스트 서버에서 써 보세요.",
    body: "Discord에 추가하고 AI를 연결하면 몇 분 만에 준비됩니다.",
  },
};

export default content;
