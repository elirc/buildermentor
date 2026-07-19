import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiClientError } from "../api.js";

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-2xl font-semibold">⚓ ShipShape</div>
          <div className="mt-1 text-sm text-neutral-500">{title}</div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  return (
    <AuthShell title="Sign in to keep your streak alive">
      <form
        className="card space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          try {
            await api.post("/api/auth/login", { email, password });
            await qc.invalidateQueries();
            navigate({ to: "/" });
          } catch (error) {
            setErr(error instanceof ApiClientError ? error.message : "Login failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <div className="text-center text-sm text-neutral-500">
          No account? <Link to="/register" className="underline">Register</Link>
        </div>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  return (
    <AuthShell title="Create your account (first user needs no invite)">
      <form
        className="card space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          try {
            await api.post("/api/auth/register", {
              email, password, displayName,
              inviteCode: inviteCode || undefined,
            });
            await qc.invalidateQueries();
            navigate({ to: "/" });
          } catch (error) {
            setErr(error instanceof ApiClientError ? error.message : "Registration failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <input className="input" placeholder="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
        <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        <input className="input" placeholder="Invite code (if not first user)" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} />
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <div className="text-center text-sm text-neutral-500">
          Have an account? <Link to="/login" className="underline">Sign in</Link>
        </div>
      </form>
    </AuthShell>
  );
}
