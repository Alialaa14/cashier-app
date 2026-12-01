import DecimalDefault from 'decimal.js';

// In ESM + nodenext, decimal.js exports a default that is both a callable
// and a constructor with static members. TypeScript may see only the callable
// signature. Casting once here keeps the rest of the codebase clean.
const Decimal = DecimalDefault as unknown as typeof DecimalDefault.default & {
  set: (typeof DecimalDefault.default)['set'];
  ROUND_HALF_UP: (typeof DecimalDefault.default)['ROUND_HALF_UP'];
};

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

/**
 * Normalize an EGP money string to exactly 2 decimal places.
 * Rejects anything that isn't a valid decimal with up to 2 fractional digits.
 */
export function normalizeEgp(input: string): string {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error(
      'Enter an amount in Egyptian pounds with up to 2 decimals',
    );
  }
  return new Decimal(trimmed).toFixed(2);
}

/** Format a Prisma Decimal (or string/number) into an EGP string with 2 decimals. */
export function decimalToEgp(
  value: string | number | { toString(): string },
): string {
  return new Decimal(value.toString())
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);
}

/** Compute line total: unitPrice × qty, rounded to 2dp HALF_UP */
export function lineTotal(unitPrice: string, qty: number): string {
  return new Decimal(unitPrice)
    .times(qty)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);
}

/**
 * Compute subtotal, capped discount, and total from cart lines.
 * All inputs/outputs are EGP strings with 2 decimals.
 */
export function calculateTotals(
  lines: { unitPrice: string; qty: number }[],
  discount: string,
): { subtotal: string; discount: string; total: string } {
  if (lines.length === 0) throw new Error('Cart is empty');

  const subtotal = lines.reduce(
    (sum, line) => sum.plus(lineTotal(line.unitPrice, line.qty)),
    new Decimal(0),
  );

  const discountAmount = new Decimal(normalizeEgp(discount));
  if (discountAmount.greaterThan(subtotal)) {
    throw new Error('Discount cannot exceed subtotal');
  }

  return {
    subtotal: subtotal.toFixed(2),
    discount: discountAmount.toFixed(2),
    total: subtotal.minus(discountAmount).toFixed(2),
  };
}

/**
 * Compute change: received − total. Throws if underpaid.
 * Both inputs must be valid EGP strings.
 */
export function calculateChange(total: string, received: string): string {
  const totalAmount = new Decimal(normalizeEgp(total));
  const receivedAmount = new Decimal(normalizeEgp(received));
  if (receivedAmount.lessThan(totalAmount)) {
    throw new Error('Amount received is less than the total');
  }
  return receivedAmount.minus(totalAmount).toFixed(2);
}

export type MoneyLike = string | number | { toString(): string };

function sumMoney(amounts: MoneyLike[]) {
  let sum = new Decimal(0);
  for (const amount of amounts) {
    sum = sum.plus(amount.toString());
  }
  return sum;
}

/**
 * Sum EGP amounts and compute net = totalSales - totalExpenses using decimal.js
 * (ROUND_HALF_UP, 2 decimal places). Net may be negative.
 */
export function calculateIncomeSummary(
  salesAmounts: MoneyLike[],
  expenseAmounts: MoneyLike[],
): { totalSales: string; totalExpenses: string; net: string } {
  const totalSales = sumMoney(salesAmounts);
  const totalExpenses = sumMoney(expenseAmounts);

  return {
    totalSales: totalSales.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    totalExpenses: totalExpenses
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toFixed(2),
    net: totalSales
      .minus(totalExpenses)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toFixed(2),
  };
}
