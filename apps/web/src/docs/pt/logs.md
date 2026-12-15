# Registros e moderação

Registre o que acontece e defina respostas com pontos de aviso.

## Registros {#logs}

Em “Registro de atividades” no painel, escolha um canal de destino e a retenção (1–365 dias) para cada categoria. Por padrão, nada é registrado.

| Categoria | O que registra |
|---|---|
| Mensagem | Edições e exclusões |
| Membro | Entradas, saídas e mudanças de apelido |
| Voz | Entradas, saídas e movimentações |
| Cargo | Cargos criados ou excluídos, dados ou removidos |
| Canal | Canais criados ou excluídos, mudanças de permissões |
| Moderação | Castigos, expulsões e banimentos |
| Segurança | Detecções e respostas |
| Servidor | Mudanças nas configurações do servidor |

- Salvar o conteúdo das mensagens é opcional. O que o bot nunca viu não pode ser mostrado
- É possível excluir membros, canais ou cargos específicos
- A retenção não exclui registros já postados em canais do Discord

A IA usa `get_staff` / `plan_staff` para destinos e exclusões.

## Pontos de aviso {#points}

Em “Moderação” no painel, defina o que acontece em cada limite de pontos:

- Avisar por DM
- Aplicar castigo (pelo tempo definido)
- Enviar para revisão

Veja [Membros](/docs/members#warnings) para registrar avisos.

## AutoMod do Discord {#automod}

As regras do AutoMod do Discord (palavras-chave, spam, predefinições, spam de menções, perfis) podem ser gerenciadas pelo painel ou no ServerSpec. Use um canal privado da equipe para os alertas.

## Histórico {#history}

Toda mudança feita pelo CordPilot fica no histórico, e o registro de auditoria do Discord anota `CordPilot operation <ID>`, então dá para saber sempre quem fez o quê.
