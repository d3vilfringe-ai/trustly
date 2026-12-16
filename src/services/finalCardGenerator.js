const path = require('node:path');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');

const BRAND_MARK_PATH = path.join(__dirname, '../assets/trustly-mark.png');
const FONT_FAMILY = 'Trustly Sans';

GlobalFonts.registerFromPath(
  path.join(__dirname, '../assets/LiberationSans-Regular.ttf'),
  FONT_FAMILY,
);
GlobalFonts.registerFromPath(
  path.join(__dirname, '../assets/LiberationSans-Bold.ttf'),
  FONT_FAMILY,
);

async function loadAvatar(user) {
  return loadImage(user.displayAvatarURL({ extension: 'png', size: 256 }));
}

async function generateFinalCard({ negotiation, buyer, seller, formattedAmount }) {
  const [buyerAvatar, sellerAvatar, brandMark] = await Promise.all([
    loadAvatar(buyer),
    loadAvatar(seller),
    loadImage(BRAND_MARK_PATH),
  ]);
  const canvas = createCanvas(1040, 650);
  const context = canvas.getContext('2d');

  drawBackground(context);
  drawDiagonalLines(context);
  drawCard(context);
  drawDiagonalLinesInsideCard(context);
  drawCardBorder(context);
  drawHeader(context, negotiation.code, brandMark);
  drawAmount(context, formattedAmount);
  drawParticipants(context, buyerAvatar, sellerAvatar, buyer, seller);

  return canvas.toBuffer('image/png');
}

function drawBackground(context) {
  const background = context.createLinearGradient(0, 0, 1040, 650);
  background.addColorStop(0, '#101B31');
  background.addColorStop(1, '#0B1221');
  context.fillStyle = background;
  context.fillRect(0, 0, 1040, 650);
}

function drawDiagonalLines(context) {
  context.strokeStyle = 'rgba(57, 91, 137, 0.62)';
  context.lineWidth = 1;
  for (const startX of [835, 869, 903]) {
    context.beginPath();
    context.moveTo(startX, 0);
    context.lineTo(startX - 367, 650);
    context.stroke();
  }
}

function drawCard(context) {
  context.fillStyle = '#0B111E';
  roundedRect(context, 24, 24, 992, 603, 26);
  context.fill();
}

function drawDiagonalLinesInsideCard(context) {
  context.save();
  roundedRect(context, 24, 24, 992, 603, 26);
  context.clip();
  drawDiagonalLines(context);
  context.restore();
}

function drawCardBorder(context) {
  context.strokeStyle = '#293B55';
  context.lineWidth = 1.5;
  roundedRect(context, 24, 24, 992, 603, 26);
  context.stroke();
}

function drawHeader(context, code, brandMark) {
  context.drawImage(brandMark, 63, 61, 64, 64);

  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#F3F4F7';
  context.font = `700 40px "${FONT_FAMILY}"`;
  context.fillText('Middleman finalizado', 151, 89);
  context.fillStyle = '#BCC9DC';
  context.font = `500 25px "${FONT_FAMILY}"`;
  context.fillText('Trustly MM', 151, 120);

  context.font = `700 26px "${FONT_FAMILY}"`;
  const badgeWidth = Math.max(216, context.measureText(code).width + 44);
  const badgeX = 976 - badgeWidth;
  context.fillStyle = '#172B45';
  roundedRect(context, badgeX, 69, badgeWidth, 52, 26);
  context.fill();
  context.strokeStyle = '#3E6799';
  context.lineWidth = 1.5;
  roundedRect(context, badgeX, 69, badgeWidth, 52, 26);
  context.stroke();
  context.fillStyle = '#91B9F5';
  context.textAlign = 'center';
  context.fillText(code, badgeX + badgeWidth / 2, 103);

  context.strokeStyle = '#26374F';
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(64, 155);
  context.lineTo(977, 155);
  context.stroke();
}

function drawAmount(context, formattedAmount) {
  context.textAlign = 'center';
  context.fillStyle = '#91B9F5';
  context.font = `500 29px "${FONT_FAMILY}"`;
  context.fillText('Valor negociado', 520, 213);

  const horizontalScale = 0.936;
  let fontSize = 99;
  do {
    context.font = `700 ${fontSize}px sans-serif`;
    if (context.measureText(formattedAmount).width * horizontalScale <= 900 || fontSize <= 48) break;
    fontSize -= 2;
  } while (fontSize > 48);
  context.fillStyle = '#F4F5F7';
  context.save();
  context.translate(520, 0);
  context.scale(horizontalScale, 1);
  context.fillText(formattedAmount, 0, 309);
  context.restore();
}

function drawParticipants(context, buyerAvatar, sellerAvatar, buyer, seller) {
  const box = { x: 64, y: 356, width: 913, height: 246, radius: 18 };
  context.fillStyle = '#0B111E';
  roundedRect(context, box.x, box.y, box.width, box.height, box.radius);
  context.fill();
  context.strokeStyle = '#2B3D57';
  context.lineWidth = 1.5;
  roundedRect(context, box.x, box.y, box.width, box.height, box.radius);
  context.stroke();

  const buyerX = 293;
  const sellerX = 748;
  const avatarY = 441;
  const avatarRadius = 63;
  drawConnection(context, buyerX, sellerX, avatarY, avatarRadius);
  drawCircularAvatar(context, buyerAvatar, buyerX, avatarY, avatarRadius);
  drawCircularAvatar(context, sellerAvatar, sellerX, avatarY, avatarRadius);
  drawArrow(context, 520, avatarY);

  context.textAlign = 'center';
  context.fillStyle = '#91B9F5';
  context.font = `600 26px "${FONT_FAMILY}"`;
  context.fillText('Comprador', buyerX, 534);
  context.fillText('Vendedor', sellerX, 534);
  context.fillStyle = '#F0F1F4';
  context.font = `700 35px "${FONT_FAMILY}"`;
  context.fillText(fitText(context, buyer.globalName || buyer.username, 430), buyerX, 575);
  context.fillText(fitText(context, seller.globalName || seller.username, 430), sellerX, 575);
}

function drawConnection(context, buyerX, sellerX, y, avatarRadius) {
  context.strokeStyle = '#435A79';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(buyerX + avatarRadius, y);
  context.lineTo(495, y);
  context.moveTo(545, y);
  context.lineTo(sellerX - avatarRadius, y);
  context.stroke();
}

function drawArrow(context, x, y) {
  context.fillStyle = '#0D1627';
  context.beginPath();
  context.arc(x, y, 25, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#4B6D99';
  context.lineWidth = 1.5;
  context.stroke();

  context.strokeStyle = '#91B9F5';
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(x - 10, y);
  context.lineTo(x + 10, y);
  context.lineTo(x + 2, y - 8);
  context.moveTo(x + 10, y);
  context.lineTo(x + 2, y + 8);
  context.stroke();
}

function drawCircularAvatar(context, image, x, y, radius) {
  context.fillStyle = '#080D17';
  context.beginPath();
  context.arc(x, y, radius + 4, 0, Math.PI * 2);
  context.fill();

  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  context.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  context.restore();

  context.strokeStyle = '#4B6D99';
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
