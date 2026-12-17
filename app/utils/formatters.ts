const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

function decodeBase64(input: string): string {
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, '');
  let output = '';
  let i = 0;

  while (i < clean.length) {
    const enc1 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const enc2 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const enc3 = BASE64_CHARS.indexOf(clean.charAt(i++));
    const enc4 = BASE64_CHARS.indexOf(clean.charAt(i++));

    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;

    output += String.fromCharCode(chr1);
    if (enc3 !== 64 && enc3 !== -1) output += String.fromCharCode(chr2);
    if (enc4 !== 64 && enc4 !== -1) output += String.fromCharCode(chr3);
  }
  return output;
}

export function isTokenExpired(jwt: string): boolean {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonStr = decodeBase64(padded);
    const payload = JSON.parse(jsonStr) as { exp?: number };
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function formatXaf(amount: number): string {
  const rounded = Math.round(amount || 0);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} FCFA`;
}

export function formatDateShort(isoString?: string): string {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function formatDateTime(isoString?: string): string {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 Ko';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback;

  const maybeAxios = err as {
    code?: string;
    message?: string;
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: string;
        errors?: Record<string, string>;
      };
    };
  };

  if (maybeAxios.response?.data?.message) {
    return maybeAxios.response.data.message;
  }

  if (maybeAxios.response?.data?.errors) {
    const first = Object.values(maybeAxios.response.data.errors)[0];
    if (first) return first;
  }

  if (maybeAxios.code === 'ECONNABORTED') {
    return 'Délai de connexion dépassé. Veuillez réessayer dans quelques instants.';
  }

  const msg = maybeAxios.message?.trim();
  if (msg) {
    const lower = msg.toLowerCase();
    if (
      lower.includes('network error') ||
      lower.includes('network request failed') ||
      lower.includes('failed to connect') ||
      lower.includes('econnrefused') ||
      lower.includes('enetunreach')
    ) {
      return 'Connexion impossible pour le moment. Vérifiez que le serveur Civica et votre réseau sont accessibles.';
    }
    if (lower.includes('timeout') || lower.includes('timed out')) {
      return 'Délai de connexion dépassé. Veuillez réessayer dans quelques instants.';
    }
    if (lower !== 'error') {
      return msg;
    }
  }

  return fallback;
}

export function evaluatePasswordStrength(pwd: string): {
  label: string;
  score: number;
  color: string;
} {
  if (!pwd) return { label: '', score: 0, color: '#e2e8f0' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { label: 'Faible', score: 1, color: '#e11d48' };
  if (score === 2) return { label: 'Moyen', score: 2, color: '#d97706' };
  if (score === 3) return { label: 'Bon', score: 3, color: '#10b981' };
  return { label: 'Très fort', score: 4, color: '#059669' };
}

