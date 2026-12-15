# Conectar clientes de IA

CordPilot es compatible con MCP remoto (Streamable HTTP) con OAuth. Tras añadir la URL, la primera conexión abre un navegador para iniciar sesión con Discord y dar permiso.

## URL del servidor {#url}

:::mcp-url

## Configuración por cliente {#clients}

:::clients

## Cómo funciona el inicio de sesión {#auth}

1. El cliente se conecta, ve que hay que iniciar sesión y abre un navegador
2. Inicia sesión con Discord. CordPilot lee tu cuenta y los servidores en los que estás
3. Comprueba en la pantalla de permiso qué app estás autorizando y permítela
4. De vuelta en el cliente, las herramientas están listas

> CordPilot solo funciona en **servidores donde está el bot y tienes «Gestionar servidor»**.

## Desconectar {#revoke}

Usa «Apps de IA conectadas» en los [ajustes de la cuenta](/dashboard/account). El acceso se corta al momento. Para volver a usar la app hay que dar permiso otra vez.

## Ejecutar en local (stdio) {#stdio}

Con tu propio token de bot, registra el servidor MCP como comando local. Consulta [Autoalojamiento](/docs/self-hosting#local-mcp).
