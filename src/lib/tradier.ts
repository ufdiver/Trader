import { Quote, OptionChain, OptionContract, NewsArticle } from '@/types';

export class TradierClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl: string = 'https://sandbox.tradier.com/v1') {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  private async request<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    }

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Tradier API error: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    if (!symbols.length) return [];
    const symbolList = symbols.join(',');
    const data = await this.request<{ quotes: { quote: TradierQuote | TradierQuote[] } }>(
      '/markets/quotes',
      { symbols: symbolList, greeks: 'false' }
    );

    const quotes = data?.quotes?.quote;
    if (!quotes) return [];

    const rawQuotes = Array.isArray(quotes) ? quotes : [quotes];
    return rawQuotes.map(this.mapQuote);
  }

  async getOptionExpirations(symbol: string): Promise<string[]> {
    const data = await this.request<{ expirations: { date: string | string[] } }>(
      '/markets/options/expirations',
      { symbol, includeAllRoots: 'true' }
    );

    const dates = data?.expirations?.date;
    if (!dates) return [];
    return Array.isArray(dates) ? dates : [dates];
  }

  async getOptionChain(symbol: string, expiration: string): Promise<OptionChain> {
    const data = await this.request<{ options: { option: TradierOption | TradierOption[] } }>(
      '/markets/options/chains',
      { symbol, expiration, greeks: 'true' }
    );

    const options = data?.options?.option;
    if (!options) return { underlying: symbol, expirations: [expiration], calls: [], puts: [] };

    const rawOptions = Array.isArray(options) ? options : [options];
    const calls: OptionContract[] = [];
    const puts: OptionContract[] = [];

    rawOptions.forEach(opt => {
      const contract = this.mapOption(opt);
      if (opt.option_type === 'call') {
        calls.push(contract);
      } else {
        puts.push(contract);
      }
    });

    return { underlying: symbol, expirations: [expiration], calls, puts };
  }

  async getNews(symbols?: string[]): Promise<NewsArticle[]> {
    try {
      const params: Record<string, string> = {};
      if (symbols && symbols.length > 0) {
        params.symbols = symbols.slice(0, 5).join(',');
      }
      const data = await this.request<{ news: { article: TradierNews | TradierNews[] } }>(
        '/markets/news',
        params
      );

      const articles = data?.news?.article;
      if (!articles) return [];
      const raw = Array.isArray(articles) ? articles : [articles];
      return raw.slice(0, 20).map(this.mapNews);
    } catch {
      return [];
    }
  }

  async getMarketClock(): Promise<{ state: string; description: string; nextChange: string }> {
    try {
      const data = await this.request<{ clock: { state: string; description: string; next_change: string } }>(
        '/markets/clock'
      );
      return {
        state: data?.clock?.state || 'unknown',
        description: data?.clock?.description || '',
        nextChange: data?.clock?.next_change || '',
      };
    } catch {
      return { state: 'unknown', description: '', nextChange: '' };
    }
  }

  private mapQuote(q: TradierQuote): Quote {
    return {
      symbol: q.symbol,
      description: q.description,
      last: q.last ?? q.close ?? 0,
      change: q.change ?? 0,
      changePct: q.change_percentage ?? 0,
      open: q.open ?? 0,
      high: q.high ?? 0,
      low: q.low ?? 0,
      close: q.close ?? 0,
      volume: q.volume ?? 0,
      avgVolume: q.average_volume,
      week52High: q.week_52_high,
      week52Low: q.week_52_low,
      timestamp: q.trade_date,
    };
  }

  private mapOption(o: TradierOption): OptionContract {
    return {
      symbol: o.symbol,
      description: o.description,
      strike: o.strike,
      expiration: o.expiration_date,
      optionType: o.option_type as 'call' | 'put',
      last: o.last ?? 0,
      bid: o.bid ?? 0,
      ask: o.ask ?? 0,
      volume: o.volume ?? 0,
      openInterest: o.open_interest ?? 0,
      impliedVolatility: o.greeks?.mid_iv ?? o.greeks?.smv_vol ?? 0,
      delta: o.greeks?.delta ?? 0,
      gamma: o.greeks?.gamma ?? 0,
      theta: o.greeks?.theta ?? 0,
      vega: o.greeks?.vega ?? 0,
      rho: o.greeks?.rho,
      inTheMoney: o.in_the_money ?? false,
    };
  }

  private mapNews(n: TradierNews): NewsArticle {
    return {
      id: n.id?.toString() || Math.random().toString(36),
      headline: n.headline || '',
      summary: n.summary || '',
      url: n.url || '',
      datetime: n.created_at || new Date().toISOString(),
      source: n.source || 'Unknown',
      symbols: n.symbols?.symbol
        ? Array.isArray(n.symbols.symbol)
          ? n.symbols.symbol
          : [n.symbols.symbol]
        : [],
    };
  }
}

// Tradier raw response types
interface TradierQuote {
  symbol: string;
  description?: string;
  last?: number;
  change?: number;
  change_percentage?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
  average_volume?: number;
  week_52_high?: number;
  week_52_low?: number;
  trade_date?: number;
}

interface TradierOption {
  symbol: string;
  description: string;
  strike: number;
  expiration_date: string;
  option_type: string;
  last?: number;
  bid?: number;
  ask?: number;
  volume?: number;
  open_interest?: number;
  in_the_money?: boolean;
  greeks?: {
    delta?: number;
    gamma?: number;
    theta?: number;
    vega?: number;
    rho?: number;
    mid_iv?: number;
    smv_vol?: number;
  };
}

interface TradierNews {
  id?: number | string;
  headline?: string;
  summary?: string;
  url?: string;
  created_at?: string;
  source?: string;
  symbols?: { symbol: string | string[] };
}

export function getTradierClient(apiKey?: string, baseUrl?: string): TradierClient {
  const key = apiKey || process.env.TRADIER_API_KEY || '';
  const url = baseUrl || process.env.TRADIER_BASE_URL || 'https://sandbox.tradier.com/v1';
  return new TradierClient(key, url);
}
