# ServerSpec

O JSON que descreve a estrutura de um servidor. `get_server_structure` o retorna e `plan_server_changes` o recebe. Normalmente a IA o escreve; esta página ajuda quando algo dá errado ou você quer controle preciso.

## Exemplo {#example}

```json title="ServerSpec"
{
  "roles": [
    { "name": "Staff", "color": "#2f5bd3", "hoist": true, "permissions": ["ManageMessages", "ModerateMembers"] },
    { "name": "Member" }
  ],
  "categories": [
    {
      "name": "Support",
      "channels": [
        { "name": "help", "type": "text", "topic": "Ask here" },
        {
          "name": "staff-log",
          "type": "text",
          "overwrites": [
            { "target": "@everyone", "deny": ["ViewChannel"] },
            { "target": "Staff", "allow": ["ViewChannel"] }
          ]
        }
      ]
    }
  ]
}
```

## Chaves {#keys}

| Chave | Significado |
|---|---|
| `guild` | Configurações do servidor inteiro |
| `roles` | Cargos; a ordem listada (do topo para baixo) vira a hierarquia |
| `categories` | Categorias e seus `channels` |
| `channels` | Canais fora de categorias |
| `emojis` / `stickers` / `soundboard` | Emojis, figurinhas, sons |
| `automod` | Regras do AutoMod, associadas por ID ou nome |
| `welcomeScreen` / `onboarding` | Tela de boas-vindas e integração (só servidores de comunidade, substituição completa) |
| `delete` | Nomes ou IDs de cargos, canais, emojis etc. a excluir |

Os nomes de permissões são os do Discord, como `ViewChannel`, `SendMessages` e `ManageRoles`.

## Correspondência {#matching}

- Com `id`, o item com esse ID é usado; um `name` diferente o renomeia
- Sem `id`, cargos são associados por nome e canais por nome, tipo e categoria
- Se vários candidatos corresponderem, o CordPilot recusa em vez de adivinhar
- `get_server_structure` inclui os IDs, então canais com o mesmo nome continuam distintos

## Ordem {#order}

**A ordem listada vira a ordem de exibição.** Só os itens listados são reordenados entre si; os demais ficam no lugar.

## Permissões específicas {#overwrites}

- `overwrites` em um canal substitui todas as permissões de cargo dele
- As de membros (`member:<user ID>`) mudam só onde listadas; allow e deny vazios removem
- `syncPermissions: true` sincroniza com a categoria

## Excluir {#delete}

Só o que está em `delete` é excluído. Deixar algo fora do spec nunca o exclui.

## Validação {#validation}

Isto falha na etapa do plano:

- Gerenciar cargos acima do seu ou do bot
- Conceder permissões que você não tem
- Agir sobre membros acima de você
- Configurações que o Discord recusaria (requisitos da tela de boas-vindas, da integração etc.)

## Imagens e sons {#media}

Ícones, emojis, figurinhas e sons são informados como URLs e baixados pelo servidor. Só https é permitido; endereços de rede interna, arquivos grandes demais e formatos errados são recusados.
