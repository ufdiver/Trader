'use client';

import { useState, useEffect, useCallback } from 'react';
import { Portfolio, StockPosition, OptionPosition } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PhotoUpload } from '@/components/portfolio/PhotoUpload';
import { formatCurrency, formatPercent, generateId } from '@/lib/utils';
import {
  Plus, Trash2, RefreshCw, Upload, X, TrendingUp, TrendingDown,
  Edit2, Check, DollarSign
} from 'lucide-react';

type AddPositionForm = {
  type: 'stock' | 'option';
  symbol: string;
  quantity: string;
  avgCost: string;
  // option fields
  optionType: 'call' | 'put';
  strikePrice: string;
  expirationDate: string;
};

const defaultForm: AddPositionForm = {
  type: 'stock',
  symbol: '',
  quantity: '',
  avgCost: '',
  optionType: 'call',
  strikePrice: '',
  expirationDate: '',
};

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState<AddPositionForm>(defaultForm);
  const [formError, setFormError] = useState('');
  const [editingCash, setEditingCash] = useState(false);
  const [cashInput, setCashInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'stocks' | 'options'>('all');

  const fetchPortfolio = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch('/api/portfolio');
      if (res.ok) {
        const data = await res.json();
        setPortfolio(data);
        setCashInput(data.cashBalance?.toString() || '0');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchPortfolio(); }, [fetchPortfolio]);

  const addPosition = async () => {
    setFormError('');
    const qty = parseFloat(form.quantity);
    const cost = parseFloat(form.avgCost);

    if (!form.symbol.trim()) return setFormError('Symbol is required');
    if (isNaN(qty) || qty <= 0) return setFormError('Invalid quantity');
    if (isNaN(cost) || cost < 0) return setFormError('Invalid cost');

    setSaving(true);
    try {
      let position: Partial<StockPosition | OptionPosition>;
      if (form.type === 'stock') {
        position = {
          id: generateId(),
          type: 'stock',
          symbol: form.symbol.toUpperCase().trim(),
          quantity: qty,
          avgCost: cost,
        };
      } else {
        const strike = parseFloat(form.strikePrice);
        if (isNaN(strike) || strike <= 0) return setFormError('Invalid strike price');
        if (!form.expirationDate) return setFormError('Expiration date is required');
        position = {
          id: generateId(),
          type: 'option',
          symbol: form.symbol.toUpperCase().trim(),
          underlying: form.symbol.split(' ')[0].toUpperCase(),
          quantity: qty,
          avgCost: cost,
          optionType: form.optionType,
          strikePrice: strike,
          expirationDate: form.expirationDate,
        };
      }

      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', position }),
      });
      if (res.ok) {
        const data = await res.json();
        setPortfolio(data);
        setForm(defaultForm);
        setShowAddForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const removePosition = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', id }),
      });
      if (res.ok) setPortfolio(await res.json());
    } finally {
      setSaving(false);
    }
  };

  const saveCash = async () => {
    const val = parseFloat(cashInput);
    if (isNaN(val)) return;
    setSaving(true);
    try {
      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setCash', cashBalance: val }),
      });
      if (res.ok) setPortfolio(await res.json());
      setEditingCash(false);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoImport = async (data: {
    cashBalance: number;
    positions: Array<{
      symbol: string; type: 'stock' | 'option'; quantity: number; avgCost: number;
      underlying?: string; optionType?: 'call' | 'put'; strikePrice?: number; expirationDate?: string;
    }>;
  }) => {
    setSaving(true);
    try {
      const positions = data.positions.map(p => ({ ...p, id: generateId() }));
      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'replace',
          portfolio: { positions, cashBalance: data.cashBalance },
        }),
      });
      if (res.ok) {
        setPortfolio(await res.json());
        setShowUpload(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredPositions = portfolio?.positions.filter(p => {
    if (activeTab === 'stocks') return p.type === 'stock';
    if (activeTab === 'options') return p.type === 'option';
    return true;
  }) || [];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Portfolio</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            {portfolio?.positions.length || 0} positions · Last updated{' '}
            {portfolio?.lastUpdated ? new Date(portfolio.lastUpdated).toLocaleTimeString() : 'never'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => fetchPortfolio(true)} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={() => { setShowUpload(!showUpload); setShowAddForm(false); }}>
            <Upload className="w-4 h-4" />
            Import Photo
          </Button>
          <Button variant="primary" size="sm" onClick={() => { setShowAddForm(!showAddForm); setShowUpload(false); }}>
            <Plus className="w-4 h-4" />
            Add Position
          </Button>
        </div>
      </div>

      {/* Photo Upload Panel */}
      {showUpload && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Import from Screenshot</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowUpload(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-400 mb-4">
              Upload a screenshot of your brokerage portfolio and AI will extract all positions automatically.
            </p>
            <PhotoUpload onImport={handlePhotoImport} />
          </CardContent>
        </Card>
      )}

      {/* Add Position Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Add Position</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { setShowAddForm(false); setForm(defaultForm); setFormError(''); }}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Type toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => setForm(f => ({ ...f, type: 'stock' }))}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    form.type === 'stock' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Stock
                </button>
                <button
                  onClick={() => setForm(f => ({ ...f, type: 'option' }))}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    form.type === 'option' ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Option
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Input
                  label="Symbol"
                  placeholder={form.type === 'stock' ? 'AAPL' : 'AAPL 2024-01-19 C 180'}
                  value={form.symbol}
                  onChange={e => setForm(f => ({ ...f, symbol: e.target.value }))}
                  className="uppercase"
                />
                <Input
                  label={form.type === 'stock' ? 'Shares' : 'Contracts'}
                  type="number"
                  placeholder="100"
                  value={form.quantity}
                  onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                />
                <Input
                  label="Avg Cost"
                  type="number"
                  placeholder="0.00"
                  value={form.avgCost}
                  onChange={e => setForm(f => ({ ...f, avgCost: e.target.value }))}
                />

                {form.type === 'option' && (
                  <>
                    <Select
                      label="Option Type"
                      value={form.optionType}
                      onChange={e => setForm(f => ({ ...f, optionType: e.target.value as 'call' | 'put' }))}
                      options={[{ value: 'call', label: 'Call' }, { value: 'put', label: 'Put' }]}
                    />
                    <Input
                      label="Strike Price"
                      type="number"
                      placeholder="150.00"
                      value={form.strikePrice}
                      onChange={e => setForm(f => ({ ...f, strikePrice: e.target.value }))}
                    />
                    <Input
                      label="Expiration Date"
                      type="date"
                      value={form.expirationDate}
                      onChange={e => setForm(f => ({ ...f, expirationDate: e.target.value }))}
                    />
                  </>
                )}
              </div>

              {formError && <p className="text-sm text-red-400">{formError}</p>}

              <div className="flex gap-2">
                <Button variant="primary" onClick={addPosition} disabled={saving}>
                  {saving ? 'Adding...' : 'Add Position'}
                </Button>
                <Button variant="ghost" onClick={() => { setShowAddForm(false); setForm(defaultForm); setFormError(''); }}>
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Portfolio Summary */}
      {portfolio && (portfolio.totalValue != null || portfolio.cashBalance != null) && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {portfolio.totalValue != null && (
            <Card>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Total Value</p>
              <p className="text-xl font-bold text-white mt-1">{formatCurrency(portfolio.totalValue)}</p>
            </Card>
          )}
          {portfolio.totalGainLoss != null && (
            <Card>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Total P&L</p>
              <p className={`text-xl font-bold mt-1 ${portfolio.totalGainLoss >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatCurrency(portfolio.totalGainLoss)}
              </p>
              {portfolio.totalGainLossPct != null && (
                <p className={`text-xs mt-0.5 ${portfolio.totalGainLoss >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatPercent(portfolio.totalGainLossPct)}
                </p>
              )}
            </Card>
          )}
          <Card>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Cash Balance</p>
            {editingCash ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="number"
                  value={cashInput}
                  onChange={e => setCashInput(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white"
                  autoFocus
                />
                <button onClick={saveCash} className="text-green-400 hover:text-green-300">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setEditingCash(false)} className="text-gray-400 hover:text-gray-200">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-1">
                <p className="text-xl font-bold text-white">{formatCurrency(portfolio.cashBalance)}</p>
                <button onClick={() => setEditingCash(true)} className="text-gray-500 hover:text-gray-300">
                  <Edit2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </Card>
          <Card>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Positions</p>
            <p className="text-xl font-bold text-white mt-1">{portfolio.positions.length}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {portfolio.positions.filter(p => p.type === 'stock').length} stocks,{' '}
              {portfolio.positions.filter(p => p.type === 'option').length} options
            </p>
          </Card>
        </div>
      )}

      {/* Positions Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle>Positions</CardTitle>
            <div className="flex gap-1">
              {(['all', 'stocks', 'options'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                    activeTab === tab
                      ? 'bg-blue-600/20 text-blue-400'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredPositions.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <DollarSign className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No positions</p>
              <p className="text-xs mt-1">Add positions manually or import from a screenshot</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800 text-xs text-gray-500 uppercase tracking-wide">
                    <th className="px-4 py-3 text-left">Symbol</th>
                    <th className="px-4 py-3 text-left">Type</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Avg Cost</th>
                    <th className="px-4 py-3 text-right">Current</th>
                    <th className="px-4 py-3 text-right">Market Val</th>
                    <th className="px-4 py-3 text-right">P&L</th>
                    <th className="px-4 py-3 text-right">P&L %</th>
                    <th className="px-4 py-3 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPositions.map(pos => {
                    const isPositive = (pos.gainLossPct ?? 0) >= 0;
                    const isOption = pos.type === 'option';
                    return (
                      <tr key={pos.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                        <td className="px-4 py-3">
                          <div>
                            <span className="font-mono font-semibold text-white">{pos.symbol}</span>
                            {isOption && (
                              <p className="text-xs text-gray-500 mt-0.5">
                                {(pos as OptionPosition).underlying} · {(pos as OptionPosition).expirationDate} ·{' '}
                                ${(pos as OptionPosition).strikePrice}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={isOption ? ((pos as OptionPosition).optionType === 'call' ? 'blue' : 'purple') : 'default'}>
                            {isOption ? (pos as OptionPosition).optionType : 'Stock'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-300">
                          {pos.quantity}
                          <span className="text-xs text-gray-500 ml-1">{isOption ? 'ct' : 'sh'}</span>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-300">{formatCurrency(pos.avgCost)}</td>
                        <td className="px-4 py-3 text-right">
                          {pos.currentPrice != null ? (
                            <span className="text-white">{formatCurrency(pos.currentPrice)}</span>
                          ) : (
                            <span className="text-gray-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {pos.marketValue != null ? (
                            <span className="text-white">{formatCurrency(pos.marketValue)}</span>
                          ) : (
                            <span className="text-gray-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {pos.gainLoss != null ? (
                            <span className={isPositive ? 'text-green-400' : 'text-red-400'}>
                              {isPositive ? '+' : ''}{formatCurrency(pos.gainLoss)}
                            </span>
                          ) : (
                            <span className="text-gray-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {pos.gainLossPct != null ? (
                            <span className={`flex items-center justify-end gap-1 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                              {formatPercent(pos.gainLossPct)}
                            </span>
                          ) : (
                            <span className="text-gray-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => removePosition(pos.id)}>
                            <Trash2 className="w-3 h-3 text-gray-500 hover:text-red-400" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
