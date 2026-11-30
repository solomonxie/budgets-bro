// The amount field is a small calculator: digits are read right-to-left as
// cents ("4444" is $44.44), and an operator key banks what is typed so far
// as the left side. Only one operation is ever pending — pressing a second
// operator evaluates the first, the way a pocket calculator chains.
export type AmountOperator = '+' | '−' | '×' | '÷';
export type AmountKey = AmountOperator | '=' | 'C' | '⌫' | string;

export interface AmountExpression {
  leftCents: number | null;
  operator: AmountOperator | null;
  digits: string;
}

export const EMPTY_AMOUNT: AmountExpression = {
  leftCents: null,
  operator: null,
  digits: '',
};

const MAX_DIGITS = 9;
const MAX_CENTS = 10 ** MAX_DIGITS - 1;

const OPERATORS: AmountOperator[] = ['+', '−', '×', '÷'];

// How many cents one typed digit-unit is worth: 1 reads "4444" as $44.44,
// 100 reads it as 4,444 whole units (the exchange page, where decimals are
// noise).
export type AmountScale = 1 | 100;

export function isAmountOperator(key: string): key is AmountOperator {
  return (OPERATORS as string[]).includes(key);
}

export function amountFromCents(cents: number): AmountExpression {
  const abs = Math.abs(cents);
  return { ...EMPTY_AMOUNT, digits: abs ? String(abs) : '' };
}

function digitsToCents(digits: string, scale: AmountScale = 1): number {
  return digits ? parseInt(digits, 10) * scale : 0;
}

function centsToDigits(cents: number, scale: AmountScale): string {
  const units = Math.round(cents / scale);
  return units ? String(units) : '';
}

// × and ÷ read the right side as the plain number you typed, not as a sum of
// money: "$55.00 × $3.00" is 55 × 3 = $165.00, and "$10.00 ÷ $4.00" splits
// the bill four ways.
function apply(
  leftCents: number,
  operator: AmountOperator,
  rightCents: number,
): number {
  switch (operator) {
    case '+':
      return leftCents + rightCents;
    case '−':
      return leftCents - rightCents;
    case '×':
      return Math.round((leftCents * rightCents) / 100);
    case '÷':
      // Dividing by nothing leaves the left side alone rather than blowing
      // the field up to Infinity.
      return rightCents === 0
        ? leftCents
        : Math.round((leftCents * 100) / rightCents);
  }
}

// A magnitude, never a sign — which way the money moves is the Spending /
// Income toggle's job, so "$5 − $8" floors at zero instead of going negative.
function clamp(cents: number): number {
  return Math.min(Math.max(0, cents), MAX_CENTS);
}

export function amountCents(
  expr: AmountExpression,
  scale: AmountScale = 1,
): number {
  if (expr.leftCents == null || expr.operator == null)
    return digitsToCents(expr.digits, scale);
  if (!expr.digits) return expr.leftCents;
  return clamp(
    apply(expr.leftCents, expr.operator, digitsToCents(expr.digits, scale)),
  );
}

export function isEmptyAmount(expr: AmountExpression): boolean {
  return expr.leftCents == null && !expr.digits;
}

export function pressAmountKey(
  expr: AmountExpression,
  key: AmountKey,
  scale: AmountScale = 1,
): AmountExpression {
  if (key === 'C') return EMPTY_AMOUNT;

  if (key === '⌫') {
    if (expr.digits) return { ...expr, digits: expr.digits.slice(0, -1) };
    // Undoing the operator hands the banked left side back as editable
    // digits, so a second press keeps deleting where you left off.
    if (expr.operator != null)
      return {
        ...EMPTY_AMOUNT,
        digits: expr.leftCents ? centsToDigits(expr.leftCents, scale) : '',
      };
    return { ...EMPTY_AMOUNT, digits: '' };
  }

  if (key === '=') {
    if (expr.operator == null) return expr;
    return {
      ...EMPTY_AMOUNT,
      digits: centsToDigits(amountCents(expr, scale), scale),
    };
  }

  if (isAmountOperator(key)) {
    if (isEmptyAmount(expr)) return expr;
    // An operator typed straight after another just replaces it.
    if (!expr.digits && expr.leftCents != null)
      return { ...expr, operator: key };
    return { leftCents: amountCents(expr, scale), operator: key, digits: '' };
  }

  if (!/^\d\d?$/.test(key) || expr.digits.length + key.length > MAX_DIGITS)
    return expr;
  return { ...expr, digits: (expr.digits + key).replace(/^0+(?=\d)/, '') };
}

function formatCents(
  cents: number,
  symbol: string,
  scale: AmountScale = 1,
): string {
  const decimals = scale === 1 ? 2 : 0;
  return `${symbol}${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

// What the big number at the top of the page reads — the whole expression
// while one is being built ("$55.00 + $36.00"), empty when nothing is typed
// so the placeholder can show through. `symbol` is the ledger's dollar
// unless the caller is typing in some other money, or in none: the exchange
// page names the currency on the row instead, and passes ''.
export function formatAmountExpression(
  expr: AmountExpression,
  symbol = '$',
  scale: AmountScale = 1,
  withTotal = false,
): string {
  const right = expr.digits
    ? formatCents(digitsToCents(expr.digits, scale), symbol, scale)
    : '';
  if (expr.leftCents == null || expr.operator == null) return right;
  const sum = `${formatCents(expr.leftCents, symbol, scale)} ${expr.operator} ${right}`.trimEnd();
  return withTotal && expr.digits
    ? `${sum} = ${formatCents(amountCents(expr, scale), symbol, scale)}`
    : sum;
}

// The page's two-line amount: the running total big, the sum behind it small
// and symbol-free ("35.05 + 19.03"). `sub` is empty until an operator exists.
export function formatAmountParts(
  expr: AmountExpression,
  symbol = '$',
  scale: AmountScale = 1,
): { total: string; sub: string } {
  if (expr.leftCents == null || expr.operator == null)
    return { total: formatAmountExpression(expr, symbol, scale), sub: '' };
  const right = expr.digits
    ? formatCents(digitsToCents(expr.digits, scale), '', scale)
    : '';
  return {
    total: formatCents(amountCents(expr, scale), symbol, scale),
    sub: `${formatCents(expr.leftCents, '', scale)} ${expr.operator} ${right}`.trimEnd(),
  };
}
