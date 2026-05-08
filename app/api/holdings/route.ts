import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET() {
  const { data, error } = await supabase
    .from('holdings')
    .select('*')
    .order('symbol');
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, holdings: data });
}

export async function POST(req: NextRequest) {
  const { holdings } = await req.json();
  if (!Array.isArray(holdings)) {
    return NextResponse.json({ success: false, error: 'holdings array required' }, { status: 400 });
  }

  for (const h of holdings) {
    const { error } = await supabase
      .from('holdings')
      .upsert({ symbol: h.symbol, shares: h.shares, average_price: h.average_price ?? 0, updated_at: new Date().toISOString() }, { onConflict: 'symbol' });
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
