import { PHRASEBOOK_CARDS } from '../data/phrasebookData.js';
import { createTimeoutController } from '../utils/http.js';

const COUNTRY_TO_CULTURE_REGION = {
  // East Asia (6)
  JP: 'east-asia',
  KR: 'east-asia',
  TW: 'east-asia',
  CN: 'east-asia',
  HK: 'east-asia',
  MO: 'east-asia',
  // Southeast Asia (6)
  TH: 'se-asia',
  SG: 'se-asia',
  MY: 'se-asia',
  VN: 'se-asia',
  ID: 'se-asia',
  PH: 'se-asia',
  // Europe (10)
  GB: 'europe',
  FR: 'europe',
  IT: 'europe',
  CH: 'europe',
  DE: 'europe',
  ES: 'europe',
  NL: 'europe',
  GR: 'europe',
  IS: 'europe',
  AT: 'europe',
  // Americas, Oceania & MEA (6)
  US: 'americas-oceania-mea',
  CA: 'americas-oceania-mea',
  AU: 'americas-oceania-mea',
  NZ: 'americas-oceania-mea',
  AE: 'americas-oceania-mea',
  TR: 'americas-oceania-mea',
};

export const TIER1_CULTURE_CODES = Object.keys(COUNTRY_TO_CULTURE_REGION);

export const CORE_PASSPORT_CODES = ['HK', 'TW', 'CN', 'GB', 'US', 'CA', 'AU', 'SG', 'JP', 'KR'];

const ONLINE_GUIDE_CACHE_PREFIX = 'gtp_online_guide_v1_';
const ONLINE_GUIDE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let emergencyCache = null;
let embassiesCache = null;
const cultureRegionCache = new Map();

export function iso2ToFlag(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌍';
  return String.fromCodePoint(
    0x1f1e6 + clean.charCodeAt(0) - 65,
    0x1f1e6 + clean.charCodeAt(1) - 65,
  );
}

export function isTier1CultureCountry(code) {
  const clean = String(code || '').trim().toUpperCase();
  return Boolean(COUNTRY_TO_CULTURE_REGION[clean]);
}

