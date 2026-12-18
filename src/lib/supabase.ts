import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const ADMIN_EMAIL = 'yt.vgaming560798@gmail.com';
export const VENUE_MEDIA_BUCKET = 'venue-media';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

if (!isSupabaseConfigured && typeof console !== 'undefined') {
  console.warn(
    'Supabase client missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
  );
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabasePublishableKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleSupabaseError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errMsg =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message)
      : error instanceof Error
      ? error.message
      : String(error);

  const errInfo = {
    error: errMsg,
    operationType,
    path,
  };
  console.error('Supabase Error:', JSON.stringify(errInfo));
  throw new Error(errMsg || `Database ${operationType} error on ${path || 'resource'}`);
}

export async function uploadVenueMediaFile(
  file: Blob,
  folderPath?: string,
  fileExt = 'webp'
): Promise<string> {
  const { data: userData } = await supabase.auth.getUser();
  const ownerFolder = userData.user?.id;
  if (!ownerFolder) {
    throw new Error('Sign in required to upload venue media.');
  }
  const cleanSub = (folderPath || 'assets')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  const cleanExt = fileExt.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'webp';
  const objectPath = `${ownerFolder}/${cleanSub}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;

  const { error: uploadError } = await supabase.storage
    .from(VENUE_MEDIA_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from(VENUE_MEDIA_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

export interface SupabaseConnectionCheckResult {
  connected: boolean;
  sourceTable: 'restaurants' | 'todos' | 'none';
  sampleCount: number;
  message: string;
}

export async function checkSupabaseConnection(): Promise<SupabaseConnectionCheckResult> {
  if (!isSupabaseConfigured) {
    return {
      connected: false,
      sourceTable: 'none',
      sampleCount: 0,
      message: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  const restProbe = await supabase.from('restaurants').select('id, name, slug').limit(3);
  if (!restProbe.error) {
    return {
      connected: true,
      sourceTable: 'restaurants',
      sampleCount: restProbe.data?.length ?? 0,
      message: `Connected to Supabase restaurants table (${restProbe.data?.length ?? 0} visible row(s)).`,
    };
  }

  const todoProbe = await supabase.from('todos').select('id, title').limit(3);
  if (!todoProbe.error) {
    return {
      connected: true,
      sourceTable: 'todos',
      sampleCount: todoProbe.data?.length ?? 0,
      message: `Connected to Supabase todos table (${todoProbe.data?.length ?? 0} row(s)).`,
    };
  }

  return {
    connected: false,
    sourceTable: 'none',
    sampleCount: 0,
    message: restProbe.error.message || 'Schema not pushed to hosted project yet.',
  };
}
