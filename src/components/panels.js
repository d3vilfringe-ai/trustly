const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  LabelBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  ModalBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} = require('discord.js');
const {
  BANNER_URL,
  CATEGORY_META,
  CUSTOM_IDS,
  RULES,
} = require('../config/constants');

function container() {
  return new ContainerBuilder().setAccentColor(RULES.color);
}

function text(content) {
  return new TextDisplayBuilder().setContent(content);
}

function bannerGallery() {
  return new MediaGalleryBuilder().addItems(
    new MediaGalleryItemBuilder()
      .setURL(BANNER_URL)
      .setDescription('Banner Middleman'),
  );
}

function panelHome() {
  const categoryMenu = new StringSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.categorySelect)
    .setPlaceholder('Selecione o tipo de intermediação')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      { label: 'Middleman Geral', value: 'geral', emoji: '🤝' },
      { label: 'Middleman Robux', value: 'robux', emoji: '🪙' },
      { label: 'Middleman Nitro Gift', value: 'nitro', emoji: '🎁' },
    );

  const row = new ActionRowBuilder().addComponents(categoryMenu);
  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.simulateButton)
      .setLabel('Simular valor')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.howItWorksButton)
      .setLabel('Como funciona')
      .setStyle(ButtonStyle.Secondary),
  );

  return container()
    .addTextDisplayComponents(text('## Solicitar Middleman'))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addMediaGalleryComponents(bannerGallery())
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents(text(
      '**Taxas do MM**\n'
      + '🤝 **Middleman Geral** · R$ 10,00 abaixo de R$ 100,00; 10% a partir de R$ 100,00\n'
      + '🪙 **Middleman Robux** · 5%\n'
      + '🎁 **Middleman Nitro Gift** · R$ 3,00 fixo',
    ))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addActionRowComponents(row)
    .addActionRowComponents(buttons);
}

function howItWorksPanel() {
  return container().addTextDisplayComponents(text(
    '## Como funciona\n'
    + '**O que é um Middleman?**\n'
    + 'O MM guarda o pagamento enquanto comprador e vendedor concluem a negociação.\n'
    + '1. O comprador paga o Pix no canal da negociação.\n'
    + '2. Quando o bot confirma o pagamento, o vendedor faz a entrega.\n'
    + '3. O comprador confirma o recebimento e o pagamento é liberado ao vendedor.',
  ));
}

function simulationModal() {
  const category = new StringSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.simulateCategoryField)
    .setPlaceholder('Selecione a categoria')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      { label: 'Middleman Geral', value: 'geral', emoji: '🤝' },
      { label: 'Middleman Robux', value: 'robux', emoji: '🪙' },
      { label: 'Middleman Nitro Gift', value: 'nitro', emoji: '🎁' },
    );
  const amount = new TextInputBuilder()
    .setCustomId(CUSTOM_IDS.simulateAmountField)
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Ex.: 50,00')
    .setRequired(true)
    .setMaxLength(24);

  return new ModalBuilder()
    .setCustomId(CUSTOM_IDS.simulateModal)
    .setTitle('Simular valor do MM')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Categoria do MM')
        .setDescription('Selecione a categoria')
        .setStringSelectMenuComponent(category),
      new LabelBuilder()
        .setLabel('Valor da negociação (R$)')
        .setTextInputComponent(amount),
    );
}

function ticketPanel(negotiation) {
  const category = CATEGORY_META[negotiation.category];
  const addButtons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.addByIdButton)
      .setLabel('Adicionar por ID')
      .setEmoji('🔍')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.findMemberButton)
      .setLabel('Buscar membro')
      .setEmoji('🔍')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.cancelButton)
      .setLabel('Cancelar negociação')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger),
  );

  return container()
    .addTextDisplayComponents(text(
      `## Transação ${category.name} — Adicionar Participante\n`
      + `<@${negotiation.creator_id}> — sua transação foi criada.`,
    ))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents(text(
      `Produto: ${category.emoji} **${category.name}**\n`
      + 'Para iniciar, adicione o **outro participante** da negociação.',
    ))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents(text(
      'Para definir o vendedor, o vendedor deve digitar `h!pix (chave pix)` neste canal para configurar o Pix dele com o bot (quem enviar `h!pix` se torna automaticamente o **vendedor**).\n'
      + '**Adicionar por ID** · insira o ID numérico do Discord\n'
      + '**Selecionar Membro** · pesquise por nome ou apelido',
    ))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addTextDisplayComponents(text(
      `${negotiation.code} · ${category.name} · criada por <@${negotiation.creator_id}>`,
    ))
    .addActionRowComponents(addButtons);
}

function addByIdModal() {
  const userId = new TextInputBuilder()
    .setCustomId(CUSTOM_IDS.addByIdField)
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Ex.: 123456789012345678')
    .setRequired(true)
    .setMinLength(17)
    .setMaxLength(20);
  return new ModalBuilder()
    .setCustomId(CUSTOM_IDS.addByIdModal)
    .setTitle('Adicionar participante')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('ID numérico do Discord')
        .setTextInputComponent(userId),
    );
}

function memberSelectRow() {
  const select = new UserSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.findMemberSelect)
    .setPlaceholder('Pesquise ou selecione o participante')
    .setMinValues(1)
    .setMaxValues(1);
  return new ActionRowBuilder().addComponents(select);
}

