import { useState, type FormEvent } from 'react';
import { supabase, supabaseConfigured } from '../../shared/supabase/client.ts';
import { Card } from '../../shared/components/Card.tsx';

const field = 'mt-1 w-full rounded-full border border-line bg-white px-4 py-3';

/** Owner sign-in with email and password through Supabase Auth (ADR-014). */
export function OwnerSignInPage() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    if (!email || !password) {
      setError('Vui lòng nhập email và mật khẩu.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (authError) {
      // Generic on purpose: do not reveal whether the email exists.
      setError('Email hoặc mật khẩu chưa đúng.');
      return;
    }
    setSignedIn(true);
  }

  return (
    <Card>
      <h1 className="font-display text-title font-bold text-accent">Đăng nhập chủ thiệp</h1>
      {!supabaseConfigured ? (
        <p role="note" className="mt-3 text-muted">
          Chưa cấu hình kết nối Supabase cho bản này.
        </p>
      ) : signedIn ? (
        <p role="status" className="mt-3 text-muted">
          Đã đăng nhập.
        </p>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label className="block font-semibold">
            Email
            <input name="email" type="email" autoComplete="username" className={field} />
          </label>
          <label className="block font-semibold">
            Mật khẩu
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              className={field}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-accent">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-accent px-4 py-3 font-bold text-white disabled:opacity-60"
          >
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
      )}
    </Card>
  );
}
