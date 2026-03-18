// Portfolio types
export interface StockPosition {
  id: string;
  symbol: string;
  quantity: number;
  avgCost: number;
  currentPrice?: number;
  marketValue?: number;
  gainLoss?: number;
  gainLossPct?: number;
  type: 'stock';
}

export interface OptionPosition {
  id: string;
  symbol: string;
  underlying: string;
  optionType: 'call' | 'put';
  strikePrice: number;
  expirationDate: string;
  quantity: number;
  avgCost: number;
  currentPrice?: number;
  marketValue?: number;
  gainLoss?: number;
  gainLossPct?: number;
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  impliedVolatility?: number;
  type: 'option';
}

export type Position = StockPosition | OptionPosition;

export interface Portfolio {
  positions: Position[];
  lastUpdated: string;
  totalValue?: number;
  totalGainLoss?: number;
  totalGainLossPct?: number;
  cashBalance: number;
}

// Settings / Goals
export interface TradingGoals {
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
  targetAnnualReturn: number;
  maxDrawdown: number;
  preferredStrategies: string[];
  tradingStyle: 'day_trading' | 'swing_trading' | 'long_term';
  focusSectors: string[];
  notes: string;
}

export interface UserSettings {
  tradierApiKey: string;
  tradierBaseUrl: string;
  anthropicApiKey: string;
  goals: TradingGoals;
  watchlist: string[];
  lastUpdated: string;
}

// Market data
export interface Quote {
  symbol: string;
  description?: string;
  last: number;
  change: number;
  changePct: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  avgVolume?: number;
  week52High?: number;
  week52Low?: number;
  timestamp?: number;
}

export interface OptionContract {
  symbol: string;
  description: string;
  strike: number;
  expiration: string;
  optionType: 'call' | 'put';
  last: number;
  bid: number;
  ask: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho?: number;
  inTheMoney: boolean;
}

export interface OptionChain {
  underlying: string;
  expirations: string[];
  calls: OptionContract[];
  puts: OptionContract[];
}

// News
export interface NewsArticle {
  id: string;
  headline: string;
  summary: string;
  url: string;
  datetime: string;
  source: string;
  symbols?: string[];
}

// Chat
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  date: string;
  messages: ChatMessage[];
  marketContext?: string;
}

// API responses
export interface ApiResponse<T> {
  data?: T;
  error?: string;
}
