# Segurança

Detecte spam e raids e responda automaticamente. Use “Segurança” no painel ou `get_security` / `plan_security` pela IA.

## Detecções {#rules}

| Regra | Detecta | Respostas |
|---|---|---|
| Canal armadilha | Postagens em um canal dedicado em que não se deve postar | Monitorar, excluir, castigar, expulsar, banir |
| Spam | Rajadas ou mensagens idênticas repetidas | Monitorar, excluir, castigar |
| Menções | Muitas menções em uma mensagem | Monitorar, excluir, castigar |
| Convites | Links de convite do Discord | Monitorar, excluir, castigar |
| Links perigosos | Links para domínios da sua lista de bloqueio | Monitorar, excluir, castigar |
| Raids | Muitas entradas em pouco tempo | Monitorar, castigar |
| Contas novas | Entradas de contas muito novas | Monitorar, castigar |
| Bots | Um bot é adicionado | Monitorar, expulsar |
| Mudanças em massa | Uma pessoa fazendo muitas mudanças (como exclusões) rapidamente | Monitorar |

Cada regra tem limites ajustáveis (mensagens por segundos, idade da conta em horas etc.).

## Comece monitorando {#monitor}

Deixe as regras primeiro em “Monitorar” e veja as detecções antes de automatizar. Uma resposta automática roda a cada detecção, sem aprovação.

## Alertas e exclusões {#alerts}

- Envie as detecções a um canal privado da equipe
- Exclua cargos, membros ou canais específicos
- Escolha se os membros afetados recebem DM e se as mensagens detectadas são excluídas

## Bloqueio de canais {#lockdown}

Durante um raid, impeça `@everyone` de postar nos canais escolhidos. Administradores e membros com permissão explícita ainda podem postar. Desbloqueie na mesma tela para restaurar as permissões.
