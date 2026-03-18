import { NextRequest, NextResponse } from 'next/server';
import { getSettings } from '@/lib/storage';
import { getTradierClient } from '@/lib/tradier';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbols = searchParams.get('symbols')?.split(',').filter(Boolean);

    const settings = getSettings();
    if (!settings.tradierApiKey) {
      return NextResponse.json({ error: 'Tradier API key not configured' }, { status: 400 });
    }

    const client = getTradierClient(settings.tradierApiKey, settings.tradierBaseUrl);
    const news = await client.getNews(symbols);
    return NextResponse.json(news);
  } catch (error) {
    console.error('News error:', error);
    return NextResponse.json({ error: 'Failed to fetch news' }, { status: 500 });
  }
}
