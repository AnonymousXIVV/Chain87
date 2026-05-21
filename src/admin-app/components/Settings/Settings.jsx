import React, { useState, useContext, useEffect, useMemo, useRef } from 'react';
import { DataContext, NotificationContext } from '../../App';
import {
  DEFAULT_PLATFORM_SETTINGS,
  mergePlatformSettings,
  usePlatformSettings,
  saveSettingsToApi,
  fetchAdminSettings,
  fetchSettingsHistory,
} from '../../../platformDefaults';
import { getAdminToken } from '../../adminApi';

const staffRoles = ['Super Admin', 'Office Manager', 'Team Leader', 'Agent'];

const SettingCard = ({ title, description, children, accent }) => (
  <section className="aax-settings-card" style={accent ? { borderLeft: `3px solid ${accent}` } : undefined}>
    <div className="aax-settings-card-header">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
    {children}
  </section>
);

const Field = ({ label, hint, children, wide = false, disabled = false }) => (
  <div className={`aax-settings-field ${wide ? 'aax-settings-field-wide' : ''}`} style={disabled ? { opacity: 0.55 } : undefined}>
    <label>{label}</label>
    {children}
    {hint && <small>{hint}</small>}
  </div>
);

const ToggleField = ({ label, hint, id, name, checked, onChange }) => (
  <div className="aax-settings-toggle-row">
    <div>
      <label htmlFor={id}>{label}</label>
      {hint && <small>{hint}</small>}
    </div>
    <input type="checkbox" id={id} name={name} checked={checked} onChange={onChange} />
  </div>
);

// Curated brand palettes — applied as a single click to all six color fields.
const COLOR_PRESETS = [
  {
    id: 'binance-gold',
    name: 'Binance Gold',
    primaryColor: '#F0B90B',
    secondaryColor: '#1E2026',
    accentColor: '#F0B90B',
    buttonColor: '#FCD535',
    backgroundColor: '#0B0E11',
    textColor: '#EAECEF',
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    primaryColor: '#4A8DFF',
    secondaryColor: '#1A2238',
    accentColor: '#5B9BFF',
    buttonColor: '#3B7BEE',
    backgroundColor: '#0A1128',
    textColor: '#EAF1FF',
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    primaryColor: '#0ECB81',
    secondaryColor: '#13261C',
    accentColor: '#22D195',
    buttonColor: '#0ECB81',
    backgroundColor: '#0A1A12',
    textColor: '#E6F7EE',
  },
  {
    id: 'royal-purple',
    name: 'Royal Purple',
    primaryColor: '#9B5CFF',
    secondaryColor: '#1F1530',
    accentColor: '#B985FF',
    buttonColor: '#8B3FFF',
    backgroundColor: '#0E0A1F',
    textColor: '#F1EAFF',
  },
  {
    id: 'rose-gold',
    name: 'Rose Gold',
    primaryColor: '#E8B4B8',
    secondaryColor: '#2A1F22',
    accentColor: '#F4C2C2',
    buttonColor: '#D4A5A5',
    backgroundColor: '#1A0F12',
    textColor: '#FBEAEC',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    primaryColor: '#00F0FF',
    secondaryColor: '#1A0033',
    accentColor: '#FF00E5',
    buttonColor: '#00F0FF',
    backgroundColor: '#08001A',
    textColor: '#E0F7FF',
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    primaryColor: '#FF6B6B',
    secondaryColor: '#2A1418',
    accentColor: '#FFA94D',
    buttonColor: '#FF6B6B',
    backgroundColor: '#1A0A0E',
    textColor: '#FFF1ED',
  },
  {
    id: 'arctic-aurora',
    name: 'Arctic Aurora',
    primaryColor: '#7DF9FF',
    secondaryColor: '#0F1F33',
    accentColor: '#A0E7E5',
    buttonColor: '#5DC9D9',
    backgroundColor: '#06121F',
    textColor: '#E8FAFD',
  },
  {
    id: 'crimson-onyx',
    name: 'Crimson Onyx',
    primaryColor: '#DC143C',
    secondaryColor: '#1A0508',
    accentColor: '#FF4B5C',
    buttonColor: '#C9082A',
    backgroundColor: '#0A0205',
    textColor: '#FFEAEE',
  },
  {
    id: 'champagne-noir',
    name: 'Champagne Noir',
    primaryColor: '#D4AF37',
    secondaryColor: '#1A1A1A',
    accentColor: '#E5C158',
    buttonColor: '#BF9D2A',
    backgroundColor: '#080808',
    textColor: '#F5EFD9',
  },
  {
    id: 'sage-mint',
    name: 'Sage Mint',
    primaryColor: '#88D8B0',
    secondaryColor: '#1A2620',
    accentColor: '#A8E6CF',
    buttonColor: '#5FBF8A',
    backgroundColor: '#0A1612',
    textColor: '#EAF7F0',
  },
  {
    id: 'deep-space',
    name: 'Deep Space',
    primaryColor: '#6C5CE7',
    secondaryColor: '#181229',
    accentColor: '#A29BFE',
    buttonColor: '#6C5CE7',
    backgroundColor: '#070414',
    textColor: '#EFEBFF',
  },
  {
    id: 'electric-lime',
    name: 'Electric Lime',
    primaryColor: '#C6FF00',
    secondaryColor: '#1A2300',
    accentColor: '#AEEA00',
    buttonColor: '#C6FF00',
    backgroundColor: '#0B1100',
    textColor: '#F4FFD6',
  },
  {
    id: 'tangerine-dream',
    name: 'Tangerine Dream',
    primaryColor: '#FF8C42',
    secondaryColor: '#2A1810',
    accentColor: '#FFB570',
    buttonColor: '#FF7029',
    backgroundColor: '#1A0E07',
    textColor: '#FFF0E2',
  },
  {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    primaryColor: '#26C6DA',
    secondaryColor: '#0E2A30',
    accentColor: '#4DD0E1',
    buttonColor: '#00ACC1',
    backgroundColor: '#06181C',
    textColor: '#E2F7FA',
  },
  {
    id: 'pearl-light',
    name: 'Pearl (Light)',
    primaryColor: '#1F2937',
    secondaryColor: '#E5E7EB',
    accentColor: '#3B82F6',
    buttonColor: '#1F2937',
    backgroundColor: '#F9FAFB',
    textColor: '#0F172A',
  },
  {
    id: 'tidio-light',
    name: 'Tidio (Light)',
    primaryColor: '#0066FF',
    secondaryColor: '#F1F4F8',
    accentColor: '#00A3FF',
    buttonColor: '#0066FF',
    backgroundColor: '#FFFFFF',
    textColor: '#0B1F3A',
  },
  {
    id: 'discord-light',
    name: 'Discord (Light)',
    primaryColor: '#5865F2',
    secondaryColor: '#EBEDEF',
    accentColor: '#404EED',
    buttonColor: '#5865F2',
    backgroundColor: '#FFFFFF',
    textColor: '#060607',
  },
  {
    id: 'stripe-light',
    name: 'Stripe (Light)',
    primaryColor: '#635BFF',
    secondaryColor: '#F6F9FC',
    accentColor: '#00D4FF',
    buttonColor: '#635BFF',
    backgroundColor: '#FFFFFF',
    textColor: '#0A2540',
  },
  {
    id: 'cleo-light',
    name: 'Cleo (Light)',
    primaryColor: '#FF2E63',
    secondaryColor: '#FFFFFF',
    accentColor: '#B946FF',
    buttonColor: '#FF2E63',
    backgroundColor: '#FFF5F8',
    textColor: '#1A0F1F',
  },
  {
    id: 'replit-light',
    name: 'Replit (Light)',
    primaryColor: '#F26207',
    secondaryColor: '#F0EBE3',
    accentColor: '#FF6B35',
    buttonColor: '#F26207',
    backgroundColor: '#FCFAF6',
    textColor: '#1A1A1A',
  },
  {
    id: 'violet-mist-light',
    name: 'Violet Mist (Light)',
    primaryColor: '#7C3AED',
    secondaryColor: '#F3F0FF',
    accentColor: '#A78BFA',
    buttonColor: '#7C3AED',
    backgroundColor: '#FAF8FF',
    textColor: '#1E1B3A',
  },
  {
    id: 'lavender-bloom-light',
    name: 'Lavender Bloom (Light)',
    primaryColor: '#8B5CF6',
    secondaryColor: '#EDE9FE',
    accentColor: '#C4B5FD',
    buttonColor: '#7C3AED',
    backgroundColor: '#FFFFFF',
    textColor: '#2E1065',
  },
  {
    id: 'sky-blue-light',
    name: 'Sky Blue (Light)',
    primaryColor: '#2563EB',
    secondaryColor: '#EFF6FF',
    accentColor: '#3B82F6',
    buttonColor: '#2563EB',
    backgroundColor: '#F8FAFC',
    textColor: '#0F172A',
  },
  {
    id: 'azure-light',
    name: 'Azure (Light)',
    primaryColor: '#0EA5E9',
    secondaryColor: '#E0F2FE',
    accentColor: '#38BDF8',
    buttonColor: '#0284C7',
    backgroundColor: '#FFFFFF',
    textColor: '#0C4A6E',
  },
  {
    id: 'mint-garden-light',
    name: 'Mint Garden (Light)',
    primaryColor: '#10B981',
    secondaryColor: '#ECFDF5',
    accentColor: '#34D399',
    buttonColor: '#059669',
    backgroundColor: '#F0FDF4',
    textColor: '#064E3B',
  },
  {
    id: 'sage-light',
    name: 'Sage (Light)',
    primaryColor: '#16A34A',
    secondaryColor: '#F0FDF4',
    accentColor: '#4ADE80',
    buttonColor: '#16A34A',
    backgroundColor: '#FFFFFF',
    textColor: '#14532D',
  },
];

