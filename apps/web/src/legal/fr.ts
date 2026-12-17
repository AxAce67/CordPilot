import { CONTACT, type LegalText } from "./types";

const text: LegalText = {
  contact: [
    "Contactez-nous via ",
    ". Les Issues sont publics : n'y mettez jamais d'informations personnelles, de tokens ni d'URL de webhook. Pour une demande liée à la confidentialité, indiquez simplement que vous souhaitez être contacté.",
  ],
  terms: {
    title: "Conditions d'utilisation",
    lead: "Ces conditions définissent l'utilisation de CordPilot (le « Service »), fourni par Aki (l'« Opérateur ») sur cordpilot.aki.sh. En utilisant le Service, vous acceptez ces conditions. En cas de différence, la version japonaise prévaut.",
    sections: [
      {
        title: "Le Service",
        body: [
          "Le Service comprend le bot Discord exploité par l'Opérateur (le « bot officiel »), le serveur MCP distant et le tableau de bord. Il prépare des changements sur des serveurs Discord à partir des demandes de clients d'IA ou d'actions dans le tableau de bord, et les applique selon vos approbations.",
          "Le code source de CordPilot est disponible sous licence MIT. Les instances que vous installez vous-même (« instances auto-hébergées ») sont exploitées par la personne qui les installe, et ces conditions ne s'y appliquent pas.",
        ],
      },
      {
        title: "Coût",
        body: [
          "Le Service est gratuit.",
          "Si cela change, nous l'annoncerons à l'avance sur le site. Vous ne serez jamais facturé sans votre accord.",
          "Les tarifs et conditions des clients d'IA que vous connectez sont fixés par leurs fournisseurs.",
        ],
      },
      {
        title: "Comptes",
        body: [
          "Vous vous connectez avec votre compte Discord et êtes responsable de sa sécurité.",
          "Vous choisissez les clients d'IA autorisés et devez les déconnecter dans les paramètres du compte quand ils ne servent plus.",
        ],
      },
      {
        title: "Vos responsabilités",
        body: [
          "Utilisez le Service uniquement sur les serveurs que vous êtes autorisé à gérer sur Discord.",
          "Vérifiez les changements avant de les appliquer. Vous choisissez le mode d'approbation et les changements à approuver, et vous êtes responsable des résultats.",
          "Certains changements, comme les suppressions, bannissements et expulsions, sont irréversibles. Conservez vos propres copies des informations importantes.",
          "Respectez les conditions d'utilisation, la politique des développeurs et la charte de la communauté de Discord, ainsi que la loi applicable.",
        ],
      },
      {
        title: "Informer vos membres",
        body: [
          "Les journaux, tickets, la vérification, les avertissements et fonctions similaires enregistrent des informations sur les membres. Les administrateurs qui les utilisent doivent leur indiquer ce qui est enregistré et qui peut le voir.",
        ],
      },
      {
        title: "Utilisations interdites",
        body: [
          [
            "Toute utilisation contraire à la loi, à l'ordre public ou aux conditions de Discord",
            "L'utilisation du Service sur des serveurs que vous n'êtes pas autorisé à gérer",
            "Le spam, le harcèlement, l'usurpation d'identité ou la collecte de données non autorisée",
            "Toute tentative de contourner l'authentification, les approbations ou les limites",
            "L'accès non autorisé au Service ou à ses serveurs, leur attaque ou leur surcharge",
            "Tout autre acte que l'Opérateur juge nuisible au fonctionnement du Service",
          ],
        ],
      },
      {
        title: "Clients d'IA et autres services",
        body: [
          "Les clients d'IA comme Claude et ChatGPT sont des services tiers régis par les conditions et politiques de confidentialité de leurs fournisseurs.",
          "L'Opérateur ne garantit pas l'exactitude des plans ou réponses produits par l'IA. Vérifiez-les toujours avant de les appliquer.",
          "Le Service repose sur l'API de Discord. Des changements ou pannes chez Discord peuvent rendre des fonctionnalités indisponibles.",
        ],
      },
      {
        title: "Modifications, interruptions et arrêt",
        body: [
          "L'Opérateur peut modifier, suspendre ou arrêter tout ou partie du Service sans préavis pour maintenance, incident, abus ou autre raison.",
          "Les publications programmées, envois répétés, alertes et MP d'approbation ne sont pas garantis à une heure précise.",
        ],
      },
      {
        title: "Suspension",
        body: [
          "Si vous enfreignez ces conditions ou risquez de le faire, l'Opérateur peut suspendre votre utilisation du Service et retirer le bot officiel des serveurs sans préavis.",
        ],
      },
      {
        title: "Exclusion de responsabilité",
        body: [
          "Le Service est fourni en l'état, sans garantie d'adéquation à un usage ni de fonctionnement sans erreur ou interruption.",
          "Sauf faute intentionnelle ou négligence grave, l'Opérateur n'est pas responsable des dommages causés à vous ou à des tiers par l'utilisation du Service.",
          "Ceci ne s'applique pas lorsque la loi, y compris la loi japonaise sur les contrats de consommation, ne le permet pas.",
        ],
      },
      {
        title: "Modification des conditions",
        body: [
          "L'Opérateur peut modifier ces conditions. Les modifications et leur date d'effet seront publiées sur cette page. L'utilisation du Service à partir de cette date vaut acceptation.",
        ],
      },
      {
        title: "Droit applicable et juridiction",
        body: [
          "Ces conditions sont régies par le droit japonais. Le tribunal de district compétent pour l'adresse de l'Opérateur a compétence exclusive en première instance.",
        ],
      },
      {
        title: "Contact",
        body: [CONTACT],
      },
    ],
  },
  privacy: {
    title: "Politique de confidentialité",
    lead: "Aki (l'« Opérateur ») traite les informations des utilisateurs et des membres de serveurs Discord dans CordPilot (le « Service ») comme décrit ici. Les instances auto-hébergées relèvent de la personne qui les exploite. En cas de différence, la version japonaise prévaut.",
    sections: [
      {
        title: "Ce que nous collectons",
        body: [
          "Le Service collecte :",
          [
            "Informations du compte Discord : ID, nom d'utilisateur, nom affiché, adresse e-mail, avatar et serveurs dont vous êtes membre avec vos permissions",
            "Données de connexion : cookies d'authentification, sessions, adresses IP, informations du navigateur, tokens d'accès Discord chiffrés, noms et autorisations des clients d'IA connectés",
            "Langue : la langue choisie, utilisée pour le site, les réponses du bot et les résultats reçus par les clients d'IA",
            "Historique des opérations : plans, saisies des clients d'IA ou du tableau de bord, état précédent, résultats et erreurs. Peut contenir des messages, pièces jointes et programmations",
            "Données des fonctionnalités : tickets (auteur, réponses, personnes en charge, évaluations, raisons de fermeture), vérification (ID du membre et de l'examinateur, heure d'arrivée, méthode et résultat), détections (ID d'utilisateur et de salon, heure, règle, réponse), avertissements et notes de l'équipe, journaux, exécutions de règles et de commandes, sauvegardes de structure",
            "Événements Discord reçus par le bot : selon les fonctionnalités activées, messages, arrivées et départs, changements de rôles et de vocal, etc.",
            "Totaux d'utilisation : nombre de messages et temps en vocal par salon et par heure, sans auteur ni contenu",
            "Salons vocaux temporaires : ID du salon et de son propriétaire",
            "Données des tirages au sort et sondages : ID des participants, ID et noms affichés des gagnants, ID des messages de sondage",
            "Niveaux (si les administrateurs les activent) : ID utilisateur, nom affiché et XP de chaque membre, sans le contenu des messages",
          ],
          "Les brouillons, modèles et le thème choisi restent dans votre navigateur et ne sont pas envoyés à l'Opérateur.",
        ],
      },
      {
        title: "Utilisation",
        body: [
          [
            "Vous connecter, vous identifier et vérifier vos permissions sur chaque serveur",
            "Préparer, approuver, appliquer et annuler les changements, et afficher leur historique",
            "Fournir les fonctionnalités activées par les administrateurs (tickets, vérification, sécurité, journaux, automatisation, sauvegardes, envois)",
            "Prévenir les abus, enquêter sur les incidents et améliorer le Service",
          ],
        ],
      },
      {
        title: "Ce que reçoivent les clients d'IA",
        body: [
          "Les clients d'IA autorisés reçoivent les résultats des outils qu'ils appellent. Ils peuvent inclure la structure du serveur, des informations sur les membres et des messages récents.",
          "L'usage qu'en font les clients d'IA et leurs fournisseurs dépend de leurs politiques. Vérifiez ce qui est partagé et combien de temps avant de les utiliser.",
          "Les URL de webhook n'apparaissent jamais dans les conversations avec l'IA ; elles sont envoyées dans vos MP.",
        ],
      },
      {
        title: "Partage et autres services",
        body: [
          "Nous ne partageons pas d'informations personnelles avec des tiers sans consentement, sauf obligation légale.",
          "Le Service utilise :",
          [
            "Discord : connexion, opérations sur les serveurs, envoi et réception de messages",
            "Cloudflare Turnstile : contrôle anti-bot quand la vérification web est utilisée",
            "Hébergeurs de serveurs et de bases de données : fonctionnement du Service",
          ],
        ],
      },
      {
        title: "Conservation",
        body: [
          [
            "Sessions : 30 jours après leur renouvellement",
            "Journaux : nombre de jours choisi par les administrateurs (1–365)",
            "Vérifications : 30 jours après le délai ; nombre de membres quotidien : environ 180 jours",
            "Totaux de messages et de vocal par salon : environ 180 jours",
            "Tirages au sort : 30 jours après la fin ; données des sondages : environ 60 jours",
            "Niveaux : jusqu'à 30 jours après le départ du membre ; pour les membres présents, jusqu'à leur suppression par les administrateurs",
            "ID d'utilisateur pour le délai des commandes : environ un jour",
            "Exécutions de règles et de commandes : 30 jours",
            "Sauvegardes de structure : jusqu'au nombre choisi par les administrateurs",
            "Langue, historique des opérations, avertissements et notes, détections et données des tickets : pas de suppression automatique",
          ],
          "Les données expirées sont supprimées pendant que le bot fonctionne. Ces durées ne concernent pas les journaux ni transcriptions déjà publiés dans des salons Discord.",
        ],
      },
      {
        title: "Demandes d'accès et de suppression",
        body: [
          "Se déconnecter ou retirer le bot officiel d'un serveur ne supprime pas les données conservées.",
          "Vous pouvez déconnecter les clients d'IA à tout moment dans les paramètres du compte.",
          "Pour demander l'accès, la rectification ou la suppression de vos informations, contactez-nous ci-dessous. Nous vérifierons votre identité et répondrons conformément à la loi. Les données nécessaires à la gestion d'un serveur, comme l'historique des actions sur d'autres membres, sont traitées en concertation avec ses administrateurs.",
          "Les informations conservées par Discord ou les fournisseurs de clients d'IA relèvent de leurs propres procédures.",
        ],
      },
      {
        title: "Sécurité",
        body: [
          "Les tokens d'accès Discord sont stockés chiffrés. Les cookies, en-têtes d'authentification, paramètres OAuth et URL de webhook ne sont jamais écrits dans les journaux.",
          "Chaque action vérifie d'abord les permissions Discord actuelles de la personne qui agit.",
        ],
      },
      {
        title: "Cookies",
        body: [
          "Les cookies servent uniquement à maintenir votre connexion. Aucun cookie publicitaire ni d'analyse n'est utilisé.",
        ],
      },
      {
        title: "Âge",
        body: ["Le Service s'adresse aux personnes ayant l'âge requis pour utiliser Discord."],
      },
      {
        title: "Modification de cette politique",
        body: ["Les modifications et leur date d'effet seront publiées sur cette page."],
      },
      {
        title: "Contact",
        body: [CONTACT],
      },
    ],
  },
};

export default text;
