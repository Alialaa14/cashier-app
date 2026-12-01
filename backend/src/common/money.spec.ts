import {
  calculateChange,
  calculateTotals,
  decimalToEgp,
  lineTotal,
  normalizeEgp,
} from './money.js';

describe('money utilities', () => {
  describe('normalizeEgp', () => {
    it('normalizes integer and 1-decimal strings to 2 decimal places', () => {
      expect(normalizeEgp('50')).toBe('50.00');
      expect(normalizeEgp('12.5')).toBe('12.50');
      expect(normalizeEgp(' 80.00 ')).toBe('80.00');
    });

    it('rejects third decimal places, negatives, and invalid strings', () => {
      expect(() => normalizeEgp('10.005')).toThrow();
      expect(() => normalizeEgp('-5.00')).toThrow();
      expect(() => normalizeEgp('abc')).toThrow();
      expect(() => normalizeEgp('')).toThrow();
    });
  });

  describe('decimalToEgp', () => {
    it('formats Decimal-like values using ROUND_HALF_UP to 2 decimal places', () => {
      expect(decimalToEgp({ toString: () => '10.005' })).toBe('10.01');
      expect(decimalToEgp({ toString: () => '0.3' })).toBe('0.30');
    });
  });

  describe('lineTotal', () => {
    it('rounds line totals half-up to 2 decimal places without float drift', () => {
      expect(lineTotal('0.10', 2)).toBe('0.20');
      expect(lineTotal('10.005', 1)).toBe('10.01');
    });
  });

  describe('calculateTotals', () => {
    it('computes subtotal, discount, and total as EGP strings', () => {
      expect(
        calculateTotals(
          [
            { unitPrice: '50.10', qty: 1 },
            { unitPrice: '25.20', qty: 1 },
          ],
          '5.30',
        ),
      ).toEqual({
        subtotal: '75.30',
        discount: '5.30',
        total: '70.00',
      });
    });

    it('rejects empty cart lines', () => {
      expect(() => calculateTotals([], '0.00')).toThrow('Cart is empty');
    });

    it('rejects discounts exceeding subtotal', () => {
      expect(() =>
        calculateTotals([{ unitPrice: '50.00', qty: 1 }], '50.01'),
      ).toThrow('Discount cannot exceed subtotal');
    });
  });

  describe('calculateChange', () => {
    it('returns 0.00 on exact payment', () => {
      expect(calculateChange('75.00', '75.00')).toBe('0.00');
    });

    it('returns the difference when the customer overpays', () => {
      expect(calculateChange('75.00', '100.00')).toBe('25.00');
    });

    it('throws when the amount received is less than the total', () => {
      expect(() => calculateChange('75.00', '50.00')).toThrow();
    });
  });
});
