// Fee constants (Malaysian brokerage: Moomoo/Futu style)
const PLATFORM_FEE_RATE = 0.0099;
const PLATFORM_FEE_MAX = 0.99;
const STAMP_DUTY_PER_RM1000 = 1.0;
const STAMP_DUTY_MAX_RM = 1000.0;

export interface Fees {
  platform_fee: number;
  stamp_duty: number;
  total_fees: number;
}

export interface Holding {
  symbol: string;
  shares: number;
  price: number;
  average_price?: number;
}

export interface Allocation {
  symbol: string;
  shares: number;
  price: number;
  value: number;
  percentage: number;
}

export interface TargetAllocation {
  symbol: string;
  target: number;
}

// ─── Fee Calculator ───────────────────────────────────────────────────────────

export function calcPlatformFee(amount: number): number {
  if (amount <= 0) return 0;
  return Math.min(amount * PLATFORM_FEE_RATE, PLATFORM_FEE_MAX);
}

export function calcStampDuty(amount: number, fxRate = 4.5): number {
  if (amount <= 0) return 0;
  const amountRm = amount * fxRate;
  const dutyRm = Math.min(Math.ceil(amountRm / 1000) * STAMP_DUTY_PER_RM1000, STAMP_DUTY_MAX_RM);
  return dutyRm / fxRate;
}

export function calcFees(amount: number, fxRate?: number): Fees {
  const platform_fee = parseFloat(calcPlatformFee(amount).toFixed(2));
  const stamp_duty = parseFloat(calcStampDuty(amount, fxRate).toFixed(2));
  return { platform_fee, stamp_duty, total_fees: parseFloat((platform_fee + stamp_duty).toFixed(2)) };
}

// ─── Portfolio Calculator ─────────────────────────────────────────────────────

export function calcAllocation(holdings: Holding[]) {
  const totalValue = holdings.reduce((s, h) => s + h.shares * h.price, 0);
  const allocations: Allocation[] = holdings.map((h) => {
    const value = h.shares * h.price;
    return {
      symbol: h.symbol,
      shares: h.shares,
      price: h.price,
      value: parseFloat(value.toFixed(2)),
      percentage: parseFloat((totalValue > 0 ? (value / totalValue) * 100 : 0).toFixed(2)),
    };
  });
  return { total_value: parseFloat(totalValue.toFixed(2)), allocations };
}

// ─── Rebalancing Calculator ───────────────────────────────────────────────────

export function calcRebalancing(
  currentAllocations: Allocation[],
  targetAllocation: TargetAllocation[],
  prices: Record<string, number>,
  fxRate?: number
) {
  const totalValue = currentAllocations.reduce((s, a) => s + a.value, 0);
  const currentMap = Object.fromEntries(currentAllocations.map((a) => [a.symbol, a.value]));

  return targetAllocation.map((t) => {
    const targetValue = (totalValue * t.target) / 100;
    const currentValue = currentMap[t.symbol] ?? 0;
    const difference = targetValue - currentValue;
    const price = prices[t.symbol] ?? 0;
    const sharesToAdjust = price > 0 ? difference / price : 0;
    const fees = difference > 0 ? calcFees(difference, fxRate) : null;

    return {
      symbol: t.symbol,
      current_value: parseFloat(currentValue.toFixed(2)),
      target_value: parseFloat(targetValue.toFixed(2)),
      difference: parseFloat(difference.toFixed(2)),
      shares_to_adjust: parseFloat(sharesToAdjust.toFixed(4)),
      action: difference > 0 ? 'BUY' : difference < 0 ? 'SELL' : 'HOLD',
      fees,
    };
  });
}

// ─── Add Funds — Rebalanced ───────────────────────────────────────────────────

