'use client';

import { useState, useRef, DragEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Upload, X, ImageIcon, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface ParsedPortfolio {
  cashBalance: number;
  positions: Array<{
    symbol: string;
    type: 'stock' | 'option';
    quantity: number;
    avgCost: number;
    underlying?: string;
    optionType?: 'call' | 'put';
    strikePrice?: number;
    expirationDate?: string;
  }>;
}

interface PhotoUploadProps {
  onImport: (data: ParsedPortfolio) => void;
}

export function PhotoUpload({ onImport }: PhotoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [parsed, setParsed] = useState<ParsedPortfolio | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (!f.type.startsWith('image/')) {
      setErrorMsg('Please upload an image file (PNG, JPG, etc.)');
      setStatus('error');
      return;
    }
    setFile(f);
    setStatus('idle');
    setParsed(null);
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = e => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMsg(data.error || 'Failed to parse image');
        setStatus('error');
        return;
      }

      setParsed(data);
      setStatus('success');
    } catch {
      setErrorMsg('Network error. Please try again.');
      setStatus('error');
    }
  };

  const handleImport = () => {
    if (parsed) onImport(parsed);
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setStatus('idle');
    setParsed(null);
    setErrorMsg('');
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      {!preview ? (
        <div
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-900/10'
              : 'border-gray-700 hover:border-gray-600 hover:bg-gray-800/30'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
          <Upload className="w-10 h-10 text-gray-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-300">Drop portfolio screenshot here</p>
          <p className="text-xs text-gray-500 mt-1">or click to browse — PNG, JPG supported</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Preview */}
          <div className="relative rounded-xl overflow-hidden border border-gray-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Portfolio preview" className="w-full max-h-64 object-contain bg-gray-900" />
            <button
              onClick={reset}
              className="absolute top-2 right-2 p-1 rounded-full bg-gray-900/80 text-gray-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Status */}
          {status === 'error' && (
            <div className="flex items-center gap-2 p-3 bg-red-900/20 border border-red-700/40 rounded-lg text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {status === 'success' && parsed && (
            <div className="p-3 bg-green-900/20 border border-green-700/40 rounded-lg">
              <div className="flex items-center gap-2 text-green-400 text-sm font-medium mb-2">
                <CheckCircle className="w-4 h-4" />
                Parsed successfully!
              </div>
              <div className="text-xs text-gray-400 space-y-1">
                <p>Cash: ${parsed.cashBalance.toFixed(2)}</p>
                <p>{parsed.positions.length} position(s) found:</p>
                <ul className="ml-3 space-y-0.5">
                  {parsed.positions.map((p, i) => (
                    <li key={i} className="font-mono">
                      {p.symbol} — {p.quantity} {p.type === 'stock' ? 'shares' : 'contracts'} @ ${p.avgCost}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            {status !== 'success' ? (
              <Button
                variant="primary"
                className="flex-1"
                onClick={handleUpload}
                disabled={status === 'uploading'}
              >
                {status === 'uploading' ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Parsing...</>
                ) : (
                  <><ImageIcon className="w-4 h-4" /> Parse with AI</>
                )}
              </Button>
            ) : (
              <Button variant="success" className="flex-1" onClick={handleImport}>
                <CheckCircle className="w-4 h-4" />
                Import {parsed?.positions.length} Position(s)
              </Button>
            )}
            <Button variant="secondary" onClick={reset}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
