require('dotenv').config();

const { Client, Events, GatewayIntentBits, Partials } = require('discord.js');
const { openDatabase } = require('./src/database/db');
const { MiddlemanService } = require('./src/services/middlemanService');
const { createMessageHandler } = require('./src/handlers/messageHandler');
const { createInteractionHandler } = require('./src/handlers/interactionHandler');
const { GUILD_ID } = require('./src/config/constants');
const { reportError } = require('./src/utils/discordSafe');

function registerSafeEvent(client, eventName, handler, once = false) {
  const listener = (...args) => {
    Promise.resolve(handler(...args)).catch((error) => {
      reportError(error, `Evento Discord ${eventName}`);
    });
  };
  if (once) client.once(eventName, listener);
  else client.on(eventName, listener);
}

async function main() {
  const token = process.env.DISCORD_TOKEN;
  const guildId = process.env.GUILD_ID || GUILD_ID;
  if (!token) throw new Error('DISCORD_TOKEN não foi definido no arquivo .env.');
  if (!guildId) throw new Error('GUILD_ID não foi definido no arquivo .env.');

  const db = openDatabase(process.env.DB_PATH || './data/middleman.sqlite');
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel],
  });
  const service = new MiddlemanService({ client, db, guildId });

  registerSafeEvent(client, Events.ClientReady, async (readyClient) => {
    console.log(`Bot conectado como ${readyClient.user.tag}`);
    await service.recoverPendingWork();
  }, true);
  registerSafeEvent(client, Events.MessageCreate, createMessageHandler(service));
  registerSafeEvent(client, Events.InteractionCreate, createInteractionHandler(service));

  process.on('unhandledRejection', (error) => reportError(error, 'Promise não tratada'));
  process.on('uncaughtException', (error) => reportError(error, 'Exceção não capturada'));

  await client.login(token);

  const shutdown = async (signal) => {
    console.log(`Encerrando após ${signal}...`);
    for (const timer of service.confirmationTimers.values()) clearTimeout(timer);
    db.close();
    client.destroy();
    process.exitCode = 0;
  };
  process.once('SIGINT', () => shutdown('SIGINT').catch((error) => reportError(error, 'Encerramento')));
  process.once('SIGTERM', () => shutdown('SIGTERM').catch((error) => reportError(error, 'Encerramento')));
}

main().catch((error) => {
  reportError(error, 'Inicialização do bot');
  process.exitCode = 1;
});
