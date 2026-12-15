# Conectar clientes de IA

O CordPilot é compatível com MCP remoto (Streamable HTTP) com OAuth. Depois de adicionar a URL, a primeira conexão abre um navegador para entrar com o Discord e autorizar.

## URL do servidor {#url}

:::mcp-url

## Configuração por cliente {#clients}

:::clients

## Como funciona o login {#auth}

1. O cliente conecta, vê que é preciso entrar e abre um navegador
2. Entre com o Discord. O CordPilot lê sua conta e os servidores em que você está
3. Confira na tela de autorização qual app está permitindo e autorize
4. De volta ao cliente, as ferramentas estão prontas

> O CordPilot só funciona em **servidores onde o bot está e você tem “Gerenciar servidor”**.

## Desconectar {#revoke}

Use “Apps de IA conectados” nas [configurações da conta](/dashboard/account). O acesso para na hora. Usar o app de novo exige nova autorização.

## Rodar localmente (stdio) {#stdio}

Com o seu token de bot, registre o servidor MCP como comando local. Veja [Hospedagem própria](/docs/self-hosting#local-mcp).
