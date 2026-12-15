# Membros

Busque membros, gerencie cargos, tome ações e guarde avisos e notas.

## Encontrar membros {#find}

- `find_members`: por nome ou ID
- `list_members`: filtre por cargo, sem cargo, data de entrada ou bots
- `get_member`: a ficha de um membro (cargos, castigo, pontos, avisos e notas, detecções, tickets, ações)

Listar membros exige o Server Members Intent do bot.

## Ações {#actions}

`plan_member_actions` prepara:

- Adicionar e remover cargos, apelidos
- Castigos, expulsões, banimentos e desbanimentos
- Silenciar, mover e desconectar na voz
- Limpar membros inativos

Com `select`, todos que atendem a um filtro são incluídos. Os alvos são **definidos quando o plano é criado** e só eles são afetados. O dono, o próprio bot e quem você não pode gerenciar pela hierarquia ficam de fora automaticamente.

## Avisos e notas {#warnings}

- **Avisos** têm pontos e validade opcional e podem ser enviados ao membro por DM
- **Notas** são só da equipe e nunca aparecem para o membro
- Quando os pontos ativos chegam a um limite, o CordPilot age sozinho (DM, castigo ou revisão). Defina os limites em “Moderação” no painel
- Revogar um aviso não remove restrições já aplicadas

A IA usa `get_staff` / `plan_staff`.

## Revisão de verificação {#review}

Quando a verificação usa revisão manual, `list_member_reviews` lista os pendentes e `plan_member_review` prepara aprovações ou rejeições. Essas decisões contam como mudanças de alto impacto.
