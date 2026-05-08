import { NextRequest, NextResponse } from 'next/server';
import { calcAllocation, calcRebalancing } from '@/lib/calculators';

export async function POST(req: NextRequest) {
  const { current_allocations, target_allocation, prices, exchange_rate } = await req.json();
  if (!current_allocations || !target_allocation || !prices) {
    return NextResponse.json({ success: false, error: 'missing params' }, { status: 400 });
  }
  const { total_value } = calcAllocation(current_allocations.map((a: { symbol: string; shares: number; price: number }) => a));
  const adjustments = calcRebalancing(current_allocations, target_allocation, prices, exchange_rate);
  return NextResponse.json({ success: true, adjustments, total_value });
}
