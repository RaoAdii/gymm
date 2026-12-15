import { parseJwtExpirationSeconds } from './jwt-expiration';

describe('parseJwtExpirationSeconds', () => {
  it('converts supported units to seconds', () => {
    expect(parseJwtExpirationSeconds('15m')).toBe(900);
    expect(parseJwtExpirationSeconds('7d')).toBe(604800);
  });

  it('rejects malformed or non-positive values', () => {
    expect(() => parseJwtExpirationSeconds('15 minutes')).toThrow();
    expect(() => parseJwtExpirationSeconds('0s')).toThrow();
  });
});
