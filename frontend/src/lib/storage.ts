/**
 * There are no accounts, so the browser is the only place credentials live.
 *
 *  - the wallet token is the credit balance
 *  - one access token per report is what makes the report URL work
 *
 * Losing localStorage loses access to past reports. That is the trade the
 * no-login model makes, and the UI says so before the user pays.
 */

import type { Money } from "./types";

const WALLET_KEY = "emp.wallet_token";
const REPORTS_KEY = "emp.reports";

export interface SavedReport {
  documentId: string;
  accessToken: string;
  filename: string;
  savedAt: string;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota — the session still works, it just won't persist */
  }
}

export const walletStore = {
  get: (): string | null => {
    try {
      return localStorage.getItem(WALLET_KEY);
    } catch {
      return null;
    }
  },
  set: (token: string): void => {
    try {
      localStorage.setItem(WALLET_KEY, token);
    } catch {
      /* ignore */
    }
  },
};

export const reportStore = {
  all: (): SavedReport[] => read<SavedReport[]>(REPORTS_KEY, []),

  save: (entry: Omit<SavedReport, "savedAt">): void => {
    const existing = reportStore.all().filter((r) => r.documentId !== entry.documentId);
    write(REPORTS_KEY, [{ ...entry, savedAt: new Date().toISOString() }, ...existing].slice(0, 50));
  },

  tokenFor: (documentId: string): string | null =>
    reportStore.all().find((r) => r.documentId === documentId)?.accessToken ?? null,
};

/** Prefer the URL token (shared/bookmarked link) over the stored one. */
export function resolveAccessToken(documentId: string, fromUrl: string | null): string | null {
  return fromUrl ?? reportStore.tokenFor(documentId);
}

/**
 * Formatting locale is pinned to the UI language, not the browser's.
 *
 * With `undefined`, Intl follows the visitor's locale — so a French-language
 * browser renders "$7.99" as "7,99 $US" and "Mar 1, 2026" as "1 mars 2026",
 * sitting inside English-only copy. Prices are the most conversion-sensitive
 * text on the site; they should not look foreign to the words around them.
 * If the copy is ever translated, change this alongside it.
 */
const UI_LOCALE = "en-US";

export function formatMoney(money: Money | null | undefined): string {
  if (!money) return "Not stated";
  if (money.amount != null) {
    const currency = money.currency ?? "USD";
    try {
      return new Intl.NumberFormat(UI_LOCALE, {
        style: "currency",
        currency,
        maximumFractionDigits: money.amount % 1 === 0 ? 0 : 2,
      }).format(money.amount);
    } catch {
      return `${currency} ${money.amount.toLocaleString(UI_LOCALE)}`;
    }
  }
  return money.raw ?? "Not stated";
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "Not stated";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString(UI_LOCALE, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(UI_LOCALE);
}

export function formatPrice(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat(UI_LOCALE, {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}