const PresetThemeButton = ({ preset, isActive, onApply }) => (
  <button
    type="button"
    onClick={() => onApply(preset)}
    aria-label={`Apply ${preset.name} theme`}
    aria-pressed={isActive}
    title={`Apply the ${preset.name} palette to all six colors`}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 12px',
      borderRadius: 10,
      background: isActive ? 'rgba(14,203,129,0.08)' : 'rgba(255,255,255,0.03)',
      border: `1px solid ${isActive ? 'rgba(14,203,129,0.45)' : 'rgba(255,255,255,0.08)'}`,
      color: '#EAECEF',
      cursor: 'pointer',
      fontSize: 12,
      fontWeight: 600,
      transition: 'background 0.15s ease, border-color 0.15s ease, transform 0.15s ease',
      minWidth: 0,
    }}
    onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; }}
    onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
  >
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        borderRadius: 6,
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
        flexShrink: 0,
      }}
    >
      <span style={{ width: 14, height: 22, background: preset.backgroundColor }} />
      <span style={{ width: 14, height: 22, background: preset.primaryColor }} />
      <span style={{ width: 14, height: 22, background: preset.accentColor }} />
      <span style={{ width: 14, height: 22, background: preset.buttonColor }} />
    </span>
    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{preset.name}</span>
    {isActive && <i className="fas fa-check" style={{ color: '#0ECB81', fontSize: 11, marginLeft: 'auto' }} />}
  </button>
);

