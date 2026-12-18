import process from 'node:process';
import { createRemoteJWKSet, jwtVerify } from 'jose';

interface VercelRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    '';
  const jwksUrl =
    process.env.SUPABASE_JWKS_URL?.trim() ||
    (supabaseUrl ? `${supabaseUrl}/auth/v1/.well-known/jwks.json` : '');

  if (!supabaseUrl || !publishableKey) {
    res.status(503).json({
      connected: false,
      error: 'Supabase environment variables are not configured.',
    });
    return;
  }

  let tokenVerified = false;
  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;

  if (jwksUrl && authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        const remoteJwks = createRemoteJWKSet(new URL(jwksUrl));
        const { payload } = await jwtVerify(token, remoteJwks);
        tokenVerified = Boolean(payload?.sub);
      } catch {
        tokenVerified = false;
      }
    }
  }

  try {
    const authSettingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: publishableKey },
    });
    res.status(200).json({
      connected: authSettingsRes.ok,
      jwksConfigured: Boolean(jwksUrl),
      tokenVerified,
    });
  } catch {
    res.status(502).json({
      connected: false,
      error: 'Unable to reach Supabase project.',
    });
  }
}
