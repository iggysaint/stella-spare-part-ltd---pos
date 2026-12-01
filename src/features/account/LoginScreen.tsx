import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { UserSession } from '../../types';
import { authService } from '../../services/authService';
import { Button } from '../../ui';

type Account = 'stella' | 'admin';

const ACCOUNTS: { id: Account; name: string; note: string }[] = [
  { id: 'stella', name: 'Mama Stella', note: 'Shop owner' },
  { id: 'admin', name: 'Administrator', note: 'Manager account' },
];

const fieldClass =
  'min-h-[48px] w-full rounded-[14px] border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-soft';

export function LoginScreen({ onLoginSuccess }: { onLoginSuccess(user: UserSession): void }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const canSubmit = account !== null && password.length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!account || !password || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await authService.login({ account, password });
      if (res.error) {
        setError(res.error);
      } else if (res.user.isLoggedIn) {
        onLoginSuccess(res.user);
        return;
      }
    } catch {
      setError('Login failed. Check the password and try again.');
    }
    inFlight.current = false;
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-8 text-ink">
      <form onSubmit={submit} className="w-full max-w-md space-y-5">
        <div>
          <h1 className="text-[28px] font-extrabold">Stella Spare Part Ltd</h1>
          <p className="mt-1 text-[16px] text-ink-soft">Who is using the counter?</p>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          {ACCOUNTS.map((a) => {
            const selected = account === a.id;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setAccount(a.id);
                  setError(null);
                }}
                className={`min-h-[72px] rounded-2xl border px-4 py-3 text-left transition-colors ${
                  selected ? 'border-sky-deep bg-sky-deep' : 'border-line bg-surface hover:bg-sky'
                }`}
              >
                <span className="block text-[17px] font-bold">{a.name}</span>
                <span className={`block text-[15px] ${selected ? 'text-ink' : 'text-ink-soft'}`}>{a.note}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1 block text-[15px] font-medium text-ink-soft">
            Password
          </label>
          <div className="flex gap-2">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              autoComplete="current-password"
              className={fieldClass}
            />
            <Button
              variant="secondary"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((s) => !s)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-[15px] font-medium text-low">
              {error}
            </p>
          )}
        </div>

        <Button type="submit" full busy={busy} disabled={!canSubmit}>
          Log in
        </Button>
      </form>
    </div>
  );
}
