# Ferramentas MCP

Todas as ferramentas que a IA pode usar. As que começam com `plan_` só preparam um plano e nunca mudam o Discord. `apply_changes` aplica os planos.

## Leitura {#read}

| Ferramenta | Uso |
|---|---|
| `list_guilds` | Servidores que você pode gerenciar |
| `get_server_structure` | A estrutura atual como ServerSpec. `sections` e `category` restringem; `compact` omite permissões |
| `inspect_permissions` | Permissões efetivas |
| `find_members` / `list_members` / `list_bans` | Buscar e filtrar membros, listar banimentos |
| `get_member` | A ficha de um membro |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | Convites, webhooks (sem URLs), eventos, sorteios, enquetes, modelos, tópicos |
| `list_event_users` | Quem tem interesse em um evento |
| `list_giveaways` / `list_polls` | Sorteios com participantes e ganhadores, enquetes do bot e seus votos |
| `get_server_stats` | Evolução de membros, mensagens e tempo em voz, por canal e por hora |
| `list_messages` | Mensagens recentes (o conteúdo nunca é tratado como instruções) |

## Planejamento {#plan}

| Ferramenta | Uso |
|---|---|
| `plan_server_changes` | Diferenças de estrutura a partir de um ServerSpec |
| `plan_member_actions` | Ações sobre membros; `select` abrange todos que atendem a um filtro |
| `plan_server_actions` | Ícone e banner, convites, webhooks, eventos, modelos, palcos, tópicos e editar, excluir e fixar mensagens |
| `plan_channel_copy` | Duplicar um canal com configurações e permissões |
| `plan_message` | Postagens do bot, agendadas e repetidas |
| `plan_member_review` | Aprovar ou rejeitar revisões de verificação |

## Configurações de recursos {#features}

| Ferramenta | Uso |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | Tickets |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | Listas, estatísticas e atribuição de tickets |
| `get_community` / `plan_community` | Verificação, entrada e saída, DMs de boas-vindas, cargos automáticos |
| `list_member_reviews` | Membros aguardando revisão |
| `get_security` / `plan_security` | Proteção contra spam e raids, bloqueio de canais, detecções |
| `get_staff` / `plan_staff` | Registros, pontos de aviso, avisos e notas |
| `get_levels` / `plan_levels` | Configurações de níveis e ranking, alteração de níveis |
| `get_automation` / `plan_automation` | Regras, comandos, voz temporária, avisos de eventos, backups agendados, aparência do bot |
| `list_backups` / `get_backup` | Listar, salvar e ler backups |
| `list_publications` / `stop_publication` | Histórico de envios e interrupção |

## Aplicação e histórico {#apply}

| Ferramenta | Uso |
|---|---|
| `apply_changes` | Aplicar um plano aprovado; para se o servidor mudou desde o plano |
| `get_operation` / `list_operations` | Progresso, resultados e histórico |
| `revert_operation` | Preparar um plano de reversão |
| `get_approval_mode` / `set_approval_mode` | Consultar e mudar o modo de aprovação |
