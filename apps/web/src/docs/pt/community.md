# Verificação, boas-vindas e cargos automáticos

Como novos membros são recebidos. Use “Verificação”, “Boas-vindas e saída” e “Cargos automáticos” no painel ou `get_community` / `plan_community` pela IA.

## Verificação {#verification}

Novos membros aceitam as regras em um painel de verificação antes de ter acesso. Há três métodos:

| Método | O que acontece |
|---|---|
| Botão | Apertar o botão concede o cargo de verificado |
| Verificação pela web | Uma verificação do Cloudflare Turnstile no navegador |
| Revisão manual | A equipe aprova ou rejeita |

- **Prazo**: quem não verifica a tempo expira ou vai para revisão
- **Contas novas**: contas mais novas que um limite podem ir para a verificação pela web ou revisão
- **Raids**: quando a [Segurança](/docs/security) detecta entradas em massa, a verificação pode ficar mais rígida por um tempo

Mantenha o cargo de verificado separado dos automáticos e de livre escolha e restrinja o que membros não verificados veem.

## Mensagens de entrada e saída, DMs de boas-vindas {#welcome}

- Posta um embed em um canal quando alguém entra ou sai
- Envia uma DM de boas-vindas a novos membros
- Defina título, texto, cor, imagem e um botão de link

## Cargos automáticos {#roles}

- **Ao entrar**: dá um cargo a todos que entram
- **Painel de cargos**: botões ou menu para os membros adicionarem e removerem cargos (até 25)

Cargos com permissões administrativas e da equipe de tickets não podem ser automáticos.

Cargos ao entrar e mensagens de entrada e saída exigem o Server Members Intent do bot.
