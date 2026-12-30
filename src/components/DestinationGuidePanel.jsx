import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass, ExternalLink, Languages, Phone, ShieldAlert, X } from 'lucide-react';
import { PHRASEBOOK_CARDS } from '../data/phrasebookData';
import { pickLocalized, t } from '../utils/i18n';
import { COUNTRY_CURRENCY_MAP } from '../utils/tripImporter';

const HOME_PASSPORT_HOTLINES = [
  {
    code: 'HK',
    flag: '🇭🇰',
    name: { 'zh-HK': '香港 (HK)', en: 'Hong Kong (HK)', ja: '香港 (HK)', 'zh-CN': '香港 (HK)', ko: '홍콩 (HK)' },
    agency: { 'zh-HK': '入境處「協助在外香港居民小組」24H 熱線', en: 'HK ImmD 24/7 Assistance Outside HK', ja: '香港入境処 24時間海外支援ホットライン', 'zh-CN': '香港入境处 24H 协助在外香港居民热线', ko: '홍콩 입경처 24시간 해외지원 핫라인' },
    phone: '+852 1868',
    tel: '+8521868',
    secondaryPhone: '+86-10-12308',
    officialUrl: 'https://www.immd.gov.hk/hkt/services/Assistance_Outside_Hong_Kong.html',
  },
  {
    code: 'TW',
    flag: '🇹🇼',
    name: { 'zh-HK': '台灣 (TW)', en: 'Taiwan (TW)', ja: '台湾 (TW)', 'zh-CN': '台湾 (TW)', ko: '대만 (TW)' },
    agency: { 'zh-HK': '外交部旅外國人急難救助全球免付費專線', en: 'Taiwan MOFA 24/7 Emergency Hotline', ja: '台湾外交部 24時間緊急連絡センター', 'zh-CN': '台湾旅外急难救助专线', ko: '대만 외교부 24시간 긴급전화' },
    phone: '+886-800-085-095',
    tel: '+886800085095',
    officialUrl: 'https://www.boca.gov.tw/',
  },
  {
    code: 'CN',
    flag: '🇨🇳',
    name: { 'zh-HK': '中國內地 (CN)', en: 'China (CN)', ja: '中国 (CN)', 'zh-CN': '中国内地 (CN)', ko: '중국 (CN)' },
    agency: { 'zh-HK': '外交部全球領事保護與服務應急熱線', en: 'China MFA Global Consular Protection', ja: '中国外交部 領事保護24時間ホットライン', 'zh-CN': '外交部全球领事保护与服务应急热线', ko: '중국 외교부 영사보호 24시간 핫라인' },
    phone: '+86-10-12308',
    tel: '+861012308',
    officialUrl: 'http://cs.mfa.gov.cn/',
  },
  {
    code: 'GB',
    flag: '🇬🇧',
    name: { 'zh-HK': '英國 / BNO (GB)', en: 'UK / BNO (GB)', ja: '英国 / BNO (GB)', 'zh-CN': '英国 / BNO (GB)', ko: '영국 / BNO (GB)' },
    agency: { 'zh-HK': '英國外交部 FCDO 24H 海外領事求助', en: 'UK FCDO 24/7 Consular Assistance', ja: '英国外務省 FCDO 24時間領事支援', 'zh-CN': '英国外交部 FCDO 24H 海外领事求助', ko: '영국 외무부 FCDO 24시간 영사지원' },
    phone: '+44 20 7008 5000',
    tel: '+442070085000',
    officialUrl: 'https://www.gov.uk/world/embassies',
  },
  {
    code: 'US',
    flag: '🇺🇸',
    name: { 'zh-HK': '美國 (US)', en: 'United States (US)', ja: '米国 (US)', 'zh-CN': '美国 (US)', ko: '미국 (US)' },
    agency: { 'zh-HK': '美國國務院海外公民緊急服務 (ACS)', en: 'US Dept. of State Overseas Citizens Services', ja: '米国務省 海外市民サービス', 'zh-CN': '美国国务院海外公民紧急服务', ko: '미국 국무부 해외시민 긴급서비스' },
    phone: '+1-202-501-4444',
    tel: '+12025014444',
    officialUrl: 'https://travel.state.gov/',
  },
  {
    code: 'CA',
    flag: '🇨🇦',
    name: { 'zh-HK': '加拿大 (CA)', en: 'Canada (CA)', ja: 'カナダ (CA)', 'zh-CN': '加拿大 (CA)', ko: '캐나다 (CA)' },
    agency: { 'zh-HK': '加拿大緊急監察與應變中心 (24/7)', en: 'Canada Emergency Watch & Response Centre', ja: 'カナダ緊急監視対応センター', 'zh-CN': '加拿大紧急监察与应变中心', ko: '캐나다 긴급대응센터' },
    phone: '+1-613-996-8885',
    tel: '+16139968885',
    officialUrl: 'https://travel.gc.ca/assistance/emergency-assistance',
  },
  {
    code: 'AU',
    flag: '🇦🇺',
    name: { 'zh-HK': '澳洲 (AU)', en: 'Australia (AU)', ja: 'オーストラリア (AU)', 'zh-CN': '澳大利亚 (AU)', ko: '호주 (AU)' },
    agency: { 'zh-HK': '澳洲領事緊急中心 (24/7)', en: 'Australia Consular Emergency Centre', ja: '豪州領事緊急センター', 'zh-CN': '澳大利亚领事紧急中心', ko: '호주 영사 긴급센터' },
    phone: '+61 2 6261 3305',
    tel: '+61262613305',
    officialUrl: 'https://www.smartraveller.gov.au/',
  },
  {
    code: 'SG',
    flag: '🇸🇬',
    name: { 'zh-HK': '新加坡 (SG)', en: 'Singapore (SG)', ja: 'シンガポール (SG)', 'zh-CN': '新加坡 (SG)', ko: '싱가포르 (SG)' },
    agency: { 'zh-HK': '新加坡外交部 24H 值班室 (MFA)', en: 'Singapore MFA 24-Hour Duty Office', ja: 'シンガポール外務省 24時間当直室', 'zh-CN': '新加坡外交部 24H 值班室', ko: '싱가포르 외교부 24시간 당직실' },
    phone: '+65 6379 8800',
    tel: '+6563798800',
    officialUrl: 'https://www.mfa.gov.sg/Overseas-Mission/Find-A-Singapore-Overseas-Mission',
  },
  {
    code: 'JP',
    flag: '🇯🇵',
    name: { 'zh-HK': '日本 (JP)', en: 'Japan (JP)', ja: '日本 (JP)', 'zh-CN': '日本 (JP)', ko: '일본 (JP)' },
    agency: { 'zh-HK': '日本外務省海外邦人援護／安全相談', en: 'Japan MOFA Consular Safety Center', ja: '外務省 領事サービスセンター（海外安全相談）', 'zh-CN': '日本外务省海外安全咨询中心', ko: '일본 외무성 해외안전상담센터' },
    phone: '+81-3-5501-8162',
    tel: '+81355018162',
    officialUrl: 'https://www.anzen.mofa.go.jp/',
  },
  {
    code: 'KR',
    flag: '🇰🇷',
    name: { 'zh-HK': '韓國 (KR)', en: 'South Korea (KR)', ja: '韓国 (KR)', 'zh-CN': '韩国 (KR)', ko: '대한민국 (KR)' },
    agency: { 'zh-HK': '韓國外交部領事呼叫中心 (24/7)', en: 'Korea MOFA Consular Call Center', ja: '韓国外交部 領事コールセンター', 'zh-CN': '韩国外交部领事呼叫中心', ko: '외교부 영사콜센터 (24시간)' },
    phone: '+82-2-3210-0404',
    tel: '+82232100404',
    officialUrl: 'https://www.0404.go.kr/',
  },
];

