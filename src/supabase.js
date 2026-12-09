import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseReady = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseReady
  ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
  : null;

export async function verifyDocumentPassword(userId, email, password) {
  if (!isSupabaseReady || !userId || !email) throw new Error('현재 계정에 다시 로그인해 주세요.');

  // A temporary Auth client must not replace or refresh the main browser session.
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storageKey: `document-verification-${crypto.randomUUID()}`,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    try { await client.auth.signOut({ scope: 'local' }); }
    catch { /* The temporary client is discarded even if sign-out cannot reach Auth. */ }
    finally { await client.auth.stopAutoRefresh(); }
  };

  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error?.status === 429) throw new Error('확인 요청이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.');
    if (error?.code === 'invalid_credentials') throw new Error('비밀번호가 일치하지 않습니다.');
    if (error || !data.session || data.user?.id !== userId) throw new Error('비밀번호를 확인하지 못했습니다. 다시 시도해 주세요.');
    return { client, expiresAt: Math.min(Date.now() + 5 * 60_000, (data.session.expires_at ?? Infinity) * 1000), release };
  } catch (error) {
    await release();
    throw error;
  }
}
