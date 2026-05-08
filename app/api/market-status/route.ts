import { NextResponse } from 'next/server';
import { getMarketStatus } from '@/lib/yahoo-finance';

export async function GET() {
  const data = await getMarketStatus();
  return NextResponse.json({ success: true, status: data.status, countdown: data.countdown });
}
