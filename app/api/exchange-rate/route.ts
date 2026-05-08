import { NextResponse } from 'next/server';
import { getUsdMyrRate } from '@/lib/yahoo-finance';

export async function GET() {
  const { rate, source } = await getUsdMyrRate();
  return NextResponse.json({ success: source === 'live', rate, is_fallback: source === 'fallback' });
}
