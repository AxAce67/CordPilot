# Permissões e intents do bot

Configurações do lado do Discord de que o CordPilot precisa.

## Posição do cargo {#role-position}

O Discord só deixa um bot gerenciar cargos abaixo do dele e membros que os têm. Em Configurações do servidor → Cargos, coloque o cargo do CordPilot acima dos que quer gerenciar.

## Permissões do bot {#bot-permissions}

O bot oficial é convidado com “Administrador”. Além disso, o CordPilot confere as **suas** permissões em cada pedido, então a IA nunca faz algo que você não poderia.

Ao hospedar por conta própria com menos permissões, conceda o que seus recursos precisam:

| Recurso | Permissões |
|---|---|
| Estrutura | Gerenciar cargos, Gerenciar canais, Ver canais |
| Membros | Gerenciar cargos, Gerenciar apelidos, Colocar de castigo, Expulsar, Banir |
| Mensagens | Enviar mensagens, Inserir links, Gerenciar mensagens |
| Tickets | Gerenciar canais, Gerenciar tópicos, Criar tópicos privados |
| Webhooks e emojis | Gerenciar webhooks, Gerenciar expressões |
| Voz | Silenciar membros, Mover membros |
| Registros | Ver o registro de auditoria |

## Intents {#intents}

Ative em Discord Developer Portal → Bot.

| Intent | Usado por |
|---|---|
| Server Members Intent | Listas de membros, cargos ao entrar, mensagens de entrada e saída, regras de entrada e de cargo |
| Message Content Intent | Regras por palavra-chave, ler mensagens de outras pessoas, salvar conteúdo nos registros |

Reinicie o bot depois de ativá-los.
