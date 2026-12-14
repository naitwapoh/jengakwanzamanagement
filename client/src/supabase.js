import {createClient} from '@supabase/supabase-js';

let client;
export function getSupabase() {
  if (!client) {
    const url=import.meta.env.VITE_SUPABASE_URL?.trim();
    const key=import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
    if (!url || !key) throw new Error('Supabase connection settings are missing.');
    client=createClient(url,key);
  }
  return client;
}

export async function supabaseSignOut() {
  const {error}=await getSupabase().auth.signOut({scope:'local'});
  if(error) throw error;
}
