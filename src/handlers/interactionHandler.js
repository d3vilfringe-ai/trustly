const {
  MessageFlags,
} = require('discord.js');
const { CATEGORY_META, CUSTOM_IDS } = require('../config/constants');
const {
  canManageStaffConfirmation,
  ephemeralV2,
  isStaff,
  reportError,
  safeEditReply,
  safeReply,
} = require('../utils/discordSafe');
const { formatBRL, parseCurrencyToCents } = require('../utils/currency');
const panels = require('../components/panels');

function createInteractionHandler(service) {
  return async function handleInteraction(interaction) {
    try {
      if (interaction.isStringSelectMenu() && interaction.customId === CUSTOM_IDS.categorySelect) {
        await createNegotiation(interaction, service, interaction.values[0]);
        return;
      }

      if (interaction.isUserSelectMenu() && interaction.customId === CUSTOM_IDS.findMemberSelect) {
        await addSelectedMember(interaction, service);
        return;
      }

      if (interaction.isModalSubmit()) {
        await handleModal(interaction, service);
        return;
      }

      if (!interaction.isButton()) return;

      switch (interaction.customId) {
        case CUSTOM_IDS.howItWorksButton:
          await safeReply(interaction, ephemeralV2([panels.howItWorksPanel()]));
          break;
        case CUSTOM_IDS.simulateButton:
          await interaction.showModal(panels.simulationModal());
          break;
        case CUSTOM_IDS.addByIdButton:
          await requireTicketCreator(interaction, service);
          await interaction.showModal(panels.addByIdModal());
          break;
        case CUSTOM_IDS.findMemberButton:
          await requireTicketCreator(interaction, service);
          await safeReply(interaction, {
            content: 'Pesquise ou selecione o outro participante da negociação:',
            components: [panels.memberSelectRow()],
            flags: MessageFlags.Ephemeral,
          });
          break;
        case CUSTOM_IDS.cancelButton:
          await cancelNegotiation(interaction, service);
          break;
        case CUSTOM_IDS.setAmountButton:
          await requireSeller(interaction, service);
          await interaction.showModal(panels.amountModal(
            service.getNegotiationByChannel(interaction.channelId).code,
          ));
          break;
        default:
          if (interaction.customId.startsWith(CUSTOM_IDS.confirmPaymentPrefix)) {
            await confirmPayment(interaction, service);
          } else if (interaction.customId.startsWith(CUSTOM_IDS.confirmDeliveryPrefix)) {
            await confirmDelivery(interaction, service);
          }
      }
    } catch (error) {
      reportError(error, 'Tratamento de interação Middleman');
      await sendError(interaction, error.message);
    }
  };
}

async function createNegotiation(interaction, service, category) {
  await interaction.deferReply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
  const channel = await service.createTicket(interaction, category);
  await safeEditReply(interaction, ephemeralV2([
    panels.statusPanel(`Sua negociação foi criada: <#${channel.id}>`),
  ]));
}

async function addSelectedMember(interaction, service) {
  const negotiation = service.getNegotiationByChannel(interaction.channelId);
  if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
  requireCreator(negotiation, interaction.user.id);
  const user = interaction.users.first();
  if (!user) throw new Error('Selecione um membro para adicionar.');
  await service.addParticipant(negotiation, user);
  await safeReply(interaction, ephemeralV2([
    panels.statusPanel(`<@${user.id}> foi adicionado à negociação.`),
  ]));
}

