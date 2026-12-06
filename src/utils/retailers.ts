export type Retailer = 'amazon' | 'temu' | 'alibaba';

export const RETAILER_META: Record<
  Retailer,
  { label: string; color: string; searchUrl: (query: string) => string }
> = {
  amazon: {
    label: 'Amazon',
    color: '#FF9900',
    searchUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  },
  temu: {
    label: 'Temu',
    color: '#FB7701',
    searchUrl: (q) =>
      `https://www.temu.com/search_result.html?search_key=${encodeURIComponent(q)}`,
  },
  alibaba: {
    label: 'Alibaba',
    color: '#FF6A00',
    searchUrl: (q) =>
      `https://www.alibaba.com/trade/search?SearchText=${encodeURIComponent(q)}`,
  },
};

export function detectRetailer(rawUrl: string): Retailer | null {
  try {
    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    const host = new URL(normalized).hostname.toLowerCase();

    if (host.includes('amazon.') || host === 'a.co' || host === 'amzn.to') return 'amazon';
    if (host.includes('temu.com')) return 'temu';
    if (host.includes('alibaba.com') || host.includes('aliexpress.')) return 'alibaba';
    return null;
  } catch {
    return null;
  }
}

export function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  return trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
}