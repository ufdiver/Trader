import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getSettings } from '@/lib/storage';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const settings = getSettings();
    const apiKey = settings.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });
    }

    // Convert file to base64
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString('base64');
    const mediaType = file.type as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64 },
            },
            {
              type: 'text',
              text: `Analyze this portfolio screenshot/statement image and extract all positions.
              Return a JSON object with this exact structure:
              {
                "cashBalance": number,
                "positions": [
                  {
                    "symbol": "TICKER",
                    "type": "stock",
                    "quantity": number,
                    "avgCost": number
                  },
                  {
                    "symbol": "OPTION_SYMBOL",
                    "underlying": "TICKER",
                    "type": "option",
                    "optionType": "call" or "put",
                    "strikePrice": number,
                    "expirationDate": "YYYY-MM-DD",
                    "quantity": number,
                    "avgCost": number
                  }
                ]
              }

              Notes:
              - For stocks, quantity is number of shares
              - For options, quantity is number of contracts (each = 100 shares)
              - avgCost is cost per share/contract
              - If you can't determine a value, use 0
              - Only return the JSON, no other text
              - If this doesn't appear to be a portfolio statement, return {"error": "Not a portfolio image"}`
            }
          ]
        }
      ]
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      return NextResponse.json({ error: 'Unexpected response from AI' }, { status: 500 });
    }

    // Extract JSON from response
    const text = content.text.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Could not parse portfolio data' }, { status: 422 });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (parsed.error) {
      return NextResponse.json({ error: parsed.error }, { status: 422 });
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Failed to process image' }, { status: 500 });
  }
}
