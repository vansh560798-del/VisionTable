import process from 'node:process';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

interface MenuItemInput {
  id: string;
  name: string;
  category: string;
  description?: string;
  price: number;
  dietary: string;
  available: boolean;
  featured?: boolean;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'Dish assistant is unavailable because GEMINI_API_KEY is not configured in Vercel Environment Variables.',
    });
    return;
  }

  let body: Record<string, unknown> | null = null;
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      body = null;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as Record<string, unknown>;
  }

  if (!body) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  const message = sanitizeText(body.message, 500);
  if (!message) {
    res.status(400).json({ error: 'Please enter a message or question about the menu.' });
    return;
  }

  const restaurantName = sanitizeText(body.restaurantName, 120) || 'this restaurant';
  const cuisineType = sanitizeText(body.cuisineType, 80);
  const rawCurrency = sanitizeText(body.currencySymbol, 8);
  const currencySymbol =
    !rawCurrency || rawCurrency === '$' || rawCurrency.toUpperCase() === 'USD' ? '₹' : rawCurrency;

  const rawMenu = Array.isArray(body.menuItems) ? body.menuItems.slice(0, 150) : [];
  const menuItems: MenuItemInput[] = rawMenu
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: sanitizeText(item.id, 128),
      name: sanitizeText(item.name, 120),
      category: sanitizeText(item.category, 80) || 'Menu',
      description: sanitizeText(item.description, 300),
      price: Number.isFinite(Number(item.price)) ? Number(item.price) : 0,
      dietary: sanitizeText(item.dietary, 20) || 'veg',
      available: Boolean(item.available),
      featured: Boolean(item.featured),
    }))
    .filter((item) => item.id && item.name);

  const validIds = new Set(menuItems.map((m) => m.id));

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const history: ChatTurn[] = rawHistory
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .map((h) => ({
      role: h.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      text: sanitizeText(h.text, 500),
    }))
    .filter((h) => h.text.length > 0);

  const menuCatalog =
    menuItems.length === 0
      ? 'No menu items are currently listed.'
      : menuItems
          .map((m) => {
            const tags = [
              m.dietary,
              m.featured ? 'chef signature' : '',
              m.available ? 'available' : 'SOLD OUT',
            ]
              .filter(Boolean)
              .join(', ');
            return `- [id:${m.id}] ${m.name} (${m.category}) — ${currencySymbol}${m.price} [${tags}]${
              m.description ? `: ${m.description}` : ''
            }`;
          })
          .join('\n');

  const systemInstruction = [
    `You are a warm, knowledgeable dining host and menu concierge for ${restaurantName}${
      cuisineType ? ` (${cuisineType})` : ''
    }.`,
    'Your job is to recommend dishes and drinks strictly from the live menu catalog below based on the guest’s cravings, dietary needs, budget, allergies, or group size.',
    'Rules:',
    '1. ONLY recommend items present in the menu catalog. Never invent dishes, prices, or ingredients not listed.',
    '2. Prioritize currently available items. Do not put SOLD OUT items in recommendedDishIds; if a guest asks about one, politely mention it is sold out and suggest an available alternative.',
    '3. Be concise (2–4 short sentences in plain conversational text, no markdown asterisks or code blocks).',
    '4. For allergen questions, note only what is listed and remind guests to confirm severe allergies with their server.',
    '5. Return up to 3 exact item IDs in recommendedDishIds and 2–3 short natural follow-up prompts in followUpPrompts.',
    '',
    'Live menu catalog:',
    menuCatalog,
  ].join('\n');

  const contents = [
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Warm, concise plain-text recommendation response (2-4 sentences).',
            },
            recommendedDishIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Up to 3 exact [id:...] values from the menu catalog that match best.',
            },
            followUpPrompts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 short follow-up questions a diner might tap next.',
            },
          },
          required: ['reply', 'recommendedDishIds', 'followUpPrompts'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    let parsed: {
      reply?: unknown;
      recommendedDishIds?: unknown;
      followUpPrompts?: unknown;
    } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, recommendedDishIds: [], followUpPrompts: [] };
    }

    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'I could not generate a suggestion right now. Please try asking about a category or dietary preference.';

    const recommendedDishIds = Array.isArray(parsed.recommendedDishIds)
      ? parsed.recommendedDishIds
          .filter((id): id is string => typeof id === 'string' && validIds.has(id))
          .slice(0, 3)
      : [];

    const followUpPrompts = Array.isArray(parsed.followUpPrompts)
      ? parsed.followUpPrompts
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p) => p.trim().slice(0, 60))
          .slice(0, 3)
      : [];

    res.status(200).json({ reply, recommendedDishIds, followUpPrompts });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('403')) {
      res.status(403).json({
        error: 'Invalid or unauthorized Gemini API key in Vercel Environment Variables.',
      });
      return;
    }
    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      res.status(429).json({
        error: 'Dish assistant is busy right now. Please try again in a moment.',
      });
      return;
    }
    res.status(502).json({
      error: 'Unable to reach the AI dish assistant right now. Please try again.',
    });
  }
}
