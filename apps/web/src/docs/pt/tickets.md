# Tickets

Um atendimento para o seu servidor. Quando um membro aperta um botão do painel, o CordPilot abre um canal ou tópico que só a pessoa e a sua equipe veem.

## Configurações {#config}

| Configuração | Significado |
|---|---|
| Tipos | “Suporte”, “Relatar erro” etc. Até 5 como botões, 25 como menu |
| Modo | Um canal privado (em uma categoria) ou um tópico privado (em um canal) |
| Cargos da equipe | Cargos que atendem esse tipo. Pelo menos um |
| Formulário | Até 5 perguntas antes de abrir, curtas ou longas |
| Nomes | Um número como `ticket-0042` ou o nome do usuário |
| Fechamento automático | Fecha após estas horas sem atividade (0 = desativado) |
| Excluir | Exclui estas horas após fechar |
| Transcrição | Enviada por DM a quem abriu ao fechar, ou guardada em um canal de registro |
| Avaliação | Pede por DM a quem abriu uma nota de 1 a 5 após fechar |

Os painéis podem mostrar um banner, os tickets abertos e o tempo médio da primeira resposta. A IA usa `get_tickets_config` / `plan_tickets_setup`.

## Comandos dentro de um ticket {#commands}

| Comando | O que faz |
|---|---|
| `/ticket claim` / `unclaim` | Assumir ou deixar o ticket |
| `/ticket close` | Fechar com um motivo |
| `/ticket closerequest` | Perguntar a quem abriu se foi resolvido |
| `/ticket reopen` | Reabrir |
| `/ticket add` / `remove` | Adicionar ou remover um membro |
| `/ticket rename` | Renomear |
| `/ticket transcript` | Obter a transcrição |
| `/ticket delete` | Excluir |

## Listas e estatísticas {#stats}

“Tickets” no painel, ou `list_tickets` / `get_ticket_stats`, mostram status, responsáveis, tempos de primeira resposta e avaliações. `plan_ticket_assignment` assume ou libera um ticket para você.

> As transcrições vão para canais de registro do Discord e DMs. Informe aos membros como os registros de tickets são tratados.
