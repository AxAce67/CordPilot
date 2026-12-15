# Backups e restauração

Salve cargos, categorias, canais e permissões e restaure só o que precisar quando algo quebrar.

## Salvar {#save}

- **Manualmente**: “Backups” no painel ou `list_backups` pela IA
- **Agendados**: diários ou semanais (a semana começa na segunda, UTC), mantendo 1–30 cópias. Salvos enquanto o bot está rodando

Só a estrutura é salva. Mensagens, membros e configurações de recursos do CordPilot não entram.

## Restaurar {#restore}

Leia um backup com `get_backup` e passe a `plan_server_changes` só as partes que quer de volta. Restaurar adiciona e atualiza; nada do que existe é removido.

## Copiar para outro servidor {#template}

Um backup pode servir de modelo para outro servidor. IDs e permissões de membros individuais são descartados.
