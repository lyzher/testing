import { NextRequest, NextResponse } from 'next/server';
import { calcAllocation } from '@/lib/calculators';

export async function POST(req: NextRequest) {
  const { holdings } = await req.json();
  if (!Array.isArray(holdings) || !holdings.length) {
    return NextResponse.json({ success: false, error: 'holdings required' }, { status: 400 });
  }
  const data = calcAllocation(holdings);
  return NextResponse.json({ success: true, data });
}
