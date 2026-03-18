import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getSettings, getPortfolio, getTodaysSession, saveChatSession } from '@/lib/storage';
import { getTradierClient } from '@/lib/tradier';
import { ChatMessage, ChatSession } from '@/types';
import { generateId } from '@/lib/utils';

async function buildMarketContext(settings: ReturnType<typeof getSettings>): Promise<string> {
  if (!settings.tradierApiKey) return '';

  try {
    const client = getTradierClient(settings.tradierApiKey, settings.tradierBaseUrl);
    const portfolio = getPortfolio();

    // Get portfolio symbols
    const symbols = [
      ...portfolio.positions.map(p => p.type === 'stock' ? p.symbol : (p as { underlying: string }).underlying),
      ...settings.watchlist,
    ].filter((v, i, a) => a.indexOf(v) === i).slice(0, 15);

    const [quotes, news, clock] = await Promise.all([
      symbols.length > 0 ? client.getQuotes(symbols) : Promise.resolve([]),
      client.getNews(symbols.slice(0, 5)),
      client.getMarketClock(),
    ]);

    const quoteLines = quotes.map(q =>
      `${q.symbol}: $${q.last.toFixed(2)} (${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(2)}%)`
    ).join('\n');

    const newsLines = news.slice(0, 8).map(n =>
      `- [${n.source}] ${n.headline}`
    ).join('\n');

    const date = new Date().toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    return `
=== MARKET CONTEXT FOR ${date} ===
Market Status: ${clock.state} - ${clock.description}

CURRENT PRICES:
${quoteLines || 'No price data available'}

RECENT NEWS & HEADLINES:
${newsLines || 'No news available'}

PORTFOLIO SUMMARY:
Cash Balance: $${portfolio.cashBalance.toFixed(2)}
Positions: ${portfolio.positions.length} position(s)
${portfolio.positions.map(p => {
  if (p.type === 'stock') {
    return `  ${p.symbol}: ${p.quantity} shares @ $${p.avgCost.toFixed(2)} avg cost`;
  } else {
    return `  ${p.symbol} (${p.optionType?.toUpperCase()} $${p.strikePrice} exp ${p.expirationDate}): ${p.quantity} contracts @ $${p.avgCost.toFixed(2)}`;
  }
}).join('\n')}
`.trim();
  } catch (error) {
    console.error('Error building market context:', error);
    return '';
  }
}

function buildSystemPrompt(settings: ReturnType<typeof getSettings>, marketContext: string): string {
  const goals = settings.goals;
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return `You are an expert trading advisor and portfolio strategist. Today is ${today}.

TRADER PROFILE & GOALS:
- Risk Tolerance: ${goals.riskTolerance}
- Trading Style: ${goals.tradingStyle.replace('_', ' ')}
- Target Annual Return: ${goals.targetAnnualReturn}%
- Max Drawdown Tolerance: ${goals.maxDrawdown}%
- Preferred Strategies: ${goals.preferredStrategies.join(', ')}
- Focus Sectors: ${goals.focusSectors.length > 0 ? goals.focusSectors.join(', ') : 'diversified'}
${goals.notes ? `- Additional Notes: ${goals.notes}` : ''}

${marketContext ? marketContext : ''}

INSTRUCTIONS:
- Provide specific, actionable trading advice based on current market conditions
- Always consider the trader's risk tolerance and goals before recommending strategies
- When discussing options, always mention the risk/reward profile
- Reference current prices and news when relevant
- Be direct and concise - traders need clear actionable information
- If the market is closed, still provide strategy planning for the next session
- Always include risk management considerations
- Never provide financial advice as a licensed advisor - remind users to do their own research
- Format responses clearly with bullet points and sections when appropriate`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, sessionId, refreshContext } = body;

    const settings = getSettings();
    const apiKey = settings.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });
    }

    // Load or create session
    let session: ChatSession = getTodaysSession() || {
      id: sessionId || generateId(),
      date: new Date().toISOString().split('T')[0],
      messages: [],
    };

    // Build market context (refresh if requested or no context yet)
    if (!session.marketContext || refreshContext) {
      session.marketContext = await buildMarketContext(settings);
    }

    const systemPrompt = buildSystemPrompt(settings, session.marketContext);

    // Add user message
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };
    session.messages.push(userMessage);

    // Build conversation history for Claude (last 20 messages)
    const client = new Anthropic({ apiKey });
    const history = session.messages
      .slice(-20)
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      system: systemPrompt,
      messages: history,
    });

    const assistantContent = response.content[0];
    if (assistantContent.type !== 'text') {
      return NextResponse.json({ error: 'Unexpected AI response' }, { status: 500 });
    }

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: 'assistant',
      content: assistantContent.text,
      timestamp: new Date().toISOString(),
    };
    session.messages.push(assistantMessage);

    // Save session
    saveChatSession(session);

    return NextResponse.json({
      message: assistantMessage,
      sessionId: session.id,
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Failed to process chat message' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session = getTodaysSession();
    return NextResponse.json(session || null);
  } catch (error) {
    console.error('Chat GET error:', error);
    return NextResponse.json({ error: 'Failed to load chat session' }, { status: 500 });
  }
}
