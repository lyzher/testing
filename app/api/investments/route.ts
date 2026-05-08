import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET() {
  const { data, error } = await supabase
    .from('investment_records')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, records: data });
}

export async function POST(req: NextRequest) {
  const { symbol, investment_amount, price_per_share } = await req.json();
  if (!symbol || !investment_amount || !price_per_share) {
    return NextResponse.json({ success: false, error: 'symbol, investment_amount, price_per_share required' }, { status: 400 });
  }
  const shares = investment_amount / price_per_share;
  const { error } = await supabase.from('investment_records').insert({
    symbol: symbol.toUpperCase(),
    investment_amount,
    price_per_share,
    shares,
    created_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