function pixReceivedPanel(negotiation) {
  const button = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.setAmountButton)
      .setLabel('Informar valor')
      .setEmoji('🔍')
      .setStyle(ButtonStyle.Primary),
  );
  return container()
    .addTextDisplayComponents(text('## 🔍 Pix recebido'))
    .addTextDisplayComponents(text(
      `A chave/código foi enviado por <@${negotiation.seller_id}> e configurado com o bot.\n`
      + `**ID da negociação:** \`${negotiation.code}\`\n`
      + `**Valor:** aguardando informação de <@${negotiation.seller_id}>.`,
    ))
    .addTextDisplayComponents(text(
      'O vendedor deve registrar o valor abaixo. Depois o bot enviará chave pix da VulcanoPay, pague o valor para AQUELA chave, assim que o pagamento for confirmado o bot enviará uma mensagem no canal confirmando o pagamento.',
    ))
    .addActionRowComponents(button);
}

function buyerPixInstructions(negotiation, pixKey) {
  return container().addTextDisplayComponents(text(
    `## Pix para pagamento da negociação\n`
    + `**Negociação:** \`${negotiation.code}\`\n`
    + `**Valor:** ${negotiation.formattedAmount}\n`
    + `**Taxa Middleman:** ${negotiation.formattedFee}\n`
    + `**Chave Pix VulcanoPay:** \`${pixKey}\`\n`
    + 'Realize o pagamento para esta chave e aguarde a conferência da equipe.',
  ));
}

function missingPixConfiguration(negotiation) {
  return container().addTextDisplayComponents(text(
    `## Pagamento pendente de configuração\n`
    + `A negociação \`${negotiation.code}\` está aguardando uma chave Pix VulcanoPay válida. `
    + 'A equipe foi encaminhada para concluir a conferência; não faça pagamentos para chaves não verificadas.',
  ));
}

function amountModal(code) {
  const amount = new TextInputBuilder()
    .setCustomId(CUSTOM_IDS.amountField)
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Ex.: 50,00')
    .setRequired(true)
    .setMaxLength(24);
  return new ModalBuilder()
    .setCustomId(`${CUSTOM_IDS.amountModal}:${code}`)
    .setTitle('Informar valor da negociação')
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Valor da negociação (R$)')
        .setTextInputComponent(amount),
    );
}

function staffPaymentPanel(negotiation) {
  const button = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.confirmPaymentPrefix}${negotiation.code}`)
      .setLabel('Confirmar pagamento')
      .setStyle(ButtonStyle.Success),
  );
  return container()
    .addTextDisplayComponents(text(
      `## Pix para conferência da staff\n`
      + `**Negociação:** \`${negotiation.code}\`\n`
      + `**Ticket:** <#${negotiation.channel_id}>\n`
      + `**Vendedor:** <@${negotiation.seller_id}>\n`
      + `**Comprador:** <@${negotiation.buyer_id}>\n`
      + `**Tipo:** ${CATEGORY_META[negotiation.category].name}\n`
      + `**Chave/código Pix:** \`${negotiation.pix_key}\`\n`
      + `**Valor:** ${negotiation.formattedAmount}\n`
      + `**Taxa:** ${negotiation.formattedFee}\n`
      + 'Após o valor ser informado, responda a esta mensagem com `h!confirmar` ou use o botão que aparecerá.',
    ))
    .addActionRowComponents(button);
}

function paymentConfirmedPanel(negotiation) {
  return container()
    .addTextDisplayComponents(text(
      `## 🤝 Pagamento confirmado\n`
      + `Pagamento confirmado pela equipe. <@${negotiation.seller_id}>, passe o item para <@${negotiation.buyer_id}>.\n`
      + `**Valor:** ${negotiation.formattedAmount}\n`
      + `**Taxa Middleman:** ${negotiation.formattedFee}\n\n`
      + 'A confirmação do recebimento do item será liberada em 50 segundos.',
    ))
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addMediaGalleryComponents(bannerGallery());
}

function deliveryConfirmationPanel(negotiation, count) {
  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.confirmDeliveryPrefix}${negotiation.code}`)
      .setLabel(`Confirmar recebimento (${count}/2)`)
      .setStyle(ButtonStyle.Success),
  );
  return container()
    .addTextDisplayComponents(text(
      `## 🤝 Confirmação de recebimento (${count}/2)\n`
      + `<@${negotiation.buyer_id}> e <@${negotiation.seller_id}>, confirmem a conclusão da negociação.\n`
      + 'Cada participante pode confirmar uma única vez.',
    ))
    .addActionRowComponents(buttons);
}

function completedPanel() {
  return container().addTextDisplayComponents(text(
    '## 🤝 Confirmações completas (2/2)\n'
    + 'A negociação foi concluída e enviada aos logs.',
  ));
}

function simulationResultPanel(categoryName, amount, fee) {
  return container().addTextDisplayComponents(text(
    `## Simulação de Middleman\n`
    + `**Categoria:** ${categoryName}\n`
    + `**Valor da negociação:** ${amount}\n`
    + `**Taxa estimada:** ${fee}`,
  ));
}

function statusPanel(message) {
  return container().addTextDisplayComponents(text(message));
}

module.exports = {
  panelHome,
  howItWorksPanel,
  simulationModal,
  ticketPanel,
  addByIdModal,
  memberSelectRow,
  pixReceivedPanel,
  buyerPixInstructions,
  missingPixConfiguration,
  amountModal,
  staffPaymentPanel,
  paymentConfirmedPanel,
  deliveryConfirmationPanel,
  completedPanel,
  simulationResultPanel,
  statusPanel,
};
