# Trustly Middleman

Bot de Middleman para Discord.js v14, com componentes V2 e persistência SQLite.

## Configuração

1. Preencha `DISCORD_TOKEN` e `GUILD_ID` no `.env`.
2. Configure no Developer Portal os intents privilegiados **Server Members Intent** e **Message Content Intent**.
3. Configure uma chave Pix VulcanoPay real em `VULCANOPAY_PIX_KEY`, ou forneça chaves reais separadas por vírgula em `VULCANOPAY_PIX_KEYS`. Quando houver várias, o bot seleciona uma aleatoriamente por negociação. O bot não inventa chaves Pix.
4. Instale e inicie:

```sh
npm install
npm start
```

O arquivo SQLite é criado automaticamente no caminho configurado em `DB_PATH`. O comprador recebe a chave Pix por DM após o vendedor informar o valor; o envio de DM bloqueado não impede a conferência pela staff.