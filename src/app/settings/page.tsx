'use client';

import { useState, useEffect } from 'react';
import { UserSettings } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { CheckCircle, AlertCircle, Plus, X, Eye, EyeOff } from 'lucide-react';

type SettingsForm = {
  tradierApiKey: string;
  tradierBaseUrl: string;
  anthropicApiKey: string;
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
  targetAnnualReturn: string;
  maxDrawdown: string;
  tradingStyle: 'day_trading' | 'swing_trading' | 'long_term';
  preferredStrategies: string[];
  focusSectors: string[];
  notes: string;
  watchlist: string[];
};

const STRATEGY_OPTIONS = [
  'Covered calls', 'Cash secured puts', 'Bull call spreads', 'Bear put spreads',
  'Iron condors', 'Straddles', 'Strangles', 'Protective puts', 'Collars',
  'LEAPS', 'Diagonal spreads', 'Ratio spreads', 'Buy and hold',
];

const SECTOR_OPTIONS = [
  'Technology', 'Healthcare', 'Financials', 'Energy', 'Consumer Discretionary',
  'Consumer Staples', 'Industrials', 'Materials', 'Real Estate', 'Utilities', 'Communication Services',
];

export default function SettingsPage() {
  const [form, setForm] = useState<SettingsForm>({
    tradierApiKey: '',
    tradierBaseUrl: 'https://sandbox.tradier.com/v1',
    anthropicApiKey: '',
    riskTolerance: 'moderate',
    targetAnnualReturn: '15',
    maxDrawdown: '10',
    tradingStyle: 'swing_trading',
    preferredStrategies: ['covered calls', 'cash secured puts'],
    focusSectors: [],
    notes: '',
    watchlist: ['SPY', 'QQQ', 'AAPL', 'MSFT'],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showTradierKey, setShowTradierKey] = useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [newWatchSymbol, setNewWatchSymbol] = useState('');
  const [newStrategy, setNewStrategy] = useState('');

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data: UserSettings = await res.json();
          setForm({
            tradierApiKey: data.tradierApiKey || '',
            tradierBaseUrl: data.tradierBaseUrl || 'https://sandbox.tradier.com/v1',
            anthropicApiKey: data.anthropicApiKey || '',
            riskTolerance: data.goals?.riskTolerance || 'moderate',
            targetAnnualReturn: data.goals?.targetAnnualReturn?.toString() || '15',
            maxDrawdown: data.goals?.maxDrawdown?.toString() || '10',
            tradingStyle: data.goals?.tradingStyle || 'swing_trading',
            preferredStrategies: data.goals?.preferredStrategies || [],
            focusSectors: data.goals?.focusSectors || [],
            notes: data.goals?.notes || '',
            watchlist: data.watchlist || [],
          });
        }
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const save = async () => {
    setSaving(true);
    setSaveStatus('idle');
    try {
      const body: Partial<UserSettings> = {
        tradierBaseUrl: form.tradierBaseUrl,
        watchlist: form.watchlist,
        goals: {
          riskTolerance: form.riskTolerance,
          targetAnnualReturn: parseFloat(form.targetAnnualReturn) || 15,
          maxDrawdown: parseFloat(form.maxDrawdown) || 10,
          tradingStyle: form.tradingStyle,
          preferredStrategies: form.preferredStrategies,
          focusSectors: form.focusSectors,
          notes: form.notes,
        },
      };

      // Only include keys if they've been changed from masked
      if (!form.tradierApiKey.startsWith('***')) body.tradierApiKey = form.tradierApiKey;
      if (!form.anthropicApiKey.startsWith('***')) body.anthropicApiKey = form.anthropicApiKey;

      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setSaveStatus('success');
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        setSaveStatus('error');
      }
    } catch {
      setSaveStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const addWatchSymbol = () => {
    const sym = newWatchSymbol.trim().toUpperCase();
    if (sym && !form.watchlist.includes(sym)) {
      setForm(f => ({ ...f, watchlist: [...f.watchlist, sym] }));
    }
    setNewWatchSymbol('');
  };

  const removeWatchSymbol = (sym: string) => {
    setForm(f => ({ ...f, watchlist: f.watchlist.filter(s => s !== sym) }));
  };

  const toggleStrategy = (s: string) => {
    const lower = s.toLowerCase();
    setForm(f => ({
      ...f,
      preferredStrategies: f.preferredStrategies.includes(lower)
        ? f.preferredStrategies.filter(x => x !== lower)
        : [...f.preferredStrategies, lower],
    }));
  };

  const toggleSector = (s: string) => {
    setForm(f => ({
      ...f,
      focusSectors: f.focusSectors.includes(s)
        ? f.focusSectors.filter(x => x !== s)
        : [...f.focusSectors, s],
    }));
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner /></div>;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-gray-400 text-sm mt-0.5">Configure API keys, trading goals, and watchlist</p>
        </div>
        <div className="flex items-center gap-3">
          {saveStatus === 'success' && (
            <span className="flex items-center gap-1 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4" />
              Saved!
            </span>
          )}
          {saveStatus === 'error' && (
            <span className="flex items-center gap-1 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4" />
              Error saving
            </span>
          )}
          <Button variant="primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      {/* API Keys */}
      <Card>
        <CardHeader>
          <CardTitle>API Keys</CardTitle>
          <p className="text-xs text-gray-500 mt-1">Keys are stored locally on your server</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="relative">
              <Input
                label="Tradier API Key"
                type={showTradierKey ? 'text' : 'password'}
                value={form.tradierApiKey}
                onChange={e => setForm(f => ({ ...f, tradierApiKey: e.target.value }))}
                placeholder="Enter Tradier API key"
              />
              <button
                type="button"
                onClick={() => setShowTradierKey(!showTradierKey)}
                className="absolute right-3 bottom-2 text-gray-500 hover:text-gray-300"
              >
                {showTradierKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <Select
              label="Tradier Environment"
              value={form.tradierBaseUrl}
              onChange={e => setForm(f => ({ ...f, tradierBaseUrl: e.target.value }))}
              options={[
                { value: 'https://sandbox.tradier.com/v1', label: 'Sandbox (Paper Trading)' },
                { value: 'https://api.tradier.com/v1', label: 'Production (Live Trading)' },
              ]}
            />

            <div className="relative">
              <Input
                label="Anthropic API Key"
                type={showAnthropicKey ? 'text' : 'password'}
                value={form.anthropicApiKey}
                onChange={e => setForm(f => ({ ...f, anthropicApiKey: e.target.value }))}
                placeholder="Enter Anthropic API key"
              />
              <button
                type="button"
                onClick={() => setShowAnthropicKey(!showAnthropicKey)}
                className="absolute right-3 bottom-2 text-gray-500 hover:text-gray-300"
              >
                {showAnthropicKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="p-3 bg-blue-900/20 border border-blue-700/30 rounded-lg text-xs text-blue-300">
              <strong>Get API Keys:</strong>
              <ul className="mt-1 space-y-1 list-disc list-inside text-blue-400/80">
                <li>Tradier: <span className="font-mono">developer.tradier.com</span> (free sandbox available)</li>
                <li>Anthropic: <span className="font-mono">console.anthropic.com</span></li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Trading Goals */}
      <Card>
        <CardHeader>
          <CardTitle>Trading Goals</CardTitle>
          <p className="text-xs text-gray-500 mt-1">These goals persist across all sessions and guide AI advice</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Risk Tolerance"
                value={form.riskTolerance}
                onChange={e => setForm(f => ({ ...f, riskTolerance: e.target.value as 'conservative' | 'moderate' | 'aggressive' }))}
                options={[
                  { value: 'conservative', label: 'Conservative' },
                  { value: 'moderate', label: 'Moderate' },
                  { value: 'aggressive', label: 'Aggressive' },
                ]}
              />
              <Input
                label="Target Annual Return (%)"
                type="number"
                value={form.targetAnnualReturn}
                onChange={e => setForm(f => ({ ...f, targetAnnualReturn: e.target.value }))}
                placeholder="15"
              />
              <Input
                label="Max Drawdown (%)"
                type="number"
                value={form.maxDrawdown}
                onChange={e => setForm(f => ({ ...f, maxDrawdown: e.target.value }))}
                placeholder="10"
              />
            </div>

            <Select
              label="Trading Style"
              value={form.tradingStyle}
              onChange={e => setForm(f => ({ ...f, tradingStyle: e.target.value as 'day_trading' | 'swing_trading' | 'long_term' }))}
              options={[
                { value: 'day_trading', label: 'Day Trading (intraday)' },
                { value: 'swing_trading', label: 'Swing Trading (days to weeks)' },
                { value: 'long_term', label: 'Long-term Investing (months+)' },
              ]}
            />

            {/* Preferred Strategies */}
            <div>
              <label className="text-xs font-medium text-gray-400 uppercase tracking-wide block mb-2">
                Preferred Strategies
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                {STRATEGY_OPTIONS.map(s => {
                  const isSelected = form.preferredStrategies.includes(s.toLowerCase());
                  return (
                    <button
                      key={s}
                      onClick={() => toggleStrategy(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                          : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              {/* Custom strategy */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newStrategy}
                  onChange={e => setNewStrategy(e.target.value)}
                  placeholder="Add custom strategy..."
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newStrategy.trim()) {
                      toggleStrategy(newStrategy.trim());
                      setNewStrategy('');
                    }
                  }}
                />
                <Button variant="secondary" size="sm" onClick={() => {
                  if (newStrategy.trim()) {
                    toggleStrategy(newStrategy.trim());
                    setNewStrategy('');
                  }
                }}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Focus Sectors */}
            <div>
              <label className="text-xs font-medium text-gray-400 uppercase tracking-wide block mb-2">
                Focus Sectors (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {SECTOR_OPTIONS.map(s => {
                  const isSelected = form.focusSectors.includes(s);
                  return (
                    <button
                      key={s}
                      onClick={() => toggleSector(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                        isSelected
                          ? 'bg-green-600/20 border-green-500 text-green-300'
                          : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <Textarea
              label="Additional Notes for AI Advisor"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="e.g. I'm primarily focused on income generation through options premium. I prefer not to hold positions overnight during earnings season..."
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Watchlist */}
      <Card>
        <CardHeader>
          <CardTitle>Watchlist</CardTitle>
          <p className="text-xs text-gray-500 mt-1">Symbols shown on dashboard and included in AI market context</p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-3">
            {form.watchlist.map(sym => (
              <div key={sym} className="flex items-center gap-1 px-2 py-1 bg-gray-800 rounded-lg border border-gray-700">
                <span className="font-mono text-sm text-white">{sym}</span>
                <button onClick={() => removeWatchSymbol(sym)} className="text-gray-500 hover:text-red-400 transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {form.watchlist.length === 0 && (
              <span className="text-sm text-gray-500">No symbols added</span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newWatchSymbol}
              onChange={e => setNewWatchSymbol(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && addWatchSymbol()}
              placeholder="Add symbol (e.g. TSLA)"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono uppercase"
              maxLength={10}
            />
            <Button variant="secondary" size="sm" onClick={addWatchSymbol}>
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Save button at bottom */}
      <div className="flex justify-end pb-4">
        <Button variant="primary" size="lg" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : 'Save All Settings'}
        </Button>
      </div>

      {/* Disclaimer */}
      <div className="p-4 bg-gray-900/50 border border-gray-800 rounded-xl text-xs text-gray-500">
        <strong className="text-gray-400">Disclaimer:</strong> TraderPro is for educational and informational purposes only.
        Nothing in this application constitutes financial, investment, or trading advice.
        Always consult with a licensed financial advisor before making trading decisions.
      </div>
    </div>
  );
}
