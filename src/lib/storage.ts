import fs from 'fs';
import path from 'path';
import { Portfolio, UserSettings, ChatSession, TradingGoals } from '@/types';

const DATA_DIR = path.join(process.cwd(), 'data');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson<T>(filename: string, defaultValue: T): T {
  ensureDataDir();
  const filepath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filepath)) return defaultValue;
  try {
    const content = fs.readFileSync(filepath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return defaultValue;
  }
}

function writeJson<T>(filename: string, data: T): void {
  ensureDataDir();
  const filepath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
}

// Portfolio
export function getPortfolio(): Portfolio {
  return readJson<Portfolio>('portfolio.json', {
    positions: [],
    lastUpdated: new Date().toISOString(),
    cashBalance: 0,
  });
}

export function savePortfolio(portfolio: Portfolio): void {
  portfolio.lastUpdated = new Date().toISOString();
  writeJson('portfolio.json', portfolio);
}

// Settings
const DEFAULT_GOALS: TradingGoals = {
  riskTolerance: 'moderate',
  targetAnnualReturn: 15,
  maxDrawdown: 10,
  preferredStrategies: ['covered calls', 'cash secured puts'],
  tradingStyle: 'swing_trading',
  focusSectors: [],
  notes: '',
};

export function getSettings(): UserSettings {
  return readJson<UserSettings>('settings.json', {
    tradierApiKey: process.env.TRADIER_API_KEY || '',
    tradierBaseUrl: process.env.TRADIER_BASE_URL || 'https://sandbox.tradier.com/v1',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
    goals: DEFAULT_GOALS,
    watchlist: ['SPY', 'QQQ', 'AAPL', 'MSFT'],
    lastUpdated: new Date().toISOString(),
  });
}

export function saveSettings(settings: Partial<UserSettings>): UserSettings {
  const current = getSettings();
  const updated: UserSettings = {
    ...current,
    ...settings,
    goals: { ...current.goals, ...(settings.goals || {}) },
    lastUpdated: new Date().toISOString(),
  };
  writeJson('settings.json', updated);
  return updated;
}

// Chat sessions
export function getChatSessions(): ChatSession[] {
  return readJson<ChatSession[]>('chat_sessions.json', []);
}

export function saveChatSession(session: ChatSession): void {
  const sessions = getChatSessions();
  const existingIndex = sessions.findIndex(s => s.id === session.id);
  if (existingIndex >= 0) {
    sessions[existingIndex] = session;
  } else {
    sessions.unshift(session);
  }
  // Keep last 30 sessions
  writeJson('chat_sessions.json', sessions.slice(0, 30));
}

export function getTodaysSession(): ChatSession | null {
  const sessions = getChatSessions();
  const today = new Date().toISOString().split('T')[0];
  return sessions.find(s => s.date === today) || null;
}