async function handleModal(interaction, service) {
  if (interaction.customId === CUSTOM_IDS.simulateModal) {
    const category = interaction.fields.getStringSelectValues(CUSTOM_IDS.simulateCategoryField)[0];
    if (!CATEGORY_META[category]) throw new Error('Selecione uma categoria válida.');
    const cents = parseCurrencyToCents(
      interaction.fields.getTextInputValue(CUSTOM_IDS.simulateAmountField),
    );
    const fee = service.calculateSimulationFee(cents);
    await safeReply(interaction, ephemeralV2([
      panels.simulationResultPanel(
        CATEGORY_META[category].name,
        formatBRL(cents),
        formatBRL(fee),
      ),
    ]));
    return;
  }

  if (interaction.customId === CUSTOM_IDS.addByIdModal) {
    const negotiation = service.getNegotiationByChannel(interaction.channelId);
    if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
    requireCreator(negotiation, interaction.user.id);
    const userId = interaction.fields.getTextInputValue(CUSTOM_IDS.addByIdField).trim();
    if (!/^\d{17,20}$/.test(userId)) throw new Error('Informe um ID numérico válido do Discord.');
    const user = await interaction.guild.members.fetch(userId);
    await service.addParticipant(negotiation, user);
    await safeReply(interaction, ephemeralV2([
      panels.statusPanel(`<@${user.id}> foi adicionado à negociação.`),
    ]));
    return;
  }

  if (interaction.customId.startsWith(`${CUSTOM_IDS.amountModal}:`)) {
    const code = interaction.customId.slice(`${CUSTOM_IDS.amountModal}:`.length);
    const result = await service.submitAmount(
      code,
      interaction.user.id,
      interaction.fields.getTextInputValue(CUSTOM_IDS.amountField),
    );
    await safeReply(interaction, ephemeralV2([
      panels.statusPanel([
        'Valor registrado e encaminhado à equipe para conferência.',
        result.warning,
      ].filter(Boolean).join('\n')),
    ]));
  }
}

async function requireTicketCreator(interaction, service) {
  const negotiation = service.getNegotiationByChannel(interaction.channelId);
  if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
  requireCreator(negotiation, interaction.user.id);
}

function requireCreator(negotiation, userId) {
  if (negotiation.creator_id !== userId) {
    throw new Error('Somente quem abriu o ticket pode adicionar o participante.');
  }
}

async function requireSeller(interaction, service) {
  const negotiation = service.getNegotiationByChannel(interaction.channelId);
  if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
  if (negotiation.status !== 'pix_set' || negotiation.seller_id !== interaction.user.id) {
    throw new Error('Somente o vendedor pode informar o valor nesta etapa.');
  }
}

async function cancelNegotiation(interaction, service) {
  const negotiation = service.getNegotiationByChannel(interaction.channelId);
  if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
  await interaction.deferReply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
  await service.cancelTicket(
    negotiation,
    interaction.user.id,
    isStaff(interaction.member),
  );
  await safeEditReply(interaction, ephemeralV2([
    panels.statusPanel('Negociação cancelada.'),
  ]));
}

async function confirmPayment(interaction, service) {
  if (!canManageStaffConfirmation(interaction.member, interaction.channel)) {
    throw new Error('Somente a equipe com acesso ao canal de staff pode confirmar o pagamento.');
  }
  const code = interaction.customId.slice(CUSTOM_IDS.confirmPaymentPrefix.length);
  await interaction.deferReply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
  await service.confirmPayment(code, interaction.user.id);
  await safeEditReply(interaction, ephemeralV2([
    panels.statusPanel(`Pagamento da negociação \`${code}\` confirmado.`),
  ]));
}

async function confirmDelivery(interaction, service) {
  const code = interaction.customId.slice(CUSTOM_IDS.confirmDeliveryPrefix.length);
  await interaction.deferReply({
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
  const result = await service.recordDeliveryConfirmation(
    code,
    interaction.user.id,
    interaction.message,
  );
  const description = result.completed
    ? 'Confirmação registrada. A negociação foi concluída.'
    : `Confirmação registrada (${result.count}/2). Aguardando o outro participante.`;
  await safeEditReply(interaction, ephemeralV2([
    panels.statusPanel(description),
  ]));
}

async function sendError(interaction, message) {
  if (!interaction?.isRepliable?.()) return;
  const response = ephemeralV2([
    panels.statusPanel(`Não foi possível concluir a ação: ${message || 'erro inesperado'}`),
  ]);
  try {
    if (interaction.deferred) await safeEditReply(interaction, response);
    else if (!interaction.replied) await safeReply(interaction, response);
  } catch (replyError) {
    reportError(replyError, 'Resposta segura de erro');
  }
}

module.exports = { createInteractionHandler };
