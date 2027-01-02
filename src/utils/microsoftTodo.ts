const MS_CLIENT_ID_KEY = 'h26_ms_client_id';
const MS_TOKEN_KEY = 'h26_ms_token';
const MS_PKCE_VERIFIER_KEY = 'h26_ms_pkce_verifier';
const MS_PKCE_STATE_KEY = 'h26_ms_pkce_state';

const MS_SCOPES = 'User.Read Tasks.ReadWrite offline_access';

export interface MsTokenData {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  accountName?: string;
}

export interface MsTodoTask {
  id: string;
  listId: string;
  listName: string;
  title: string;
  status: 'notStarted' | 'inProgress' | 'completed' | 'waitingOnOthers' | 'deferred';
  completedDateTime?: string;
}

export function getMsClientId(): string {
  const envId = (import.meta.env.VITE_MS_CLIENT_ID as string | undefined) || '';
  if (envId.trim()) return envId.trim();
  try {
    return localStorage.getItem(MS_CLIENT_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function saveMsClientId(clientId: string): void {
  try {
    if (clientId.trim()) {
      localStorage.setItem(MS_CLIENT_ID_KEY, clientId.trim());
    } else {
      localStorage.removeItem(MS_CLIENT_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadMsToken(): MsTokenData | null {
  try {
    const raw = localStorage.getItem(MS_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MsTokenData;
    return parsed?.accessToken ? parsed : null;
  } catch {
    return null;
  }
}

function saveMsToken(token: MsTokenData): void {
  try {
    localStorage.setItem(MS_TOKEN_KEY, JSON.stringify(token));
  } catch {
    // Ignore storage errors
  }
}

export function disconnectMsTodo(): void {
  try {
    localStorage.removeItem(MS_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createPkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

function getRedirectUri(): string {
  return window.location.origin + window.location.pathname;
}

export async function startMsLogin(clientId: string): Promise<void> {
  const cleanId = clientId.trim();
  if (!cleanId) throw new Error('Enter your Azure Application (Client) ID first.');
  saveMsClientId(cleanId);

  const verifierBytes = new Uint8Array(32);
  window.crypto.getRandomValues(verifierBytes);
  const verifier = base64UrlEncode(verifierBytes);
  const challenge = await createPkceChallenge(verifier);

  const stateBytes = new Uint8Array(16);
  window.crypto.getRandomValues(stateBytes);
  const state = base64UrlEncode(stateBytes);

  sessionStorage.setItem(MS_PKCE_VERIFIER_KEY, verifier);
  sessionStorage.setItem(MS_PKCE_STATE_KEY, state);

  const params = new URLSearchParams({
    client_id: cleanId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    response_mode: 'query',
    scope: MS_SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  window.location.href = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
}

async function fetchMsDisplayName(accessToken: string): Promise<string | undefined> {
  try {
    const res = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return undefined;
    const me = (await res.json()) as { displayName?: string; userPrincipalName?: string; mail?: string };
    return me.displayName || me.mail || me.userPrincipalName;
  } catch {
    return undefined;
  }
}

export async function handleMsAuthCallback(): Promise<{ connected: boolean; error?: string }> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  const authError = params.get('error_description') || params.get('error');

  if (!code && !authError) return { connected: false };

  // Clean OAuth query params from URL immediately
  window.history.replaceState({}, '', getRedirectUri());

  if (authError) {
    return { connected: false, error: authError };
  }

  const savedState = sessionStorage.getItem(MS_PKCE_STATE_KEY);
  const verifier = sessionStorage.getItem(MS_PKCE_VERIFIER_KEY);
  sessionStorage.removeItem(MS_PKCE_STATE_KEY);
  sessionStorage.removeItem(MS_PKCE_VERIFIER_KEY);

  if (!code || !verifier || state !== savedState) {
    return { connected: false, error: 'Microsoft login state mismatch. Please try again.' };
  }

  const clientId = getMsClientId();
  if (!clientId) {
    return { connected: false, error: 'Missing Azure Client ID.' };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    scope: MS_SCOPES,
    code,
    redirect_uri: getRedirectUri(),
    grant_type: 'authorization_code',
    code_verifier: verifier,
  });

  const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
  };

  if (!res.ok || !json.access_token) {
    return {
      connected: false,
      error: json.error_description || 'Failed to exchange Microsoft login code.',
    };
  }

  const accountName = await fetchMsDisplayName(json.access_token);
  saveMsToken({
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + (json.expires_in || 3600) * 1000 - 60_000,
    accountName,
  });

  return { connected: true };
}

export async function getValidMsToken(): Promise<string | null> {
  const token = loadMsToken();
  if (!token) return null;
  if (Date.now() < token.expiresAt) return token.accessToken;
  if (!token.refreshToken) return null;

  const clientId = getMsClientId();
  if (!clientId) return null;

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      scope: MS_SCOPES,
      refresh_token: token.refreshToken,
      grant_type: 'refresh_token',
    });

    const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!res.ok || !json.access_token) return null;

    saveMsToken({
      accessToken: json.access_token,
      refreshToken: json.refresh_token || token.refreshToken,
      expiresAt: Date.now() + (json.expires_in || 3600) * 1000 - 60_000,
      accountName: token.accountName,
    });
    return json.access_token;
  } catch {
    return null;
  }
}

export async function fetchMsTodoTasks(accessToken: string): Promise<MsTodoTask[]> {
  const listsRes = await fetch('https://graph.microsoft.com/v1.0/me/todo/lists', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listsRes.ok) {
    throw new Error(`Microsoft To Do error (${listsRes.status})`);
  }
  const listsJson = (await listsRes.json()) as {
    value?: Array<{ id: string; displayName: string }>;
  };
  const lists = listsJson.value || [];

  const allTasks: MsTodoTask[] = [];
  await Promise.all(
    lists.map(async (list) => {
      const tasksRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/todo/lists/${encodeURIComponent(list.id)}/tasks?$top=100`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!tasksRes.ok) return;
      const tasksJson = (await tasksRes.json()) as {
        value?: Array<{
          id: string;
          title: string;
          status: MsTodoTask['status'];
          completedDateTime?: { dateTime?: string; timeZone?: string };
        }>;
      };
      for (const t of tasksJson.value || []) {
        allTasks.push({
          id: t.id,
          listId: list.id,
          listName: list.displayName,
          title: t.title,
          status: t.status,
          completedDateTime: t.completedDateTime?.dateTime,
        });
      }
    })
  );

  return allTasks;
}

export function isMsTaskCompletedToday(task: MsTodoTask, todayDateKey: string): boolean {
  if (task.status !== 'completed') return false;
  if (!task.completedDateTime) return true;
  // Microsoft Graph returns UTC ISO timestamp; compare local date key
  const raw = task.completedDateTime.endsWith('Z')
    ? task.completedDateTime
    : `${task.completedDateTime}Z`;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return true;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` === todayDateKey;
}
