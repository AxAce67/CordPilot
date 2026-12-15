# Automação e configurações do bot

Regras, comandos de barra personalizados, canais de voz temporários e aparência do bot. Use “Automação e bot” no painel ou `get_automation` / `plan_automation` pela IA.

## Regras {#workflows}

Um gatilho mais uma ação. Até 25.

| Gatilho | Ações |
|---|---|
| Um membro entra (opcionalmente só contas novas) | DM, postar, enviar para revisão |
| Um cargo é dado | DM, postar |
| Uma mensagem contém uma palavra-chave | Responder, postar |
| Um ticket fica um tempo sem resposta | Postar |
| Um dia e horário por semana (horário do Japão) | Postar |

- As postagens semanais saem quando o bot percebe o horário em até cinco minutos
- Palavras-chave exigem o Message Content Intent; entradas e cargos, o Server Members Intent
- “Enviar para revisão” exige a verificação ativada

## Comandos personalizados {#commands}

Até 25 comandos de barra como `/rules` que respondem com conteúdo fixo. Limite a cargos ou canais e defina um tempo de espera.

## Canais de voz temporários {#voice}

Entrar em um canal de voz de entrada cria uma sala pessoal, removida quando esvazia. Pode haver até cinco entradas, cada uma com nome de sala, limite e categoria próprios.

O chat da sala recebe botões para o dono:

| Botão | O que faz |
|---|---|
| Nome e limite | Muda o nome e o limite da sala |
| Trancar ou destrancar | Impede `@everyone` de conectar; convidados e administradores ainda entram |
| Ocultar ou mostrar | Esconde a sala da lista de canais ou volta a mostrá-la |
| Convidar | Deixa alguém entrar em uma sala trancada ou oculta, desde que possa acessar a entrada |
| Remover | Tira alguém da sala; a pessoa não pode voltar |
| Transferir | Passa a sala para outra pessoa |

Quando o dono sai, alguém que ficou na sala assume.

## Aparência do bot {#profile}

Mude o apelido e o avatar do bot neste servidor, a cor dos embeds, o idioma e as respostas quando falta permissão ou há espera. São 8 idiomas, usados nas mensagens que todos veem; respostas que só uma pessoa vê seguem o idioma do Discord dela.