export default function DestinationGuidePanel({
  lang,
  trip,
  homePassports = [],
  onUpdateHomePassports,
}) {
  const [subTab, setSubTab] = useState('emergency');
  const [phraseCat, setPhraseCat] = useState('all');
  const [activePhrase, setActivePhrase] = useState(null);

  const tripCountry = String(trip?.country || 'JP').toUpperCase();
  const countryMeta = COUNTRY_CURRENCY_MAP[tripCountry];

  const togglePassport = (code) => {
    const exists = homePassports.includes(code);
    const next = exists ? homePassports.filter((c) => c !== code) : [...homePassports, code];
    onUpdateHomePassports?.(next);
  };

  const selectedHotlines = HOME_PASSPORT_HOTLINES.filter((p) => homePassports.includes(p.code));
  const filteredPhrases = PHRASEBOOK_CARDS.filter(
    (p) => phraseCat === 'all' || p.cat === phraseCat,
  );

  return (
    <div className="pane-scroll">
      {/* Header & Sub-tabs */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'guide.title')}</h2>
            <p className="panel-subtitle">
              {countryMeta?.label || tripCountry} · {trip?.region || ''}
            </p>
          </div>
          <span className={`tag ${tripCountry === 'JP' ? 'tag-blue' : 'tag-green'}`}>
            {tripCountry}
          </span>
        </div>

        <div className="pill-row">
          <button
            type="button"
            id="guide-subtab-emergency"
            className={`pill-btn ${subTab === 'emergency' ? 'active' : ''}`}
            onClick={() => setSubTab('emergency')}
          >
            <ShieldAlert size={13} />
            <span>{t(lang, 'guide.tabEmergency')}</span>
          </button>
          <button
            type="button"
            id="guide-subtab-culture"
            className={`pill-btn ${subTab === 'culture' ? 'active' : ''}`}
            onClick={() => setSubTab('culture')}
          >
            <Compass size={13} />
            <span>{t(lang, 'guide.tabCulture')}</span>
          </button>
        </div>
      </div>

      {subTab === 'emergency' && (
        <>
          {/* Multi-Nationality Passport Profile Selector */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'guide.passportTitle')}</strong>
              <span className="tag tag-blue num">{homePassports.length}</span>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'guide.passportHint')}
            </p>
            <div className="pill-row" style={{ flexWrap: 'wrap' }}>
              {HOME_PASSPORT_HOTLINES.map((p) => {
                const active = homePassports.includes(p.code);
                return (
                  <button
                    key={p.code}
                    type="button"
                    id={`passport-chip-${p.code}`}
                    className={`pill-btn ${active ? 'active' : ''}`}
                    onClick={() => togglePassport(p.code)}
                  >
                    <span>{p.flag}</span>
                    <span>{pickLocalized(p.name, lang)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Overseas Assistance 24/7 Hotlines */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>{t(lang, 'guide.overseasHotlinesTitle')}</strong>
            {selectedHotlines.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>
                {t(lang, 'guide.passportEmpty')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedHotlines.map((item) => (
                  <div
                    key={item.code}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      padding: '9px 10px',
                      borderRadius: 8,
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 800, color: '#991b1b' }}>
                      {item.flag} {pickLocalized(item.agency, lang)}
                    </div>
                    <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                      <a href={`tel:${item.tel}`} className="btn btn-xs btn-primary num">
                        <Phone size={11} />
                        <span>{item.phone}</span>
                      </a>
                      {item.secondaryPhone && (
                        <a
                          href={`tel:${item.secondaryPhone.replace(/[^+\d]/g, '')}`}
                          className="btn btn-xs num"
                        >
                          <Phone size={11} />
                          <span>{item.secondaryPhone}</span>
                        </a>
                      )}
                      <a
                        href={item.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-xs"
                      >
                        <span>{t(lang, 'guide.officialSource')}</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Phase 2 Preview Notice */}
          <div className="panel-card" style={{ background: '#f8fbff', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <ShieldAlert size={14} color="#0b5cab" />
              <strong style={{ fontSize: 12.5, color: '#0b5cab' }}>{t(lang, 'guide.phase2EmergencyTitle')}</strong>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'guide.phase2EmergencyDesc')}
            </p>
          </div>
        </>
      )}

      {subTab === 'culture' && (
        <>
          <div className="panel-card" style={{ background: '#f8fbff', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Compass size={14} color="#0b5cab" />
              <strong style={{ fontSize: 12.5, color: '#0b5cab' }}>{t(lang, 'guide.phase2CultureTitle')}</strong>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'guide.phase2CultureDesc')}
            </p>
          </div>

          {/* Integrated Point-and-Speak Phrasebook */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Languages size={16} color="#0b5cab" />
              <div>
                <h3 className="panel-title">{t(lang, 'tools.phraseTitle')}</h3>
                <p className="panel-subtitle">{t(lang, 'tools.phraseSubtitle')}</p>
              </div>
            </div>

            <div className="pill-scroll">
              {['all', 'dining', 'allergy', 'shopping', 'transit', 'emergency'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`pill-btn ${phraseCat === cat ? 'active' : ''}`}
                  onClick={() => setPhraseCat(cat)}
                >
                  {t(lang, `tools.phraseCat.${cat}`)}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredPhrases.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className="phrase-card"
                  onClick={() => setActivePhrase(card)}
                >
                  <div className="phrase-jp">{card.jp}</div>
                  <div className="phrase-romaji">{card.romaji}</div>
                  <div className="phrase-meaning">{pickLocalized(card.meaning, lang)}</div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {activePhrase &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setActivePhrase(null)}>
            <div className="modal-card narrow" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <strong>{t(lang, `tools.phraseCat.${activePhrase.cat}`)}</strong>
                <button type="button" className="btn btn-icon" onClick={() => setActivePhrase(null)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body" style={{ textAlign: 'center', padding: '24px 18px' }}>
                <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.4, color: '#0f172a' }}>
                  {activePhrase.jp}
                </div>
                <div style={{ fontSize: 13.5, color: '#0b5cab', fontWeight: 600 }}>
                  {activePhrase.romaji}
                </div>
                <div style={{ fontSize: 14, color: '#475569', marginTop: 6 }}>
                  {pickLocalized(activePhrase.meaning, lang)}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
