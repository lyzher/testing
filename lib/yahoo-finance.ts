// eslint-disable-next-line @typescript-eslint/no-require-imports
const yahooFinance = require('yahoo-finance2').default;

interface YFQuote {
  regularMarketPrice?: number;
  marketState?: string;
}

export async function getPrices(symbols: string[]): Promise<Record<string, number>> {
  const results: Record<string, number> = {};
  await Promise.allSettled(
    symbols.map(async (sym) => {
      const q: YFQuote = await yahooFinance.quote(sym);
      if (q?.regularMarketPrice) results[sym] = q.regularMarketPrice;
    })
  );
  return results;
}

export async function getUsdMyrRate(): Promise<{ rate: number; source: 'live' | 'fallback' }> {
  try {
    const q: YFQuote = await yahooFinance.quote('USDMYR=X');
    if (q?.regularMarketPrice) return { rate: q.regularMarketPrice, source: 'live' };
  } catch {}
  return { rate: 4.45, source: 'fallback' };
}

export async function getMarketStatus(): Promise<{
  status: 'open' | 'closed' | 'pre' | 'post';
  countdown: { label: string; seconds: number } | null;
}> {
  try {
    const q: YFQuote = await yahooFinance.quote('SPY');
    const state = q?.marketState ?? 'CLOSED';
    const map: Record<string, 'open' | 'closed' | 'pre' | 'post'> = {
      REGULAR: 'open', PRE: 'pre', POST: 'post', POSTPOST: 'post', PREPRE: 'pre', CLOSED: 'closed',
    };
    return { status: map[state] ?? 'closed', countdown: null };
  } catch {
    return { status: 'closed', countdown: null };
  }
}
