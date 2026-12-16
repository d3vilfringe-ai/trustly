const { MessageFlags } = require('discord.js');
const { RULES } = require('../config/constants');
const {
  canManageStaffConfirmation,
  isStaff,
  reportError,
} = require('../utils/discordSafe');
const panels = require('../components/panels');

function createMessageHandler(service) {
  return async function handleMessage(message) {
    if (!message.guild || message.author.bot || !message.content.startsWith(RULES.commandPrefix)) {
      return;
    }

    const [command, ...args] = message.content.trim().split(/\s+/);
    const name = command.slice(RULES.commandPrefix.length).toLowerCase();

    if (name === 'painel') {
      if (!isStaff(message.member)) return;
      try {
        await message.delete();
      } catch (error) {
        reportError(error, 'Exclusão do comando h!painel');
      }
      try {
        await message.channel.send({
          components: [panels.panelHome()],
          flags: MessageFlags.IsComponentsV2,
        });
      } catch (error) {
        reportError(error, 'Envio do painel Middleman');
      }
      return;
    }

    if (name === 'pix') {
      const pixKey = args.join(' ').trim();
      if (!pixKey) {
        await message.reply('Uso: `h!pix <chave pix>`');
        return;
      }
      try {
        await service.setPixKey(message.channelId, message.author.id, pixKey);
      } catch (error) {
        reportError(error, 'Configuração de chave Pix');
        await message.reply(`Não foi possível configurar o Pix: ${error.message}`).catch((replyError) => {
          reportError(replyError, 'Resposta do comando h!pix');
        });
      }
      return;
    }

    if (name === 'confirmar') {
      if (!canManageStaffConfirmation(message.member, message.channel)) {
        return message.reply('Você não tem permissão para confirmar pagamentos.');
      }
      const referenceId = message.reference?.messageId;
      if (!referenceId) {
        return message.reply('Responda à mensagem de conferência da negociação com `h!confirmar`.');
      }
      try {
        const staffMessage = await message.channel.messages.fetch(referenceId);
        const negotiation = service.db.prepare(
          'SELECT * FROM negotiations WHERE staff_message_id = ?',
        ).get(staffMessage.id);
        if (!negotiation) {
          return message.reply('A mensagem respondida não corresponde a uma conferência pendente.');
        }
        await service.confirmPayment(negotiation.code, message.author.id);
        await message.reply(`Pagamento de \`${negotiation.code}\` confirmado.`);
      } catch (error) {
        reportError(error, 'Confirmação via h!confirmar');
        await message.reply(`Não foi possível confirmar: ${error.message}`).catch((replyError) => {
          reportError(replyError, 'Resposta do comando h!confirmar');
        });
      }
    }
  };
}

module.exports = { createMessageHandler };
