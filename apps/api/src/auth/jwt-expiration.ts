export function parseJwtExpirationSeconds(value: string): number {
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h|d|w|y)$/i.exec(value.trim());
  if (!match) {
    throw new Error('JWT expiration must be a positive number followed by ms, s, m, h, d, w, or y');
  }

  const amount = Number(match[1]);
  let multiplier: number;
  switch (match[2].toLowerCase()) {
    case 'ms':
      multiplier = 0.001;
      break;
    case 's':
      multiplier = 1;
      break;
    case 'm':
      multiplier = 60;
      break;
    case 'h':
      multiplier = 3600;
      break;
    case 'd':
      multiplier = 86400;
      break;
    case 'w':
      multiplier = 604800;
      break;
    case 'y':
      multiplier = 31536000;
      break;
    default:
      throw new Error('Unsupported JWT expiration unit');
  }

  const seconds = amount * multiplier;
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error('JWT expiration must be greater than zero');
  }

  return seconds;
}
