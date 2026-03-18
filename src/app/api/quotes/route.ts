import { NextRequest, NextResponse } from 'next/server';
import { getSettings } from '@/lib/storage';
import { getTradierClient } from '@/lib/tradier';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbols = searchParams.get('symbols')?.split(',').filter(Boolean) || [];

    if (!symbols.length) {
      return NextResponse.json({ error: 'symbols parameter required' }, { status: 400 });
    }

    const settings = getSettings();
    if (!settings.tradierApiKey) {
      return NextResponse.json({ error: 'Tradier API key not configured' }, { status: 400 });
    }

    const client = getTradierClient(settings.tradierApiKey, settings.tradierBaseUrl);
    const quotes = await client.getQuotes(symbols);
    return NextResponse.json(quotes);
  } catch (error) {
    console.error('Quotes error:', error);
    return NextResponse.json({ error: 'Failed to fetch quotes' }, { status: 500 });
  }
}
