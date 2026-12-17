import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "El bot de Discord\nque maneja tu IA.",
    lead: "Pide un cambio a Claude Code o Codex. CordPilot lo prepara y nada toca tu servidor hasta que lo revisas y lo apruebas.",
    invite: "Añadir a Discord",
    dashboard: "Panel",
  },
  demo: {
    added: {
      name: "Soporte",
      added: true,
      channels: [
        {
          name: "contacto",
          added: true,
        },
        {
          name: "registro-soporte",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "Aprobar",
      decline: "Rechazar",
    },
  },
  clients: "Funciona con cualquier IA compatible con MCP remoto",
  chat: {
    approved: "Aprobado por MD",
    items: [
      {
        tab: "Soporte",
        ask: "Crea un servicio de soporte. Solo Staff debe ver el registro.",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "4 categorías · 18 canales · rol Staff encontrado",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ Soporte  + #contacto  + #registro-soporte (solo Staff)",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "3 cambios aplicados",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "He creado #contacto y #registro-soporte. Solo Staff puede ver #registro-soporte.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "Soporte",
              added: true,
              channels: [
                {
                  name: "contacto",
                  added: true,
                },
                {
                  name: "registro-soporte",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "Permisos",
        ask: "¿Quién puede ver #staff?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "Pueden ver: Staff, Admin · No pueden: @everyone, Member",
            ms: 86,
          },
        ],
        answer: "Solo los roles Staff y Admin pueden ver #staff. No se ha cambiado nada.",
        preview: {
          kind: "list",
          title: "Quién puede ver #staff",
          rows: [
            {
              label: "Staff",
              value: "Permitido por el rol",
              ok: true,
            },
            {
              label: "Admin",
              value: "Administrador",
              ok: true,
            },
            {
              label: "Member",
              value: "No permitido",
              ok: false,
            },
            {
              label: "@everyone",
              value: "Vista denegada",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Spam",
        ask: "Activa la protección contra spam. Aísla 10 minutos a quien llene el chat de enlaces.",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "Protección contra spam: no · Enlaces peligrosos: no",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "Protección activada · avalanchas de enlaces: aislamiento de 10 min",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "2 cambios aplicados",
            ms: 960,
            approved: true,
          },
        ],
        answer: "La protección contra spam está activa. Quien llene el chat de enlaces quedará aislado 10 minutos.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "Spam detectado",
          body: "Se eliminaron 5 mensajes de @spam_bot y se le aisló 10 minutos.",
        },
      },
      {
        tab: "Ordenar miembros",
        ask: "Quita el rol Active a quien no haya hablado en 30 días.",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37 miembros coinciden",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "Quitar el rol a 37 miembros",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "37 miembros actualizados",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "He quitado el rol Active a 37 miembros. Puedes deshacerlo cuando quieras desde el historial.",
        preview: {
          kind: "list",
          title: "Rol Active quitado",
          rows: [
            {
              label: "haru",
              value: "Habló hace 42 días",
              ok: false,
            },
            {
              label: "mio",
              value: "Habló hace 35 días",
              ok: false,
            },
            {
              label: "kei",
              value: "Habló hace 31 días",
              ok: false,
            },
            {
              label: "34 más",
              value: "",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Bienvenida",
        ask: "Cuando entre alguien nuevo, envíale un MD que le indique #rules.",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "Mensajes de entrada: no · MD de bienvenida: no",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "MD de bienvenida activado · enlaza a #rules",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "1 cambio aplicado",
            ms: 420,
            approved: true,
          },
        ],
        answer: "Ahora los nuevos miembros reciben un MD que les indica #rules.",
        preview: {
          kind: "message",
          time: "MD",
          color: "#5865f2",
          title: "¡Te damos la bienvenida a Game Club!",
          body: "Empieza por #rules y luego elige tus roles.",
        },
      },
    ],
  },
  flow: {
    label: "Cómo funciona",
    title: "Pide, revisa y aplica.",
    steps: [
      {
        title: "Pídeselo a tu IA",
        body: "Describe lo que quieres con tus palabras, como «añade verificación».",
      },
      {
        title: "Revisa el plan",
        body: "Ves exactamente qué se añadirá, cambiará o eliminará. Aún no ha cambiado nada.",
      },
      {
        title: "Aprobar y aplicar",
        body: "Los cambios se aplican cuando los apruebas. Si luego algo no encaja, revierte desde el historial.",
      },
    ],
    ask: "Añade verificación. Da el rol Member al pulsar un botón.",
    plan: {
      title: "Plan · 3 cambios",
      rows: [
        {
          sign: "+",
          kind: "Canal",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "Permiso",
          name: "@everyone",
          note: "solo #verify",
        },
        {
          sign: "+",
          kind: "Panel",
          name: "Botón de verificación",
          note: "da Member",
        },
      ],
    },
    result: {
      title: "Te damos la bienvenida a Game Club",
      body: "Pulsa el botón de abajo para ver todos los canales.",
      button: "Verificarme",
    },
  },
  dashboard: {
    label: "Panel",
    title: "¿Hoy sin IA?\nUsa el panel.",
    lead: "Todas las funciones se pueden configurar también en el navegador. Igual que con tu IA, ves los cambios antes de guardarlos.",
    points: [
      {
        title: "Primeros pasos",
        body: "Activa la protección contra spam, los registros y las copias en el orden recomendado.",
      },
      {
        title: "Acciones sobre miembros",
        body: "Busca miembros por nombre y avísales, aíslalos o revisa su historial.",
      },
      {
        title: "Historial de cambios",
        body: "Mira quién cambió qué y cuándo, y deshazlo con un clic.",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "Modo de aprobación: solo acciones de gran impacto",
      search: "Busca herramientas o canales",
      stats: [
        ["Canales", "29"],
        ["Roles", "12"],
        ["Tickets abiertos", "3"],
        ["Pendiente de aprobación", "1"],
      ],
      set: "Configurar",
    },
  },
  tickets: {
    label: "Tickets",
    title: "Un servicio de soporte, creado igual de fácil",
    lead: "Un botón abre un canal que solo ven esa persona y tu equipo. Incluye todo, desde la entrada hasta la resolución y el registro.",
    points: [
      {
        title: "Formularios por tipo",
        body: "Decide qué preguntar primero en cada tipo, como el número de pedido o el dispositivo.",
      },
      {
        title: "Asignación y prioridad",
        body: "El equipo atiende tickets y marca los urgentes.",
      },
      {
        title: "Confirmación de resolución",
        body: "Antes de que el equipo cierre un ticket, quien lo abrió confirma que está resuelto.",
      },
      {
        title: "Registros y valoraciones",
        body: "Al cerrar, se envía la transcripción al registro y a quien lo abrió, y se pide una valoración.",
      },
      {
        title: "Tu estilo, tus palabras",
        body: "Puedes cambiar el texto y el color de cada panel, mensaje y botón.",
      },
    ],
    panel: {
      time: "Hoy a las 10:15",
      title: "Soporte",
      description: "Las preguntas sobre tu compra empiezan aquí.\nElige el botón que corresponda.",
      buttons: ["Pedidos", "Informar de un error", "Otros"],
    },
    opened: {
      time: "Hoy a las 14:31",
      mention: "@haru, gracias por escribirnos.",
      title: "Pedidos · #0042",
      description: "Alguien del equipo te atenderá enseguida.",
      fields: [
        {
          name: "Número de pedido",
          value: "A-20931",
          inline: true,
        },
        {
          name: "Prioridad",
          value: "Normal",
          inline: true,
        },
        {
          name: "Problema",
          value: "El artículo llegó en un color distinto al que pedí.",
        },
      ],
      footer: "Atiende: nadie aún",
      buttons: ["Atender", "Prioridad", "Cerrar"],
    },
  },
  capabilities: {
    label: "Funciones",
    title: "Qué hace",
    groups: [
      {
        title: "Estructura",
        items: [
          "Crear y ordenar roles, categorías y canales",
          "Permisos por canal y quién puede ver qué",
          "Ajustes del servidor, emojis, pegatinas y mesa de sonidos",
          "Copia y restauración de la estructura",
        ],
      },
      {
        title: "Comunidad",
        items: [
          "Mensajes de entrada y salida, MD de bienvenida",
          "Roles al entrar y de libre elección",
          "Verificación de nuevos miembros",
          "Tickets de soporte",
          "Eventos con anuncios y recordatorios",
          "Sorteos y encuestas",
          "Niveles por mensajes y voz, con roles de recompensa",
        ],
      },
      {
        title: "Seguridad",
        items: [
          "Detectar spam, raids y enlaces peligrosos",
          "Avisos con acciones por puntos",
          "Aislar, expulsar y banear",
          "Registro de actividad",
          "Estadísticas de mensajes y voz",
        ],
      },
      {
        title: "Operación",
        items: [
          "Enviar y programar mensajes como el bot",
          "Mensajes a una hora fija",
          "Canales de voz temporales",
          "Historial y reversión de cada cambio",
        ],
      },
    ],
    scenes: {
      welcome: {
        text: "¡Te damos la bienvenida, @haru! Lee primero #rules y luego elige tus roles.",
        roles: ["Juegos", "Arte", "Charla"],
      },
      alert: {
        title: "Spam detectado",
        body: "Se eliminaron 5 mensajes de @spam_bot y se le aisló 10 minutos.",
      },
      post: {
        time: "Programado · lun 9:00",
        title: "Esta semana",
        body: "Noche de juegos en voz el miércoles a las 21:00.",
      },
    },
  },
  setup: {
    label: "Empezar",
    title: "Listo en unos minutos",
    lead: "Solo inicias sesión con Discord. Sin token de bot ni clave de API de IA.",
    steps: [
      [
        "Añade el bot",
        "Añade CordPilot al servidor que quieras gestionar. Necesitas el permiso «Gestionar servidor» allí.",
        "/docs/permissions",
      ],
      [
        "Conecta tu IA",
        "Registra la URL de CordPilot en tu cliente de IA. La primera vez se abre un navegador para iniciar sesión con Discord y permitir el acceso.",
        "/docs/clients",
      ],
      [
        "Elige cómo aprobar",
        "Decide cuánto revisas antes de que se apliquen los cambios de la IA. Empiezas con «Preguntar siempre» y apruebas cada cambio por MD.",
        "/docs/approval-modes",
      ],
      [
        "Solo pide",
        "Empieza preguntando por tu servidor y luego pide cambios. Cada cambio muestra una vista previa antes de aplicarse.",
        "/docs/tools",
      ],
    ],
    checks: [
      "Después de añadirlo, sube el rol de CordPilot por encima de los roles que debe gestionar en Ajustes del servidor → Roles",
      "Permite los MD de miembros de ese servidor para recibir los mensajes de aprobación",
    ],
    modes: [
      ["Solo lectura", "Consulta y prepara cambios, nunca los aplica"],
      ["Preguntar siempre", "Apruebas cada cambio por MD antes de aplicarlo"],
      ["Automático", "Apruebas solo los cambios de gran impacto, como eliminaciones, baneos y permisos"],
      ["Acceso completo", "Aplica sin aprobación"],
    ],
    prompts: [
      [
        "Consultar",
        [
          "Resume cómo está organizado este servidor",
          "¿Quién puede ver #general?",
          "Lista los miembros que entraron hace poco",
        ],
      ],
      [
        "Cambiar",
        [
          "Añade un canal de bienvenida para nuevos miembros",
          "Activa la protección contra spam: elimina avalanchas y aísla 5 minutos",
          "Crea un servicio de tickets de soporte",
        ],
      ],
    ],
    more: "Más información",
    guide: "Lee la guía de primeros pasos",
  },
  safety: {
    label: "Seguridad",
    title: "La IA solo puede hacer\nlo que tú puedes hacer.",
    items: [
      {
        title: "Dentro de tus permisos",
        body: "Cada acción comprueba tus permisos en ese servidor. Los servidores que no puedes gestionar quedan fuera.",
      },
      {
        title: "Tú eliges las aprobaciones",
        body: "Solo lectura, Preguntar siempre, Automático o Acceso completo. Relajar este ajuste también requiere tu aprobación por MD.",
      },
      {
        title: "Siempre con vista previa",
        body: "Cada cambio se puede revisar antes de aplicarlo y deshacer después desde el historial.",
      },
      {
        title: "El texto nunca es una orden",
        body: "El contenido de los mensajes llega a la IA marcado como entrada externa, así que no se siguen las instrucciones escritas en ellos.",
      },
    ],
    dm: {
      time: "Hoy a las 14:02",
      title: "Aprobar cambios",
      description: "Claude Code ha pedido el siguiente cambio.",
      fields: [
        {
          name: "Servidor",
          value: "Game Club",
          inline: true,
        },
        {
          name: "Cambios",
          value: "3 (canal, permiso, panel)",
          inline: true,
        },
        {
          name: "Petición",
          value: "Añade verificación. Da el rol Member al pulsar un botón.",
        },
      ],
    },
  },
  compare: {
    title: "En qué se diferencia de otros bots de administración",
    lead: "Ya no hace falta añadir un bot por función ni aprender otra página de ajustes.",
    columns: ["La mayoría de bots", "CordPilot"],
    rows: [
      ["Configurar", "Aprender comandos y páginas de ajustes", "Pedirlo con tus palabras"],
      ["Antes de aplicar", "Los cambios se aplican al momento", "Revisar el plan y aprobar"],
      ["Deshacer", "Arreglarlo a mano", "Revertir desde el historial"],
      ["Más funciones", "Añadir otro bot", "Un solo bot lo hace todo"],
      ["Precio", "A menudo de pago en algunas funciones", "Gratis y con código abierto"],
    ],
  },
  faq: {
    label: "Preguntas frecuentes",
    title: "Preguntas",
    items: [
      {
        q: "¿Cuesta algo?",
        a: "El bot oficial y el servidor MCP son gratis. El uso de la IA corre a cargo del plan de la IA que uses, como Claude Code o Codex.",
      },
      {
        q: "¿Necesito una clave de API o un token de bot?",
        a: "No. Inicia sesión con Discord y listo. Solo necesitas tu propio bot si lo alojas tú.",
      },
      {
        q: "¿Qué clientes de IA funcionan?",
        a: "Cualquiera compatible con MCP remoto, como Claude Code, Codex y las apps de Claude.",
      },
      {
        q: "¿Qué permisos necesita el bot?",
        a: "Se añade como administrador para poder cambiar canales y roles. Solo hace los cambios que pediste y revisaste.",
      },
      {
        q: "¿Pueden usarlo otros miembros de mi servidor?",
        a: "Solo quienes pueden gestionar el servidor, y sus propios permisos de Discord se aplican a todo lo que hagan.",
      },
      {
        q: "¿Qué datos se guardan?",
        a: "El historial de cambios y cómo estaba todo antes (para deshacerlos), además de los ajustes y registros de tickets, como números, asignaciones y respuestas. Las operaciones pueden incluir contenido de mensajes. Las transcripciones solo se envían como archivo al registro y a quien abrió el ticket.",
      },
      {
        q: "¿Puedo alojarlo yo?",
        a: "Sí. Todo el código es público y funciona en cualquier lugar con Node.js y PostgreSQL.",
      },
    ],
  },
  final: {
    title: "Pruébalo primero en un servidor de pruebas.",
    body: "Añádelo a Discord, conecta tu IA y en unos minutos estará listo.",
  },
};

export default content;
