# Estrutura do servidor

Descreva canais, categorias, cargos e permissões como **o estado que você quer (um ServerSpec)**, e o CordPilot muda só a diferença.

## Fluxo {#flow}

1. A IA lê a estrutura atual com `get_server_structure`
2. Escreve um spec das partes que você quer mudar
3. `plan_server_changes` cria uma prévia das diferenças (o Discord não muda)
4. Depois de aprovado, `apply_changes` aplica

## O que você pode gerenciar {#scope}

- **Configurações do servidor**: nome, descrição, nível de verificação, notificações padrão, AFK, mensagens do sistema, Comunidade, canais de regras e atualizações, idioma, barra de impulsos, convites pausados
- **Cargos**: nome, cor, exibição separada, mencionável, ícone, permissões, ordem
- **Categorias e canais**: texto, voz, anúncios, fórum e palco. Nome, ordem, tópico, modo lento, NSFW, configurações de voz, tags do fórum e mais
- **Permissões específicas**: cargos, `@everyone` e membros individuais, além da sincronização com a categoria
- **Emojis, figurinhas, mesa de som**, **widget**, **AutoMod**, **tela de boas-vindas e integração**

Veja o formato em [ServerSpec](/docs/server-spec).

## O que não é listado não muda {#declarative}

Só o que você lista é gerenciado. Cargos e canais omitidos ficam como estão. Só o que está em `delete` é excluído.

## Servidores grandes {#large}

- Servidores grandes retornam primeiro um resumo e depois só as categorias ou seções necessárias
- Planos com mais de 30 mudanças são resumidos; leia o plano completo por páginas com `get_operation`
- As mudanças são aplicadas uma a uma em segundo plano, então limites de taxa lentos não esgotam o tempo da IA

## Copiar canais {#copy}

`plan_channel_copy` duplica um canal com suas configurações e permissões.

## Examinar permissões {#inspect}

`inspect_permissions` calcula as permissões efetivas: o que um membro pode fazer em um canal, quem vê um canal e quem tem uma permissão. A página “Permissões” do painel compara cargos entre si ou com membros.

## Não compatível {#unsupported}

- URLs personalizadas (bots não podem mudá-las pela API do Discord)
- Permissões de comandos de barra de outros bots
