import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

let inMemoryConfigOverride: SupabaseConfig | null = null;
let inMemoryLeadDays = 7;

export function getSupabaseConfig(): SupabaseConfig {
  if (inMemoryConfigOverride) return inMemoryConfigOverride;
  if (typeof localStorage !== 'undefined') {
    try {
      const storedUrl = localStorage.getItem('noub_supabase_url');
      const storedKey = localStorage.getItem('noub_supabase_anon_key');
      if (storedUrl && storedKey) {
        return { url: storedUrl.trim(), anonKey: storedKey.trim() };
      }
    } catch {}
  }
  const env = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
  const envUrl = (env?.VITE_SUPABASE_URL as string | undefined) || '';
  const envKey = (env?.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  return {
    url: envUrl.trim(),
    anonKey: envKey.trim(),
  };
}

export function saveSupabaseConfig(url: string, anonKey: string) {
  inMemoryConfigOverride = { url: url.trim(), anonKey: anonKey.trim() };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('noub_supabase_url', url.trim());
      localStorage.setItem('noub_supabase_anon_key', anonKey.trim());
    } catch {}
  }
  cachedClient = null;
}

export function resetSupabaseConfig() {
  inMemoryConfigOverride = null;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem('noub_supabase_url');
      localStorage.removeItem('noub_supabase_anon_key');
    } catch {}
  }
  cachedClient = null;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error('لم يتم تكوين اتصال Supabase الخارجي (اختياري — النظام يعمل عبر قاعدة بيانات الخادم).');
  }
  cachedClient = createClient(url, anonKey);
  return cachedClient;
}

export function hasSupabaseConfig(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

export function daysLeft(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export const DEFAULT_ALERT_LEAD_DAYS = 7;

export function getAlertLeadDays(): number {
  return inMemoryLeadDays;
}

export function saveAlertLeadDays(days: number): number {
  inMemoryLeadDays = Number.isFinite(days)
    ? Math.max(1, Math.min(60, Math.round(days)))
    : DEFAULT_ALERT_LEAD_DAYS;
  return inMemoryLeadDays;
}

export interface DueStatusInfo {
  label: 'متأخر' | 'قريب' | 'سليم';
  tone: 'bad' | 'warn' | 'ok';
}

export function getDueStatus(
  days: number | null,
  leadDays: number = getAlertLeadDays()
): DueStatusInfo | null {
  if (days === null || days === undefined) return null;
  if (days < 0) return { label: 'متأخر', tone: 'bad' };
  if (days <= leadDays) return { label: 'قريب', tone: 'warn' };
  return { label: 'سليم', tone: 'ok' };
}

export function toEnglishDigits(input: string | number | null | undefined): string {
  const str = String(input ?? '');
  return str
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatMoney(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
) {
  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
