# Modos de aprovação

O quanto você confere antes de aplicar mudanças da IA. A opção vale **por usuário e por servidor** e só afeta pedidos de clientes de IA. As mudanças que você faz no painel nunca precisam de aprovação.

## Os quatro modos {#modes}

| Modo | Consultar e planejar | Mudanças de rotina | Mudanças de alto impacto |
|---|---|---|---|
| **Somente leitura** | Sim | Não | Não |
| **Sempre perguntar** (recomendado) | Sim | Aprovação por DM | Aprovação por DM |
| **Automático** | Sim | Aplicadas | Aprovação por DM |
| **Acesso total** | Sim | Aplicadas | Aplicadas |

O bot oficial começa em “Sempre perguntar”. A versão local (com o seu token de bot) começa em “Acesso total”.

## Mudanças de alto impacto {#high-impact}

Em “Automático”, estas mudanças difíceis de desfazer ou de grande alcance ainda precisam de aprovação:

- Excluir canais, cargos, emojis, mensagens etc.
- Banimentos, expulsões, castigos, limpezas, decisões de verificação, avisos e notas
- Mudanças de permissões de cargos e canais e concessão de cargos poderosos
- Ordem dos cargos, configurações gerais do servidor, AutoMod e integração
- Anúncios, bloqueios e canais armadilha
- Configurações de verificação, segurança, registros e automação
- Mudanças no modo de aprovação

## Mudar o modo {#change}

- **Painel**: escolha um servidor e vá em Configurações do servidor → Permissões da IA
- **Pela IA**: peça “Mude meu modo de aprovação para Sempre perguntar” (`set_approval_mode`)

Deixar **mais rígido** vale na hora. Deixar **mais frouxo** sempre exige aprovação por DM, então a IA não consegue passar para Acesso total antes só para pular aprovações.

## Aprovar por DM {#dm}

- A DM mostra as mudanças com os botões “Aprovar e aplicar” e “Recusar”
- Só quem fez o pedido pode apertá-los
- Eles expiram em 10 minutos. Peça de novo à IA para criar outro plano
- As mudanças pendentes também aparecem em “Aprovações” no painel

> ! Acesso total aplica banimentos e exclusões sem perguntar. Use só com clientes de confiança e em tarefas que você conhece bem.
