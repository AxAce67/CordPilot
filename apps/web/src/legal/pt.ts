import { CONTACT, type LegalText } from "./types";

const text: LegalText = {
  contact: [
    "Fale conosco pelo ",
    ". Os Issues são públicos, então nunca inclua dados pessoais, tokens ou URLs de webhook. Para pedidos de privacidade, diga apenas que gostaria de ser contatado.",
  ],
  terms: {
    title: "Termos de Serviço",
    lead: "Estes termos definem como você pode usar o CordPilot (o “Serviço”), oferecido por Aki (o “Operador”) em cordpilot.aki.sh. Ao usar o Serviço, você concorda com estes termos. Em caso de divergência, prevalece a versão em japonês.",
    sections: [
      {
        title: "O Serviço",
        body: [
          "O Serviço é formado pelo bot do Discord mantido pelo Operador (o “bot oficial”), pelo servidor MCP remoto e pelo painel. Ele prepara mudanças em servidores do Discord a partir de pedidos de clientes de IA ou de ações no painel e as aplica conforme você aprova.",
          "O código-fonte do CordPilot está disponível sob a licença MIT. Instâncias montadas por você (“instâncias próprias”) são mantidas por quem as montou, e estes termos não se aplicam a elas.",
        ],
      },
      {
        title: "Custo",
        body: [
          "O Serviço é gratuito.",
          "Se isso mudar, avisaremos antes no site. Você nunca será cobrado sem concordar.",
          "Preços e condições dos clientes de IA que você conecta são definidos pelos respectivos fornecedores.",
        ],
      },
      {
        title: "Contas",
        body: [
          "Você entra com a sua conta do Discord e é responsável por mantê-la segura.",
          "Você escolhe quais clientes de IA permitir e deve desconectá-los nas configurações da conta quando não precisar mais.",
        ],
      },
      {
        title: "Suas responsabilidades",
        body: [
          "Use o Serviço apenas em servidores que você tem autorização para gerenciar no Discord.",
          "Revise as mudanças antes de aplicá-las. Você escolhe o modo de aprovação e quais mudanças aprovar, e é responsável pelos resultados.",
          "Algumas mudanças, como exclusões, banimentos e expulsões, não podem ser desfeitas. Guarde suas próprias cópias de informações importantes.",
          "Siga os Termos de Serviço, a Política do Desenvolvedor e as Diretrizes da Comunidade do Discord e a lei aplicável.",
        ],
      },
      {
        title: "Avisar seus membros",
        body: [
          "Registros, tickets, verificação, avisos e recursos parecidos guardam informações sobre membros. Administradores que os usam devem informar aos membros o que é registrado e quem pode ver.",
        ],
      },
      {
        title: "Usos proibidos",
        body: [
          [
            "Uso que viole a lei, a ordem pública ou os termos do Discord",
            "Usar o Serviço em servidores que você não tem autorização para gerenciar",
            "Spam, assédio, falsidade de identidade ou coleta de dados sem autorização",
            "Tentar contornar autenticação, aprovações ou limites",
            "Acesso não autorizado, ataques ou carga excessiva ao Serviço ou a seus servidores",
            "Qualquer outra conduta que o Operador considere prejudicial ao funcionamento do Serviço",
          ],
        ],
      },
      {
        title: "Clientes de IA e outros serviços",
        body: [
          "Clientes de IA como Claude e ChatGPT são serviços de terceiros, regidos pelos termos e políticas de privacidade de seus fornecedores.",
          "O Operador não garante que planos ou respostas gerados por IA estejam corretos. Revise-os sempre antes de aplicar.",
          "O Serviço funciona sobre a API do Discord. Mudanças ou falhas no Discord podem deixar recursos indisponíveis.",
        ],
      },
      {
        title: "Mudanças, interrupções e encerramento",
        body: [
          "O Operador pode mudar, suspender ou encerrar todo ou parte do Serviço sem aviso por manutenção, incidentes, abuso ou outros motivos.",
          "Não há garantia de que postagens agendadas, envios repetidos, alertas e DMs de aprovação cheguem em um horário específico.",
        ],
      },
      {
        title: "Suspensão",
        body: [
          "Se você violar ou estiver prestes a violar estes termos, o Operador pode suspender seu uso do Serviço e remover o bot oficial de servidores sem aviso.",
        ],
      },
      {
        title: "Isenção de responsabilidade",
        body: [
          "O Serviço é oferecido como está, sem garantia de adequação a uma finalidade nem de funcionamento sem erros ou interrupções.",
          "Exceto em caso de dolo ou culpa grave do Operador, ele não responde por danos a você ou a terceiros decorrentes do uso do Serviço.",
          "Isto não se aplica quando a lei, inclusive a Lei de Contratos de Consumo do Japão, não o permitir.",
        ],
      },
      {
        title: "Mudanças nestes termos",
        body: [
          "O Operador pode mudar estes termos. As mudanças e a data em que passam a valer serão publicadas nesta página. Usar o Serviço a partir dessa data significa aceitar os novos termos.",
        ],
      },
      {
        title: "Lei aplicável e foro",
        body: [
          "Estes termos são regidos pelas leis do Japão. O tribunal distrital com jurisdição sobre o endereço do Operador tem competência exclusiva em primeira instância.",
        ],
      },
      {
        title: "Contato",
        body: [CONTACT],
      },
    ],
  },
  privacy: {
    title: "Política de Privacidade",
    lead: "Aki (o “Operador”) trata as informações de usuários e membros de servidores do Discord no CordPilot (o “Serviço”) como descrito aqui. Instâncias próprias são de responsabilidade de quem as mantém. Em caso de divergência, prevalece a versão em japonês.",
    sections: [
      {
        title: "O que coletamos",
        body: [
          "O Serviço coleta:",
          [
            "Informações da conta do Discord: ID, nome de usuário, nome de exibição, e-mail, avatar e os servidores em que você está com suas permissões",
            "Dados de login e conexão: cookies de autenticação, sessões, endereços IP, informações do navegador, tokens de acesso do Discord criptografados e nomes e autorizações dos clientes de IA conectados",
            "Idioma: o idioma escolhido, usado no site, nas respostas do bot e nos resultados que os clientes de IA recebem",
            "Registros de operações: planos, entradas de clientes de IA ou do painel, estado anterior, resultados e erros. Podem incluir conteúdo de mensagens, anexos e agendamentos",
            "Registros dos recursos: tickets (quem abriu, respostas, responsáveis, avaliações, motivos de fechamento), verificação (IDs do membro e do revisor, hora de entrada, método e resultado), detecções (IDs de usuário e canal, hora, regra, resposta), avisos e notas da equipe, registros, execuções de regras e comandos e backups da estrutura",
            "Eventos do Discord que o bot recebe: conforme os recursos ativados pelos administradores, mensagens, entradas e saídas, mudanças de cargos e de voz etc.",
            "Totais de uso: número de mensagens e tempo em voz por canal e hora, sem quem escreveu nem o conteúdo",
            "Registros de canais de voz temporários: IDs da sala e do dono",
            "Registros de sorteios e enquetes: IDs de quem participou, IDs e nomes de exibição dos ganhadores e IDs das mensagens de enquete",
            "Níveis (se os administradores ativarem): ID de usuário, nome de exibição e XP de cada membro, sem o conteúdo das mensagens",
          ],
          "Rascunhos, modelos e a preferência de tema ficam no seu navegador e não são enviados ao Operador.",
        ],
      },
      {
        title: "Como usamos",
        body: [
          [
            "Fazer seu login, identificar você e conferir suas permissões em cada servidor",
            "Preparar, aprovar, aplicar e reverter mudanças e mostrar o histórico",
            "Oferecer os recursos ativados pelos administradores (tickets, verificação, segurança, registros, automação, backups, envios)",
            "Prevenir abusos, investigar incidentes e melhorar o Serviço",
          ],
        ],
      },
      {
        title: "O que os clientes de IA recebem",
        body: [
          "Os clientes de IA que você permite recebem os resultados das ferramentas que chamam. Eles podem incluir a estrutura do servidor, informações de membros e mensagens recentes.",
          "O que clientes de IA e fornecedores fazem com isso segue as políticas deles. Confira o que é compartilhado e por quanto tempo fica guardado antes de usar.",
          "URLs de webhook nunca aparecem nas conversas com a IA; são enviadas às suas DMs.",
        ],
      },
      {
        title: "Compartilhamento e outros serviços",
        body: [
          "Não compartilhamos dados pessoais com terceiros sem consentimento, salvo exigência legal.",
          "O Serviço usa:",
          [
            "Discord: login, operações em servidores, envio e recebimento de mensagens",
            "Cloudflare Turnstile: verificação contra bots quando se usa o método pela web",
            "Provedores de hospedagem de servidores e bancos de dados: funcionamento do Serviço",
          ],
        ],
      },
      {
        title: "Retenção",
        body: [
          [
            "Sessões de login: 30 dias após a renovação",
            "Registros: o número de dias que os administradores escolherem (1–365)",
            "Registros de verificação: até 30 dias após o prazo; contagens diárias de membros por cerca de 180 dias",
            "Totais de mensagens e voz por canal: cerca de 180 dias",
            "Sorteios: 30 dias após o término; registros de enquetes: cerca de 60 dias",
            "Níveis: até 30 dias depois que o membro sai do servidor; para membros atuais, até os administradores excluírem",
            "IDs de usuário para a espera de comandos: cerca de um dia",
            "Execuções de regras e comandos: 30 dias",
            "Backups da estrutura: até o número de cópias escolhido pelos administradores",
            "Idioma, registros de operações, avisos e notas, detecções e registros de tickets: não são excluídos automaticamente",
          ],
          "Dados vencidos são removidos enquanto o bot está rodando. A retenção não vale para registros ou transcrições já postados em canais do Discord.",
        ],
      },
      {
        title: "Pedidos de acesso e exclusão",
        body: [
          "Sair da conta ou remover o bot oficial de um servidor não exclui os registros guardados.",
          "Você pode desconectar clientes de IA a qualquer momento nas configurações da conta.",
          "Para pedir acesso, correção ou exclusão das suas informações, fale conosco abaixo. Vamos confirmar sua identidade e responder conforme a lei. Registros necessários para administrar um servidor, como o histórico de ações sobre outros membros, são tratados em conjunto com os administradores dele.",
          "Informações guardadas pelo Discord ou por fornecedores de clientes de IA seguem os procedimentos deles.",
        ],
      },
      {
        title: "Segurança",
        body: [
          "Tokens de acesso do Discord são guardados criptografados. Cookies, cabeçalhos de autenticação, parâmetros do OAuth e URLs de webhook nunca são gravados em logs.",
          "Toda ação confere primeiro as permissões atuais no Discord de quem a executa.",
        ],
      },
      {
        title: "Cookies",
        body: ["Cookies são usados só para manter você conectado. Não há cookies de publicidade nem de análise."],
      },
      {
        title: "Idade",
        body: ["O Serviço é para pessoas com idade suficiente para usar o Discord."],
      },
      {
        title: "Mudanças nesta política",
        body: ["As mudanças e a data em que passam a valer serão publicadas nesta página."],
      },
      {
        title: "Contato",
        body: [CONTACT],
      },
    ],
  },
};

export default text;
