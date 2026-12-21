import { convertExternalTrip, isExternalTripSchema } from '../utils/tripImporter';

const SYNC_CFG_KEY = 'jp_travel_gh_sync_v1';

export function loadSyncConfig() {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return { owner: 'Dicky818', repo: 'Travel_Webapp_Data', branch: 'main', token: '' };
    const parsed = JSON.parse(raw);
    return {
      owner: parsed.owner || 'Dicky818',
      repo: parsed.repo || 'Travel_Webapp_Data',
      branch: parsed.branch || 'main',
      token: parsed.token || '',
    };
  } catch {
    return { owner: 'Dicky818', repo: 'Travel_Webapp_Data', branch: 'main', token: '' };
  }
}

export function saveSyncConfig(cfg) {
  try {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function decodeBase64Utf8(b64) {
  const clean = String(b64 || '').replace(/\n/g, '');
  const binStr = atob(clean);
  const bytes = Uint8Array.from(binStr, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

async function ghFetch(url, token, options = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token.trim()}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status}: ${errText.slice(0, 140)}`);
  }
  return res.json();
}

async function pullGourmetFile(base, branch, token) {
  try {
    const fileRes = await ghFetch(`${base}/gourmet.json?ref=${encodeURIComponent(branch)}`, token);
    const parsed = JSON.parse(decodeBase64Utf8(fileRes.content));
    const items = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.items)
        ? parsed.items
        : Array.isArray(parsed?.customGourmet)
          ? parsed.customGourmet
          : [];
    return {
      items,
      savedGourmetIds: Array.isArray(parsed?.savedGourmetIds) ? parsed.savedGourmetIds : [],
      visitedGourmetIds: Array.isArray(parsed?.visitedGourmetIds) ? parsed.visitedGourmetIds : [],
    };
  } catch {
    return { items: [], savedGourmetIds: [], visitedGourmetIds: [] };
  }
}

async function pushGourmetFile({ base, branch, token, state }) {
  const url = `${base}/gourmet.json`;
  let existingSha = undefined;
  try {
    const existing = await ghFetch(`${url}?ref=${encodeURIComponent(branch)}`, token);
    existingSha = existing.sha;
  } catch {
    // File does not exist yet
  }
  const payload = {
    app: 'JP Travel Pro',
    updatedAt: new Date().toISOString(),
    schemaVersion: 1,
    items: Array.isArray(state?.customGourmet) ? state.customGourmet : [],
    savedGourmetIds: Array.isArray(state?.savedGourmetIds) ? state.savedGourmetIds : [],
    visitedGourmetIds: Array.isArray(state?.visitedGourmetIds) ? state.visitedGourmetIds : [],
  };
  return ghFetch(url, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `sync: update gourmet.json (${payload.items.length} items)`,
      branch,
      content: encodeBase64Utf8(JSON.stringify(payload, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });
}

export async function pullTripsFromPrivateRepo({ owner, repo, branch = 'main', token }) {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const gourmetPromise = pullGourmetFile(base, branch, token);

  // 1. Try native backup trips-data.json first
  try {
    const dataFile = await ghFetch(`${base}/trips-data.json?ref=${encodeURIComponent(branch)}`, token);
    const parsed = JSON.parse(decodeBase64Utf8(dataFile.content));
    const payload = parsed?.data?.trips ? parsed.data : parsed;
    if (Array.isArray(payload?.trips) && payload.trips.length > 0) {
      const gourmet = await gourmetPromise;
      return {
        mode: 'full_state',
        state: payload,
        count: payload.trips.length,
        customGourmet: gourmet.items,
        savedGourmetIds: gourmet.savedGourmetIds,
        visitedGourmetIds: gourmet.visitedGourmetIds,
      };
    }
  } catch {
    // Fall through to manifest.json
  }

  // 2. Try manifest.json referencing individual trip JSON files
  const manifestFile = await ghFetch(`${base}/manifest.json?ref=${encodeURIComponent(branch)}`, token);
  const manifest = JSON.parse(decodeBase64Utf8(manifestFile.content));
  const entries = Array.isArray(manifest?.trips) ? manifest.trips : [];
  if (entries.length === 0) {
    throw new Error('manifest.json contains no trips');
  }

  const trips = [];
  for (const entry of entries) {
    const fileRes = await ghFetch(
      `${base}/${encodeURIComponent(entry.file)}?ref=${encodeURIComponent(branch)}`,
      token,
    );
    const rawTrip = JSON.parse(decodeBase64Utf8(fileRes.content));
    if (isExternalTripSchema(rawTrip)) {
      trips.push(convertExternalTrip(rawTrip, entry.file));
    } else if (Array.isArray(rawTrip?.days)) {
      trips.push(rawTrip);
    }
  }
  const gourmet = await gourmetPromise;
  return {
    mode: 'merge_trips',
    trips,
    count: trips.length,
    customGourmet: gourmet.items,
    savedGourmetIds: gourmet.savedGourmetIds,
    visitedGourmetIds: gourmet.visitedGourmetIds,
  };
}

export async function pushStateToPrivateRepo({ owner, repo, branch = 'main', token, state }) {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const path = 'trips-data.json';
  const url = `${base}/${path}`;

  let existingSha = undefined;
  try {
    const existing = await ghFetch(`${url}?ref=${encodeURIComponent(branch)}`, token);
    existingSha = existing.sha;
  } catch {
    // File does not exist yet
  }

  const payload = {
    app: 'JP Travel Pro',
    updatedAt: new Date().toISOString(),
    schemaVersion: 2,
    data: state,
  };

  const res = await ghFetch(url, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `sync: update JP Travel Pro data (${new Date().toISOString().slice(0, 16)})`,
      branch,
      content: encodeBase64Utf8(JSON.stringify(payload, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  // Always back up user's custom gourmet list to dedicated gourmet.json
  try {
    await pushGourmetFile({ base, branch, token, state });
  } catch {
    // Non-fatal; trips-data.json already includes customGourmet
  }

  return res;
}
