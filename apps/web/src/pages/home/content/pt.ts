import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "O bot do Discord\nque a sua IA opera.",
    lead: "Peça uma mudança ao Claude Code ou Codex. O CordPilot prepara tudo, e nada mexe no seu servidor até você revisar e aprovar.",
    invite: "Adicionar ao Discord",
    dashboard: "Painel",
  },
  demo: {
    added: {
      name: "Suporte",
      added: true,
      channels: [
        {
          name: "contato",
          added: true,
        },
        {
          name: "registro-suporte",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "Aprovar",
      decline: "Recusar",
    },
  },
  clients: "Funciona com qualquer IA compatível com MCP remoto",
  chat: {
    approved: "Aprovado por DM",
    items: [
      {
        tab: "Suporte",
        ask: "Crie um atendimento de suporte. Só o Staff deve ver o registro.",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "4 categorias · 18 canais · cargo Staff encontrado",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ Suporte  + #contato  + #registro-suporte (só Staff)",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "3 mudanças aplicadas",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "Criei #contato e #registro-suporte. Só o Staff vê #registro-suporte.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "Suporte",
              added: true,
              channels: [
                {
                  name: "contato",
                  added: true,
                },
                {
                  name: "registro-suporte",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "Permissões",
        ask: "Quem pode ver #staff?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "Podem ver: Staff, Admin · Não podem: @everyone, Member",
            ms: 86,
          },
        ],
        answer: "Só os cargos Staff e Admin veem #staff. Nada foi mudado.",
        preview: {
          kind: "list",
          title: "Quem pode ver #staff",
          rows: [
            {
              label: "Staff",
              value: "Permitido pelo cargo",
              ok: true,
            },
            {
              label: "Admin",
              value: "Administrador",
              ok: true,
            },
            {
              label: "Member",
              value: "Não permitido",
              ok: false,
            },
            {
              label: "@everyone",
              value: "Visualização negada",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Spam",
        ask: "Ative a proteção contra spam. Quem floodar links fica 10 minutos de castigo.",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "Proteção contra spam: não · Links perigosos: não",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "Proteção ativada · flood de links: castigo de 10 min",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "2 mudanças aplicadas",
            ms: 960,
            approved: true,
          },
        ],
        answer: "A proteção contra spam está ativa. Quem floodar links fica 10 minutos de castigo.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "Spam detectado",
          body: "5 mensagens de @spam_bot excluídas, com castigo de 10 minutos.",
        },
      },
      {
        tab: "Organizar membros",
        ask: "Tire o cargo Active de quem não fala há 30 dias.",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37 membros encontrados",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "Tirar o cargo de 37 membros",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "37 membros atualizados",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "Tirei o cargo Active de 37 membros. Dá para desfazer pelo histórico quando quiser.",
        preview: {
          kind: "list",
          title: "Cargo Active removido",
          rows: [
            {
              label: "haru",
              value: "Falou há 42 dias",
              ok: false,
            },
            {
              label: "mio",
              value: "Falou há 35 dias",
              ok: false,
            },
            {
              label: "kei",
              value: "Falou há 31 dias",
              ok: false,
            },
            {
              label: "Mais 34",
              value: "",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Boas-vindas",
        ask: "Quando alguém novo entrar, mande uma DM indicando #rules.",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "Mensagens de entrada: não · DM de boas-vindas: não",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "DM de boas-vindas ativada · leva a #rules",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "1 mudança aplicada",
            ms: 420,
            approved: true,
          },
        ],
        answer: "Agora os novos membros recebem uma DM indicando #rules.",
        preview: {
          kind: "message",
          time: "DM",
          color: "#5865f2",
          title: "Boas-vindas ao Game Club!",
          body: "Comece por #rules e depois escolha seus cargos.",
        },
      },
    ],
  },
  flow: {
    label: "Como funciona",
    title: "Peça, revise e aplique.",
    steps: [
      {
        title: "Peça à sua IA",
        body: "Descreva o que quer com suas palavras, como “adicione verificação”.",
      },
      {
        title: "Revise o plano",
        body: "Veja exatamente o que será adicionado, mudado ou removido. Nada mudou ainda.",
      },
      {
        title: "Aprovar e aplicar",
        body: "As mudanças valem quando você aprova. Se algo não ficar bom, reverta pelo histórico.",
      },
    ],
    ask: "Adicione verificação. Dê o cargo Member quando apertarem um botão.",
    plan: {
      title: "Plano · 3 mudanças",
      rows: [
        {
          sign: "+",
          kind: "Canal",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "Permissão",
          name: "@everyone",
          note: "só #verify",
        },
        {
          sign: "+",
          kind: "Painel",
          name: "Botão de verificação",
          note: "dá Member",
        },
      ],
    },
    result: {
      title: "Boas-vindas ao Game Club",
      body: "Aperte o botão abaixo para ver todos os canais.",
      button: "Verificar",
    },
  },
  dashboard: {
    label: "Painel",
    title: "Hoje sem IA?\nUse o painel.",
    lead: "Todos os recursos também podem ser configurados no navegador. Como pela IA, você vê as mudanças antes de salvar.",
    points: [
      {
        title: "Primeiros passos",
        body: "Ative a proteção contra spam, os registros e os backups na ordem recomendada.",
      },
      {
        title: "Ações sobre membros",
        body: "Busque membros pelo nome para avisar, aplicar castigo ou ver o histórico.",
      },
      {
        title: "Histórico de mudanças",
        body: "Veja quem mudou o quê e quando, e desfaça com um clique.",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "Modo de aprovação: só ações de alto impacto",
      search: "Busque ferramentas ou canais",
      stats: [
        ["Canais", "29"],
        ["Cargos", "12"],
        ["Tickets abertos", "3"],
        ["Aguardando aprovação", "1"],
      ],
      set: "Configurar",
    },
  },
  tickets: {
    label: "Tickets",
    title: "Um atendimento, criado do mesmo jeito",
    lead: "Um botão abre um canal que só a pessoa e a sua equipe veem. Cobre tudo, da entrada à resolução e aos registros.",
    points: [
      {
        title: "Formulários por tipo",
        body: "Decida o que perguntar primeiro em cada tipo, como número do pedido ou aparelho.",
      },
      {
        title: "Responsável e prioridade",
        body: "A equipe assume os tickets e marca os urgentes.",
      },
      {
        title: "Confirmação da resolução",
        body: "Antes de a equipe fechar um ticket, quem abriu confirma que foi resolvido.",
      },
      {
        title: "Registros e avaliações",
        body: "Ao fechar, a transcrição vai para o registro e para quem abriu, com um pedido de avaliação.",
      },
      {
        title: "Seu estilo, suas palavras",
        body: "O texto e a cor de cada painel, mensagem e botão podem ser mudados.",
      },
    ],
    panel: {
      time: "Hoje às 10:15",
      title: "Suporte",
      description: "Dúvidas sobre a sua compra começam aqui.\nEscolha o botão certo.",
      buttons: ["Pedidos", "Relatar um erro", "Outros"],
    },
    opened: {
      time: "Hoje às 14:31",
      mention: "@haru, agradecemos o contato.",
      title: "Pedidos · #0042",
      description: "Alguém da equipe já vai atender você.",
      fields: [
        {
          name: "Número do pedido",
          value: "A-20931",
          inline: true,
        },
        {
          name: "Prioridade",
          value: "Normal",
          inline: true,
        },
        {
          name: "Problema",
          value: "O item chegou em uma cor diferente da que pedi.",
        },
      ],
      footer: "Responsável: ninguém ainda",
      buttons: ["Assumir", "Prioridade", "Fechar"],
    },
  },
  capabilities: {
    label: "Recursos",
    title: "O que ele faz",
    groups: [
      {
        title: "Estrutura",
        items: [
          "Criar e ordenar cargos, categorias e canais",
          "Permissões por canal e quem vê o quê",
          "Configurações do servidor, emojis, figurinhas, mesa de som",
          "Backup e restauração da estrutura",
        ],
      },
      {
        title: "Comunidade",
        items: [
          "Mensagens de entrada e saída, DMs de boas-vindas",
          "Cargos ao entrar e de livre escolha",
          "Verificação de novos membros",
          "Tickets de suporte",
          "Eventos com anúncios e lembretes",
          "Sorteios e enquetes",
          "Níveis por mensagens e voz, com cargos de recompensa",
        ],
      },
      {
        title: "Segurança",
        items: [
          "Detectar spam, raids e links perigosos",
          "Avisos com ações por pontos",
          "Castigar, expulsar e banir",
          "Registro de atividades",
          "Estatísticas de mensagens e voz",
        ],
      },
      {
        title: "Operação",
        items: [
          "Enviar e agendar mensagens como o bot",
          "Postagens em horário fixo",
          "Canais de voz temporários",
          "Histórico e reversão de cada mudança",
        ],
      },
    ],
    scenes: {
      welcome: {
        text: "Boas-vindas, @haru! Leia #rules primeiro e depois escolha seus cargos.",
        roles: ["Jogos", "Arte", "Papo"],
      },
      alert: {
        title: "Spam detectado",
        body: "5 mensagens de @spam_bot excluídas, com castigo de 10 minutos.",
      },
      post: {
        time: "Agendado · seg 9:00",
        title: "Esta semana",
        body: "Noite de jogos na voz na quarta às 21h.",
      },
    },
  },
  setup: {
    label: "Começar",
    title: "Pronto em poucos minutos",
    lead: "Basta entrar com o Discord. Sem token de bot nem chave de API de IA.",
    steps: [
      [
        "Adicione o bot",
        "Adicione o CordPilot ao servidor que quer gerenciar. É preciso ter “Gerenciar servidor” nele.",
        "/docs/permissions",
      ],
      [
        "Conecte a sua IA",
        "Registre a URL do CordPilot no seu cliente de IA. Na primeira vez, um navegador abre para entrar com o Discord e permitir o acesso.",
        "/docs/clients",
      ],
      [
        "Escolha como aprovar",
        "Decida o quanto você confere antes de aplicar mudanças da IA. No início vale “Sempre perguntar”, e cada mudança é aprovada por DM.",
        "/docs/approval-modes",
      ],
      [
        "É só pedir",
        "Comece perguntando sobre o servidor e depois peça mudanças. Cada mudança mostra uma prévia antes de ser aplicada.",
        "/docs/tools",
      ],
    ],
    checks: [
      "Depois de adicionar, mova o cargo do CordPilot para cima dos cargos que ele deve gerenciar em Configurações do servidor → Cargos",
      "Permita DMs de membros desse servidor para receber os pedidos de aprovação",
    ],
    modes: [
      ["Somente leitura", "Consulta e prepara mudanças, nunca aplica"],
      ["Sempre perguntar", "Aprovar cada mudança por DM antes de aplicar"],
      ["Automático", "Aprovar só mudanças de alto impacto, como exclusões, banimentos e permissões"],
      ["Acesso total", "Aplica sem aprovação"],
    ],
    prompts: [
      [
        "Consultar",
        [
          "Resuma como este servidor está organizado",
          "Quem pode ver #general?",
          "Liste os membros que entraram há pouco",
        ],
      ],
      [
        "Mudar",
        [
          "Adicione um canal de boas-vindas para novos membros",
          "Ative a proteção contra spam: exclua floods e aplique 5 minutos de castigo",
          "Crie um atendimento por tickets",
        ],
      ],
    ],
    more: "Saiba mais",
    guide: "Leia o guia de primeiros passos",
  },
  safety: {
    label: "Segurança",
    title: "A IA só pode fazer\no que você pode fazer.",
    items: [
      {
        title: "Dentro das suas permissões",
        body: "Cada ação confere suas permissões naquele servidor. Servidores que você não gerencia ficam de fora.",
      },
      {
        title: "Você escolhe as aprovações",
        body: "Somente leitura, Sempre perguntar, Automático ou Acesso total. Afrouxar esta opção também exige aprovação por DM.",
      },
      {
        title: "Sempre com prévia",
        body: "Cada mudança pode ser revisada antes de aplicar e desfeita depois pelo histórico.",
      },
      {
        title: "Texto nunca é comando",
        body: "O conteúdo das mensagens chega à IA marcado como entrada externa, então instruções escritas nelas não são seguidas.",
      },
    ],
    dm: {
      time: "Hoje às 14:02",
      title: "Aprovar mudanças",
      description: "O Claude Code pediu a seguinte mudança.",
      fields: [
        {
          name: "Servidor",
          value: "Game Club",
          inline: true,
        },
        {
          name: "Mudanças",
          value: "3 (canal, permissão, painel)",
          inline: true,
        },
        {
          name: "Pedido",
          value: "Adicione verificação. Dê o cargo Member quando apertarem um botão.",
        },
      ],
    },
  },
  compare: {
    title: "O que muda em relação a outros bots de administração",
    lead: "Sem adicionar um bot para cada recurso nem aprender mais uma página de configurações.",
    columns: ["A maioria dos bots", "CordPilot"],
    rows: [
      ["Configurar", "Aprender comandos e páginas de configuração", "Pedir com suas palavras"],
      ["Antes de aplicar", "As mudanças valem na hora", "Revisar o plano e aprovar"],
      ["Desfazer", "Consertar à mão", "Reverter pelo histórico"],
      ["Mais recursos", "Adicionar outro bot", "Um bot faz tudo"],
      ["Preço", "Muitas vezes pago em alguns recursos", "Grátis e com código aberto"],
    ],
  },
  faq: {
    label: "Perguntas frequentes",
    title: "Dúvidas",
    items: [
      {
        q: "Custa alguma coisa?",
        a: "O bot oficial e o servidor MCP são grátis. O uso da IA entra no plano da IA que você usa, como Claude Code ou Codex.",
      },
      {
        q: "Preciso de chave de API ou token de bot?",
        a: "Não. Entre com o Discord e pronto. Você só traz o seu bot se hospedar por conta própria.",
      },
      {
        q: "Quais clientes de IA funcionam?",
        a: "Qualquer um compatível com MCP remoto, como Claude Code, Codex e os apps do Claude.",
      },
      {
        q: "De quais permissões o bot precisa?",
        a: "Ele entra como administrador para poder mudar canais e cargos. Só faz as mudanças que você pediu e conferiu.",
      },
      {
        q: "Outros membros do meu servidor podem usar?",
        a: "Só quem pode gerenciar o servidor, e as permissões de cada pessoa no Discord valem para tudo o que ela faz.",
      },
      {
        q: "Que dados são guardados?",
        a: "O histórico de mudanças e o estado anterior (para desfazê-las), além de configurações e registros de tickets, como números, responsáveis e respostas. As operações podem incluir conteúdo de mensagens. As transcrições só são enviadas como arquivo ao registro e a quem abriu o ticket.",
      },
      {
        q: "Posso hospedar por conta própria?",
        a: "Sim. Todo o código é público e roda em qualquer lugar com Node.js e PostgreSQL.",
      },
    ],
  },
  final: {
    title: "Teste primeiro em um servidor de testes.",
    body: "Adicione ao Discord, conecte a sua IA e em poucos minutos está pronto.",
  },
};

export default content;
