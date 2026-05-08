import { NextRequest, NextResponse } from 'next/server';
import { calcRebalancedAddition, calcDirectAddition } from '@/lib/calculators';

export async function POST(req: NextRequest) {
  const { current_allocations, amount, prices, mode, exchange_rate, target_allocation } = await req.json();
  if (!current_allocations || !amount || !prices) {
    return NextResponse.json({ success: false, error: 'missing params' }, { status: 400 });
  }

  const data = mode === 'direct'
    ? calcDirectAddition(current_allocations, amount, prices, exchange_rate)
    : calcRebalancedAddition(current_allocations, amount, target_allocation ?? [], prices, exchange_rate);

  return NextResponse.json({ success: true, data });
}
