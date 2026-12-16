const { createCanvas, loadImage } = require('@napi-rs/canvas');

async function loadAvatar(user) {
  return loadImage(user.displayAvatarURL({ extension: 'png', size: 256 }));
}

async function generateFinalCard({ negotiation, buyer, seller, formattedAmount }) {
  const [buyerAvatar, sellerAvatar] = await Promise.all([
    loadAvatar(buyer),
    loadAvatar(seller),
  ]);
  const canvas = createCanvas(1200, 630);
  const context = canvas.getContext('2d');

  drawBackground(context);
  drawCard(context);
  drawHeader(context, negotiation.code);
  drawAmount(context, formattedAmount);
  drawParticipants(context, buyerAvatar, sellerAvatar, buyer, seller);

  return canvas.toBuffer('image/png');
}

function drawBackground(context) {
  const background = context.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, '#0B1221');
  background.addColorStop(1, '#10192D');
  context.fillStyle = background;
  context.fillRect(0, 0, 1200, 630);

  context.save();
  context.beginPath();
  context.rect(0, 0, 1200, 630);
  context.clip();
  context.strokeStyle = 'rgba(140, 168, 216, 0.045)';
  context.lineWidth = 1;
  for (let offset = -630; offset < 1500; offset += 42) {
    context.beginPath();
    context.moveTo(offset, 630);
    context.lineTo(offset + 630, 0);
    context.stroke();
  }
  context.restore();
}

function drawCard(context) {
  const card = { x: 34, y: 30, width: 1132, height: 570, radius: 28 };
  const fill = context.createLinearGradient(card.x, card.y, card.x, card.y + card.height);
  fill.addColorStop(0, 'rgba(16, 25, 45, 0.97)');
  fill.addColorStop(1, 'rgba(11, 18, 33, 0.97)');
  context.fillStyle = fill;
  roundedRect(context, card.x, card.y, card.width, card.height, card.radius);
  context.fill();

  context.strokeStyle = 'rgba(140, 168, 216, 0.22)';
  context.lineWidth = 1.5;
  roundedRect(context, card.x, card.y, card.width, card.height, card.radius);
  context.stroke();
}

function drawHeader(context, code) {
  drawBrandIcon(context, 98, 91);

  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#F4F7FC';
  context.font = '700 31px sans-serif';
  context.fillText('Middleman finalizado', 151, 91);
  context.fillStyle = '#96A8C4';
  context.font = '500 17px sans-serif';
  context.fillText('Trustly MM', 153, 119);

  context.font = '700 17px sans-serif';
  const badgeWidth = Math.max(168, context.measureText(code).width + 38);
  const badgeX = 1128 - badgeWidth;
  context.fillStyle = 'rgba(140, 168, 216, 0.10)';
  roundedRect(context, badgeX, 70, badgeWidth, 44, 22);
  context.fill();
  context.strokeStyle = 'rgba(140, 168, 216, 0.30)';
  context.lineWidth = 1;
  roundedRect(context, badgeX, 70, badgeWidth, 44, 22);
  context.stroke();
  context.fillStyle = '#DCE6F5';
  context.textAlign = 'center';
  context.fillText(code, badgeX + badgeWidth / 2, 98);

  context.strokeStyle = 'rgba(170, 190, 220, 0.16)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(76, 151);
  context.lineTo(1124, 151);
  context.stroke();
}

function drawBrandIcon(context, x, y) {
  context.save();
  context.strokeStyle = '#8CA8D8';
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(x, y, 27, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = '#8CA8D8';
  context.beginPath();
  context.arc(x - 8, y - 6, 4, 0, Math.PI * 2);
  context.arc(x + 8, y - 6, 4, 0, Math.PI * 2);
  context.fill();

  context.lineWidth = 3;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x - 14, y + 8);
  context.lineTo(x - 4, y + 2);
  context.lineTo(x + 2, y + 7);
  context.lineTo(x + 9, y + 1);
  context.lineTo(x + 15, y + 6);
  context.stroke();
  context.restore();
}

function drawAmount(context, formattedAmount) {
  context.textAlign = 'center';
  context.fillStyle = '#AAB9D0';
  context.font = '500 18px sans-serif';
  context.fillText('Valor negociado', 600, 211);
  context.fillStyle = '#F8FAFC';
  context.font = '700 58px sans-serif';
  context.fillText(formattedAmount, 600, 285);
}

function drawParticipants(context, buyerAvatar, sellerAvatar, buyer, seller) {
  const box = { x: 82, y: 340, width: 1036, height: 222, radius: 24 };
  context.fillStyle = 'rgba(7, 13, 25, 0.36)';
  roundedRect(context, box.x, box.y, box.width, box.height, box.radius);
  context.fill();
  context.strokeStyle = 'rgba(140, 168, 216, 0.18)';
  context.lineWidth = 1;
  roundedRect(context, box.x, box.y, box.width, box.height, box.radius);
  context.stroke();

  const buyerX = 300;
  const sellerX = 900;
  const avatarY = 408;
  const avatarRadius = 43;
  drawConnection(context, buyerX, sellerX, avatarY, avatarRadius);
  drawCircularAvatar(context, buyerAvatar, buyerX, avatarY, avatarRadius);
  drawCircularAvatar(context, sellerAvatar, sellerX, avatarY, avatarRadius);
  drawArrow(context, 600, avatarY);

  context.textAlign = 'center';
  context.fillStyle = '#8CA8D8';
  context.font = '600 15px sans-serif';
  context.fillText('Comprador', buyerX, 482);
  context.fillText('Vendedor', sellerX, 482);
  context.fillStyle = '#F0F4FA';
  context.font = '600 19px sans-serif';
  context.fillText(fitText(context, buyer.globalName || buyer.username, 330), buyerX, 516);
  context.fillText(fitText(context, seller.globalName || seller.username, 330), sellerX, 516);
}

function drawConnection(context, buyerX, sellerX, y, avatarRadius) {
  context.strokeStyle = 'rgba(140, 168, 216, 0.34)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(buyerX + avatarRadius + 14, y);
  context.lineTo(568, y);
  context.moveTo(632, y);
  context.lineTo(sellerX - avatarRadius - 14, y);
  context.stroke();
}

function drawArrow(context, x, y) {
  context.fillStyle = '#18243A';
  context.beginPath();
  context.arc(x, y, 23, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = 'rgba(140, 168, 216, 0.45)';
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = '#DCE6F5';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 24px sans-serif';
  context.fillText('→', x, y - 1);
  context.textBaseline = 'alphabetic';
}

function drawCircularAvatar(context, image, x, y, radius) {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  context.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  context.restore();

  context.strokeStyle = 'rgba(140, 168, 216, 0.75)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x, y, radius + 1, 0, Math.PI * 2);
  context.stroke();
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function fitText(context, value, maxWidth) {
  const original = String(value);
  if (context.measureText(original).width <= maxWidth) return original;

  let low = 0;
  let high = original.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (context.measureText(`${original.slice(0, middle)}…`).width <= maxWidth) low = middle;
    else high = middle - 1;
  }
  return `${original.slice(0, low)}…`;
}

module.exports = { generateFinalCard };
