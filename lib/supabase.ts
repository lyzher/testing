import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, key);

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HoldingRow {
  id: number;
  symbol: string;
  shares: number;
  average_price: number;
  updated_at: string;
}

export interface InvestmentRow {
  id: number;
  symbol: string;
  investment_amount: number;
  price_per_share: number;
  shares: number;
  created_at: string;
}
