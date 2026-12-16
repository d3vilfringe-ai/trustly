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

  const background = context.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, '#111827');
  background.addColorStop(1, '#263653');
  context.fillStyle = background;
  context.fillRect(0, 0, 1200, 630);

  context.fillStyle = '#8CA8D8';
  context.beginPath();
  context.roundRect(44, 44, 1112, 542, 32);
  context.fill();
  context.fillStyle = '#172235';
  context.beginPath();
  context.roundRect(50, 50, 1100, 530, 28);
  context.fill();

  context.textAlign = 'center';
  context.fillStyle = '#F8FAFC';
  context.font = '700 44px sans-serif';
  context.fillText('Trustly MM', 600, 122);
  context.font = '600 23px sans-serif';
  context.fillStyle = '#AFC4EA';
  context.fillText('Middleman finalizado', 600, 162);

  context.font = '700 19px sans-serif';
  const badgeWidth = Math.max(150, context.measureText(negotiation.code).width + 46);
  context.fillStyle = '#344762';
  context.beginPath();
  context.roundRect(600 - badgeWidth / 2, 185, badgeWidth, 42, 21);
  context.fill();
  context.fillStyle = '#FFFFFF';
  context.fillText(negotiation.code, 600, 213);

  context.font = '500 20px sans-serif';
  context.fillStyle = '#AAB7CA';
  context.fillText('Valor negociado', 600, 282);
  context.font = '700 38px sans-serif';
  context.fillStyle = '#FFFFFF';
  context.fillText(formattedAmount, 600, 329);

  const avatarY = 438;
  const avatarRadius = 66;
  const buyerX = 330;
  const sellerX = 870;

  drawCircularAvatar(context, buyerAvatar, buyerX, avatarY, avatarRadius);
  drawCircularAvatar(context, sellerAvatar, sellerX, avatarY, avatarRadius);
  context.fillStyle = '#DCE6F5';
  context.font = '700 23px sans-serif';
  context.fillText('→', 600, avatarY + 9);

  context.fillStyle = '#FFFFFF';
  context.font = '600 20px sans-serif';
  context.fillText(fitText(context, buyer.globalName || buyer.username, 270), buyerX, 540);
  context.fillText(fitText(context, seller.globalName || seller.username, 270), sellerX, 540);
  context.font = '500 14px sans-serif';
  context.fillStyle = '#AAB7CA';
  context.fillText('COMPRADOR', buyerX, 558);
  context.fillText('VENDEDOR', sellerX, 558);

  return canvas.toBuffer('image/png');
}

function drawCircularAvatar(context, image, x, y, radius) {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  context.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  context.restore();
  context.strokeStyle = '#8CA8D8';
  context.lineWidth = 5;
  context.beginPath();
  context.arc(x, y, radius + 2, 0, Math.PI * 2);
  context.stroke();
}

function fitText(context, value, maxWidth) {
  let text = String(value);
  while (text.length > 3 && context.measureText(text).width > maxWidth) {
    text = `${text.slice(0, -4)}…`;
  }
  return text;
}

module.exports = { generateFinalCard };