export function calcRebalancedAddition(
  currentAllocations: Allocation[],
  newAmount: number,
  targetAllocation: TargetAllocation[],
  prices: Record<string, number>,
  fxRate?: number
) {
  const currentTotal = currentAllocations.reduce((s, a) => s + a.value, 0);
  const newTotal = currentTotal + newAmount;
  const currentMap = Object.fromEntries(currentAllocations.map((a) => [a.symbol, a]));

  const adjustments = targetAllocation.map((t) => {
    const current = currentMap[t.symbol];
    const currentValue = current?.value ?? 0;
    const targetValue = (newTotal * t.target) / 100;
    return { symbol: t.symbol, currentValue, targetValue, difference: targetValue - currentValue, targetPercent: t.target };
  });

  const totalPositive = adjustments.reduce((s, a) => s + (a.difference > 0 ? a.difference : 0), 0);
  const allocMap: Record<string, number> = {};

  if (totalPositive <= newAmount) {
    adjustments.forEach((a) => { allocMap[a.symbol] = Math.max(a.difference, 0); });
    const allocated = Object.values(allocMap).reduce((s, v) => s + v, 0);
    const excess = newAmount - allocated;
    if (excess > 0) {
      adjustments.forEach((a) => { allocMap[a.symbol] = (allocMap[a.symbol] ?? 0) + (excess * a.targetPercent) / 100; });
    }
  } else {
    adjustments.forEach((a) => {
      allocMap[a.symbol] = a.difference > 0 && totalPositive > 0 ? (newAmount * a.difference) / totalPositive : 0;
    });
  }

  let totalFees = 0;
  const purchases = adjustments.map((a) => {
    const price = prices[a.symbol] ?? 0;
    const gross = allocMap[a.symbol] ?? 0;
    const shares = price > 0 && gross > 0 ? parseFloat((gross / price).toFixed(4)) : 0;
    const actualGross = parseFloat((shares * price).toFixed(2));
    const fees = calcFees(actualGross, fxRate);
    totalFees += fees.total_fees;
    return { symbol: a.symbol, shares, gross_amount: actualGross, net_amount: parseFloat((actualGross - fees.total_fees).toFixed(2)), fees, price };
  });

  const newAllocations = adjustments.map((a, i) => {
    const p = purchases[i];
    const newValue = a.currentValue + p.gross_amount;
    const netNewTotal = currentTotal + newAmount - totalFees;
    return {
      symbol: a.symbol,
      current_value: parseFloat(a.currentValue.toFixed(2)),
      new_value: parseFloat(newValue.toFixed(2)),
      new_percentage: parseFloat((netNewTotal > 0 ? (newValue / netNewTotal) * 100 : 0).toFixed(2)),
      target_percentage: a.targetPercent,
    };
  });

  return {
    total_amount: parseFloat(newAmount.toFixed(2)),
    total_fees: parseFloat(totalFees.toFixed(2)),
    net_amount: parseFloat((newAmount - totalFees).toFixed(2)),
    current_total: parseFloat(currentTotal.toFixed(2)),
    new_total: parseFloat((currentTotal + newAmount - totalFees).toFixed(2)),
    purchases,
    new_allocations: newAllocations,
  };
}

// ─── Add Funds — Direct ───────────────────────────────────────────────────────

export function calcDirectAddition(
  currentAllocations: Allocation[],
  newAmount: number,
  prices: Record<string, number>,
  fxRate?: number
) {
  const currentTotal = currentAllocations.reduce((s, a) => s + a.value, 0);
  let totalFees = 0;

  const purchases = currentAllocations.map((a) => {
    const proportion = currentTotal > 0 ? a.value / currentTotal : 0;
    const gross = newAmount * proportion;
    const price = prices[a.symbol] ?? 0;
    const shares = price > 0 && gross > 0 ? parseFloat((gross / price).toFixed(4)) : 0;
    const actualGross = parseFloat((shares * price).toFixed(2));
    const fees = calcFees(actualGross, fxRate);
    totalFees += fees.total_fees;
    return { symbol: a.symbol, shares, gross_amount: actualGross, net_amount: parseFloat((actualGross - fees.total_fees).toFixed(2)), fees, price };
  });

  const netNewTotal = currentTotal + newAmount - totalFees;
  const newAllocations = currentAllocations.map((a, i) => {
    const p = purchases[i];
    const newValue = a.value + p.gross_amount;
    return {
      symbol: a.symbol,
      current_value: parseFloat(a.value.toFixed(2)),
      new_value: parseFloat(newValue.toFixed(2)),
      new_percentage: parseFloat((netNewTotal > 0 ? (newValue / netNewTotal) * 100 : 0).toFixed(2)),
    };
  });

  return {
    total_amount: parseFloat(newAmount.toFixed(2)),
    total_fees: parseFloat(totalFees.toFixed(2)),
    net_amount: parseFloat((newAmount - totalFees).toFixed(2)),
    current_total: parseFloat(currentTotal.toFixed(2)),
    new_total: parseFloat(netNewTotal.toFixed(2)),
    purchases,
    new_allocations: newAllocations,
  };
}
