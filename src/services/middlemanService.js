const crypto = require('node:crypto');
const {
  AttachmentBuilder,
  ChannelType,
  MessageFlags,
  PermissionsBitField,
} = require('discord.js');
const {
  CATEGORY_META,
  LOGS_CHANNEL_ID,
  RULES,
  STAFF_CHANNEL_ID,
  STAFF_ROLE_ID,
  TICKET_CATEGORY_ID,
  VULCANOPAY_PIX_KEY,
  VULCANOPAY_PIX_KEYS,
} = require('../config/constants');
const { formatBRL, parseCurrencyToCents } = require('../utils/currency');
const { generateFinalCard } = require('./finalCardGenerator');
const panels = require('../components/panels');

class MiddlemanService {
  constructor({ client, db, guildId }) {
    this.client = client;
    this.db = db;
    this.guildId = guildId;
    this.confirmationTimers = new Map();
  }

  getNegotiation(code) {
    return this.db.prepare('SELECT * FROM negotiations WHERE code = ?').get(code);
  }

  getNegotiationByChannel(channelId) {
    return this.db.prepare('SELECT * FROM negotiations WHERE channel_id = ?').get(channelId);
  }

  async createTicket(interaction, category) {
    if (!CATEGORY_META[category]) throw new Error('Categoria de Middleman inválida.');
    if (!interaction.guild || interaction.guild.id !== this.guildId) {
      throw new Error('Este painel só pode ser usado no servidor configurado.');
    }

    const code = this.createCode();
    const guild = interaction.guild;
    const botId = this.client.user.id;
    const categoryInfo = CATEGORY_META[category];
    let channel;
    try {
      const parent = await guild.channels.fetch(TICKET_CATEGORY_ID);
      if (!parent || parent.type !== ChannelType.GuildCategory) {
        throw new Error(`A categoria de tickets ${TICKET_CATEGORY_ID} não existe ou não é uma categoria.`);
      }

      channel = await guild.channels.create({
        name: `middleman-${code.slice(3).toLowerCase()}-${categoryInfo.channelSuffix}`,
        type: ChannelType.GuildText,
        parent: TICKET_CATEGORY_ID,
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionsBitField.Flags.ViewChannel],
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.AttachFiles,
            ],
          },
          {
            id: STAFF_ROLE_ID,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
            ],
          },
          {
            id: botId,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.AttachFiles,
            ],
          },
        ],
        reason: `Ticket Middleman ${code}`,
      });
    } catch (error) {
      console.error(`[Ticket ${code}] Falha ao criar canal na categoria ${TICKET_CATEGORY_ID}`, error);
      if (error.code === 50013) {
        throw new Error('Não tenho permissão para criar o ticket ou configurar suas permissões.');
      }
      if (error.code === 10003 || error.code === 50035) {
        throw new Error(`A categoria de tickets ${TICKET_CATEGORY_ID} não está disponível ou é inválida.`);
      }
      if (error.message?.includes('não existe ou não é uma categoria')) throw error;
      throw new Error('Não foi possível criar o ticket na categoria configurada.');
    }

    const now = Date.now();
    const negotiation = {
      code,
      guild_id: guild.id,
      channel_id: channel.id,
      creator_id: interaction.user.id,
      participant_id: null,
      seller_id: null,
      buyer_id: null,
      category,
      status: 'created',
      created_at: now,
      updated_at: now,
    };

    try {
      this.db.prepare(`
        INSERT INTO negotiations (
          code, guild_id, channel_id, creator_id, category, status, created_at, updated_at
        ) VALUES (
          @code, @guild_id, @channel_id, @creator_id, @category, @status, @created_at, @updated_at
        )
      `).run(negotiation);
      await channel.send({
        components: [panels.ticketPanel(negotiation)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { users: [interaction.user.id] },
      });
    } catch (error) {
      this.db.prepare('DELETE FROM negotiations WHERE code = ?').run(code);
      await channel.delete('Falha ao inicializar o ticket Middleman').catch((deleteError) => {
        console.error(`[Ticket ${code}] Falha ao remover canal após erro de criação`, deleteError);
      });
      throw error;
    }

    return channel;
  }

  async addParticipant(negotiation, user) {
    if (!negotiation || negotiation.status !== 'created') {
      throw new Error('Esta negociação não está aguardando participante.');
    }
    if (negotiation.participant_id) throw new Error('A negociação já tem outro participante.');
    if (user.id === negotiation.creator_id) throw new Error('Você já é o criador desta negociação.');
    if (user.bot || user.user?.bot) throw new Error('Bots não podem participar da negociação.');

    const channel = await this.fetchTextChannel(negotiation.channel_id);
    await channel.permissionOverwrites.edit(user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true,
    });
    const result = this.db.prepare(`
      UPDATE negotiations
      SET participant_id = ?, updated_at = ?
      WHERE code = ? AND participant_id IS NULL AND status = 'created'
    `).run(user.id, Date.now(), negotiation.code);
    if (result.changes !== 1) {
      await channel.permissionOverwrites.delete(user.id).catch((error) => {
        console.error(`[Ticket ${negotiation.code}] Falha ao remover permissão duplicada`, error);
      });
      throw new Error('Outro participante foi adicionado enquanto você concluía esta ação.');
    }
    return this.getNegotiation(negotiation.code);
  }

  async cancelTicket(negotiation, actorId, staffAuthorized = false) {
    if (!negotiation) throw new Error('Negociação não encontrada.');
    if (
      actorId !== negotiation.creator_id
      && actorId !== negotiation.participant_id
      && !staffAuthorized
    ) {
      throw new Error('Somente os participantes ou a equipe podem cancelar a negociação.');
    }
    if (['completed', 'cancelled'].includes(negotiation.status)) {
      throw new Error('Esta negociação já foi encerrada.');
    }
    this.db.prepare(`
      UPDATE negotiations SET status = 'cancelled', updated_at = ? WHERE code = ?
    `).run(Date.now(), negotiation.code);
    this.clearTimer(negotiation.code);
    const channel = await this.fetchTextChannel(negotiation.channel_id);
    await channel.delete(`Negociação ${negotiation.code} cancelada pelo criador`);
  }

  async setPixKey(channelId, sellerId, pixKey) {
    const negotiation = this.db.prepare(`
      SELECT * FROM negotiations WHERE channel_id = ?
    `).get(channelId);
    if (!negotiation) throw new Error('Este canal não corresponde a um ticket Middleman.');
    if (negotiation.status !== 'created' || !negotiation.participant_id) {
      throw new Error('Adicione o outro participante antes de configurar o Pix.');
    }
    if (![negotiation.creator_id, negotiation.participant_id].includes(sellerId)) {
      throw new Error('Somente os participantes da negociação podem configurar o Pix.');
    }
    const buyerId = sellerId === negotiation.creator_id
      ? negotiation.participant_id
      : negotiation.creator_id;
    this.db.prepare(`
      UPDATE negotiations
      SET seller_id = ?, buyer_id = ?, pix_key = ?, status = 'pix_set', updated_at = ?
      WHERE code = ?
    `).run(sellerId, buyerId, pixKey, Date.now(), negotiation.code);

    const updated = this.getNegotiation(negotiation.code);
    const channel = await this.fetchTextChannel(channelId);
    await channel.send({
      components: [panels.pixReceivedPanel(updated)],
      flags: MessageFlags.IsComponentsV2,
    });
    return updated;
  }

  calculateFee(category, amountCents) {
    switch (category) {
      case 'geral':
        return amountCents < 10_000 ? 1_000 : Math.round(amountCents * 0.1);
      case 'robux':
        return Math.round(amountCents * 0.05);
      case 'nitro':
        return 300;
      default:
        throw new Error('Categoria de Middleman inválida.');
    }
  }

  calculateSimulationFee(amountCents) {
    const bracket = RULES.simulationFees.find((item) => amountCents <= item.maxCents);
    return bracket.feeCents;
  }

  async submitAmount(code, sellerId, amountInput) {
    const negotiation = this.getNegotiation(code);
    if (!negotiation || negotiation.status !== 'pix_set') {
      throw new Error('Esta negociação ainda não pode receber o valor.');
    }
    if (sellerId !== negotiation.seller_id) {
      throw new Error('Somente o vendedor pode informar o valor da negociação.');
    }
    const amountCents = parseCurrencyToCents(amountInput);
    const feeCents = this.calculateFee(negotiation.category, amountCents);
    const review = {
      ...negotiation,
      amount_cents: amountCents,
      fee_cents: feeCents,
      formattedAmount: formatBRL(amountCents),
      formattedFee: formatBRL(feeCents),
    };

    const saved = this.db.prepare(`
      UPDATE negotiations
      SET amount_cents = ?, fee_cents = ?, status = 'awaiting_staff',
          staff_message_id = NULL, updated_at = ?
      WHERE code = ? AND status = 'pix_set'
    `).run(amountCents, feeCents, Date.now(), code);
    if (saved.changes !== 1) throw new Error('O valor já foi enviado para conferência.');
    await this.sendStaffReview(review);

    const selectedKey = this.selectVulcanoPayKey();
    if (!selectedKey) {
      try {
        const buyer = await this.client.users.fetch(negotiation.buyer_id);
        await buyer.send({
          components: [panels.missingPixConfiguration(review)],
          flags: MessageFlags.IsComponentsV2,
        });
      } catch (error) {
        console.error(`[Ticket ${code}] Não foi possível avisar o comprador sobre a chave Pix ausente`, error);
      }
      return {
        buyerDmSent: false,
        warning: 'A chave Pix VulcanoPay não está configurada; nenhuma chave foi enviada ao comprador.',
      };
    }

    this.db.prepare(`
      UPDATE negotiations SET vulcanopay_pix_key = ?, updated_at = ? WHERE code = ?
    `).run(selectedKey, Date.now(), code);
    try {
      const buyer = await this.client.users.fetch(negotiation.buyer_id);
      await buyer.send({
        components: [panels.buyerPixInstructions(this.withFormattedValues({
          ...negotiation,
          amount_cents: amountCents,
          fee_cents: feeCents,
        }), selectedKey)],
        flags: MessageFlags.IsComponentsV2,
      });
      return { buyerDmSent: true };
    } catch (error) {
      console.error(`[Ticket ${code}] Não foi possível enviar a chave Pix por DM ao comprador`, error);
      return {
        buyerDmSent: false,
        warning: 'Não foi possível enviar a chave Pix por DM ao comprador. Verifique as configurações de privacidade dele.',
      };
    }
  }

  selectVulcanoPayKey() {
    const keys = VULCANOPAY_PIX_KEYS
      .split(',')
      .map((key) => key.trim())
      .filter(Boolean);
    if (keys.length > 0) return keys[crypto.randomInt(keys.length)];
    return VULCANOPAY_PIX_KEY.trim() || null;
  }

  async sendStaffReview(negotiation) {
    const staffChannel = await this.client.channels.fetch(STAFF_CHANNEL_ID);
    if (!staffChannel?.isTextBased() || !staffChannel.send) {
      throw new Error(`O canal de staff ${STAFF_CHANNEL_ID} não está disponível para mensagens.`);
    }
    const message = await staffChannel.send({
      components: [panels.staffPaymentPanel({
        ...negotiation,
        formattedAmount: formatBRL(negotiation.amount_cents),
        formattedFee: formatBRL(negotiation.fee_cents),
      })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { users: [] },
    });
    this.db.prepare(`
      UPDATE negotiations SET staff_message_id = ?, updated_at = ? WHERE code = ?
    `).run(message.id, Date.now(), negotiation.code);
    return message;
  }

  async confirmPayment(code, actorId) {
    const negotiation = this.getNegotiation(code);
    if (!negotiation || negotiation.status !== 'awaiting_staff') {
      throw new Error('Esta negociação não está aguardando confirmação de pagamento.');
    }
    const paidAt = Date.now();
    const result = this.db.prepare(`
      UPDATE negotiations
      SET status = 'payment_confirmed', paid_at = ?, updated_at = ?
      WHERE code = ? AND status = 'awaiting_staff'
    `).run(paidAt, paidAt, code);
    if (result.changes !== 1) throw new Error('O pagamento já foi confirmado.');

    const confirmed = this.getNegotiation(code);
    const channel = await this.fetchTextChannel(confirmed.channel_id);
    await channel.send({
      components: [panels.paymentConfirmedPanel(this.withFormattedValues(confirmed))],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { users: [confirmed.seller_id, confirmed.buyer_id] },
    }).then((message) => {
      this.db.prepare(`
        UPDATE negotiations SET payment_message_id = ?, updated_at = ? WHERE code = ?
      `).run(message.id, Date.now(), code);
    });
    this.scheduleDeliveryConfirmation(confirmed);
    return { negotiation: confirmed, actorId };
  }

  scheduleDeliveryConfirmation(negotiation) {
    this.clearTimer(negotiation.code);
    const dueAt = (negotiation.paid_at || Date.now()) + RULES.confirmationDelayMs;
    const delay = Math.max(0, dueAt - Date.now());
    const timer = setTimeout(() => {
      this.confirmationTimers.delete(negotiation.code);
      this.publishDeliveryConfirmation(negotiation.code).catch((error) => {
        console.error(`[Ticket ${negotiation.code}] Falha ao iniciar confirmação de entrega`, error);
      });
    }, delay);
    timer.unref?.();
    this.confirmationTimers.set(negotiation.code, timer);
  }

  async publishDeliveryConfirmation(code) {
    const negotiation = this.getNegotiation(code);
    if (!negotiation || negotiation.status !== 'payment_confirmed') return;
    const channel = await this.fetchTextChannel(negotiation.channel_id);
    const message = await channel.send({
      components: [panels.deliveryConfirmationPanel(negotiation, 0)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { users: [negotiation.buyer_id, negotiation.seller_id] },
    });
    this.db.prepare(`
      UPDATE negotiations SET status = 'confirmation_pending',
        confirmation_message_id = ?, updated_at = ?
      WHERE code = ? AND status = 'payment_confirmed'
    `).run(message.id, Date.now(), code);
  }

  async recordDeliveryConfirmation(code, userId, message) {
    let negotiation = this.getNegotiation(code);
    if (!negotiation || negotiation.status !== 'confirmation_pending') {
      throw new Error('Esta negociação não está aguardando confirmações.');
    }
    if (![negotiation.buyer_id, negotiation.seller_id].includes(userId)) {
      throw new Error('Somente comprador e vendedor podem confirmar o recebimento.');
    }
    const result = this.db.prepare(`
      INSERT OR IGNORE INTO confirmations (code, user_id, confirmed_at) VALUES (?, ?, ?)
    `).run(code, userId, Date.now());
    if (!result.changes) throw new Error('Você já confirmou o recebimento desta negociação.');

    const count = this.db.prepare(
      'SELECT COUNT(*) AS count FROM confirmations WHERE code = ?',
    ).get(code).count;

    if (count < 2) {
      await message.edit({
        components: [panels.deliveryConfirmationPanel(negotiation, count)],
        flags: MessageFlags.IsComponentsV2,
      });
      return { count, completed: false };
    }

    const transition = this.db.prepare(`
      UPDATE negotiations SET status = 'finalizing', updated_at = ?
      WHERE code = ? AND status = 'confirmation_pending'
    `).run(Date.now(), code);
    if (transition.changes) {
      await this.completeFinalization(this.getNegotiation(code), message);
    }
    return { count, completed: true };
  }

  async completeFinalization(negotiation, confirmationMessage = null) {
    if (!negotiation || !['finalizing', 'confirmation_pending'].includes(negotiation.status)) {
      return;
    }
    const confirmedCount = this.db.prepare(
      'SELECT COUNT(*) AS count FROM confirmations WHERE code = ?',
    ).get(negotiation.code).count;
    if (confirmedCount < 2) return;

    if (negotiation.status === 'confirmation_pending') {
      const result = this.db.prepare(`
        UPDATE negotiations SET status = 'finalizing', updated_at = ?
        WHERE code = ? AND status = 'confirmation_pending'
      `).run(Date.now(), negotiation.code);
      if (!result.changes) return;
    }
    this.clearTimer(negotiation.code);

    const channel = await this.fetchTextChannel(negotiation.channel_id);
    const message = confirmationMessage || await channel.messages.fetch(
      negotiation.confirmation_message_id,
    );
    await message.edit({
      components: [panels.completedPanel()],
      flags: MessageFlags.IsComponentsV2,
    });

    const guild = await this.client.guilds.fetch(negotiation.guild_id);
    const [buyer, seller] = await Promise.all([
      guild.members.fetch(negotiation.buyer_id),
      guild.members.fetch(negotiation.seller_id),
    ]);
    const logChannel = await this.client.channels.fetch(LOGS_CHANNEL_ID);
    if (!logChannel?.isTextBased() || !logChannel.send) {
      throw new Error(`O canal de logs ${LOGS_CHANNEL_ID} não está disponível para mensagens.`);
    }

    if (!this.getNegotiation(negotiation.code).final_message_id) {
      const image = await generateFinalCard({
        negotiation,
        buyer: buyer.user,
        seller: seller.user,
        formattedAmount: formatBRL(negotiation.amount_cents),
      });
      const attachment = new AttachmentBuilder(image, {
        name: `${negotiation.code.toLowerCase()}-middleman-finalizado.png`,
      });
      const finalMessage = await logChannel.send({
        files: [attachment],
        allowedMentions: { users: [] },
      });
      this.db.prepare(`
        UPDATE negotiations
        SET final_message_id = ?, status = 'completed', updated_at = ?
        WHERE code = ?
      `).run(finalMessage.id, Date.now(), negotiation.code);
    } else {
      this.db.prepare(`
        UPDATE negotiations SET status = 'completed', updated_at = ? WHERE code = ?
      `).run(Date.now(), negotiation.code);
    }
    await channel.delete(`Negociação ${negotiation.code} concluída`);
  }

  async recoverPendingWork() {
    const pendingStaff = this.db.prepare(`
      SELECT * FROM negotiations WHERE status = 'awaiting_staff' AND staff_message_id IS NULL
    `).all();
    for (const negotiation of pendingStaff) {
      try {
        await this.sendStaffReview(negotiation);
      } catch (error) {
        console.error(`[Ticket ${negotiation.code}] Falha ao restaurar painel da staff`, error);
      }
    }

    const paid = this.db.prepare(`
      SELECT * FROM negotiations WHERE status = 'payment_confirmed'
    `).all();
    for (const negotiation of paid) {
      if (!negotiation.payment_message_id) {
        try {
          const channel = await this.fetchTextChannel(negotiation.channel_id);
          const message = await channel.send({
            components: [panels.paymentConfirmedPanel(this.withFormattedValues(negotiation))],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { users: [negotiation.seller_id, negotiation.buyer_id] },
          });
          this.db.prepare(`
            UPDATE negotiations SET payment_message_id = ?, updated_at = ? WHERE code = ?
          `).run(message.id, Date.now(), negotiation.code);
        } catch (error) {
          console.error(`[Ticket ${negotiation.code}] Falha ao restaurar aviso de pagamento`, error);
        }
      }
      this.scheduleDeliveryConfirmation(negotiation);
    }

    const finalizing = this.db.prepare(`
      SELECT * FROM negotiations WHERE status = 'finalizing'
    `).all();
    for (const negotiation of finalizing) {
      this.completeFinalization(negotiation).catch((error) => {
        console.error(`[Ticket ${negotiation.code}] Falha ao retomar finalização`, error);
      });
    }
  }

  withFormattedValues(negotiation) {
    return {
      ...negotiation,
      formattedAmount: formatBRL(negotiation.amount_cents),
      formattedFee: formatBRL(negotiation.fee_cents),
    };
  }

  async fetchTextChannel(channelId) {
    const channel = await this.client.channels.fetch(channelId);
    if (!channel?.isTextBased() || !channel.send) {
      throw new Error(`O canal ${channelId} não está disponível para mensagens.`);
    }
    return channel;
  }

  clearTimer(code) {
    const timer = this.confirmationTimers.get(code);
    if (timer) clearTimeout(timer);
    this.confirmationTimers.delete(code);
  }

  createCode() {
    let code;
    do {
      code = `MM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    } while (this.getNegotiation(code));
    return code;
  }
}

module.exports = { MiddlemanService };
