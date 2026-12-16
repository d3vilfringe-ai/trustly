function parseCurrencyToCents(input) {
  if (typeof input !== 'string' && typeof input !== 'number') {
    throw new TypeError('Informe um valor monetário válido.');
  }

  let value = String(input).trim();
  if (!value) throw new TypeError('Informe um valor monetário válido.');

  value = value
    .replace(/R\$/gi, '')
    .replace(/\s/g, '')
    .replace(/[^\d.,+-]/g, '');

  if (!/^\+?\d[\d.,]*$/.test(value)) {
    throw new TypeError('O valor informado não é válido.');
  }
  value = value.replace(/^\+/, '');

  let whole;
  let fraction = '';
  const separators = [...value.matchAll(/[.,]/g)];

  if (separators.length === 0) {
    whole = value;
  } else {
    const lastSeparator = separators.at(-1);
    const trailingDigits = value.length - lastSeparator.index - 1;
    const separatorCount = separators.length;

    if (trailingDigits > 0 && trailingDigits <= 2 && separatorCount === 1) {
      whole = value.slice(0, lastSeparator.index);
      fraction = value.slice(lastSeparator.index + 1);
    } else if (trailingDigits > 0 && trailingDigits <= 2 && separatorCount > 1) {
      const integerPart = value.slice(0, lastSeparator.index);
      const groups = integerPart.split(/[.,]/);
      const groupedThousands = groups.length > 1
        && groups[0].length >= 1
        && groups.slice(1).every((group) => group.length === 3);
      if (groupedThousands) {
        whole = integerPart.replace(/[.,]/g, '');
        fraction = value.slice(lastSeparator.index + 1);
      } else {
        throw new TypeError('Use vírgula ou ponto para separar os centavos.');
      }
    } else {
      const groups = value.split(/[.,]/);
      const groupedThousands = groups.length > 1
        && groups[0].length >= 1
        && groups.slice(1).every((group) => group.length === 3);
      if (!groupedThousands) {
        throw new TypeError('O valor informado não é válido.');
      }
      whole = groups.join('');
    }
  }

  if (!whole || !/^\d+$/.test(whole) || (fraction && !/^\d{1,2}$/.test(fraction))) {
    throw new TypeError('O valor informado não é válido.');
  }

  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0') || 0);
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new RangeError('O valor deve ser maior que zero e estar dentro do limite permitido.');
  }
  return cents;
}

function formatBRL(cents) {
  if (!Number.isSafeInteger(cents)) throw new TypeError('Valor em centavos inválido.');
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

module.exports = { parseCurrencyToCents, formatBRL };
