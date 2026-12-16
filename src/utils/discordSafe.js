const { MessageFlags, PermissionsBitField } = require('discord.js');
const { STAFF_CHANNEL_ID, STAFF_ROLE_ID } = require('../config/constants');

async function safeReply(interaction, payload) {
  if (!interaction || interaction.replied || interaction.deferred) {
    if (interaction?.isRepliable?.()) return interaction.followUp(payload);
    return null;
  }
  return interaction.reply(payload);
}

async function safeDeferReply(interaction, options = {}) {
  if (!interaction || interaction.replied || interaction.deferred) return false;
  await interaction.deferReply(options);
  return true;
}

async function safeEditReply(interaction, payload) {
  if (!interaction?.isRepliable?.() || (!interaction.deferred && !interaction.replied)) {
    return safeReply(interaction, payload);
  }
  return interaction.editReply(payload);
}

async function safeUpdate(interaction, payload) {
  if (!interaction || interaction.replied || interaction.deferred) {
    return safeReply(interaction, payload);
  }
  return interaction.update(payload);
}

function isStaff(member) {
  return Boolean(
    member?.roles?.cache?.has(STAFF_ROLE_ID)
    || member?.roles?.includes?.(STAFF_ROLE_ID),
  );
}

function canManageStaffConfirmation(member, channel) {
  if (isStaff(member)) return true;
  if (!channel || channel.id !== STAFF_CHANNEL_ID) return false;
  return Boolean(
    channel.permissionsFor(member?.user || member)?.has(PermissionsBitField.Flags.ViewChannel),
  );
}

function ephemeralV2(components) {
  return {
    components,
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  };
}

function reportError(error, context = 'Erro') {
  console.error(`[${context}]`, error);
}

module.exports = {
  safeReply,
  safeDeferReply,
  safeEditReply,
  safeUpdate,
  isStaff,
  canManageStaffConfirmation,
  ephemeralV2,
  reportError,
};
