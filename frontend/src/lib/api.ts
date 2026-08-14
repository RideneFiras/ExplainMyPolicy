import type {
  DocumentStatusResult,
  Pack,
  QaAnswer,
  QaMessage,
  ReportResult,
  UploadResult,
} from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.detail ?? body.error ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message);
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),

  packs: () => request<{ packs: Pack[]; currency: string }>("/api/packs"),

  wallet: (walletToken?: string | null) =>
    request<{ wallet_token: string; credits: number }>(
      `/api/wallet${walletToken ? `?wallet_token=${encodeURIComponent(walletToken)}` : ""}`,
    ),

  upload: (opts: {
    file: File;
    walletToken?: string | null;
    policyTypeHint?: string;
    retainFile?: boolean;
    deliverTo?: string;
  }) => {
    const form = new FormData();
    form.append("file", opts.file);
    if (opts.walletToken) form.append("wallet_token", opts.walletToken);
    if (opts.policyTypeHint) form.append("policy_type_hint", opts.policyTypeHint);
    form.append("retain_file", String(Boolean(opts.retainFile)));
    if (opts.deliverTo) form.append("deliver_to", opts.deliverTo);
    return request<UploadResult>("/api/documents", { method: "POST", body: form });
  },

  startReport: (documentId: string, accessToken: string, walletToken: string) =>
    request<{ document_id: string; status: string; credits_remaining: number }>(
      `/api/documents/${documentId}/start?token=${encodeURIComponent(accessToken)}` +
        `&wallet_token=${encodeURIComponent(walletToken)}`,
      { method: "POST" },
    ),

  documentStatus: (documentId: string, accessToken: string) =>
    request<DocumentStatusResult>(
      `/api/documents/${documentId}?token=${encodeURIComponent(accessToken)}`,
    ),

  report: (documentId: string, accessToken: string) =>
    request<ReportResult>(`/api/reports/${documentId}?token=${encodeURIComponent(accessToken)}`),

  checkout: (body: { pack_key: string; document_id?: string; wallet_token?: string | null }) =>
    request<{ checkout_url: string; wallet_token: string }>("/api/checkout", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  confirmCheckout: (sessionId: string, walletToken?: string | null) =>
    request<{
      paid: boolean;
      credits: number;
      wallet_token: string;
      document_id: string | null;
      document_status: string | null;
    }>("/api/checkout/confirm", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, wallet_token: walletToken }),
    }),

  emailReport: (documentId: string, accessToken: string, email: string) =>
    request<{ sent: boolean; message: string }>(
      `/api/reports/${documentId}/email?token=${encodeURIComponent(accessToken)}`,
      { method: "POST", body: JSON.stringify({ email }) },
    ),

  questions: (documentId: string, accessToken: string) =>
    request<QaMessage[]>(
      `/api/documents/${documentId}/questions?token=${encodeURIComponent(accessToken)}`,
    ),

  ask: (documentId: string, accessToken: string, question: string) =>
    request<QaAnswer>(
      `/api/documents/${documentId}/questions?token=${encodeURIComponent(accessToken)}`,
      { method: "POST", body: JSON.stringify({ question }) },
    ),

  track: (name: string, props: Record<string, unknown> = {}, extra: {
    documentId?: string;
    walletToken?: string | null;
  } = {}) =>
    fetch(`${BASE}/api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        props,
        document_id: extra.documentId ?? null,
        wallet_token: extra.walletToken ?? null,
      }),
      keepalive: true,
    }).catch(() => undefined),
};
