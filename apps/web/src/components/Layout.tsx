import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { PublicUser } from "@shipshape/shared";
import { api, ApiClientError } from "../api.js";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<{ user: PublicUser }>("/api/auth/me"),
    retry: false,
  });
}

const nav = [
  { to: "/", label: "Dashboard" },
  { to: "/library", label: "Library" },
  { to: "/simulator", label: "Simulator" },
  { to: "/settings", label: "Settings" },
];

export function Layout() {
  const { data, error, isLoading } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    if (error instanceof ApiClientError && error.status === 401) {
      navigate({ to: "/login" });
    }
  }, [error, navigate]);

  if (isLoading) {
    return <div className="p-10 text-sm text-neutral-500">Loading…</div>;
  }
  if (!data) return null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="font-semibold tracking-tight">
            ⚓ ShipShape
          </Link>
          <nav className="flex gap-4 text-sm">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 [&.active]:text-neutral-900 [&.active]:font-medium dark:[&.active]:text-neutral-100"
                activeOptions={{ exact: n.to === "/" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-neutral-500">
            <span>{data.user.displayName}</span>
            <button
              className="hover:text-neutral-900 dark:hover:text-neutral-100"
              onClick={async () => {
                await api.post("/api/auth/logout");
                qc.clear();
                navigate({ to: "/login" });
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
