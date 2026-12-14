import { useEffect, useState } from 'react';
import { getSupabase } from './supabase';

const fragment = new URLSearchParams(window.location.hash.slice(1));
const token = fragment.get('access_token');
export const setupRequested = !!token && ['invite','recovery'].includes(fragment.get('type'));

export default function PasswordSetup() {
  const [email,setEmail] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);

  async function session() {
    const { data, error } = await getSupabase().auth.getSession();
    if (error || !data.session || data.session.access_token !== token) {
      throw new Error('This link is invalid or has expired. Request a new link.');
    }
    return data.session;
  }
  useEffect(() => {
    session().then(s => setEmail(s.user.email)).catch(e => setError(e.message));
  }, []);

  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (password !== fields.get('repeat')) return setError('Passwords must match.');
    setBusy(true);
    try {
      await session();
      const { error } = await getSupabase().auth.updateUser({ password });
      if (error) throw error;
      window.location.replace('/');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return <main className="min-h-screen bg-slate-950 text-white grid place-items-center p-5">
    <form onSubmit={save} className="w-full max-w-sm space-y-5 bg-slate-900 rounded-xl p-7">
      <h1 className="text-xl font-bold">Set your Jenga Kwanza password</h1>
      <p>{email}</p>
      {['password','repeat'].map(name => <label className="block" key={name}>
        {name === 'password' ? 'New password (8 or more characters)' : 'Confirm password'}
        <input className="block w-full rounded bg-slate-800 p-3 mt-1" required minLength={8}
          disabled={!email || busy} type="password" name={name} autoComplete="new-password" />
      </label>)}
      {error && <p role="alert">{error}</p>}
      <button className="bg-amber-400 text-black rounded p-3 disabled:opacity-50" disabled={!email || busy}>
        {busy ? 'Saving...' : 'Save and continue'}
      </button>
    </form>
  </main>;
}