export function sanitizeTelHref(rawNum) {
  const raw = String(rawNum || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/[^+\d#*]/g, '');
  if (!cleaned) return '';
  return `tel:${cleaned}`;
}

export async function loadEmergencyDataset() {
  if (emergencyCache) return emergencyCache;
  const mod = await import('../data/global/global-emergency-numbers.json');
  emergencyCache = mod.default || mod;
  return emergencyCache;
}

export async function loadEmbassiesDataset() {
  if (embassiesCache) return embassiesCache;
  const mod = await import('../data/global/global-embassies.json');
  embassiesCache = mod.default || mod;
  return embassiesCache;
}

async function loadCultureRegionPack(regionKey) {
  if (cultureRegionCache.has(regionKey)) {
    return cultureRegionCache.get(regionKey);
  }
  let mod;
  if (regionKey === 'east-asia') {
    mod = await import('../data/global/culture-east-asia.json');
  } else if (regionKey === 'se-asia') {
    mod = await import('../data/global/culture-se-asia.json');
  } else if (regionKey === 'europe') {
    mod = await import('../data/global/culture-europe.json');
  } else if (regionKey === 'americas-oceania-mea') {
    mod = await import('../data/global/culture-americas-oceania-mea.json');
  } else {
    return null;
  }
  const data = mod.default || mod;
  cultureRegionCache.set(regionKey, data);
  return data;
}

/**
 * P0 Safety Rule:
 * Never fabricate or silently default an unknown country to 911.
 * If the ISO2 country code is missing from the verified dataset, return found: false
 * with empty local emergency arrays and an explicit GSM 112 notice.
 */
export function getEmergencyInfoForCountry(code, dataset) {
  const clean = String(code || '').trim().toUpperCase();
  const record = dataset?.countries?.[clean];
  if (!record) {
    return {
      found: false,
      code: clean,
      name: clean,
      zh: clean,
      police: [],
      fire: [],
      ambulance: [],
      dispatch: [],
      member112: false,
      gsmFallback: '112',
      tourist: [],
      source: '',
      verifiedAt: dataset?.verifiedAt || '',
      attribution: dataset?.attribution || '',
    };
  }
  return {
    found: true,
    code: clean,
    name: record.name || clean,
    zh: record.zh || record.name || clean,
    police: Array.isArray(record.police) ? record.police : [],
    fire: Array.isArray(record.fire) ? record.fire : [],
    ambulance: Array.isArray(record.ambulance) ? record.ambulance : [],
    dispatch: Array.isArray(record.dispatch) ? record.dispatch : [],
    member112: Boolean(record.member112),
    gsmFallback: '112',
    tourist: Array.isArray(record.tourist) ? record.tourist : [],
    source: record.source || '',
    verifiedAt: record.verifiedAt || dataset?.verifiedAt || '',
    attribution: dataset?.attribution || '',
  };
}

export function getConsularSupportForCountry(
  destCode,
  passportCodes = [],
  embassiesDataset,
  destCountryName = '',
) {
  const dest = String(destCode || '').trim().toUpperCase();
  const passportsMap = embassiesDataset?.passports || {};
  const missionsForDest = embassiesDataset?.missions?.[dest] || {};
  const uniqueCodes = Array.from(
    new Set(
      (Array.isArray(passportCodes) ? passportCodes : [])
        .map((c) => String(c || '').trim().toUpperCase())
        .filter((c) => Boolean(passportsMap[c])),
    ),
  );

  return uniqueCodes.map((code) => {
    const passport = passportsMap[code];
    const owner = passport.consularOwner || code;
    const localMissions = Array.isArray(missionsForDest[owner]) ? missionsForDest[owner] : [];
    const englishPassportName = String(passport.name?.en || code).replace(/\s*\([A-Z]{2}\)\s*$/, '');
    const mapsQuery = `${englishPassportName} embassy consulate ${destCountryName || dest}`;
    return {
      code,
      passport,
      localMissions,
      directoryUrl: passport.directoryUrl || passport.officialUrl || '',
      mapsSearchUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`,
    };
  });
}

export function buildCountryDirectoryList(emergencyDataset, lang = 'zh-HK') {
  const countriesMap = emergencyDataset?.countries || {};
  const preferZh = lang === 'zh-HK' || lang === 'zh-CN';
  const tier1Rank = new Map(TIER1_CULTURE_CODES.map((c, idx) => [c, idx]));

  return Object.entries(countriesMap)
    .map(([code, rec]) => {
      const enName = rec.name || code;
      const zhName = rec.zh || enName;
      const displayName = preferZh && zhName !== enName ? `${zhName} (${enName})` : enName;
      return {
        code,
        flag: iso2ToFlag(code),
        name: enName,
        zh: zhName,
        displayName,
        isTier1: tier1Rank.has(code),
        tier1Order: tier1Rank.has(code) ? tier1Rank.get(code) : 999,
        searchBlob: `${code} ${enName} ${zhName}`.toLowerCase(),
      };
    })
    .sort((a, b) => {
      if (a.isTier1 !== b.isTier1) return a.isTier1 ? -1 : 1;
      if (a.isTier1 && b.isTier1) return a.tier1Order - b.tier1Order;
      return a.name.localeCompare(b.name);
    });
}

export function mergeCountryPhrases(code, guidePhrases = []) {
  const clean = String(code || '').trim().toUpperCase();
  const base = (Array.isArray(guidePhrases) ? guidePhrases : []).map((p, idx) => ({
    id: p.id || `${clean.toLowerCase()}_p_${idx + 1}`,
    cat: p.cat || 'greeting',
    local: p.local || '',
    phonetic: p.phonetic || '',
    meaning:
      typeof p.meaning === 'object' && p.meaning
        ? p.meaning
        : {
            'zh-HK': p.zh || p.en || '',
            'zh-CN': p.zh || p.en || '',
            en: p.en || p.zh || '',
            ja: p.ja || p.en || p.zh || '',
            ko: p.ko || p.en || p.zh || '',
          },
  }));

  if (clean !== 'JP') {
    return base;
  }

  const seenLocal = new Set(base.map((x) => x.local.trim()));
  const jpExtra = PHRASEBOOK_CARDS.filter((card) => !seenLocal.has(String(card.jp || '').trim())).map(
    (card) => ({
      id: card.id,
      cat: card.cat || 'dining',
      local: card.jp,
      phonetic: card.romaji,
      meaning: card.meaning,
    }),
  );

  return [...base, ...jpExtra];
}

export async function getCultureGuideForCountry(code) {
  const clean = String(code || '').trim().toUpperCase();
  const regionKey = COUNTRY_TO_CULTURE_REGION[clean];
  if (!regionKey) {
    return { tier: 2, code: clean, guide: null, phrases: [] };
  }
  const pack = await loadCultureRegionPack(regionKey);
  const raw = pack?.[clean] || null;
  if (!raw) {
    return { tier: 2, code: clean, guide: null, phrases: [] };
  }
  return {
    tier: 1,
    code: clean,
    guide: raw,
    phrases: mergeCountryPhrases(clean, raw.phrases),
  };
}

function readOnlineGuideCache(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - Number(parsed.cachedAt || 0) > ONLINE_GUIDE_TTL_MS) {
      return null;
    }
    return parsed.data || null;
  } catch {
    return null;
  }
}

function writeOnlineGuideCache(key, data) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Tier-2 Online Fallback (REST Countries + Wikipedia REST summary)
 * Keyless, CORS-open, Safari-safe timeout, cached for 7 days in localStorage.
 */
export async function fetchOnlineCountryGuide(code, fallbackName = '', lang = 'zh-HK', externalSignal = null) {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return null;

  const wikiLang = lang === 'ja' ? 'ja' : lang === 'ko' ? 'ko' : lang === 'zh-HK' || lang === 'zh-CN' ? 'zh' : 'en';
  const cacheKey = `${ONLINE_GUIDE_CACHE_PREFIX}${clean}_${wikiLang}`;
  const cached = readOnlineGuideCache(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  const { signal, cleanup } = createTimeoutController(externalSignal, 8500);
  try {
    let restInfo = null;
    try {
      const restRes = await fetch(
        `https://restcountries.com/v3.1/alpha/${encodeURIComponent(clean)}?fields=name,capital,currencies,languages,timezones,car,flags,region,subregion`,
        { signal },
      );
      if (restRes.ok) {
        const json = await restRes.json();
        restInfo = Array.isArray(json) ? json[0] : json;
      }
    } catch {
      // Non-fatal; continue to Wikipedia or links
    }

    const commonName = restInfo?.name?.common || fallbackName || clean;
    let summaryText = '';
    let wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(commonName.replace(/\s+/g, '_'))}`;
    const wikivoyageUrl = `https://en.wikivoyage.org/wiki/${encodeURIComponent(commonName.replace(/\s+/g, '_'))}`;

    const tryWikiSummary = async (langPrefix, title) => {
      try {
        const res = await fetch(
          `https://${langPrefix}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
          { signal },
        );
        if (!res.ok) return null;
        const json = await res.json();
        if (json?.extract) {
          return {
            extract: String(json.extract),
            url: json?.content_urls?.desktop?.page || '',
          };
        }
      } catch {
        // Ignore network errors
      }
      return null;
    };

    const primaryTitle = wikiLang === 'en' ? commonName : fallbackName || commonName;
    let wikiRes = await tryWikiSummary(wikiLang, primaryTitle);
    if (!wikiRes && wikiLang !== 'en') {
      wikiRes = await tryWikiSummary('en', commonName);
    }
    if (wikiRes) {
      summaryText = wikiRes.extract;
      if (wikiRes.url) wikiUrl = wikiRes.url;
    }

    const currencies = restInfo?.currencies
      ? Object.entries(restInfo.currencies).map(([curCode, meta]) =>
          meta?.symbol ? `${curCode} (${meta.symbol} ${meta.name || ''})`.trim() : curCode,
        )
      : [];
    const languages = restInfo?.languages ? Object.values(restInfo.languages) : [];
    const capitals = Array.isArray(restInfo?.capital) ? restInfo.capital : [];
    const timezones = Array.isArray(restInfo?.timezones) ? restInfo.timezones.slice(0, 4) : [];

    const result = {
      code: clean,
      commonName,
      region: [restInfo?.region, restInfo?.subregion].filter(Boolean).join(' · '),
      capital: capitals.join(', '),
      currencies: currencies.join(' / '),
      languages: languages.join(', '),
      drivingSide: restInfo?.car?.side || '',
      timezones: timezones.join(', '),
      summary: summaryText,
      wikiUrl,
      wikivoyageUrl,
      source: 'REST Countries & Wikipedia',
      fromCache: false,
    };

    if (restInfo || summaryText) {
      writeOnlineGuideCache(cacheKey, result);
    }
    return result;
  } finally {
    cleanup();
  }
}

export function isSpeechSynthesisSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function speakLocalPhrase(text, speechLang = 'en-US') {
  if (!isSpeechSynthesisSupported() || !String(text || '').trim()) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new window.SpeechSynthesisUtterance(String(text));
    utterance.lang = speechLang || 'en-US';
    utterance.rate = 0.92;
    const voices = synth.getVoices ? synth.getVoices() : [];
    const prefix = String(speechLang || '').toLowerCase().split('-')[0];
    const exactVoice = voices.find((v) => String(v.lang || '').toLowerCase() === String(speechLang || '').toLowerCase());
    const prefixVoice = voices.find((v) => String(v.lang || '').toLowerCase().startsWith(prefix));
    if (exactVoice) utterance.voice = exactVoice;
    else if (prefixVoice) utterance.voice = prefixVoice;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
