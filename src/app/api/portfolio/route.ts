import { NextRequest, NextResponse } from 'next/server';
import { getPortfolio, savePortfolio, getSettings } from '@/lib/storage';
import { getTradierClient } from '@/lib/tradier';
import { Portfolio, Position } from '@/types';
import { generateId } from '@/lib/utils';

export async function GET() {
  try {
    const portfolio = getPortfolio();
    const settings = getSettings();

    // Refresh live prices if API key is set
    if (settings.tradierApiKey && portfolio.positions.length > 0) {
      const client = getTradierClient(settings.tradierApiKey, settings.tradierBaseUrl);
      const stockSymbols = portfolio.positions
        .filter(p => p.type === 'stock')
        .map(p => p.symbol);

      const optionSymbols = portfolio.positions
        .filter(p => p.type === 'option')
        .map(p => p.symbol);

      const allSymbols = [...stockSymbols, ...optionSymbols];
      if (allSymbols.length > 0) {
        const quotes = await client.getQuotes(allSymbols);
        const quoteMap = new Map(quotes.map(q => [q.symbol, q]));

        portfolio.positions = portfolio.positions.map(pos => {
          const quote = quoteMap.get(pos.symbol);
          if (quote) {
            const currentPrice = quote.last;
            const marketValue = currentPrice * pos.quantity;
            const gainLoss = (currentPrice - pos.avgCost) * pos.quantity;
            const gainLossPct = ((currentPrice - pos.avgCost) / pos.avgCost) * 100;
            return { ...pos, currentPrice, marketValue, gainLoss, gainLossPct };
          }
          return pos;
        });

        // Calculate portfolio totals
        portfolio.totalValue = portfolio.positions.reduce((sum, p) => sum + (p.marketValue || 0), 0) + portfolio.cashBalance;
        portfolio.totalGainLoss = portfolio.positions.reduce((sum, p) => sum + (p.gainLoss || 0), 0);
        const totalCost = portfolio.positions.reduce((sum, p) => sum + p.avgCost * p.quantity, 0);
        portfolio.totalGainLossPct = totalCost > 0 ? (portfolio.totalGainLoss / totalCost) * 100 : 0;

        savePortfolio(portfolio);
      }
    }

    return NextResponse.json(portfolio);
  } catch (error) {
    console.error('Portfolio GET error:', error);
    return NextResponse.json({ error: 'Failed to load portfolio' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const portfolio = getPortfolio();

    if (body.action === 'add') {
      const position: Position = {
        ...body.position,
        id: generateId(),
      };
      portfolio.positions.push(position);
    } else if (body.action === 'update') {
      const idx = portfolio.positions.findIndex(p => p.id === body.position.id);
      if (idx >= 0) portfolio.positions[idx] = body.position;
    } else if (body.action === 'remove') {
      portfolio.positions = portfolio.positions.filter(p => p.id !== body.id);
    } else if (body.action === 'replace') {
      const incoming = (body.portfolio as Portfolio);
      portfolio.positions = incoming.positions.map(p => ({ ...p, id: p.id || generateId() }));
      portfolio.cashBalance = incoming.cashBalance ?? portfolio.cashBalance;
    } else if (body.action === 'setCash') {
      portfolio.cashBalance = body.cashBalance;
    }

    savePortfolio(portfolio);
    return NextResponse.json(portfolio);
  } catch (error) {
    console.error('Portfolio POST error:', error);
    return NextResponse.json({ error: 'Failed to update portfolio' }, { status: 500 });
  }
}
