import { NextRequest, NextResponse } from 'next/server';
import { getSettings } from '@/lib/storage';
import { getTradierClient } from '@/lib/tradier';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get('symbol');
    const expiration = searchParams.get('expiration');
    const action = searchParams.get('action') || 'chain';

    if (!symbol) {
      return NextResponse.json({ error: 'symbol parameter required' }, { status: 400 });
    }

    const settings = getSettings();
    if (!settings.tradierApiKey) {
      return NextResponse.json({ error: 'Tradier API key not configured' }, { status: 400 });
    }

    const client = getTradierClient(settings.tradierApiKey, settings.tradierBaseUrl);

    if (action === 'expirations') {
      const expirations = await client.getOptionExpirations(symbol);
      return NextResponse.json(expirations);
    }

    if (!expiration) {
      return NextResponse.json({ error: 'expiration parameter required for chain' }, { status: 400 });
    }

    const chain = await client.getOptionChain(symbol, expiration);
    return NextResponse.json(chain);
  } catch (error) {
    console.error('Options error:', error);
    return NextResponse.json({ error: 'Failed to fetch options' }, { status: 500 });
  }
}
