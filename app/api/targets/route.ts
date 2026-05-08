import { NextResponse } from 'next/server';

const TARGETS = [
  { symbol: 'VOO',  target: 45 },
  { symbol: 'VGT',  target: 10 },
  { symbol: 'VXUS', target: 5  },
  { symbol: 'BND',  target: 30 },
  { symbol: 'GLD',  target: 10 },
];

export async function GET() {
  return NextResponse.json({ success: true, targets: TARGETS });
}