const ColorField = ({ id, label, value, onChange, hint }) => (
  <Field label={label} hint={hint}>
    <div className="aax-settings-color-row">
      <input type="color" id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`} />
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder="#F0B90B" />
      <span className="aax-settings-color-swatch" style={{ backgroundColor: value }} title={value} />
    </div>
  </Field>
);

// ---------------------------------------------------------------------------
// Live Preview Modal — a state-of-the-art before/after preview that mounts
// when the admin clicks "Preview & Save" on the color scheme. Renders both
// the saved theme and the pending theme side-by-side with mini reproductions
// of the landing-page hero, the credit card, and the brand mark.
// ---------------------------------------------------------------------------
const PreviewPane = ({ title, settings, badge, badgeColor }) => {
  const platformName = settings.platformName || 'Chain-IQ';
  const abbreviation = settings.platformAbbreviation || 'CIQ';
  const heroHeader = settings.heroHeader || 'The next-gen\ncrypto wallet.';
  const heroStatement = settings.heroStatement || 'Real-time market analytics in one wallet.';
  const year = settings.platformYear || new Date().getFullYear();
  const primary = settings.primaryColor || '#F0B90B';
  const accent = settings.accentColor || primary;
  const button = settings.buttonColor || accent;
  const bg = settings.backgroundColor || '#0a0a0f';
  const text = settings.textColor || '#F9FAFB';

  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)', background: '#0E1116' }}>
      <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#161A1E', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#EAECEF', letterSpacing: '0.02em' }}>{title}</div>
        <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: `${badgeColor}1A`, color: badgeColor, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{badge}</span>
      </div>

      {/* Mini landing page — sized generously so the preview reads well */}
      <div style={{ background: bg, color: text, padding: '20px 22px 16px', display: 'flex', flexDirection: 'column', gap: 18, minHeight: 540 }}>
        {/* Top nav — logo + nav links + Login + Sign Up */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <div style={{ width: 26, height: 26, borderRadius: 7, background: primary, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, color: '#000', flexShrink: 0 }}>{abbreviation}</div>
            <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{platformName}</div>
          </div>
          <div style={{ display: 'none', alignItems: 'center', gap: 14, fontSize: 11, opacity: 0.75 }} className="aax-preview-navlinks">
            <span>Features</span><span>Pricing</span><span>About</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button style={{ padding: '5px 12px', borderRadius: 999, border: `1px solid ${accent}`, background: 'transparent', color: text, fontSize: 11, fontWeight: 700, cursor: 'default' }}>Login</button>
            <button style={{ padding: '5px 12px', borderRadius: 999, border: 'none', background: accent, color: '#000', fontSize: 11, fontWeight: 700, cursor: 'default' }}>Sign Up</button>
          </div>
        </div>

        {/* Hero */}
        <div style={{ textAlign: 'center', padding: '20px 4px 8px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '4px 10px', borderRadius: 999, marginBottom: 14,
            background: `${accent}1F`, color: accent,
            fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
          }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: accent }} />
            New · Live trading
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15, whiteSpace: 'pre-line', letterSpacing: '-0.02em' }}>{heroHeader}</div>
          <div style={{ fontSize: 12, color: text, opacity: 0.72, marginTop: 10, lineHeight: 1.55, maxWidth: 320, marginLeft: 'auto', marginRight: 'auto' }}>{heroStatement}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 18 }}>
            <button style={{ padding: '8px 16px', borderRadius: 999, border: 'none', background: button, color: '#000', fontSize: 12, fontWeight: 700, cursor: 'default' }}>Create Wallet</button>
            <button style={{ padding: '8px 16px', borderRadius: 999, border: `1px solid ${accent}`, background: 'transparent', color: accent, fontSize: 12, fontWeight: 700, cursor: 'default' }}>Learn More</button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
          padding: '12px 8px', borderRadius: 12,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.05)',
        }}>
          {[
            { v: '$2.4B+', l: 'Volume' },
            { v: '180+', l: 'Countries' },
            { v: '4.9★', l: 'Rating' },
          ].map((s) => (
            <div key={s.l} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: primary }}>{s.v}</div>
              <div style={{ fontSize: 9, opacity: 0.6, marginTop: 2, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{s.l}</div>
            </div>
          ))}
        </div>

        {/* Feature pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {['Instant Swaps', 'Cold Storage', '24/7 Support'].map((f) => (
            <span key={f} style={{
              fontSize: 10, fontWeight: 600, padding: '4px 10px', borderRadius: 999,
              background: `${primary}14`, color: text, opacity: 0.85,
              border: `1px solid ${primary}33`,
            }}>{f}</span>
          ))}
        </div>

        {/* Footer */}
        <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)', textAlign: 'center', fontSize: 10, color: text, opacity: 0.5 }}>
          © {year} {platformName} Technologies Inc. All Rights Reserved.
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Card Preview — a dedicated mini credit-card mock that lives next to the
// "Card Brand Name" controls so admins can see exactly how the brand name and
// current color palette look on issued credit cards.
// ---------------------------------------------------------------------------
const CardPreview = ({ settings }) => {
  const cardBrand = (settings.cardBrandName || '').trim() || 'Brand Name';
  const primary = settings.primaryColor || '#F0B90B';
  const accent = settings.accentColor || primary;

  // Mirror the real wallet-card "gold" gradient direction (135deg, 3 stops)
  // so this preview looks identical to the issued card on the user platform.
  const gradient = `linear-gradient(135deg, ${primary} 0%, ${accent} 50%, ${primary} 100%)`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#848E9C', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        Card Preview
      </div>

      {/* Real-card aspect ratio (1.586:1, ISO/IEC 7810 ID-1) — caps width so
          it doesn't stretch awkwardly across the column. */}
      <div
        aria-label={`${cardBrand} credit card preview`}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 340,
          aspectRatio: '1.586 / 1',
          borderRadius: 16,
          padding: '20px 22px 18px',
          background: gradient,
          color: '#0B0E11',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
          boxShadow: [
            '0 1px 0 rgba(255,255,255,0.10) inset',
            '0 -1px 0 rgba(0,0,0,0.25) inset',
            '0 12px 30px rgba(0,0,0,0.45)',
          ].join(', '),
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Pattern + shine overlays — same as .wc-pattern / .wc-shine on platform */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at 80% 20%, rgba(255,255,255,0.10) 0%, transparent 60%),' +
            'radial-gradient(ellipse at 20% 80%, rgba(255,255,255,0.05) 0%, transparent 50%)',
        }} />
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none',
          background:
            'linear-gradient(120deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 35%, transparent 60%),' +
            'radial-gradient(circle at 100% 0%, rgba(255,255,255,0.14) 0%, transparent 40%)',
        }} />

        {/* Top row: brand + tier */}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{
            fontSize: 15, fontWeight: 700, letterSpacing: '0.02em',
            textShadow: '0 1px 2px rgba(0,0,0,0.20)',
            maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{cardBrand}</div>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase', opacity: 0.78,
          }}>GOLD</div>
        </div>

        {/* Middle: chip + card number — matches .wc-middle layout exactly */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12 }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="38" height="28" viewBox="0 0 40 30" style={{ flexShrink: 0, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}>
            <defs>
              <linearGradient id="card-preview-chip" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f5d76e" />
                <stop offset="100%" stopColor="#b8860b" />
              </linearGradient>
            </defs>
            <rect width="40" height="30" fill="url(#card-preview-chip)" rx="4" />
            <path d="M10 15h20M20 5v20M15 10h10M15 20h10" stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" />
          </svg>
          <div style={{
            fontFamily: "'Roboto Mono', 'Menlo', 'Courier New', monospace",
            fontSize: 17, fontWeight: 600, letterSpacing: '0.14em',
            textShadow: '0 1px 2px rgba(0,0,0,0.30)',
          }}>•••• •••• •••• 4242</div>
        </div>

        {/* Bottom row: holder + balance + visa logo — matches .wc-bottom */}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.65, marginBottom: 3 }}>Card Holder</div>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', textShadow: '0 1px 2px rgba(0,0,0,0.2)' }}>JANE DOE</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.65, marginBottom: 3 }}>Balance</div>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.01em', textShadow: '0 1px 2px rgba(0,0,0,0.2)' }}>$12,450</div>
          </div>
          <i className="fab fa-cc-visa" style={{ fontSize: 26, opacity: 0.95, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))', marginLeft: 4 }} />
        </div>
      </div>

      <p style={{ margin: '2px 2px 0', color: '#848E9C', fontSize: 11, lineHeight: 1.5 }}>
        <i className="fas fa-bolt" style={{ marginRight: 5, color: '#F0B90B' }} />
        Live preview — matches exactly how cards appear on the user platform.
      </p>
    </div>
  );
};

const LivePreviewModal = ({ isOpen, savedSettings, pendingSettings, onClose, onConfirm, onRevert }) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live design preview"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(8, 10, 14, 0.78)',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24, animation: 'aax-preview-fade 0.18s ease',
      }}
    >
      <style>{`
        @keyframes aax-preview-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes aax-preview-slide { from { transform: translateY(8px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      `}</style>
      <div
        style={{
          background: '#161A1E', borderRadius: 16, width: '100%', maxWidth: 1100,
          maxHeight: '92vh', display: 'flex', flexDirection: 'column',
          border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
          animation: 'aax-preview-slide 0.22s ease',
        }}
      >
        {/* Header */}
        <div style={{ padding: '18px 22px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#EAECEF', letterSpacing: '-0.01em' }}>Live Design Preview</h3>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#848E9C' }}>
              See exactly how your platform will look before saving. Compare side-by-side, then confirm or cancel.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close preview"
            style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#EAECEF', cursor: 'pointer', fontSize: 16, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >×</button>
        </div>

        {/* Body — two preview panes */}
        <div style={{ padding: 22, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18, flex: 1, background: '#0E1116' }}>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <PreviewPane title="Currently Live" settings={savedSettings} badge="Before" badgeColor="#848E9C" />
            <PreviewPane title="Pending Changes" settings={pendingSettings} badge="After" badgeColor="#0ECB81" />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, background: 'rgba(240,185,11,0.06)', border: '1px solid rgba(240,185,11,0.18)', borderRadius: 10 }}>
            <i className="fas fa-info-circle" style={{ color: '#F0B90B', marginTop: 2 }} />
            <div style={{ fontSize: 12, color: '#EAECEF', lineHeight: 1.55 }}>
              The preview reflects every branding, hero, color, and card change you've made in this session.
              Click <strong>Save Changes</strong> to publish them across the entire platform, or <strong>Revert to Default Design</strong> to restore the original Chain-IQ identity.
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div style={{ padding: '14px 22px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#161A1E', borderBottomLeftRadius: 16, borderBottomRightRadius: 16 }}>
          <button
            type="button"
            onClick={onRevert}
            style={{ padding: '10px 16px', borderRadius: 10, background: 'transparent', color: '#F6465D', border: '1px solid rgba(246,70,93,0.35)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
            title="Restore the original Chain-IQ defaults for every field"
          >
            <i className="fas fa-undo" style={{ marginRight: 6 }}></i>
            Revert to Default Design
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '10px 18px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', color: '#EAECEF', border: '1px solid rgba(255,255,255,0.1)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              style={{ padding: '10px 22px', borderRadius: 10, background: '#0ECB81', color: '#0a0a0f', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(14,203,129,0.35)' }}
            >
              <i className="fas fa-check" style={{ marginRight: 6 }}></i>
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Settings = () => {
  const {
    userFees,
    setUserFees,
    clientSpecificFees,
    setClientSpecificFees,
    leads,
    logAdminAction,
  } = useContext(DataContext);
  const showNotification = useContext(NotificationContext);
  // Live snapshot of the persisted platform settings — used for the
  // "current vs. preview" diff in the Live Preview modal. The form's own
  // working copy is `tempSettings` (initialized lazily below).
  const platformSettings = usePlatformSettings();

  // Form working copy — initialized to defaults, then overwritten on mount
  // with the authoritative values fetched from the backend database.
  const [tempSettings, setTempSettings] = useState(mergePlatformSettings({}));
  const [settingsLoading, setSettingsLoading] = useState(true);
  // Tracks whether the user has unsaved edits. While dirty, we do NOT let
  // incoming backend refreshes clobber the in-progress form values.
  const [isDirty, setIsDirty] = useState(false);

  const [tempUserFees, setTempUserFees] = useState(userFees);
  const [tempClientSpecificFees, setTempClientSpecificFees] = useState(clientSpecificFees);

  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmRevertOpen, setConfirmRevertOpen] = useState(false);

  // Custom color palettes — stored in the database as part of platform_settings.
  const [customThemes, setCustomThemes] = useState([]);
  const [savingCustomTheme, setSavingCustomTheme] = useState(false);
  const [newThemeName, setNewThemeName] = useState('');

  // History tab
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const leadAccounts = leads.filter((lead) => !staffRoles.includes(lead.role));

  // Load ALL settings from the backend on mount — the only source of truth.
  useEffect(() => {
    (async () => {
      const s = await fetchAdminSettings(getAdminToken());
      if (s) {
        const merged = mergePlatformSettings(s);
        setTempSettings(merged);
        if (s.userFees && typeof s.userFees === 'object') {
          setTempUserFees((prev) => ({ ...prev, ...s.userFees }));
        }
        if (s.clientFees && typeof s.clientFees === 'object') {
          setTempClientSpecificFees(s.clientFees);
        }
        if (Array.isArray(s.customThemes)) {
          setCustomThemes(s.customThemes);
        }
      }
      setSettingsLoading(false);
    })();
  }, []);

  // (Card brand name is now fully manual — admin types whatever should appear
  // on issued cards, independent of the platform name.)

  const handleSettingChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTempSettings((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    setIsDirty(true);
  };

  const handleColorChange = (colorName, value) => {
    setTempSettings((prev) => ({ ...prev, [colorName]: value }));
    setIsDirty(true);
  };

  const handleApplyPreset = (preset) => {
    setTempSettings((prev) => ({
      ...prev,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
      buttonColor: preset.buttonColor,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
    }));
    setIsDirty(true);
    showNotification(`Applied "${preset.name}" theme — review the live preview, then click Save Settings to publish.`, 'info');
  };

  const activePresetId = useMemo(() => {
    const all = [...COLOR_PRESETS, ...customThemes];
    const match = all.find(
      (p) =>
        (tempSettings.primaryColor || '').toLowerCase() === (p.primaryColor || '').toLowerCase() &&
        (tempSettings.secondaryColor || '').toLowerCase() === (p.secondaryColor || '').toLowerCase() &&
        (tempSettings.accentColor || '').toLowerCase() === (p.accentColor || '').toLowerCase() &&
        (tempSettings.buttonColor || '').toLowerCase() === (p.buttonColor || '').toLowerCase() &&
        (tempSettings.backgroundColor || '').toLowerCase() === (p.backgroundColor || '').toLowerCase() &&
        (tempSettings.textColor || '').toLowerCase() === (p.textColor || '').toLowerCase()
    );
    return match ? match.id : null;
  }, [
    tempSettings.primaryColor,
    tempSettings.secondaryColor,
    tempSettings.accentColor,
    tempSettings.buttonColor,
    tempSettings.backgroundColor,
    tempSettings.textColor,
    customThemes,
  ]);

  const persistCustomThemes = (next) => {
    saveSettingsToApi({ customThemes: next }, getAdminToken()).catch(() => {});
  };

  const handleStartSavingCustomTheme = () => {
    // Suggest a unique default name
    const base = 'My Custom Theme';
    let suggested = base;
    let counter = 2;
    const taken = new Set([
      ...COLOR_PRESETS.map((p) => p.name.toLowerCase()),
      ...customThemes.map((p) => (p.name || '').toLowerCase()),
    ]);
    while (taken.has(suggested.toLowerCase())) {
      suggested = `${base} ${counter++}`;
    }
    setNewThemeName(suggested);
    setSavingCustomTheme(true);
  };

  const handleConfirmSaveCustomTheme = () => {
    const name = (newThemeName || '').trim();
    if (!name) {
      showNotification('Please enter a name for your custom theme.', 'error');
      return;
    }
    const taken = [
      ...COLOR_PRESETS.map((p) => p.name.toLowerCase()),
      ...customThemes.map((p) => (p.name || '').toLowerCase()),
    ];
    if (taken.includes(name.toLowerCase())) {
      showNotification(`A theme named "${name}" already exists. Pick a different name.`, 'error');
      return;
    }
    const newTheme = {
      id: `custom-${Date.now()}`,
      name,
      isCustom: true,
      primaryColor: tempSettings.primaryColor,
      secondaryColor: tempSettings.secondaryColor,
      accentColor: tempSettings.accentColor,
      buttonColor: tempSettings.buttonColor,
      backgroundColor: tempSettings.backgroundColor,
      textColor: tempSettings.textColor,
    };
    const next = [...customThemes, newTheme];
    setCustomThemes(next);
    persistCustomThemes(next);
    setSavingCustomTheme(false);
    setNewThemeName('');
    showNotification(`Saved "${name}" to your custom theme library.`, 'success');
  };

  const handleCancelSaveCustomTheme = () => {
    setSavingCustomTheme(false);
    setNewThemeName('');
  };

  const handleDeleteCustomTheme = (themeId, themeName) => {
    const next = customThemes.filter((t) => t.id !== themeId);
    setCustomThemes(next);
    persistCustomThemes(next);
    showNotification(`Removed "${themeName}" from your theme library.`, 'info');
  };

  // -------------------------------------------------------------------------
  // Export / Import — share custom-theme libraries across browsers + teammates
  // as a portable JSON file.
  // -------------------------------------------------------------------------
  const importFileInputRef = useRef(null);

  const handleExportCustomThemes = () => {
    if (customThemes.length === 0) {
      showNotification('No custom themes to export yet. Save one first using "Save as Custom Theme".', 'info');
      return;
    }
    const payload = {
      type: 'chainiq-custom-color-themes',
      version: 1,
      exportedAt: new Date().toISOString(),
      themes: customThemes,
    };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const stamp = new Date().toISOString().slice(0, 10);
      link.download = `chainiq-custom-themes-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotification(`Exported ${customThemes.length} custom theme${customThemes.length === 1 ? '' : 's'} as JSON.`, 'success');
    } catch (err) {
      console.error('Failed to export custom themes:', err);
      showNotification('Could not export themes — try again.', 'error');
    }
  };

  const handleImportButtonClick = () => {
    if (importFileInputRef.current) {
      importFileInputRef.current.value = '';
      importFileInputRef.current.click();
    }
  };

  const handleImportCustomThemes = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result || '{}'));
        const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.themes) ? parsed.themes : null);
        if (!incoming) {
          showNotification('That file does not look like a Chain-IQ theme export.', 'error');
          return;
        }

        const REQUIRED = ['primaryColor', 'secondaryColor', 'accentColor', 'buttonColor', 'backgroundColor', 'textColor'];
        const valid = incoming.filter(
          (t) => t && typeof t === 'object' && typeof t.name === 'string' && REQUIRED.every((k) => typeof t[k] === 'string')
        );
        if (valid.length === 0) {
          showNotification('No valid themes found in that file.', 'error');
          return;
        }

        // Merge: skip themes whose name collides with built-ins or existing
        // custom themes (case-insensitive). Re-issue IDs to avoid collisions.
        const builtInNames = new Set(COLOR_PRESETS.map((p) => p.name.toLowerCase()));
        const existingNames = new Set(customThemes.map((p) => (p.name || '').toLowerCase()));
        const accepted = [];
        const skipped = [];
        valid.forEach((t, idx) => {
          const lname = t.name.toLowerCase();
          if (builtInNames.has(lname) || existingNames.has(lname)) {
            skipped.push(t.name);
            return;
          }
          existingNames.add(lname);
          accepted.push({
            id: `custom-${Date.now()}-${idx}`,
            name: t.name.slice(0, 48),
            isCustom: true,
            primaryColor: t.primaryColor,
            secondaryColor: t.secondaryColor,
            accentColor: t.accentColor,
            buttonColor: t.buttonColor,
            backgroundColor: t.backgroundColor,
            textColor: t.textColor,
          });
        });

        if (accepted.length === 0) {
          showNotification(`No new themes imported — all ${skipped.length} were duplicates.`, 'info');
          return;
        }
        const next = [...customThemes, ...accepted];
        setCustomThemes(next);
        persistCustomThemes(next);

        const skippedMsg = skipped.length > 0 ? ` Skipped ${skipped.length} duplicate${skipped.length === 1 ? '' : 's'}.` : '';
        showNotification(`Imported ${accepted.length} theme${accepted.length === 1 ? '' : 's'}.${skippedMsg}`, 'success');
      } catch (err) {
        console.error('Failed to import custom themes:', err);
        showNotification('Could not read that file — make sure it is a valid Chain-IQ theme JSON.', 'error');
      }
    };
    reader.onerror = () => {
      showNotification('Failed to read the selected file.', 'error');
    };
    reader.readAsText(file);
  };

  const handleFeeChange = (e) => {
    const { name, value } = e.target;
    setTempUserFees((prev) => ({ ...prev, [name]: value === '' ? '' : parseFloat(value) }));
  };

  const handleClientFeeChange = (e) => {
    const { name, value } = e.target;
    setTempClientSpecificFees((prev) => ({
      ...prev,
      [selectedLeadId]: {
        ...prev[selectedLeadId],
        [name]: value === '' ? '' : parseFloat(value),
      },
    }));
  };

  const handleClientSelection = (leadId) => {
    setSelectedLeadId(leadId);
    if (leadId && !tempClientSpecificFees[leadId]) {
      setTempClientSpecificFees((prev) => ({ ...prev, [leadId]: {} }));
    }
  };

  const getEffectiveFee = (feeType, clientId = null) => {
    if (clientId && tempClientSpecificFees[clientId] && tempClientSpecificFees[clientId][feeType] !== undefined && tempClientSpecificFees[clientId][feeType] !== '') {
      return tempClientSpecificFees[clientId][feeType];
    }
    return tempUserFees[feeType];
  };

  // -------------------------------------------------------------------------
  // Persisting changes — backend is the ONLY store.
  //
  // saveSettingsToApi() PUT to /api/admin/settings, writes to the database,
  // and calls updateLocalSettingsState() internally so every usePlatformSettings()
  // subscriber (DataContext CSS-variable effect, admin panel, landing page)
  // re-renders with the new values — no localStorage involved.
  // -------------------------------------------------------------------------
  const [isSaving, setIsSaving] = useState(false);

  const persistSettings = async (settingsToSave, action = 'Update Platform Settings', detail = 'Updated platform configuration, branding, and color scheme.') => {
    const merged = mergePlatformSettings({
      ...settingsToSave,
      cardBrandFollowsPlatformName: false,
      cardBrandName: (settingsToSave.cardBrandName || '').trim() || 'Chain-IQ',
    });
    const result = await saveSettingsToApi(merged, getAdminToken());
    if (result.ok && result.settings) {
      setTempSettings(mergePlatformSettings(result.settings));
    } else {
      setTempSettings(merged);
    }
    setIsDirty(false);
    logAdminAction('Admin', action, detail);
    return merged;
  };

  const handleSaveSettings = async (e) => {
    e?.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const fullSettings = {
        ...tempSettings,
        userFees: tempUserFees,
        clientFees: tempClientSpecificFees,
        customThemes,
      };
      await persistSettings(fullSettings);
      setUserFees(tempUserFees);
      setClientSpecificFees(tempClientSpecificFees);
      showNotification('Platform settings, branding, and fees saved to database successfully.', 'success');
    } catch {
      showNotification('Failed to save settings. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreviewAndSave = () => setPreviewOpen(true);

  const handleConfirmFromPreview = async () => {
    setPreviewOpen(false);
    const fullSettings = {
      ...tempSettings,
      userFees: tempUserFees,
      clientFees: tempClientSpecificFees,
      customThemes,
    };
    await persistSettings(fullSettings, 'Update Platform Settings (via preview)', 'Confirmed branding & color changes from live preview.');
    showNotification('Platform settings saved to database successfully.', 'success');
  };

  const handleRevertToDefaults = async () => {
    const fresh = mergePlatformSettings({});
    setConfirmRevertOpen(false);
    setPreviewOpen(false);
    await persistSettings(
      { ...fresh, userFees: tempUserFees, clientFees: tempClientSpecificFees, customThemes },
      'Revert to Default Design',
      'Restored original Chain-IQ branding, hero copy, and color scheme.'
    );
    setTempSettings(fresh);
    showNotification('Platform restored to the default Chain-IQ design.', 'success');
  };

  const loadHistory = async () => {
    setHistoryLoading(true);
    const result = await fetchSettingsHistory(getAdminToken());
    setHistoryRecords(result.history || []);
    setHistoryLoading(false);
  };

  // The "saved" snapshot used by the Live Preview modal — taken from the
  // currently live platformSettings (NOT tempSettings) so the user genuinely
  // sees a before/after.
  const savedSnapshot = useMemo(
    () => mergePlatformSettings(platformSettings),
    [platformSettings]
  );

  if (settingsLoading) {
    return (
      <div id="settings-section" className="aax-admin-section aax-settings-page-redesign" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 320 }}>
        <div style={{ textAlign: 'center', color: '#848E9C' }}>
          <i className="fas fa-spinner fa-spin" style={{ fontSize: 32, marginBottom: 14 }}></i>
          <p style={{ fontSize: 14 }}>Loading settings from database…</p>
        </div>
      </div>
    );
  }

  return (
    <div id="settings-section" className="aax-admin-section aax-settings-page-redesign">
      <div className="aax-settings-page-header">
        <div>
          <h2>Platform Settings</h2>
          <p>Configure platform identity, branding, security, and fee rules. Changes are saved to the database and propagate to every browser immediately.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="aax-btn-binance-secondary"
            onClick={() => { setHistoryOpen(true); loadHistory(); }}
            title="View settings change history"
          >
            <i className="fas fa-history" style={{ marginRight: 6 }}></i>
            History
          </button>
          <button type="button" className="aax-btn-binance-secondary" onClick={handlePreviewAndSave}>
            <i className="fas fa-eye" style={{ marginRight: 6 }}></i>
            Preview & Save
          </button>
        </div>
      </div>

      <form className="aax-settings-form" onSubmit={handleSaveSettings}>
        {/* ---------------------------------------------------------------- */}
        {/* General                                                          */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard title="General Settings" description="Basic platform configuration and account controls.">
          <div className="aax-settings-grid aax-settings-grid-two">
            <Field label="Platform Name" hint="Displayed throughout the user app, landing page, and footer.">
              <input type="text" id="platform-name" name="platformName" value={tempSettings.platformName || ''} onChange={handleSettingChange} />
            </Field>
            <Field label="Base Currency" hint="Primary currency for transactions and displays.">
              <input type="text" id="base-currency" name="baseCurrency" value={tempSettings.baseCurrency || ''} onChange={handleSettingChange} />
            </Field>
            <Field label="Support Email" hint="Email address for user support inquiries.">
              <input type="email" id="support-email" name="supportEmail" value={tempSettings.supportEmail || ''} onChange={handleSettingChange} />
            </Field>
            <ToggleField label="Registration Enabled" hint="Allow new leads to create accounts." id="registration-enabled" name="registrationEnabled" checked={!!tempSettings.registrationEnabled} onChange={handleSettingChange} />
            <ToggleField label="KYC Required for Withdrawals" hint="Require verification before allowing fund withdrawals." id="kyc-required" name="kycRequiredForWithdrawals" checked={!!tempSettings.kycRequiredForWithdrawals} onChange={handleSettingChange} />
          </div>
        </SettingCard>

        {/* ---------------------------------------------------------------- */}
        {/* Branding & Appearance                                            */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard title="Branding & Appearance" description="Platform identity, contact info, hero content, and color scheme.">
          <div className="aax-settings-subsection">
            <h4>Platform Identity</h4>
            <div className="aax-settings-grid aax-settings-grid-three">
              <Field label="Platform Name" hint="Shows on landing page header, footer, and credit cards (when auto-follow is on).">
                <input type="text" id="platform-name-branding" name="platformName" value={tempSettings.platformName || ''} onChange={handleSettingChange} />
              </Field>
              <Field label="Platform Abbreviation" hint="The letters in the logo (e.g. 'CIQ'). Updates everywhere instantly.">
                <input type="text" id="platform-abbreviation" name="platformAbbreviation" value={tempSettings.platformAbbreviation || ''} onChange={handleSettingChange} maxLength="5" />
              </Field>
              <Field label="Platform Year" hint="Footer copyright year.">
                <input type="text" id="platform-year" name="platformYear" value={tempSettings.platformYear || ''} onChange={handleSettingChange} />
              </Field>
            </div>
          </div>

          {/* Card brand identity with auto-follow toggle */}
          <div className="aax-settings-subsection">
            <h4>Card Brand Name</h4>
            <p className="aax-settings-section-description" style={{ marginTop: -4, marginBottom: 12 }}>
              This is the brand name printed on every credit card issued to clients.
              It is independent of the platform name — type whatever you want
              cardholders to see, then watch the live preview on the right.
            </p>
            <div className="aax-settings-color-scheme-layout">
              <div className="aax-settings-color-scheme-pickers">
                <div className="aax-settings-grid aax-settings-grid-one">
                  <Field
                    label="Brand name on card"
                    hint="Up to 24 characters. Tip: short names look best on the card face."
                  >
                    <input
                      type="text"
                      id="card-brand-name"
                      name="cardBrandName"
                      value={tempSettings.cardBrandName || ''}
                      onChange={handleSettingChange}
                      placeholder="e.g. Chain-IQ, Acme Pay, Nexus Black"
                      maxLength={24}
                    />
                  </Field>
                </div>
                <button
                  type="button"
                  onClick={() => setTempSettings((prev) => ({ ...prev, cardBrandName: prev.platformName || '' }))}
                  style={{
                    marginTop: 8, padding: '6px 12px', borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.12)', background: 'transparent',
                    color: '#EAECEF', fontSize: 11, fontWeight: 600, cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}
                  title={`Copy "${tempSettings.platformName || 'platform name'}" into the card brand field`}
                >
                  <i className="fas fa-copy" />
                  Copy from platform name
                </button>
              </div>
              <div className="aax-settings-color-scheme-preview">
                <div className="aax-settings-color-scheme-preview-sticky">
                  <CardPreview settings={tempSettings} />
                </div>
              </div>
            </div>
          </div>

          <div className="aax-settings-subsection">
            <h4>Contact Information</h4>
            <div className="aax-settings-grid aax-settings-grid-two">
              <Field label="Phone Number" hint="Shown in the landing-page footer.">
                <input type="tel" id="platform-phone" name="platformPhone" value={tempSettings.platformPhone || ''} onChange={handleSettingChange} />
              </Field>
              <Field label="Support Email" hint="Shown in the landing-page footer and support pages.">
                <input type="email" id="support-email-branding" name="supportEmail" value={tempSettings.supportEmail || ''} onChange={handleSettingChange} />
              </Field>
              <Field label="Business Address" wide>
                <textarea id="platform-address" name="platformAddress" rows="3" value={tempSettings.platformAddress || ''} onChange={handleSettingChange} />
              </Field>
            </div>
          </div>

          <div className="aax-settings-subsection">
            <h4>Hero Content (Landing Page)</h4>
            <div className="aax-settings-grid aax-settings-grid-one">
              <Field label="Hero Header" hint="Main headline on the landing page. Use \n for line breaks.">
                <input type="text" id="hero-header" name="heroHeader" value={tempSettings.heroHeader || ''} onChange={handleSettingChange} />
              </Field>
              <Field label="Hero Statement" hint="Subheadline shown directly under the hero header.">
                <textarea id="hero-statement" name="heroStatement" rows="4" value={tempSettings.heroStatement || ''} onChange={handleSettingChange} />
              </Field>
            </div>
          </div>

          <div className="aax-settings-subsection">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <h4 style={{ margin: 0 }}>Color Scheme</h4>
              <button type="button" className="aax-btn-binance-secondary" onClick={() => setPreviewOpen(true)}>
                <i className="fas fa-eye" style={{ marginRight: 6 }}></i>
                Open Full Preview
              </button>
            </div>
            <p style={{ margin: '6px 0 14px', color: '#848E9C', fontSize: 12 }}>
              Adjust colors below — the live preview on the right updates as you type. Nothing is saved until you click <strong>Save Settings</strong> at the bottom or <strong>Open Full Preview</strong> for a side-by-side before/after.
            </p>
            <div className="aax-settings-color-scheme-layout">
              <div className="aax-settings-color-scheme-pickers">
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#848E9C', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Quick Themes
                    </div>
                    {!savingCustomTheme && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={handleStartSavingCustomTheme}
                          title="Save the current six colors as a reusable theme"
                          style={{
                            padding: '6px 12px', borderRadius: 8, border: '1px dashed rgba(240,185,11,0.45)',
                            background: 'rgba(240,185,11,0.06)', color: '#F0B90B', fontSize: 11, fontWeight: 700,
                            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                          }}
                        >
                          <i className="fas fa-bookmark" />
                          Save as Custom Theme
                        </button>
                        <button
                          type="button"
                          onClick={handleExportCustomThemes}
                          title="Download your custom theme library as a JSON file"
                          style={{
                            padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)',
                            background: 'rgba(255,255,255,0.03)', color: '#EAECEF', fontSize: 11, fontWeight: 600,
                            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                          }}
                        >
                          <i className="fas fa-file-export" />
                          Export ({customThemes.length})
                        </button>
                        <button
                          type="button"
                          onClick={handleImportButtonClick}
                          title="Load custom themes from a JSON file"
                          style={{
                            padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)',
                            background: 'rgba(255,255,255,0.03)', color: '#EAECEF', fontSize: 11, fontWeight: 600,
                            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                          }}
                        >
                          <i className="fas fa-file-import" />
                          Import
                        </button>
                        <input
                          ref={importFileInputRef}
                          type="file"
                          accept="application/json,.json"
                          onChange={handleImportCustomThemes}
                          style={{ display: 'none' }}
                          aria-hidden="true"
                          tabIndex={-1}
                        />
                      </div>
                    )}
                  </div>

                  {savingCustomTheme && (
                    <div
                      style={{
                        display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap',
                        padding: 10, marginBottom: 10, borderRadius: 10,
                        background: 'rgba(240,185,11,0.06)', border: '1px solid rgba(240,185,11,0.25)',
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newThemeName}
                        onChange={(e) => setNewThemeName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); handleConfirmSaveCustomTheme(); }
                          if (e.key === 'Escape') { e.preventDefault(); handleCancelSaveCustomTheme(); }
                        }}
                        placeholder="Theme name (e.g. Acme Corp Brand)"
                        maxLength={48}
                        style={{
                          flex: '1 1 220px', minWidth: 0, padding: '8px 10px', borderRadius: 8,
                          border: '1px solid rgba(255,255,255,0.12)', background: '#0E1116',
                          color: '#EAECEF', fontSize: 12,
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleConfirmSaveCustomTheme}
                        style={{
                          padding: '8px 14px', borderRadius: 8, border: 'none',
                          background: '#0ECB81', color: '#0a0a0f', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                        }}
                      >
                        <i className="fas fa-check" style={{ marginRight: 4 }} />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelSaveCustomTheme}
                        style={{
                          padding: '8px 12px', borderRadius: 8,
                          border: '1px solid rgba(255,255,255,0.12)', background: 'transparent',
                          color: '#EAECEF', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                    {COLOR_PRESETS.map((preset) => (
                      <PresetThemeButton
                        key={preset.id}
                        preset={preset}
                        isActive={activePresetId === preset.id}
                        onApply={handleApplyPreset}
                      />
                    ))}
                    {customThemes.map((preset) => (
                      <div key={preset.id} style={{ position: 'relative' }}>
                        <PresetThemeButton
                          preset={preset}
                          isActive={activePresetId === preset.id}
                          onApply={handleApplyPreset}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCustomTheme(preset.id, preset.name);
                          }}
                          aria-label={`Delete ${preset.name} theme`}
                          title="Delete this custom theme"
                          style={{
                            position: 'absolute', top: -6, right: -6, width: 20, height: 20,
                            borderRadius: '50%', border: '1px solid rgba(255,255,255,0.15)',
                            background: '#1E2026', color: '#F6465D', fontSize: 11, lineHeight: 1,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                          }}
                        >×</button>
                      </div>
                    ))}
                  </div>
                  {customThemes.length > 0 && (
                    <p style={{ margin: '8px 2px 0', color: '#848E9C', fontSize: 11 }}>
                      <i className="fas fa-bookmark" style={{ marginRight: 5, color: '#F0B90B' }} />
                      Your custom themes are saved in this browser. Click × to remove one.
                    </p>
                  )}
                </div>
                <div className="aax-settings-grid aax-settings-grid-two">
                  <ColorField id="primary-color" label="Primary Color" value={tempSettings.primaryColor || '#000000'} onChange={(v) => handleColorChange('primaryColor', v)} hint="Main brand color for headers and primary buttons." />
                  <ColorField id="secondary-color" label="Secondary Color" value={tempSettings.secondaryColor || '#000000'} onChange={(v) => handleColorChange('secondaryColor', v)} hint="Secondary color for cards and surfaces." />
                  <ColorField id="accent-color" label="Accent Color" value={tempSettings.accentColor || '#000000'} onChange={(v) => handleColorChange('accentColor', v)} hint="Accent color for highlights and calls to action." />
                  <ColorField id="button-color" label="Button Color" value={tempSettings.buttonColor || tempSettings.accentColor || '#000000'} onChange={(v) => handleColorChange('buttonColor', v)} hint="Primary button color for calls to action." />
                  <ColorField id="background-color" label="Background Color" value={tempSettings.backgroundColor || '#000000'} onChange={(v) => handleColorChange('backgroundColor', v)} hint="Main background color for the landing page." />
                  <ColorField id="text-color" label="Text Color" value={tempSettings.textColor || '#ffffff'} onChange={(v) => handleColorChange('textColor', v)} hint="Primary text color for readability." />
                </div>
              </div>
              <div className="aax-settings-color-scheme-preview">
                <div className="aax-settings-color-scheme-preview-sticky">
                  <PreviewPane
                    title="Live Preview"
                    settings={tempSettings}
                    badge="Pending"
                    badgeColor="#0ECB81"
                  />
                  <p style={{ margin: '10px 2px 0', color: '#848E9C', fontSize: 11, lineHeight: 1.5 }}>
                    <i className="fas fa-bolt" style={{ marginRight: 5, color: '#F0B90B' }} />
                    Updates instantly as you change any branding, hero, or color field above.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </SettingCard>

        {/* ---------------------------------------------------------------- */}
        {/* Security                                                         */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard title="Security Settings" description="Authentication and account protection rules.">
          <div className="aax-settings-grid aax-settings-grid-two">
            <ToggleField label="2FA Enforcement" hint="Require two-factor authentication for all user logins." id="2fa-enabled" name="twoFactorAuthEnabled" checked={!!tempSettings.twoFactorAuthEnabled} onChange={handleSettingChange} />
            <Field label="Session Timeout" hint="Maximum inactive time before automatic logout.">
              <input type="number" id="session-timeout" name="sessionTimeoutMinutes" value={tempSettings.sessionTimeoutMinutes || ''} onChange={handleSettingChange} />
            </Field>
            <Field label="Max Failed Login Attempts" hint="Incorrect login attempts before account lockout." wide>
              <input type="number" id="failed-login-attempts" name="maxFailedLoginAttempts" value={tempSettings.maxFailedLoginAttempts || ''} onChange={handleSettingChange} />
            </Field>
          </div>
        </SettingCard>

        {/* ---------------------------------------------------------------- */}
        {/* Lead Fees                                                        */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard title="Lead Fees" description="Global percentage and fixed fee rules.">
          <div className="aax-settings-grid aax-settings-grid-four">
            <Field label="Deposit Fee (%)">
              <input type="number" step="0.01" id="deposit-fee" name="depositFee" value={tempUserFees.depositFee ?? ''} onChange={handleFeeChange} />
            </Field>
            <Field label="Withdrawal Fee (%)">
              <input type="number" step="0.01" id="withdrawal-fee" name="withdrawalFee" value={tempUserFees.withdrawalFee ?? ''} onChange={handleFeeChange} />
            </Field>
            <Field label="Trading Fee (%)">
              <input type="number" step="0.01" id="trading-fee" name="tradingFee" value={tempUserFees.tradingFee ?? ''} onChange={handleFeeChange} />
            </Field>
            <Field label="Card Issuance Fee (USD)">
              <input type="number" step="0.01" id="card-issuance-fee" name="cardIssuanceFee" value={tempUserFees.cardIssuanceFee ?? ''} onChange={handleFeeChange} />
            </Field>
            <Field label="Card Maintenance Fee (USD/month)" wide>
              <input type="number" step="0.01" id="card-maintenance-fee" name="cardMaintenanceFee" value={tempUserFees.cardMaintenanceFee ?? ''} onChange={handleFeeChange} />
            </Field>
          </div>
        </SettingCard>

        {/* ---------------------------------------------------------------- */}
        {/* Lead-Specific Fees                                               */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard title="Lead-Specific Fees" description="Override global fees for individual leads.">
          <Field label="Select Lead" hint="Select a lead to view or modify their specific fees." wide>
            <select id="lead-select" value={selectedLeadId} onChange={(e) => handleClientSelection(e.target.value)}>
              <option value="">Choose a lead...</option>
              {leadAccounts.map((lead) => (
                <option key={lead.id} value={lead.id}>{lead.name} ({lead.email}){tempClientSpecificFees[lead.id] ? ' - Custom Fees' : ''}</option>
              ))}
            </select>
          </Field>

          {selectedLeadId && (
            <div className="aax-settings-subsection aax-settings-client-fees">
              <h4>Custom Fees for {leadAccounts.find((lead) => lead.id === selectedLeadId)?.name}</h4>
              <p>Leave fields empty to use global fees. Only set values that should override defaults.</p>
              <div className="aax-settings-grid aax-settings-grid-four">
                <Field label="Deposit Fee (%)" hint={`Effective: ${getEffectiveFee('depositFee', selectedLeadId)}%`}>
                  <input type="number" step="0.01" id="lead-deposit-fee" name="depositFee" value={tempClientSpecificFees[selectedLeadId]?.depositFee ?? ''} onChange={handleClientFeeChange} placeholder={`Global: ${tempUserFees.depositFee}%`} />
                </Field>
                <Field label="Withdrawal Fee (%)" hint={`Effective: ${getEffectiveFee('withdrawalFee', selectedLeadId)}%`}>
                  <input type="number" step="0.01" id="lead-withdrawal-fee" name="withdrawalFee" value={tempClientSpecificFees[selectedLeadId]?.withdrawalFee ?? ''} onChange={handleClientFeeChange} placeholder={`Global: ${tempUserFees.withdrawalFee}%`} />
                </Field>
                <Field label="Trading Fee (%)" hint={`Effective: ${getEffectiveFee('tradingFee', selectedLeadId)}%`}>
                  <input type="number" step="0.01" id="lead-trading-fee" name="tradingFee" value={tempClientSpecificFees[selectedLeadId]?.tradingFee ?? ''} onChange={handleClientFeeChange} placeholder={`Global: ${tempUserFees.tradingFee}%`} />
                </Field>
                <Field label="Card Issuance Fee (USD)" hint={`Effective: $${getEffectiveFee('cardIssuanceFee', selectedLeadId)}`}>
                  <input type="number" step="0.01" id="lead-card-issuance-fee" name="cardIssuanceFee" value={tempClientSpecificFees[selectedLeadId]?.cardIssuanceFee ?? ''} onChange={handleClientFeeChange} placeholder={`Global: $${tempUserFees.cardIssuanceFee}`} />
                </Field>
                <Field label="Card Maintenance Fee (USD/month)" hint={`Effective: $${getEffectiveFee('cardMaintenanceFee', selectedLeadId)}`} wide>
                  <input type="number" step="0.01" id="lead-card-maintenance-fee" name="cardMaintenanceFee" value={tempClientSpecificFees[selectedLeadId]?.cardMaintenanceFee ?? ''} onChange={handleClientFeeChange} placeholder={`Global: $${tempUserFees.cardMaintenanceFee}`} />
                </Field>
              </div>
            </div>
          )}

          {Object.keys(tempClientSpecificFees).length > 0 && (
            <div className="aax-settings-custom-fee-list">
              <h5>Leads with Custom Fees</h5>
              {Object.keys(tempClientSpecificFees).map((clientId) => {
                const lead = leadAccounts.find((item) => item.id === clientId);
                if (!lead) return null;
                const customFees = Object.keys(tempClientSpecificFees[clientId]).filter((key) => tempClientSpecificFees[clientId][key] !== undefined && tempClientSpecificFees[clientId][key] !== '');
                return <div key={clientId}>{lead.name}: {customFees.length ? customFees.join(', ') : 'No active overrides'}</div>;
              })}
            </div>
          )}
        </SettingCard>

        {/* ---------------------------------------------------------------- */}
        {/* Revert to Default Design                                         */}
        {/* ---------------------------------------------------------------- */}
        <SettingCard
          title="Revert to Default Design"
          description="Restore the original Chain-IQ visual identity — every name, color, hero copy, and contact field — back to the saved factory defaults."
          accent="#F6465D"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 6 }}>
            <div style={{ display: 'flex', gap: 12, padding: 14, background: 'rgba(246,70,93,0.06)', border: '1px solid rgba(246,70,93,0.18)', borderRadius: 10 }}>
              <i className="fas fa-exclamation-triangle" style={{ color: '#F6465D', fontSize: 18, marginTop: 2 }}></i>
              <div style={{ fontSize: 13, color: '#EAECEF', lineHeight: 1.55 }}>
                Clicking <strong>Revert to Default Design</strong> immediately restores the original platform name, abbreviation, hero text, year, contact info, and the full color scheme. This is the safety net that brings the platform back to its launch-day look.
              </div>
            </div>

            {/* Default snapshot preview */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <DefaultPill label="Platform Name" value={DEFAULT_PLATFORM_SETTINGS.platformName} />
              <DefaultPill label="Abbreviation" value={DEFAULT_PLATFORM_SETTINGS.platformAbbreviation} />
              <DefaultPill label="Year" value={DEFAULT_PLATFORM_SETTINGS.platformYear} />
              <DefaultPill label="Currency" value={DEFAULT_PLATFORM_SETTINGS.baseCurrency} />
              <DefaultPill label="Primary" value={DEFAULT_PLATFORM_SETTINGS.primaryColor} swatch />
              <DefaultPill label="Accent" value={DEFAULT_PLATFORM_SETTINGS.accentColor} swatch />
              <DefaultPill label="Background" value={DEFAULT_PLATFORM_SETTINGS.backgroundColor} swatch />
              <DefaultPill label="Text" value={DEFAULT_PLATFORM_SETTINGS.textColor} swatch />
            </div>

            <div>
              <button
                type="button"
                onClick={() => setConfirmRevertOpen(true)}
                style={{ padding: '11px 22px', borderRadius: 10, background: '#F6465D', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(246,70,93,0.35)' }}
              >
                <i className="fas fa-undo" style={{ marginRight: 8 }}></i>
                Revert to Default Design
              </button>
            </div>
          </div>
        </SettingCard>

        <div className="aax-settings-actions">
          <button type="button" className="aax-btn-binance-secondary" onClick={handlePreviewAndSave} style={{ marginRight: 8 }}>
            <i className="fas fa-eye" style={{ marginRight: 6 }}></i>
            Preview Changes
          </button>
          <button type="submit" className="aax-btn-binance-primary" disabled={isSaving}>
            {isSaving
              ? <><i className="fas fa-spinner fa-spin" style={{ marginRight: 6 }}></i>Saving…</>
              : <><i className="fas fa-save" style={{ marginRight: 6 }}></i>Save All Settings</>}
          </button>
        </div>
      </form>

      {/* ------------------------------------------------------------------ */}
      {/* Settings History Modal                                              */}
      {/* ------------------------------------------------------------------ */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setHistoryOpen(false); }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(8,10,14,0.82)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <div style={{ background: '#161A1E', borderRadius: 16, width: '100%', maxWidth: 720, maxHeight: '80vh', display: 'flex', flexDirection: 'column', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 30px 80px rgba(0,0,0,0.55)' }}>
            <div style={{ padding: '18px 22px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#EAECEF' }}>
                  <i className="fas fa-history" style={{ marginRight: 10, color: '#F0B90B' }}></i>
                  Settings Change History
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#848E9C' }}>
                  Every time a Super Admin saves platform settings, the full snapshot is recorded here.
                </p>
              </div>
              <button onClick={() => setHistoryOpen(false)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#EAECEF', cursor: 'pointer', fontSize: 16 }}>×</button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, padding: 18 }}>
              {historyLoading ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#848E9C' }}>
                  <i className="fas fa-spinner fa-spin" style={{ fontSize: 24 }}></i>
                  <p style={{ marginTop: 10, fontSize: 13 }}>Loading history…</p>
                </div>
              ) : historyRecords.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#848E9C' }}>
                  <i className="fas fa-clock" style={{ fontSize: 28, marginBottom: 10, display: 'block' }}></i>
                  <p style={{ fontSize: 13 }}>No settings changes recorded yet. Save settings to create the first entry.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {historyRecords.map((rec) => {
                    const changedAt = rec.changed_at ? new Date(rec.changed_at + (rec.changed_at.endsWith('Z') ? '' : 'Z')) : null;
                    const dateStr = changedAt ? changedAt.toLocaleString() : rec.changed_at;
                    const changedKeys = Array.isArray(rec.keys_changed) ? rec.keys_changed : [];
                    return (
                      <div key={rec.id} style={{ background: '#0E1116', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: '#EAECEF' }}>{rec.admin_name || rec.admin_id}</span>
                              <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 5, background: 'rgba(240,185,11,0.12)', color: '#F0B90B', fontWeight: 600 }}>{rec.admin_role}</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#848E9C' }}>{dateStr}</div>
                          </div>
                          {changedKeys.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 380 }}>
                              {changedKeys.map((k) => (
                                <span key={k} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 5, background: 'rgba(14,203,129,0.1)', color: '#0ECB81', fontWeight: 600, fontFamily: 'monospace' }}>{k}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        {rec.snapshot && (
                          <details style={{ marginTop: 8 }}>
                            <summary style={{ fontSize: 11, color: '#848E9C', cursor: 'pointer', userSelect: 'none' }}>View full snapshot</summary>
                            <div style={{ marginTop: 8, padding: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, maxHeight: 200, overflowY: 'auto' }}>
                              {Object.entries(rec.snapshot)
                                .filter(([k]) => !['userFees','clientFees','customThemes','cardTypes'].includes(k))
                                .map(([k, v]) => (
                                  <div key={k} style={{ display: 'flex', gap: 10, fontSize: 11, marginBottom: 3 }}>
                                    <span style={{ color: '#F0B90B', minWidth: 140, fontFamily: 'monospace' }}>{k}</span>
                                    <span style={{ color: '#EAECEF', wordBreak: 'break-word' }}>{String(v)}</span>
                                  </div>
                                ))}
                            </div>
                          </details>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <LivePreviewModal
        isOpen={previewOpen}
        savedSettings={savedSnapshot}
        pendingSettings={tempSettings}
        onClose={() => setPreviewOpen(false)}
        onConfirm={handleConfirmFromPreview}
        onRevert={() => setConfirmRevertOpen(true)}
      />

      <ConfirmRevertDialog
        isOpen={confirmRevertOpen}
        onCancel={() => setConfirmRevertOpen(false)}
        onConfirm={handleRevertToDefaults}
      />
    </div>
  );
};

const DefaultPill = ({ label, value, swatch }) => (
  <div style={{ padding: '10px 12px', background: '#161A1E', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
    <span style={{ fontSize: 10, fontWeight: 700, color: '#848E9C', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      {swatch && <span style={{ width: 14, height: 14, borderRadius: 4, background: value, border: '1px solid rgba(255,255,255,0.12)' }} />}
      <span style={{ fontSize: 12, fontWeight: 600, color: '#EAECEF', wordBreak: 'break-word' }}>{value}</span>
    </div>
  </div>
);

const ConfirmRevertDialog = ({ isOpen, onCancel, onConfirm }) => {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(8,10,14,0.78)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
    >
      <div style={{ background: '#161A1E', borderRadius: 14, width: '100%', maxWidth: 440, padding: 24, border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 30px 80px rgba(0,0,0,0.55)' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(246,70,93,0.12)', color: '#F6465D', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
            <i className="fas fa-undo"></i>
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#EAECEF' }}>Revert to Default Design?</h3>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: '#848E9C', lineHeight: 1.55 }}>
              This restores every branding, hero, and color setting to the original Chain-IQ defaults. Fee configurations are not affected.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 22 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{ padding: '9px 16px', borderRadius: 9, background: 'rgba(255,255,255,0.05)', color: '#EAECEF', border: '1px solid rgba(255,255,255,0.1)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{ padding: '9px 18px', borderRadius: 9, background: '#F6465D', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(246,70,93,0.35)' }}
          >
            Yes, Revert
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
