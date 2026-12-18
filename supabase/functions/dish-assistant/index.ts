// Supabase Edge Function: dish-assistant
// Deploy after user confirmation via: npx supabase functions deploy dish-assistant --yes

declare const Deno: {
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
  env: { get: (key: string) => string | undefined };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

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

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiKey) {
    return new Response(
      JSON.stringify({
        error: 'Dish assistant requires GEMINI_API_KEY configured in Supabase Edge Function secrets.',
      }),
      {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (!body || typeof body !== 'object') {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const message = sanitizeText(body.message, 500);
  if (!message) {
    return new Response(JSON.stringify({ error: 'Please enter a menu question.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const restaurantName = sanitizeText(body.restaurantName, 120) || 'this restaurant';
  const cuisineType = sanitizeText(body.cuisineType, 80);
  const rawCurrency = sanitizeText(body.currencySymbol, 8);
  const currencySymbol =
    !rawCurrency || rawCurrency === '$' || rawCurrency.toUpperCase() === 'USD'
      ? '₹'
      : rawCurrency;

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
    'Recommend dishes strictly from the live menu catalog below.',
    'Return JSON with keys: reply (string), recommendedDishIds (string[]), followUpPrompts (string[]).',
    '',
    'Live menu catalog:',
    menuCatalog,
  ].join('\n');

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: message }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!geminiRes.ok) {
      return new Response(JSON.stringify({ error: 'Dish assistant service unavailable.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(rawText) as {
      reply?: unknown;
      recommendedDishIds?: unknown;
      followUpPrompts?: unknown;
    };

    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Ask about dietary preferences, starters, or signature mains.';
    const recommendedDishIds = Array.isArray(parsed.recommendedDishIds)
      ? parsed.recommendedDishIds.filter((id): id is string => typeof id === 'string' && validIds.has(id)).slice(0, 3)
      : [];
    const followUpPrompts = Array.isArray(parsed.followUpPrompts)
      ? parsed.followUpPrompts
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p) => p.trim().slice(0, 60))
          .slice(0, 3)
      : [];

    return new Response(JSON.stringify({ reply, recommendedDishIds, followUpPrompts }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Unable to reach AI dish assistant right now.' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
