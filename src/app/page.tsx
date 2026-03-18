'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Portfolio, Quote, NewsArticle, UserSettings } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatCurrency, formatPercent } from '@/lib/utils';
import {
  TrendingUp, TrendingDown, Briefcase, MessageSquare,
  RefreshCw, ExternalLink, AlertCircle, ArrowRight
} from 'lucide-react';

export default function DashboardPage() {
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [watchlistQuotes, setWatchlistQuotes] = useState<Quote[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [portfolioRes, settingsRes] = await Promise.all([
        fetch('/api/portfolio'),
        fetch('/api/settings'),
      ]);

      if (!portfolioRes.ok || !settingsRes.ok) throw new Error('Failed to fetch data');

      const portfolioData: Portfolio = await portfolioRes.json();
      const settingsData: UserSettings = await settingsRes.json();

      setPortfolio(portfolioData);
      setSettings(settingsData);

      // Fetch watchlist quotes
      if (settingsData.watchlist?.length) {
        const quotesRes = await fetch(`/api/quotes?symbols=${settingsData.watchlist.join(',')}`);
        if (quotesRes.ok) {
          const quotesData = await quotesRes.json();
          setWatchlistQuotes(Array.isArray(quotesData) ? quotesData : []);
        }
      }

      // Fetch news
      const newsRes = await fetch('/api/news');
      if (newsRes.ok) {
        const newsData = await newsRes.json();
        setNews(Array.isArray(newsData) ? newsData.slice(0, 6) : []);
      }
    } catch {
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 60000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const hasApiKey = settings?.tradierApiKey;
  const totalPositions = portfolio?.positions.length || 0;
  const stockPositions = portfolio?.positions.filter(p => p.type === 'stock').length || 0;
  const optionPositions = portfolio?.positions.filter(p => p.type === 'option').length || 0;

  if (loading) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => fetchData(true)} disabled={refreshing}>
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* API Key Warning */}
      {!hasApiKey && (
        <div className="flex items-center gap-3 p-4 bg-yellow-900/20 border border-yellow-700/40 rounded-xl text-yellow-400 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>Configure your Tradier and Anthropic API keys in{' '}
            <Link href="/settings" className="underline">Settings</Link> to enable live data and AI chat.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-900/20 border border-red-700/40 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title="Portfolio Value"
          value={portfolio?.totalValue != null ? formatCurrency(portfolio.totalValue) : '—'}
          change={portfolio?.totalGainLoss != null ? formatCurrency(Math.abs(portfolio.totalGainLoss)) : undefined}
          changePct={portfolio?.totalGainLossPct}
          isPositive={(portfolio?.totalGainLoss ?? 0) >= 0}
        />
        <MetricCard
          title="Cash Balance"
          value={portfolio?.cashBalance != null ? formatCurrency(portfolio.cashBalance) : '—'}
        />
        <MetricCard title="Stock Positions" value={stockPositions.toString()} subtitle={`of ${totalPositions} total`} />
        <MetricCard title="Option Positions" value={optionPositions.toString()} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Portfolio + Watchlist */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Portfolio Positions</CardTitle>
                <Link href="/portfolio">
                  <Button variant="ghost" size="sm">View All <ArrowRight className="w-3 h-3" /></Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {totalPositions === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No positions yet</p>
                  <Link href="/portfolio">
                    <Button variant="primary" size="sm" className="mt-3">Add Positions</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-1">
                  {portfolio?.positions.slice(0, 7).map(pos => (
                    <PositionRow key={pos.id} position={pos} />
                  ))}
                  {totalPositions > 7 && (
                    <p className="text-xs text-gray-500 text-center pt-2">
                      +{totalPositions - 7} more — <Link href="/portfolio" className="underline">view all</Link>
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {watchlistQuotes.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Watchlist</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {watchlistQuotes.map(q => <WatchlistItem key={q.symbol} quote={q} />)}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Chat CTA */}
          <Card className="bg-gradient-to-br from-blue-900/30 to-purple-900/20 border-blue-700/30">
            <CardContent>
              <div className="flex flex-col items-center text-center gap-3 py-2">
                <div className="w-12 h-12 rounded-xl bg-blue-600/20 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">AI Strategy Session</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Chat with your AI advisor using live market data, news, and your portfolio
                  </p>
                </div>
                <Link href="/chat" className="w-full">
                  <Button variant="primary" className="w-full">Start Strategy Chat</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* News */}
          <Card>
            <CardHeader><CardTitle>Market News</CardTitle></CardHeader>
            <CardContent>
              {news.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  {hasApiKey ? 'No news available' : 'Configure API key to see news'}
                </p>
              ) : (
                <div className="space-y-3">
                  {news.map(article => <NewsItem key={article.id} article={article} />)}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, change, changePct, isPositive, subtitle }: {
  title: string; value: string; change?: string; changePct?: number; isPositive?: boolean; subtitle?: string;
}) {
  return (
    <Card>
      <p className="text-xs text-gray-500 uppercase tracking-wide">{title}</p>
      <p className="text-xl font-bold text-white mt-1">{value}</p>
      {change && changePct !== undefined && (
        <p className={`text-xs mt-0.5 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
          {isPositive ? '+' : '-'}{change} ({isPositive ? '+' : ''}{changePct?.toFixed(2)}%)
        </p>
      )}
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </Card>
  );
}

function PositionRow({ position }: { position: Portfolio['positions'][0] }) {
  const gainLossPct = position.gainLossPct ?? 0;
  const isPositive = gainLossPct >= 0;
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-800/50 last:border-0">
      <div className="flex items-center gap-2">
        <span className="font-mono font-semibold text-sm text-white w-20 truncate">{position.symbol}</span>
        <Badge variant={position.type === 'stock' ? 'blue' : 'purple'} className="hidden sm:inline-flex">
          {position.type === 'stock' ? 'Stock' : (position as { optionType?: string }).optionType === 'call' ? 'Call' : 'Put'}
        </Badge>
        <span className="text-xs text-gray-500">
          {position.quantity}{position.type === 'stock' ? 'sh' : 'ct'}
        </span>
      </div>
      <div className="text-right">
        {position.currentPrice != null ? (
          <>
            <p className="text-sm font-medium text-white">{formatCurrency(position.currentPrice)}</p>
            <p className={`text-xs ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
              {formatPercent(gainLossPct)}
            </p>
          </>
        ) : (
          <p className="text-xs text-gray-500">{formatCurrency(position.avgCost)} cost</p>
        )}
      </div>
    </div>
  );
}

function WatchlistItem({ quote }: { quote: Quote }) {
  const isPositive = quote.changePct >= 0;
  return (
    <div className="flex items-center justify-between p-2.5 bg-gray-800/50 rounded-lg">
      <div>
        <p className="font-mono text-sm font-bold text-white">{quote.symbol}</p>
        <p className="text-xs text-gray-400">{formatCurrency(quote.last)}</p>
      </div>
      <div className={`flex items-center gap-1 text-xs font-medium ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
        {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {formatPercent(quote.changePct)}
      </div>
    </div>
  );
}

function NewsItem({ article }: { article: NewsArticle }) {
  return (
    <a href={article.url} target="_blank" rel="noopener noreferrer" className="block group">
      <div className="flex gap-2">
        <ExternalLink className="w-3 h-3 mt-0.5 shrink-0 text-gray-600 group-hover:text-blue-400 transition-colors" />
        <div>
          <p className="text-xs text-gray-300 group-hover:text-white transition-colors leading-snug line-clamp-2">
            {article.headline}
          </p>
          <p className="text-xs text-gray-600 mt-0.5">{article.source}</p>
        </div>
      </div>
    </a>
  );
}
