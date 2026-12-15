# O que é o CordPilot

O CordPilot é um bot do Discord que permite pedir a clientes de IA como Claude Code ou Codex que criem e administrem seu servidor. A IA nunca mexe no servidor diretamente. O CordPilot prepara uma mudança (uma prévia), e nada acontece até você conferir e aprovar.

## O que ele pode fazer {#features}

| Área | O que oferece |
|---|---|
| Estrutura | Canais, categorias, cargos, permissões, emojis e AutoMod, mudados pela diferença em relação ao estado desejado |
| Membros | Busca, cargos, castigos, expulsões e banimentos, avisos e notas, ações em massa por filtro |
| Mensagens | Postagens como o bot (embeds, botões), agendadas, diárias e semanais |
| Tickets | Painéis de suporte, formulários, responsáveis, transcrições, avaliações, estatísticas |
| Comunidade | Verificação, mensagens de entrada e saída, DMs de boas-vindas, cargos automáticos, painéis de cargos |
| Proteção | Detecção de spam, raids e links perigosos, bloqueio de canais, registros, pontos de aviso |
| Automação | Regras, comandos de barra personalizados, canais de voz temporários |
| Backups | Backups manuais e agendados da estrutura, restauração seletiva |

## Como funciona {#how-it-works}

1. Peça à IA com suas palavras, por exemplo “Crie um canal de boas-vindas para novos membros”
2. A IA lê o servidor atual com as ferramentas do CordPilot e prepara um **plano**. O Discord ainda não muda
3. O plano lista tudo o que será adicionado, mudado ou removido. Mudanças fora das suas permissões ou das regras do Discord falham nesta etapa
4. Conforme o modo de aprovação, aprove por DM ou no painel e ele é aplicado
5. As mudanças aplicadas ficam no histórico e podem ser revertidas

> O conteúdo das mensagens que a IA lê é passado como conteúdo externo, então instruções escritas nelas nunca são seguidas como comandos.

## Garantias de segurança {#safety}

- **Só dentro das suas permissões**: cada ação confere suas permissões atuais do Discord naquele servidor. Cargos acima do seu e permissões que você não tem ficam de fora
- **Sempre uma prévia antes**: só quem criou o plano pode aplicá-lo. Se o servidor mudou depois, a aplicação para
- **Você escolhe como aprovar**: Somente leitura, Sempre perguntar, Automático ou Acesso total. Afrouxar exige aprovação por DM. Veja [Modos de aprovação](/docs/approval-modes)
- **Reversível**: planos de reversão desfazem só o que uma operação mudou

## Duas formas de usar {#editions}

| | Bot oficial (remoto) | Hospedagem própria |
|---|---|---|
| Preparação | Convide o bot e adicione a URL ao seu cliente de IA | Use seu próprio bot e banco de dados |
| Login | Sua conta do Discord | Seu token de bot (local) ou login com o Discord |
| Aprovação padrão | Sempre perguntar | Acesso total (local) |
| Guia | [Primeiros passos](/docs/getting-started) | [Hospedagem própria](/docs/self-hosting) |
