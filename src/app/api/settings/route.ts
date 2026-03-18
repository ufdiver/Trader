import { NextRequest, NextResponse } from 'next/server';
import { getSettings, saveSettings } from '@/lib/storage';

export async function GET() {
  try {
    const settings = getSettings();
    // Mask API keys in response
    return NextResponse.json({
      ...settings,
      tradierApiKey: settings.tradierApiKey ? '***' + settings.tradierApiKey.slice(-4) : '',
      anthropicApiKey: settings.anthropicApiKey ? '***' + settings.anthropicApiKey.slice(-4) : '',
    });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    // Don't overwrite keys if they come in masked
    const current = getSettings();
    const update = { ...body };
    if (update.tradierApiKey?.startsWith('***')) delete update.tradierApiKey;
    if (update.anthropicApiKey?.startsWith('***')) delete update.anthropicApiKey;

    // Preserve actual keys if not being updated
    if (!update.tradierApiKey) update.tradierApiKey = current.tradierApiKey;
    if (!update.anthropicApiKey) update.anthropicApiKey = current.anthropicApiKey;

    const updated = saveSettings(update);
    return NextResponse.json({
      ...updated,
      tradierApiKey: updated.tradierApiKey ? '***' + updated.tradierApiKey.slice(-4) : '',
      anthropicApiKey: updated.anthropicApiKey ? '***' + updated.anthropicApiKey.slice(-4) : '',
    });
  } catch (error) {
    console.error('Settings POST error:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
