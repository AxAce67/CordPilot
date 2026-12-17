import { CONTACT, type LegalText } from "./types";

const text: LegalText = {
  contact: [
    "Contacta con nosotros a través de ",
    ". Los Issues son públicos, así que nunca incluyas datos personales, tokens ni URL de webhooks. Para solicitudes de privacidad, indica solo que quieres que te contactemos.",
  ],
  terms: {
    title: "Términos del servicio",
    lead: "Estos términos establecen cómo puedes usar CordPilot (el «Servicio»), ofrecido por Aki (el «Operador») en cordpilot.aki.sh. Al usar el Servicio aceptas estos términos. Si hay diferencias, prevalece la versión japonesa.",
    sections: [
      {
        title: "El Servicio",
        body: [
          "El Servicio consta del bot de Discord que gestiona el Operador (el «bot oficial»), el servidor MCP remoto y el panel. Prepara cambios en servidores de Discord a partir de peticiones de clientes de IA o acciones en el panel y los aplica según los apruebas.",
          "El código fuente de CordPilot está disponible bajo la licencia MIT. Las instancias que montes tú («instancias autoalojadas») las gestiona quien las monta y estos términos no se les aplican.",
        ],
      },
      {
        title: "Coste",
        body: [
          "El Servicio es gratuito.",
          "Si eso cambia, lo anunciaremos antes en el sitio. Nunca se te cobrará sin tu consentimiento.",
          "Las tarifas y condiciones de los clientes de IA que conectes las fijan sus proveedores.",
        ],
      },
      {
        title: "Cuentas",
        body: [
          "Inicias sesión con tu cuenta de Discord y eres responsable de mantenerla segura.",
          "Tú eliges qué clientes de IA permitir y debes desconectarlos en los ajustes de la cuenta cuando ya no los necesites.",
        ],
      },
      {
        title: "Tus responsabilidades",
        body: [
          "Usa el Servicio solo en servidores que tengas autorización para gestionar en Discord.",
          "Revisa los cambios antes de aplicarlos. Tú eliges el modo de aprobación y qué cambios aprobar, y eres responsable de los resultados.",
          "Algunos cambios, como eliminaciones, baneos y expulsiones, no se pueden deshacer. Guarda tus propias copias de la información importante.",
          "Cumple los Términos del servicio, la Política para desarrolladores y las Directrices de la comunidad de Discord, así como la ley aplicable.",
        ],
      },
      {
        title: "Informar a tus miembros",
        body: [
          "Los registros, tickets, la verificación, los avisos y funciones similares guardan información sobre los miembros. Los administradores que los usen deben informar a los miembros de qué se registra y quién puede verlo.",
        ],
      },
      {
        title: "Usos prohibidos",
        body: [
          [
            "Usos que infrinjan la ley, el orden público o los términos de Discord",
            "Usar el Servicio en servidores que no tengas autorización para gestionar",
            "Spam, acoso, suplantación de identidad o recopilación de datos no autorizada",
            "Intentar eludir la autenticación, las aprobaciones o los límites",
            "Acceder sin autorización al Servicio o a sus servidores, atacarlos o sobrecargarlos",
            "Cualquier otra cosa que, a juicio del Operador, interfiera con el funcionamiento del Servicio",
          ],
        ],
      },
      {
        title: "Clientes de IA y otros servicios",
        body: [
          "Los clientes de IA, como Claude y ChatGPT, son servicios de terceros que se rigen por los términos y políticas de privacidad de sus proveedores.",
          "El Operador no garantiza que los planes o respuestas generados por IA sean correctos. Revísalos siempre antes de aplicarlos.",
          "El Servicio funciona sobre la API de Discord. Los cambios o interrupciones de Discord pueden dejar funciones no disponibles.",
        ],
      },
      {
        title: "Cambios, interrupciones y cese",
        body: [
          "El Operador puede cambiar, suspender o finalizar todo o parte del Servicio sin previo aviso por mantenimiento, incidencias, abusos u otros motivos.",
          "No se garantiza que los mensajes programados, envíos repetidos, alertas y MD de aprobación lleguen a una hora concreta.",
        ],
      },
      {
        title: "Suspensión",
        body: [
          "Si incumples estos términos o es probable que lo hagas, el Operador puede suspender tu uso del Servicio y retirar el bot oficial de los servidores sin previo aviso.",
        ],
      },
      {
        title: "Exención de responsabilidad",
        body: [
          "El Servicio se ofrece tal cual, sin garantía de idoneidad para un fin ni de funcionamiento sin errores o interrupciones.",
          "Salvo dolo o negligencia grave del Operador, este no responde de los daños causados a ti o a terceros por el uso del Servicio.",
          "Esto no se aplica cuando la ley, incluida la Ley de Contratos con Consumidores de Japón, no lo permita.",
        ],
      },
      {
        title: "Cambios en estos términos",
        body: [
          "El Operador puede cambiar estos términos. Los cambios y su fecha de entrada en vigor se publicarán en esta página. Usar el Servicio a partir de esa fecha implica que aceptas los términos modificados.",
        ],
      },
      {
        title: "Ley aplicable y jurisdicción",
        body: [
          "Estos términos se rigen por las leyes de Japón. El tribunal de distrito con jurisdicción sobre el domicilio del Operador tiene competencia exclusiva en primera instancia.",
        ],
      },
      {
        title: "Contacto",
        body: [CONTACT],
      },
    ],
  },
  privacy: {
    title: "Política de privacidad",
    lead: "Aki (el «Operador») trata la información de los usuarios y miembros de servidores de Discord en CordPilot (el «Servicio») como se describe aquí. De las instancias autoalojadas responde quien las gestiona. Si hay diferencias, prevalece la versión japonesa.",
    sections: [
      {
        title: "Qué recopilamos",
        body: [
          "El Servicio recopila:",
          [
            "Información de la cuenta de Discord: ID, nombre de usuario, nombre visible, correo electrónico, avatar y los servidores en los que estás con tus permisos",
            "Datos de inicio de sesión y conexión: cookies de autenticación, sesiones, direcciones IP, información del navegador, tokens de acceso de Discord cifrados, y nombres y permisos de los clientes de IA conectados",
            "Ajuste de idioma: el idioma elegido, que se usa en el sitio, las respuestas del bot y los resultados que reciben los clientes de IA",
            "Registros de operaciones: planes, entradas de clientes de IA o del panel, estado previo, resultados y errores. Pueden incluir contenido de mensajes, adjuntos y programaciones de envío",
            "Registros de funciones: tickets (quién lo abrió, respuestas, asignados, valoraciones, motivos de cierre), verificación (ID de miembro y revisor, hora de entrada, método y resultado), detecciones (ID de usuario y canal, hora, regla, respuesta), avisos y notas del equipo, registros, ejecuciones de reglas y comandos, y copias de la estructura",
            "Eventos de Discord que recibe el bot: según las funciones activadas por los administradores, mensajes, entradas y salidas, cambios de roles y voz, etc.",
            "Totales de uso: número de mensajes y tiempo en voz por canal y hora, sin quién los escribió ni su contenido",
            "Registros de canales de voz temporales: los ID de la sala y de su dueño",
            "Registros de sorteos y encuestas: los ID de los participantes, los ID y nombres visibles de los ganadores y los ID de los mensajes de encuesta",
            "Niveles (si los administradores los activan): ID de usuario, nombre visible y XP de cada miembro, sin el contenido de los mensajes",
          ],
          "Los borradores, las plantillas y el tema elegido se quedan en tu navegador y no se envían al Operador.",
        ],
      },
      {
        title: "Para qué la usamos",
        body: [
          [
            "Iniciar tu sesión, identificarte y comprobar tus permisos en cada servidor",
            "Preparar, aprobar, aplicar y revertir cambios, y mostrar su historial",
            "Ofrecer las funciones que activan los administradores (tickets, verificación, seguridad, registros, automatización, copias, envíos)",
            "Prevenir abusos, investigar incidencias y mejorar el Servicio",
          ],
        ],
      },
      {
        title: "Qué reciben los clientes de IA",
        body: [
          "Los clientes de IA que permitas reciben los resultados de las herramientas que usan. Pueden incluir la estructura del servidor, información de miembros y mensajes recientes.",
          "El tratamiento que hagan los clientes de IA y sus proveedores se rige por sus políticas. Comprueba qué se comparte y cuánto se conserva antes de usarlos.",
          "Las URL de webhooks nunca se muestran en las conversaciones con la IA; se envían a tus MD.",
        ],
      },
      {
        title: "Cesión y otros servicios",
        body: [
          "No cedemos datos personales a terceros sin consentimiento, salvo que la ley lo exija.",
          "El Servicio utiliza:",
          [
            "Discord: inicio de sesión, operaciones en servidores, envío y recepción de mensajes",
            "Cloudflare Turnstile: comprobación contra bots cuando la verificación usa el método web",
            "Proveedores de alojamiento de servidores y bases de datos: funcionamiento del Servicio",
          ],
        ],
      },
      {
        title: "Conservación",
        body: [
          [
            "Sesiones: 30 días desde su renovación",
            "Registros: los días que elijan los administradores (1–365)",
            "Registros de verificación: hasta 30 días tras el plazo; recuentos diarios de miembros, unos 180 días",
            "Totales de mensajes y voz por canal: unos 180 días",
            "Sorteos: 30 días después de terminar; registros de encuestas: unos 60 días",
            "Niveles: hasta 30 días después de que el miembro deje el servidor; para los miembros actuales, hasta que los administradores los eliminen",
            "ID de usuario para la espera de comandos: alrededor de un día",
            "Ejecuciones de reglas y comandos: 30 días",
            "Copias de la estructura: hasta el número que elijan los administradores",
            "Ajuste de idioma, registros de operaciones, avisos y notas, detecciones y registros de tickets: no se eliminan automáticamente",
          ],
          "Los datos caducados se eliminan mientras el bot está en marcha. La conservación no afecta a los registros ni transcripciones ya publicados en canales de Discord.",
        ],
      },
      {
        title: "Solicitudes de acceso y eliminación",
        body: [
          "Cerrar sesión o quitar el bot oficial de un servidor no elimina los registros guardados.",
          "Puedes desconectar los clientes de IA en cualquier momento en los ajustes de la cuenta.",
          "Para solicitar el acceso, la corrección o la eliminación de tu información, contáctanos más abajo. Verificaremos tu identidad y responderemos según exija la ley. Los registros necesarios para gestionar un servidor, como el historial de acciones sobre otros miembros, se tratan en consulta con sus administradores.",
          "La información que conservan Discord o los proveedores de clientes de IA está sujeta a sus propios procedimientos.",
        ],
      },
      {
        title: "Seguridad",
        body: [
          "Los tokens de acceso de Discord se guardan cifrados. Las cookies, cabeceras de autenticación, cadenas de consulta de OAuth y URL de webhooks nunca se escriben en los registros.",
          "Cada acción comprueba primero los permisos actuales de Discord de quien la realiza.",
        ],
      },
      {
        title: "Cookies",
        body: ["Las cookies solo se usan para mantener tu sesión. No se usan cookies publicitarias ni analíticas."],
      },
      {
        title: "Edad",
        body: ["El Servicio es para personas con edad suficiente para usar Discord."],
      },
      {
        title: "Cambios en esta política",
        body: ["Los cambios y su fecha de entrada en vigor se publicarán en esta página."],
      },
      {
        title: "Contacto",
        body: [CONTACT],
      },
    ],
  },
};

export default text;
