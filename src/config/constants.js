const DEFAULT_BANNER_URL =
  'https://cdn.discordapp.com/attachments/1554182978945548308/1582593187938041917/middleman.webp?ex=6b23f903&is=6b22a783&hm=f104e7850e7d7dea56c3aaa2821ab27a107c38616828554d9562f0de08f7ec17&';

const CATEGORY_META = Object.freeze({
  geral: Object.freeze({
    name: 'Middleman Geral',
    emoji: '🤝',
    channelSuffix: 'geral',
  }),
  robux: Object.freeze({
    name: 'Middleman Robux',
    emoji: '🪙',
    channelSuffix: 'robux',
  }),
  nitro: Object.freeze({
    name: 'Middleman Nitro Gift',
    emoji: '🎁',
    channelSuffix: 'nitro',
  }),
});

const CUSTOM_IDS = Object.freeze({
  categorySelect: 'mm:category',
  simulateButton: 'mm:simulate',
  howItWorksButton: 'mm:how',
  simulateModal: 'mm:simulate:modal',
  simulateCategoryField: 'mm:simulate:category',
  simulateAmountField: 'mm:simulate:amount',
  addByIdButton: 'mm:add:id',
  addByIdModal: 'mm:add:id:modal',
  addByIdField: 'mm:add:user_id',
  findMemberButton: 'mm:add:select',
  findMemberSelect: 'mm:add:user',
  cancelButton: 'mm:cancel',
  setAmountButton: 'mm:amount',
  amountModal: 'mm:amount:modal',
  amountField: 'mm:amount:value',
  confirmPaymentPrefix: 'mm:payment:',
  confirmDeliveryPrefix: 'mm:delivery:',
});

const RULES = Object.freeze({
  color: 0x8ca8d8,
  colorHex: '#8CA8D8',
  confirmationDelayMs: 50_000,
  commandPrefix: 'h!',
  simulationFees: Object.freeze([
    Object.freeze({ maxCents: 10_000, feeCents: 1_000 }),
    Object.freeze({ maxCents: 40_000, feeCents: 5_000 }),
    Object.freeze({ maxCents: 100_000, feeCents: 30_000 }),
    Object.freeze({ maxCents: Infinity, feeCents: 40_000 }),
  ]),
});

module.exports = {
  DEFAULT_BANNER_URL,
  CATEGORY_META,
  CUSTOM_IDS,
  RULES,
  STAFF_ROLE_ID: process.env.STAFF_ROLE_ID || '1580784267598757898',
  STAFF_CHANNEL_ID: process.env.STAFF_CHANNEL_ID || '1580756754755616868',
  LOGS_CHANNEL_ID: process.env.LOGS_CHANNEL_ID || '1580747796066078730',
  TICKET_CATEGORY_ID: process.env.TICKET_CATEGORY_ID || '1580745021404086362',
  VULCANOPAY_PIX_KEY: process.env.VULCANOPAY_PIX_KEY || '',
  VULCANOPAY_PIX_KEYS: process.env.VULCANOPAY_PIX_KEYS || '',
  GUILD_ID: process.env.GUILD_ID || '',
  BANNER_URL: process.env.BANNER_URL || DEFAULT_BANNER_URL,
};
