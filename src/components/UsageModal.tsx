import React, { useEffect, useState } from "react";
import { Lock, RefreshCw, ShieldCheck, Trash2, Users, X } from "lucide-react";

interface TrackedUser {
  clientId: string;
  userName: string;
  userEmail: string;
  deviceSummary: string;
  maskedIp: string;
  firstSeenAt: number;
  lastSeenAt: number;
  totalRequests: number;
  totalTokens: number;
  modelsUsed: string[];
}

interface UsageEvent {
  id: string;
  timestamp: number;
  clientId: string;
  userName: string;
  userEmail: string;
  endpoint: "chat" | "transcribe" | "tts";
  modelId: string;
  promptPreview: string;
  tokenEstimate: number;
  durationMs: number;
  outcome: "success" | "error";
}

interface UsageResponse {
  summary: {
    totalUsers: number;
    activeLast15m: number;
    totalRequests: number;
    totalTokens: number;
  };
  users: TrackedUser[];
  events: UsageEvent[];
}

interface UsageModalProps {
  onClose: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString();
}

export const UsageModal: React.FC<UsageModalProps> = ({ onClose }) => {
  // Token kept strictly in React memory (never persisted to localStorage)
  const [bearerToken, setBearerToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [isClaimed, setIsClaimed] = useState(true);
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [usageData, setUsageData] = useState<UsageResponse | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/usage/status")
      .then((r) => r.json())
      .then((data: { claimed?: boolean }) => {
        if (active) {
          setIsClaimed(Boolean(data.claimed));
          setStatusLoading(false);
        }
      })
      .catch(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchUsage = async (token: string) => {
    setLoadingUsage(true);
    setUsageError(null);
    try {
      const resp = await fetch("/api/admin/usage", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        setBearerToken(null);
        setAuthError("Session expired. Please sign in again.");
        return;
      }
      if (!resp.ok) {
        throw new Error("Failed to load usage data.");
      }
      const data = (await resp.json()) as UsageResponse;
      setUsageData(data);
    } catch (err: unknown) {
      setUsageError(err instanceof Error ? err.message : "Could not fetch backend usage.");
    } finally {
      setLoadingUsage(false);
    }
  };

  useEffect(() => {
    if (bearerToken) {
      void fetchUsage(bearerToken);
    }
  }, [bearerToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!isClaimed && passcode !== confirmPasscode) {
      setAuthError("Passcodes do not match.");
      return;
    }

    setAuthSubmitting(true);
    try {
      const endpoint = isClaimed ? "/api/admin/usage/login" : "/api/admin/usage/claim";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }
      setIsClaimed(true);
      setPasscode("");
      setConfirmPasscode("");
      setBearerToken(data.token);
    } catch {
      setAuthError("Unable to reach the backend server.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleClearLogs = async () => {
    if (!bearerToken) return;
    setLoadingUsage(true);
    try {
      const resp = await fetch("/api/admin/usage", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      if (resp.ok) {
        await fetchUsage(bearerToken);
      }
    } finally {
      setLoadingUsage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl bg-surface-elevated border border-border p-5 sm:p-6 flex flex-col gap-5 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-headline text-lg font-semibold text-text-primary">
                Backend Usage &amp; Active Users
              </h2>
              <p className="text-xs text-text-secondary">
                Server-side record of clients, models, and AI requests handled by this server.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close usage console"
            className="w-8 h-8 rounded flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {statusLoading ? (
          <div className="py-10 text-center text-sm text-text-secondary">Checking server access...</div>
        ) : !bearerToken ? (
          <form
            onSubmit={handleAuthSubmit}
            className="max-w-md mx-auto w-full p-5 rounded-xl bg-sidebar border border-border flex flex-col gap-4 my-4"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
              <div className="flex flex-col">
                <h3 className="text-sm font-semibold text-text-primary">
                  {isClaimed ? "Unlock Backend Usage Console" : "Set Admin Passcode"}
                </h3>
                <p className="text-xs text-text-secondary">
                  {isClaimed
                    ? "Enter your admin passcode to inspect active users and AI logs."
                    : "First-run setup: create an admin passcode (6+ characters) to protect usage logs."}
                </p>
              </div>
            </div>

            {authError && (
              <div className="px-3 py-2 rounded bg-error-container text-on-error-container text-xs">
                {authError}
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Admin passcode</span>
              <input
                type="password"
                required
                minLength={isClaimed ? 1 : 6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={isClaimed ? "Enter passcode" : "Choose a passcode (min 6 chars)"}
                className="px-3 py-2 rounded bg-surface-elevated border border-border text-sm text-text-primary focus:border-primary focus:outline-none"
              />
            </label>

            {!isClaimed && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-text-secondary">Confirm passcode</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="px-3 py-2 rounded bg-surface-elevated border border-border text-sm text-text-primary focus:border-primary focus:outline-none"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded bg-primary text-on-primary text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {authSubmitting
                ? "Verifying..."
                : isClaimed
                ? "Unlock Usage Data"
                : "Claim Admin Access"}
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <span>Endpoint:</span>
                <code className="font-code px-2 py-0.5 rounded bg-sidebar border border-border text-on-primary-container">
                  GET /api/admin/usage
                </code>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchUsage(bearerToken)}
                  disabled={loadingUsage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sidebar border border-border text-xs font-medium text-text-primary hover:bg-surface-hover cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingUsage ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sidebar border border-border text-xs font-medium text-on-error-container hover:bg-error-container cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear logs</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBearerToken(null);
                    setUsageData(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sidebar border border-border text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock</span>
                </button>
              </div>
            </div>

            {usageError && (
              <div className="px-3 py-2 rounded bg-error-container text-on-error-container text-xs">
                {usageError}
              </div>
            )}

            {/* Summary KPIs */}
            {usageData && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-lg bg-sidebar border border-border flex flex-col gap-1">
                    <span className="text-xs text-text-secondary">Tracked Users</span>
                    <span className="font-headline text-2xl font-semibold text-text-primary tabular-nums">
                      {usageData.summary.totalUsers}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-sidebar border border-border flex flex-col gap-1">
                    <span className="text-xs text-text-secondary">Active (15m)</span>
                    <span className="font-headline text-2xl font-semibold text-primary tabular-nums">
                      {usageData.summary.activeLast15m}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-sidebar border border-border flex flex-col gap-1">
                    <span className="text-xs text-text-secondary">AI Requests</span>
                    <span className="font-headline text-2xl font-semibold text-text-primary tabular-nums">
                      {usageData.summary.totalRequests}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-sidebar border border-border flex flex-col gap-1">
                    <span className="text-xs text-text-secondary">Tokens Used</span>
                    <span className="font-headline text-2xl font-semibold text-text-primary tabular-nums">
                      {usageData.summary.totalTokens.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Users Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-text-primary">Users Using This AI</h3>
                  <div className="overflow-x-auto rounded-lg border border-border bg-sidebar">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-surface-elevated text-xs text-text-secondary">
                          <th className="px-4 py-2.5 font-medium">User</th>
                          <th className="px-4 py-2.5 font-medium">Device</th>
                          <th className="px-4 py-2.5 font-medium">Network</th>
                          <th className="px-4 py-2.5 font-medium text-right">Requests</th>
                          <th className="px-4 py-2.5 font-medium text-right">Tokens</th>
                          <th className="px-4 py-2.5 font-medium text-right">Last Seen</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle text-xs">
                        {usageData.users.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-6 text-center text-text-secondary">
                              No user sessions recorded yet.
                            </td>
                          </tr>
                        ) : (
                          usageData.users.map((u) => (
                            <tr key={u.clientId} className="hover:bg-surface-elevated/40">
                              <td className="px-4 py-2.5">
                                <div className="flex flex-col">
                                  <span className="font-medium text-text-primary">{u.userName}</span>
                                  <span className="text-text-secondary">{u.userEmail}</span>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-text-secondary">{u.deviceSummary}</td>
                              <td className="px-4 py-2.5 font-code text-text-secondary">
                                {u.maskedIp}
                              </td>
                              <td className="px-4 py-2.5 text-right text-text-primary tabular-nums">
                                {u.totalRequests}
                              </td>
                              <td className="px-4 py-2.5 text-right text-text-primary tabular-nums">
                                {u.totalTokens.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-right text-text-secondary tabular-nums">
                                {formatRelativeTime(u.lastSeenAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent AI Activity */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-text-primary">Recent AI Requests</h3>
                  <div className="overflow-x-auto rounded-lg border border-border bg-sidebar">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-surface-elevated text-xs text-text-secondary">
                          <th className="px-4 py-2.5 font-medium">When</th>
                          <th className="px-4 py-2.5 font-medium">User</th>
                          <th className="px-4 py-2.5 font-medium">Type / Model</th>
                          <th className="px-4 py-2.5 font-medium">Prompt Preview</th>
                          <th className="px-4 py-2.5 font-medium text-right">Tokens</th>
                          <th className="px-4 py-2.5 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle text-xs">
                        {usageData.events.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-6 text-center text-text-secondary">
                              No AI requests recorded yet. Send a message to log activity.
                            </td>
                          </tr>
                        ) : (
                          usageData.events.slice(0, 30).map((evt) => (
                            <tr key={evt.id} className="hover:bg-surface-elevated/40">
                              <td className="px-4 py-2.5 text-text-secondary whitespace-nowrap tabular-nums">
                                {formatRelativeTime(evt.timestamp)}
                              </td>
                              <td className="px-4 py-2.5 text-text-primary whitespace-nowrap">
                                {evt.userName}
                              </td>
                              <td className="px-4 py-2.5 text-text-secondary whitespace-nowrap">
                                {evt.endpoint} · {evt.modelId}
                              </td>
                              <td className="px-4 py-2.5 text-text-secondary max-w-[220px] truncate">
                                {evt.promptPreview}
                              </td>
                              <td className="px-4 py-2.5 text-right text-text-primary tabular-nums">
                                {evt.tokenEstimate}
                              </td>
                              <td
                                className={`px-4 py-2.5 text-right font-medium ${
                                  evt.outcome === "success"
                                    ? "text-primary"
                                    : "text-on-error-container"
                                }`}
                              >
                                {evt.outcome}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
