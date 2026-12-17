import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "Le bot Discord\npiloté par votre IA.",
    lead: "Demandez un changement à Claude Code ou Codex. CordPilot le prépare, et rien ne touche votre serveur avant votre vérification et votre approbation.",
    invite: "Ajouter à Discord",
    dashboard: "Tableau de bord",
  },
  demo: {
    added: {
      name: "Assistance",
      added: true,
      channels: [
        {
          name: "contact",
          added: true,
        },
        {
          name: "journal-support",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "Approuver",
      decline: "Refuser",
    },
  },
  clients: "Fonctionne avec toute IA compatible avec le MCP distant",
  chat: {
    approved: "Approuvé par MP",
    items: [
      {
        tab: "Assistance",
        ask: "Crée un espace d'assistance. Seul Staff doit voir le journal.",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "4 catégories · 18 salons · rôle Staff trouvé",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ Assistance  + #contact  + #journal-support (Staff uniquement)",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "3 changements appliqués",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "#contact et #journal-support sont créés. Seul Staff voit #journal-support.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "Assistance",
              added: true,
              channels: [
                {
                  name: "contact",
                  added: true,
                },
                {
                  name: "journal-support",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "Permissions",
        ask: "Qui peut voir #staff ?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "Peuvent voir : Staff, Admin · Ne peuvent pas : @everyone, Member",
            ms: 86,
          },
        ],
        answer: "Seuls les rôles Staff et Admin voient #staff. Rien n'a été modifié.",
        preview: {
          kind: "list",
          title: "Qui peut voir #staff",
          rows: [
            {
              label: "Staff",
              value: "Autorisé par le rôle",
              ok: true,
            },
            {
              label: "Admin",
              value: "Administrateur",
              ok: true,
            },
            {
              label: "Member",
              value: "Non autorisé",
              ok: false,
            },
            {
              label: "@everyone",
              value: "Accès refusé",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Spam",
        ask: "Active la protection anti-spam. Exclus 10 minutes ceux qui inondent de liens.",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "Anti-spam : désactivé · Liens dangereux : désactivé",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "Anti-spam activé · flood de liens : exclusion de 10 min",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "2 changements appliqués",
            ms: 960,
            approved: true,
          },
        ],
        answer: "La protection anti-spam est active. Le flood de liens entraîne une exclusion de 10 minutes.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "Spam détecté",
          body: "5 messages de @spam_bot supprimés, exclusion de 10 minutes.",
        },
      },
      {
        tab: "Trier les membres",
        ask: "Retire le rôle Active à ceux qui n'ont pas parlé depuis 30 jours.",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37 membres correspondent",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "Retirer le rôle à 37 membres",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "37 membres mis à jour",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "Le rôle Active a été retiré à 37 membres. Vous pouvez l'annuler à tout moment depuis l'historique.",
        preview: {
          kind: "list",
          title: "Rôle Active retiré",
          rows: [
            {
              label: "haru",
              value: "Dernier message il y a 42 jours",
              ok: false,
            },
            {
              label: "mio",
              value: "Dernier message il y a 35 jours",
              ok: false,
            },
            {
              label: "kei",
              value: "Dernier message il y a 31 jours",
              ok: false,
            },
            {
              label: "34 autres",
              value: "",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "Accueil",
        ask: "Envoie un MP aux nouveaux membres pour les diriger vers #rules.",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "Messages d'arrivée : désactivés · MP de bienvenue : désactivé",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "MP de bienvenue activé · lien vers #rules",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "1 changement appliqué",
            ms: 420,
            approved: true,
          },
        ],
        answer: "Les nouveaux membres reçoivent maintenant un MP qui les dirige vers #rules.",
        preview: {
          kind: "message",
          time: "MP",
          color: "#5865f2",
          title: "Bienvenue sur Game Club !",
          body: "Commencez par #rules, puis choisissez vos rôles.",
        },
      },
    ],
  },
  flow: {
    label: "Comment ça marche",
    title: "Demandez, vérifiez, appliquez.",
    steps: [
      {
        title: "Demandez à votre IA",
        body: "Décrivez ce que vous voulez avec vos mots, par exemple « ajoute une vérification ».",
      },
      {
        title: "Vérifiez le plan",
        body: "Voyez exactement ce qui sera ajouté, modifié ou supprimé. Rien n'a encore changé.",
      },
      {
        title: "Approuver et appliquer",
        body: "Les changements s'appliquent quand vous approuvez. En cas de problème, annulez-les depuis l'historique.",
      },
    ],
    ask: "Ajoute une vérification. Donne le rôle Member quand on appuie sur un bouton.",
    plan: {
      title: "Plan · 3 changements",
      rows: [
        {
          sign: "+",
          kind: "Salon",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "Permission",
          name: "@everyone",
          note: "#verify uniquement",
        },
        {
          sign: "+",
          kind: "Panneau",
          name: "Bouton de vérification",
          note: "donne Member",
        },
      ],
    },
    result: {
      title: "Bienvenue sur Game Club",
      body: "Appuyez sur le bouton ci-dessous pour voir tous les salons.",
      button: "Me vérifier",
    },
  },
  dashboard: {
    label: "Tableau de bord",
    title: "Pas d'IA aujourd'hui ?\nUtilisez le tableau de bord.",
    lead: "Toutes les fonctionnalités se règlent aussi dans le navigateur. Comme avec votre IA, vous voyez les changements avant de les enregistrer.",
    points: [
      {
        title: "Premiers pas",
        body: "Activez l'anti-spam, les journaux et les sauvegardes dans l'ordre conseillé.",
      },
      {
        title: "Actions sur les membres",
        body: "Cherchez un membre par son nom pour l'avertir, l'exclure ou consulter son historique.",
      },
      {
        title: "Historique des changements",
        body: "Voyez qui a changé quoi et quand, et annulez en un clic.",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "Mode d'approbation : actions importantes uniquement",
      search: "Rechercher des outils ou des salons",
      stats: [
        ["Salons", "29"],
        ["Rôles", "12"],
        ["Tickets ouverts", "3"],
        ["En attente d'approbation", "1"],
      ],
      set: "Configurer",
    },
  },
  tickets: {
    label: "Tickets",
    title: "Un support, créé de la même façon",
    lead: "Un bouton ouvre un salon visible seulement par la personne et votre équipe. Tout est couvert, de l'accueil à la résolution et aux archives.",
    points: [
      {
        title: "Formulaires par type",
        body: "Choisissez quoi demander d'abord pour chaque type, comme un numéro de commande ou un appareil.",
      },
      {
        title: "Prise en charge et priorité",
        body: "L'équipe prend en charge les tickets et signale les urgences.",
      },
      {
        title: "Confirmation de résolution",
        body: "Avant la fermeture par l'équipe, la personne confirme que c'est résolu.",
      },
      {
        title: "Archives et évaluations",
        body: "À la fermeture, la transcription est envoyée au journal et à la personne, avec une demande d'évaluation.",
      },
      {
        title: "Votre style, vos mots",
        body: "Le texte et la couleur de chaque panneau, message et bouton sont modifiables.",
      },
    ],
    panel: {
      time: "Aujourd'hui à 10:15",
      title: "Assistance",
      description: "Posez ici vos questions sur votre achat.\nChoisissez le bouton qui convient.",
      buttons: ["Commandes", "Signaler un bug", "Autre"],
    },
    opened: {
      time: "Aujourd'hui à 14:31",
      mention: "@haru, merci de nous avoir contactés.",
      title: "Commandes · #0042",
      description: "Un membre de l'équipe va vous répondre.",
      fields: [
        {
          name: "Numéro de commande",
          value: "A-20931",
          inline: true,
        },
        {
          name: "Priorité",
          value: "Normale",
          inline: true,
        },
        {
          name: "Problème",
          value: "L'article reçu n'est pas de la couleur commandée.",
        },
      ],
      footer: "Pris en charge : personne pour l'instant",
      buttons: ["Prendre en charge", "Priorité", "Fermer"],
    },
  },
  capabilities: {
    label: "Fonctionnalités",
    title: "Ce qu'il fait",
    groups: [
      {
        title: "Structure",
        items: [
          "Créer et ordonner rôles, catégories et salons",
          "Permissions par salon et qui voit quoi",
          "Paramètres du serveur, émojis, autocollants, soundboard",
          "Sauvegarder et restaurer la structure",
        ],
      },
      {
        title: "Communauté",
        items: [
          "Messages d'arrivée et de départ, MP de bienvenue",
          "Rôles à l'arrivée et en libre-service",
          "Vérification des nouveaux membres",
          "Tickets d'assistance",
          "Événements avec annonces et rappels",
          "Tirages au sort et sondages",
          "Niveaux gagnés par les messages et le vocal, avec des rôles en récompense",
        ],
      },
      {
        title: "Sécurité",
        items: [
          "Détecter spam, raids et liens dangereux",
          "Avertissements avec actions par points",
          "Exclure, expulser et bannir",
          "Journaux d'activité",
          "Statistiques des messages et du vocal",
        ],
      },
      {
        title: "Gestion",
        items: [
          "Envoyer et programmer des messages avec le bot",
          "Publications à heure fixe",
          "Salons vocaux temporaires",
          "Historique et annulation de chaque changement",
        ],
      },
    ],
    scenes: {
      welcome: {
        text: "Bienvenue, @haru ! Lisez d'abord #rules, puis choisissez vos rôles.",
        roles: ["Jeux", "Art", "Discussion"],
      },
      alert: {
        title: "Spam détecté",
        body: "5 messages de @spam_bot supprimés, exclusion de 10 minutes.",
      },
      post: {
        time: "Programmé · lun. 9:00",
        title: "Cette semaine",
        body: "Soirée jeux en vocal mercredi à 21 h.",
      },
    },
  },
  setup: {
    label: "Commencer",
    title: "Prêt en quelques minutes",
    lead: "Il suffit de se connecter avec Discord. Ni token de bot, ni clé d'API d'IA.",
    steps: [
      [
        "Ajoutez le bot",
        "Ajoutez CordPilot au serveur à gérer. Vous devez y avoir la permission « Gérer le serveur ».",
        "/docs/permissions",
      ],
      [
        "Connectez votre IA",
        "Ajoutez l'URL de CordPilot dans votre client d'IA. La première fois, un navigateur s'ouvre pour vous connecter avec Discord et autoriser l'accès.",
        "/docs/clients",
      ],
      [
        "Choisissez comment approuver",
        "Décidez du niveau de vérification avant l'application des changements de l'IA. Au départ, « Toujours demander » : chaque changement s'approuve par MP.",
        "/docs/approval-modes",
      ],
      [
        "Demandez simplement",
        "Commencez par des questions sur votre serveur, puis demandez des changements. Chaque changement affiche un aperçu avant de s'appliquer.",
        "/docs/tools",
      ],
    ],
    checks: [
      "Après l'ajout, placez le rôle de CordPilot au-dessus des rôles à gérer dans Paramètres du serveur → Rôles",
      "Autorisez les MP des membres de ce serveur pour recevoir les demandes d'approbation",
    ],
    modes: [
      ["Lecture seule", "Consulter et préparer, sans jamais appliquer"],
      ["Toujours demander", "Approuver chaque changement par MP avant son application"],
      ["Automatique", "Approuver seulement les changements importants : suppressions, bannissements, permissions"],
      ["Accès complet", "Appliquer sans approbation"],
    ],
    prompts: [
      [
        "Consulter",
        ["Résume l'organisation de ce serveur", "Qui peut voir #general ?", "Liste les membres arrivés récemment"],
      ],
      [
        "Modifier",
        [
          "Ajoute un salon d'accueil pour les nouveaux membres",
          "Active l'anti-spam : supprime le flood et exclus 5 minutes",
          "Mets en place un support par tickets",
        ],
      ],
    ],
    more: "En savoir plus",
    guide: "Lire le guide de démarrage",
  },
  safety: {
    label: "Sécurité",
    title: "L'IA ne peut faire\nque ce que vous pouvez faire.",
    items: [
      {
        title: "Dans la limite de vos permissions",
        body: "Chaque action vérifie vos permissions sur ce serveur. Ceux que vous ne gérez pas sont hors d'atteinte.",
      },
      {
        title: "Vous choisissez les approbations",
        body: "Lecture seule, Toujours demander, Automatique ou Accès complet. Assouplir ce réglage demande aussi votre approbation par MP.",
      },
      {
        title: "Toujours un aperçu",
        body: "Chaque changement peut être vérifié avant son application, puis annulé depuis l'historique.",
      },
      {
        title: "Un texte n'est jamais un ordre",
        body: "Le contenu des messages est transmis à l'IA comme une donnée externe : les instructions qui y figurent ne sont pas suivies.",
      },
    ],
    dm: {
      time: "Aujourd'hui à 14:02",
      title: "Approuver les changements",
      description: "Claude Code a demandé le changement suivant.",
      fields: [
        {
          name: "Serveur",
          value: "Game Club",
          inline: true,
        },
        {
          name: "Changements",
          value: "3 (salon, permission, panneau)",
          inline: true,
        },
        {
          name: "Demande",
          value: "Ajoute une vérification. Donne le rôle Member quand on appuie sur un bouton.",
        },
      ],
    },
  },
  compare: {
    title: "Ce qui le distingue des autres bots d'administration",
    lead: "Plus besoin d'ajouter un bot par fonction ni d'apprendre une page de réglages de plus.",
    columns: ["La plupart des bots", "CordPilot"],
    rows: [
      ["Configurer", "Apprendre des commandes et des pages de réglages", "Demander avec vos mots"],
      ["Avant l'application", "Les changements s'appliquent aussitôt", "Vérifier le plan et approuver"],
      ["Annuler", "Corriger à la main", "Annuler depuis l'historique"],
      ["Plus de fonctionnalités", "Ajouter un autre bot", "Un seul bot fait tout"],
      ["Prix", "Souvent payant pour certaines fonctions", "Gratuit, et le code est ouvert"],
    ],
  },
  faq: {
    label: "FAQ",
    title: "Questions",
    items: [
      {
        q: "Est-ce payant ?",
        a: "Le bot officiel et le serveur MCP sont gratuits. L'usage de l'IA relève de l'abonnement de votre IA, comme Claude Code ou Codex.",
      },
      {
        q: "Faut-il une clé d'API ou un token de bot ?",
        a: "Non. Connectez-vous avec Discord, c'est tout. Votre propre bot n'est nécessaire qu'en auto-hébergement.",
      },
      {
        q: "Quels clients d'IA fonctionnent ?",
        a: "Tout client compatible avec le MCP distant, comme Claude Code, Codex et les applications Claude.",
      },
      {
        q: "De quelles permissions le bot a-t-il besoin ?",
        a: "Il est ajouté comme administrateur pour pouvoir modifier salons et rôles. Il ne fait que les changements que vous avez demandés et vérifiés.",
      },
      {
        q: "Les autres membres de mon serveur peuvent-ils l'utiliser ?",
        a: "Seules les personnes pouvant gérer le serveur, et leurs propres permissions Discord s'appliquent à tout ce qu'elles font.",
      },
      {
        q: "Quelles données sont conservées ?",
        a: "L'historique des changements et l'état précédent (pour les annuler), ainsi que les paramètres et données des tickets : numéros, prises en charge, réponses. Les opérations peuvent contenir des messages. Les transcriptions sont seulement envoyées en fichier au journal et à la personne.",
      },
      {
        q: "Puis-je l'héberger moi-même ?",
        a: "Oui. Tout le code est public et fonctionne partout avec Node.js et PostgreSQL.",
      },
    ],
  },
  final: {
    title: "Essayez d'abord sur un serveur de test.",
    body: "Ajoutez-le à Discord, connectez votre IA : tout est prêt en quelques minutes.",
  },
};

export default content;
