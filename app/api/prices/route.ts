import { NextRequest, NextResponse } from 'next/server';
import { getPrices } from '@/lib/yahoo-finance';

export async function POST(req: NextRequest) {
  try {
    const { symbols } = await req.json();
    if (!Array.isArray(symbols) || !symbols.length) {
      return NextResponse.json({ success: false, error: 'symbols required' }, { status: 400 });
    }
    const prices = await getPrices(symbols);
    return NextResponse.json({ success: true, prices });
  } catch (e) {
    return NextResponse.json({ success: false, error: String(e) }, { status: 500 });
  }
}
