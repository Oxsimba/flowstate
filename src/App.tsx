// @ts-nocheck
import { useState, useEffect, useCallback } from 'react';

// ─── FONTS & BASE CSS ────────────────────────────────────────────────────────
const INJECT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@300;400;500;600&display=swap');
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --bg:       #060608;
  --bg2:      #0C0C10;
  --bg3:      #111116;
  --bg4:      #16161C;
  --border:   rgba(255,255,255,0.06);
  --border2:  rgba(255,255,255,0.11);
  --gold:     #D4A843;
  --gold2:    #F0C866;
  --gold-dim: rgba(212,168,67,0.12);
  --green:    #27AE60;
  --green2:   #2ECC71;
  --green-dim:rgba(39,174,96,0.12);
  --red:      #C0392B;
  --red2:     #E74C3C;
  --red-dim:  rgba(192,57,43,0.12);
  --amber:    #E67E22;
  --amber-dim:rgba(230,126,34,0.12);
  --white:    #EEEEF2;
  --grey:     #52526A;
  --grey2:    #88889A;
  --mono:     'JetBrains Mono', monospace;
  --display:  'Syne', sans-serif;
}
body { background: var(--bg); color: var(--white); font-family: var(--display); -webkit-font-smoothing: antialiased; zoom: 1.2; }
::-webkit-scrollbar { width: 3px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 2px; }
input, textarea, select { font-family: var(--mono); }
button { font-family: var(--display); cursor: pointer; }

@keyframes live-pulse {
  0%,100% { opacity:1; transform:scale(1); }
  50%      { opacity:.4; transform:scale(.85); }
}
@keyframes ticker-scroll {
  0%   { transform:translateX(0); }
  100% { transform:translateX(-50%); }
}
@keyframes fadeUp {
  from { opacity:0; transform:translateY(14px); }
  to   { opacity:1; transform:translateY(0); }
}
@keyframes shimmer {
  0%   { background-position: -200% center; }
  100% { background-position:  200% center; }
}
.fade-up { animation: fadeUp .45s ease both; }
.fade-up-2 { animation: fadeUp .45s .1s ease both; }
.fade-up-3 { animation: fadeUp .45s .2s ease both; }

.skeleton {
  background: linear-gradient(90deg, var(--bg3) 25%, var(--bg4) 50%, var(--bg3) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.4s infinite;
  border-radius: 2px;
}

/* Admin form inputs */
.admin-input {
  width: 100%;
  background: var(--bg);
  border: 1px solid var(--border2);
  color: var(--white);
  padding: 10px 14px;
  font-family: var(--mono);
  font-size: 12px;
  outline: none;
  transition: border-color .2s;
}
.admin-input:focus { border-color: var(--gold); }
.admin-input::placeholder { color: var(--grey); }
textarea.admin-input { resize: vertical; min-height: 80px; }
`;

// ─── DEFAULTS stored in memory / storage ─────────────────────────────────────
const DEFAULT_SIGNALS = {
  BTC: {
    exchangeFlow: {
      value: '−28,400 BTC',
      score: 9,
      note: '14-month low reserves',
    },
    smartMoney: {
      value: '14 Accumulating',
      score: 8,
      note: 'Multi-address confirmation',
    },
    fundingRate: { value: '−0.042%', score: 8, note: 'Short squeeze setup' },
    thesis:
      'Institutional accumulation is accelerating while retail leverage sits structurally short. Exchange supply is at 14-month lows. Three signals in convergence — the same setup that preceded Q4 2023.',
    riskNotes:
      'Exchange inflow spike >+15K BTC in 48H invalidates thesis. Watch DXY above 107.',
    verdict: 'STRONG BUY',
    verdictColor: 'green',
    locked: false,
  },
  ETH: {
    exchangeFlow: {
      value: '−4,100 ETH',
      score: 6,
      note: 'Mild outflow acceleration',
    },
    smartMoney: {
      value: '4 Accumulating',
      score: 5,
      note: 'Below conviction threshold',
    },
    fundingRate: { value: '+0.011%', score: 7, note: 'Balanced positioning' },
    thesis:
      'Mixed signals across all three indicators. Smart money is present but below multi-address convergence threshold. Watch exchange flows next 48–72H before positioning.',
    riskNotes:
      'No strong invalidation signals. Monitor for smart money distribution.',
    verdict: 'NEUTRAL / WATCH',
    verdictColor: 'amber',
    locked: false,
  },
  SOL: {
    exchangeFlow: {
      value: '+18,200 SOL',
      score: 3,
      note: 'Inflows rising — supply risk',
    },
    smartMoney: {
      value: '2 Reducing',
      score: 4,
      note: 'Minor distribution signal',
    },
    fundingRate: { value: '+0.038%', score: 5, note: 'Retail long-heavy' },
    thesis:
      'Exchange inflows rising while smart money quietly reduces exposure. Retail remains long with elevated funding. Risk/reward unfavorable relative to BTC this week.',
    riskNotes:
      'Watch for inflow acceleration. Would confirm distribution thesis.',
    verdict: 'CAUTION',
    verdictColor: 'red',
    locked: true,
  },
};

const ASSET_IDS = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' };
const ADMIN_PASSWORD = '0xbrel2025'; // Change this to your own password

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function computeScore(sig) {
  return (
    (sig.exchangeFlow.score + sig.smartMoney.score + sig.fundingRate.score) /
    3
  ).toFixed(1);
}

function verdictColor(vc) {
  return vc === 'green'
    ? 'var(--green2)'
    : vc === 'red'
    ? 'var(--red2)'
    : 'var(--amber)';
}
function verdictBg(vc) {
  return vc === 'green'
    ? 'var(--green-dim)'
    : vc === 'red'
    ? 'var(--red-dim)'
    : 'var(--amber-dim)';
}
function scoreColor(s) {
  return s >= 7 ? 'var(--green2)' : s >= 5 ? 'var(--amber)' : 'var(--red2)';
}

// ─── LIVE DOT ────────────────────────────────────────────────────────────────
function LiveDot({ color = 'var(--green2)' }) {
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        width: 8,
        height: 8,
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: color,
          animation: 'live-pulse 2s ease infinite',
        }}
      />
    </span>
  );
}

// ─── SCORE ARC ────────────────────────────────────────────────────────────────
function ScoreArc({ score, vc }) {
  const r = 38,
    cx = 50,
    cy = 50;
  const circ = Math.PI * r;
  const dash = (parseFloat(score) / 10) * circ;
  const sc = verdictColor(vc);
  return (
    <svg
      width={100}
      height={58}
      viewBox="0 0 100 58"
      style={{ overflow: 'visible' }}
    >
      <path
        d={`M12,50 A${r},${r} 0 0,1 88,50`}
        fill="none"
        stroke="rgba(255,255,255,0.05)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d={`M12,50 A${r},${r} 0 0,1 88,50`}
        fill="none"
        stroke={sc}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circ}`}
        style={{
          filter: `drop-shadow(0 0 5px ${sc}88)`,
          transition: 'stroke-dasharray 1.2s ease',
        }}
      />
      <text
        x="50"
        y="46"
        textAnchor="middle"
        fill={sc}
        style={{ fontFamily: 'var(--mono)', fontSize: '17px', fontWeight: 600 }}
      >
        {score}
      </text>
      <text
        x="50"
        y="56"
        textAnchor="middle"
        fill="rgba(255,255,255,0.25)"
        style={{
          fontFamily: 'var(--mono)',
          fontSize: '7px',
          letterSpacing: '2px',
        }}
      >
        /10
      </text>
    </svg>
  );
}

// ─── SPARKLINE ────────────────────────────────────────────────────────────────
function Sparkline({ data, vc }) {
  const w = 72,
    h = 24;
  const min = Math.min(...data),
    max = Math.max(...data),
    range = max - min || 1;
  const pts = data
    .map(
      (v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`
    )
    .join(' ');
  const sc = verdictColor(vc);
  return (
    <svg width={w} height={h}>
      <defs>
        <linearGradient id={`sg${vc}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sc} stopOpacity=".25" />
          <stop offset="100%" stopColor={sc} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={`url(#sg${vc})`} />
      <polyline
        points={pts}
        fill="none"
        stroke={sc}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ─── SIGNAL BAR ───────────────────────────────────────────────────────────────
function SignalBar({ label, value, score, note }) {
  const pct = (score / 10) * 100;
  const sc = scoreColor(score);
  return (
    <div
      style={{
        padding: '13px 0',
        borderBottom: '1px solid rgba(255,255,255,0.04)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 10,
            color: 'var(--grey2)',
            letterSpacing: 0.8,
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 11,
            color: 'var(--white)',
            fontWeight: 500,
          }}
        >
          {value}
        </span>
      </div>
      <div
        style={{
          height: 3,
          background: 'rgba(255,255,255,0.05)',
          borderRadius: 2,
          marginBottom: 5,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: sc,
            borderRadius: 2,
            boxShadow: `0 0 5px ${sc}66`,
            transition: 'width 1s ease',
          }}
        />
      </div>
      <div
        style={{
          fontFamily: 'var(--mono)',
          fontSize: 9,
          color: 'var(--grey)',
          letterSpacing: 0.4,
        }}
      >
        {note}
      </div>
    </div>
  );
}

// ─── ASSET CARD ───────────────────────────────────────────────────────────────
function AssetCard({
  ticker,
  sig,
  price,
  change,
  active,
  locked,
  plan,
  onClick,
}) {
  const score = computeScore(sig);
  const isLocked = locked && plan === 'free';
  const changePos = change >= 0;

  return (
    <div
      onClick={onClick}
      style={{
        background: active ? 'var(--bg3)' : 'var(--bg2)',
        border: `1px solid ${active ? 'rgba(212,168,67,.4)' : 'var(--border)'}`,
        padding: '18px 16px',
        cursor: 'pointer',
        position: 'relative',
        overflow: 'hidden',
        transition: 'border-color .2s, background .2s',
      }}
    >
      {active && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: 'var(--gold)',
          }}
        />
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 12,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--grey)',
              letterSpacing: 2,
              marginBottom: 4,
            }}
          >
            {ticker}
          </div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: isLocked ? 'var(--grey)' : 'var(--white)',
            }}
          >
            {ticker === 'BTC'
              ? 'Bitcoin'
              : ticker === 'ETH'
              ? 'Ethereum'
              : 'Solana'}
          </div>
        </div>
        {isLocked ? (
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 8,
              color: 'var(--grey)',
              background: 'rgba(255,255,255,0.04)',
              padding: '4px 9px',
              letterSpacing: 1,
            }}
          >
            PRO ONLY
          </div>
        ) : (
          <ScoreArc score={score} vc={sig.verdictColor} />
        )}
      </div>

      {!isLocked && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 8,
              marginBottom: 10,
            }}
          >
            {price ? (
              <span
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {ticker === 'BTC'
                  ? '$' +
                    price.toLocaleString(undefined, {
                      maximumFractionDigits: 0,
                    })
                  : '$' +
                    price.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
              </span>
            ) : (
              <span
                className="skeleton"
                style={{ width: 80, height: 14, display: 'block' }}
              />
            )}
            {price && (
              <span
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 10,
                  color: changePos ? 'var(--green2)' : 'var(--red2)',
                }}
              >
                {changePos ? '+' : ''}
                {change?.toFixed(2)}%
              </span>
            )}
          </div>
          <Sparkline
            data={[7.1, 6.8, 7.4, 7.9, parseFloat(score)]}
            vc={sig.verdictColor}
          />
          <div
            style={{
              marginTop: 10,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 8,
                letterSpacing: 1.2,
                color: verdictColor(sig.verdictColor),
                background: verdictBg(sig.verdictColor),
                padding: '4px 8px',
              }}
            >
              {sig.verdict}
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                color: 'var(--grey2)',
              }}
            >
              Score {score}
            </div>
          </div>
        </>
      )}

      {isLocked && (
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <div style={{ fontSize: 22, marginBottom: 8 }}>🔒</div>
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--grey)',
              letterSpacing: 1,
            }}
          >
            UPGRADE TO PRO
          </div>
        </div>
      )}
    </div>
  );
}

// ─── UPGRADE MODAL ────────────────────────────────────────────────────────────
function UpgradeModal({ onClose, onUpgrade }) {
  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        className="fade-up"
        style={{
          background: 'var(--bg2)',
          border: '1px solid rgba(212,168,67,.25)',
          width: '100%',
          maxWidth: 440,
          padding: 40,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: 'var(--gold)',
          }}
        />
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 14,
            right: 16,
            background: 'none',
            border: 'none',
            color: 'var(--grey2)',
            fontSize: 20,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 9,
            color: 'var(--gold)',
            letterSpacing: 2,
            marginBottom: 14,
          }}
        >
          UPGRADE TO PRO
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>
          Full Signal Access
        </div>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 28,
            color: 'var(--gold)',
            marginBottom: 2,
          }}
        >
          $29<span style={{ fontSize: 13, color: 'var(--grey2)' }}>/month</span>
        </div>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 9,
            color: 'var(--grey)',
            marginBottom: 28,
            letterSpacing: 1,
          }}
        >
          CANCEL ANYTIME · NO CONTRACTS
        </div>
        {[
          'BTC, ETH + SOL institutional flow signals',
          'Full 3-signal breakdown per asset',
          'Weekly analyst thesis + risk framework',
          'Live price feeds across all assets',
          'Mid-week signal alerts (coming soon)',
          'Direct analyst access via email',
        ].map((f, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              gap: 10,
              padding: '10px 0',
              borderBottom: '1px solid var(--border)',
              fontFamily: 'var(--mono)',
              fontSize: 10,
              color: 'var(--grey2)',
            }}
          >
            <span style={{ color: 'var(--green2)' }}>✓</span>
            {f}
          </div>
        ))}
        <button
          onClick={onUpgrade}
          style={{
            width: '100%',
            marginTop: 24,
            padding: '15px',
            background: 'var(--gold)',
            border: 'none',
            fontFamily: 'var(--mono)',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 2,
            color: 'var(--bg)',
            textTransform: 'uppercase',
            boxShadow: '0 0 32px rgba(212,168,67,.3)',
          }}
        >
          Start Pro Access →
        </button>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 9,
            color: 'var(--grey)',
            textAlign: 'center',
            marginTop: 14,
            letterSpacing: 1,
          }}
        >
          POWERED BY NANSEN ANALYTICS PREMIUM
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN PANEL ─────────────────────────────────────────────────────────────
function AdminPanel({ signals, onSave, onLogout }) {
  const [draft, setDraft] = useState(JSON.parse(JSON.stringify(signals)));
  const [saved, setSaved] = useState(false);
  const [activeAsset, setActiveAsset] = useState('BTC');

  const update = (asset, field, subfield, val) => {
    setDraft((d) => {
      const n = JSON.parse(JSON.stringify(d));
      if (subfield)
        n[asset][field][subfield] = subfield === 'score' ? Number(val) : val;
      else n[asset][field] = val;
      return n;
    });
    setSaved(false);
  };

  const handleSave = async () => {
    await onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const sig = draft[activeAsset];
  const score = computeScore(sig);

  const SIGNAL_FIELDS = [
    { key: 'exchangeFlow', label: 'Signal 1 — Exchange Net Flow' },
    { key: 'smartMoney', label: 'Signal 2 — Smart Money Wallets (Nansen)' },
    { key: 'fundingRate', label: 'Signal 3 — Funding Rate / Derivatives' },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Admin Header */}
      <div
        style={{
          background: 'var(--bg2)',
          borderBottom: '1px solid var(--border)',
          padding: '0 24px',
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              fontFamily: 'var(--display)',
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            FLOW<span style={{ color: 'var(--gold)' }}>STATE</span>
          </div>
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--gold)',
              background: 'var(--gold-dim)',
              padding: '3px 10px',
              letterSpacing: 1.5,
              border: '1px solid rgba(212,168,67,.2)',
            }}
          >
            ◆ ADMIN PANEL
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--grey)',
              letterSpacing: 1,
            }}
          >
            @0xbrel ·{' '}
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </div>
          <button
            onClick={onLogout}
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--grey2)',
              background: 'var(--bg3)',
              border: '1px solid var(--border2)',
              padding: '6px 14px',
              letterSpacing: 1,
            }}
          >
            LOG OUT
          </button>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          padding: 24,
          maxWidth: 1100,
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* Instructions */}
        <div
          className="fade-up"
          style={{
            background: 'var(--gold-dim)',
            border: '1px solid rgba(212,168,67,.2)',
            padding: '16px 20px',
            marginBottom: 24,
            display: 'flex',
            gap: 14,
            alignItems: 'flex-start',
          }}
        >
          <span style={{ fontSize: 18 }}>📋</span>
          <div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 10,
                color: 'var(--gold)',
                letterSpacing: 1.5,
                marginBottom: 6,
              }}
            >
              YOUR MONDAY MORNING ROUTINE (30 MINS)
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 10,
                color: 'var(--grey2)',
                lineHeight: 1.9,
              }}
            >
              1. Open Nansen → pull smart money wallet counts for BTC, ETH, SOL
              &nbsp;|&nbsp; 2. Check Coinglass → copy latest funding rates
              &nbsp;|&nbsp; 3. Check Glassnode → copy exchange net flow numbers
              &nbsp;|&nbsp; 4. Update scores (1–10) and hit Save. Your
              subscribers see it instantly.
            </div>
          </div>
        </div>

        {/* Asset Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 1,
            background: 'var(--border)',
            marginBottom: 24,
          }}
        >
          {['BTC', 'ETH', 'SOL'].map((t) => (
            <button
              key={t}
              onClick={() => setActiveAsset(t)}
              style={{
                flex: 1,
                padding: '12px',
                background: activeAsset === t ? 'var(--bg3)' : 'var(--bg2)',
                border: 'none',
                fontFamily: 'var(--mono)',
                fontSize: 10,
                letterSpacing: 2,
                color: activeAsset === t ? 'var(--gold)' : 'var(--grey)',
                borderBottom:
                  activeAsset === t
                    ? '2px solid var(--gold)'
                    : '2px solid transparent',
              }}
            >
              {t} &nbsp;{' '}
              <span style={{ opacity: 0.6 }}>
                Score: {computeScore(draft[t])}
              </span>
            </button>
          ))}
        </div>

        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}
        >
          {/* LEFT — Edit Form */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Three Signals */}
            {SIGNAL_FIELDS.map(({ key, label }) => (
              <div
                key={key}
                className="fade-up"
                style={{
                  background: 'var(--bg2)',
                  border: '1px solid var(--border)',
                  padding: '20px 20px',
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 9,
                    color: 'var(--gold)',
                    letterSpacing: 2,
                    marginBottom: 14,
                  }}
                >
                  {label.toUpperCase()}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 80px 1fr',
                    gap: 12,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--grey)',
                        letterSpacing: 1,
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      DISPLAY VALUE
                    </label>
                    <input
                      className="admin-input"
                      value={sig[key].value}
                      onChange={(e) =>
                        update(activeAsset, key, 'value', e.target.value)
                      }
                      placeholder="e.g. −28,400 BTC"
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--grey)',
                        letterSpacing: 1,
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      SCORE (1–10)
                    </label>
                    <input
                      className="admin-input"
                      type="number"
                      min="1"
                      max="10"
                      value={sig[key].score}
                      onChange={(e) =>
                        update(activeAsset, key, 'score', e.target.value)
                      }
                      style={{
                        textAlign: 'center',
                        color: scoreColor(sig[key].score),
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--grey)',
                        letterSpacing: 1,
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      SHORT NOTE
                    </label>
                    <input
                      className="admin-input"
                      value={sig[key].note}
                      onChange={(e) =>
                        update(activeAsset, key, 'note', e.target.value)
                      }
                      placeholder="Brief interpretation"
                    />
                  </div>
                </div>
              </div>
            ))}

            {/* Verdict */}
            <div
              className="fade-up"
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: '20px',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  color: 'var(--gold)',
                  letterSpacing: 2,
                  marginBottom: 14,
                }}
              >
                VERDICT & COLOUR
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                }}
              >
                <div>
                  <label
                    style={{
                      fontFamily: 'var(--mono)',
                      fontSize: 9,
                      color: 'var(--grey)',
                      letterSpacing: 1,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    VERDICT TEXT
                  </label>
                  <input
                    className="admin-input"
                    value={sig.verdict}
                    onChange={(e) =>
                      update(activeAsset, 'verdict', null, e.target.value)
                    }
                    placeholder="e.g. STRONG BUY"
                  />
                </div>
                <div>
                  <label
                    style={{
                      fontFamily: 'var(--mono)',
                      fontSize: 9,
                      color: 'var(--grey)',
                      letterSpacing: 1,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    COLOUR
                  </label>
                  <select
                    className="admin-input"
                    value={sig.verdictColor}
                    onChange={(e) =>
                      update(activeAsset, 'verdictColor', null, e.target.value)
                    }
                    style={{ color: verdictColor(sig.verdictColor) }}
                  >
                    <option value="green">Green — Bullish</option>
                    <option value="amber">Amber — Neutral / Watch</option>
                    <option value="red">Red — Caution / Bearish</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Thesis */}
            <div
              className="fade-up"
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: '20px',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  color: 'var(--gold)',
                  letterSpacing: 2,
                  marginBottom: 14,
                }}
              >
                WEEKLY THESIS
              </div>
              <textarea
                className="admin-input"
                value={sig.thesis}
                onChange={(e) =>
                  update(activeAsset, 'thesis', null, e.target.value)
                }
                rows={4}
                placeholder="Write your weekly thesis — what the data means and what to watch for..."
              />
            </div>

            {/* Risk Notes */}
            <div
              className="fade-up"
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: '20px',
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  color: 'var(--red2)',
                  letterSpacing: 2,
                  marginBottom: 14,
                }}
              >
                RISK INVALIDATION NOTES
              </div>
              <textarea
                className="admin-input"
                value={sig.riskNotes}
                onChange={(e) =>
                  update(activeAsset, 'riskNotes', null, e.target.value)
                }
                rows={3}
                placeholder="What would invalidate this thesis? (shown in risk section)"
              />
            </div>

            {/* Pro Lock Toggle */}
            <div
              className="fade-up"
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 9,
                    color: 'var(--gold)',
                    letterSpacing: 2,
                    marginBottom: 4,
                  }}
                >
                  PRO LOCK
                </div>
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 9,
                    color: 'var(--grey2)',
                  }}
                >
                  Lock this asset behind Pro paywall
                </div>
              </div>
              <button
                onClick={() => update(activeAsset, 'locked', null, !sig.locked)}
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  letterSpacing: 1.5,
                  background: sig.locked ? 'var(--gold)' : 'var(--bg3)',
                  color: sig.locked ? 'var(--bg)' : 'var(--grey2)',
                  border: `1px solid ${
                    sig.locked ? 'var(--gold)' : 'var(--border2)'
                  }`,
                  padding: '8px 20px',
                }}
              >
                {sig.locked ? 'LOCKED ✓' : 'UNLOCKED'}
              </button>
            </div>

            {/* Save Button */}
            <button
              onClick={handleSave}
              style={{
                width: '100%',
                padding: '16px',
                background: saved ? 'var(--green)' : 'var(--gold)',
                border: 'none',
                fontFamily: 'var(--mono)',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: 2,
                color: 'var(--bg)',
                textTransform: 'uppercase',
                transition: 'background .3s',
                boxShadow: saved
                  ? '0 0 24px rgba(39,174,96,.4)'
                  : '0 0 24px rgba(212,168,67,.3)',
              }}
            >
              {saved
                ? '✓ SAVED — SUBSCRIBERS SEE THIS NOW'
                : 'SAVE & PUBLISH TO SUBSCRIBERS'}
            </button>
          </div>

          {/* RIGHT — Live Preview */}
          <div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                color: 'var(--grey)',
                letterSpacing: 2,
                marginBottom: 12,
              }}
            >
              LIVE PREVIEW
            </div>
            <div
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: '20px',
                position: 'sticky',
                top: 80,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 8,
                  color: 'var(--grey)',
                  letterSpacing: 2,
                  marginBottom: 8,
                }}
              >
                COMPOSITE SCORE
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  marginBottom: 8,
                }}
              >
                <ScoreArc score={score} vc={sig.verdictColor} />
              </div>
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 8,
                  letterSpacing: 1.5,
                  textAlign: 'center',
                  color: verdictColor(sig.verdictColor),
                  background: verdictBg(sig.verdictColor),
                  padding: '6px',
                  marginBottom: 16,
                }}
              >
                {sig.verdict}
              </div>
              {SIGNAL_FIELDS.map(({ key, label }) => (
                <div
                  key={key}
                  style={{
                    padding: '10px 0',
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 5,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--grey2)',
                      }}
                    >
                      {label.split('—')[1].trim()}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--white)',
                      }}
                    >
                      {sig[key].value}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 2,
                      background: 'rgba(255,255,255,0.05)',
                      borderRadius: 2,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${(sig[key].score / 10) * 100}%`,
                        background: scoreColor(sig[key].score),
                        transition: 'width .5s ease',
                      }}
                    />
                  </div>
                </div>
              ))}
              <div
                style={{
                  marginTop: 16,
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  color: 'var(--grey2)',
                  lineHeight: 1.8,
                }}
              >
                {sig.thesis.slice(0, 160)}
                {sig.thesis.length > 160 ? '...' : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN LOGIN ──────────────────────────────────────────────────────────────
function AdminLogin({ onLogin }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(false);
  const attempt = () => {
    if (pw === ADMIN_PASSWORD) {
      setErr(false);
      onLogin();
    } else {
      setErr(true);
      setTimeout(() => setErr(false), 2000);
    }
  };
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        className="fade-up"
        style={{
          background: 'var(--bg2)',
          border: '1px solid rgba(212,168,67,.2)',
          padding: 40,
          width: '100%',
          maxWidth: 380,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: 'var(--gold)',
          }}
        />
        <div
          style={{
            fontFamily: 'var(--display)',
            fontSize: 18,
            fontWeight: 800,
            marginBottom: 4,
          }}
        >
          FLOW<span style={{ color: 'var(--gold)' }}>STATE</span>
        </div>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 9,
            color: 'var(--grey2)',
            letterSpacing: 2,
            marginBottom: 28,
          }}
        >
          ADMIN ACCESS · @0xbrel
        </div>
        <label
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 9,
            color: 'var(--grey)',
            letterSpacing: 1,
            display: 'block',
            marginBottom: 8,
          }}
        >
          PASSWORD
        </label>
        <input
          className="admin-input"
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && attempt()}
          placeholder="Enter admin password"
          style={{
            marginBottom: 16,
            borderColor: err ? 'var(--red2)' : undefined,
          }}
        />
        {err && (
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 9,
              color: 'var(--red2)',
              marginBottom: 12,
              letterSpacing: 1,
            }}
          >
            ✗ INCORRECT PASSWORD
          </div>
        )}
        <button
          onClick={attempt}
          style={{
            width: '100%',
            padding: 14,
            background: 'var(--gold)',
            border: 'none',
            fontFamily: 'var(--mono)',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: 2,
            color: 'var(--bg)',
          }}
        >
          ACCESS ADMIN PANEL
        </button>
        <div
          style={{
            marginTop: 20,
            fontFamily: 'var(--mono)',
            fontSize: 8,
            color: 'var(--grey)',
            textAlign: 'center',
            letterSpacing: 1,
          }}
        >
          DEFAULT PASSWORD: 0xbrel2025 · Change in code line 45
        </div>
      </div>
    </div>
  );
}

// ─── MAIN DASHBOARD ────────────────────────────────────────────────────────────
function Dashboard({
  signals,
  prices,
  pricesLoading,
  plan,
  onUpgrade,
  onShowAdmin,
}) {
  const [active, setActive] = useState('BTC');
  const [tab, setTab] = useState('signals');
  const [showUpgrade, setShowUpgrade] = useState(false);
  const sig = signals[active];
  const score = computeScore(sig);
  const isLocked = sig.locked && plan === 'free';
  const priceData = prices[active];

  const TICKER = [
    { label: 'BTC SCORE', val: computeScore(signals.BTC) + ' / 10', c: 'gold' },
    {
      label: 'ETH SCORE',
      val: computeScore(signals.ETH) + ' / 10',
      c: 'amber',
    },
    { label: 'SOL SCORE', val: computeScore(signals.SOL) + ' / 10', c: 'red' },
    {
      label: 'BTC EXCHANGE FLOW',
      val: signals.BTC.exchangeFlow.value,
      c: 'green',
    },
    { label: 'BTC SMART MONEY', val: signals.BTC.smartMoney.value, c: 'gold' },
    { label: 'FUNDING RATE', val: signals.BTC.fundingRate.value, c: 'red' },
    { label: 'DATA SOURCE', val: 'NANSEN ANALYTICS PREMIUM', c: 'grey' },
    {
      label: 'LAST UPDATE',
      val: new Date()
        .toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
        .toUpperCase(),
      c: 'grey',
    },
  ];
  const tickerItems = [...TICKER, ...TICKER];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* TOPBAR */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          background: 'rgba(6,6,8,.96)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          height: 52,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <LiveDot />
          <div
            style={{
              fontFamily: 'var(--display)',
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: 0.5,
            }}
          >
            FLOW<span style={{ color: 'var(--gold)' }}>STATE</span>
          </div>
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 8,
              color: 'var(--grey)',
              letterSpacing: 2,
              borderLeft: '1px solid var(--border)',
              paddingLeft: 12,
            }}
          >
            SIGNAL ENGINE
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={onShowAdmin}
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 8,
              color: 'var(--grey)',
              background: 'none',
              border: '1px solid var(--border)',
              padding: '5px 12px',
              letterSpacing: 1,
            }}
          >
            ADMIN
          </button>
          {plan === 'free' ? (
            <button
              onClick={() => setShowUpgrade(true)}
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                letterSpacing: 1.5,
                background: 'var(--gold)',
                color: 'var(--bg)',
                border: 'none',
                padding: '7px 16px',
              }}
            >
              Upgrade $29/mo
            </button>
          ) : (
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                color: 'var(--gold)',
                letterSpacing: 1,
              }}
            >
              ◆ PRO
            </div>
          )}
        </div>
      </div>

      {/* TICKER */}
      <div
        style={{
          background: 'var(--bg2)',
          borderBottom: '1px solid var(--border)',
          overflow: 'hidden',
          height: 32,
        }}
      >
        <div
          style={{
            display: 'flex',
            animation: 'ticker-scroll 38s linear infinite',
            whiteSpace: 'nowrap',
            height: '100%',
          }}
        >
          {tickerItems.map((item, i) => (
            <div
              key={i}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '0 24px',
                borderRight: '1px solid var(--border)',
                height: '100%',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 8,
                  color: 'var(--grey)',
                  letterSpacing: 1.5,
                }}
              >
                {item.label}
              </span>
              <span
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  fontWeight: 500,
                  color:
                    item.c === 'gold'
                      ? 'var(--gold)'
                      : item.c === 'green'
                      ? 'var(--green2)'
                      : item.c === 'red'
                      ? 'var(--red2)'
                      : item.c === 'amber'
                      ? 'var(--amber)'
                      : 'var(--grey2)',
                }}
              >
                {item.val}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* BODY */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          padding: '18px 20px',
          gap: 18,
          maxWidth: 1140,
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* LEFT — Asset Cards */}
        <div
          style={{
            width: 220,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontSize: 8,
              color: 'var(--grey)',
              letterSpacing: 2,
              marginBottom: 2,
            }}
          >
            ASSETS · LIVE PRICES
          </div>
          {['BTC', 'ETH', 'SOL'].map((t) => (
            <AssetCard
              key={t}
              ticker={t}
              sig={signals[t]}
              price={prices[t]?.price}
              change={prices[t]?.change}
              active={active === t}
              locked={signals[t].locked}
              plan={plan}
              onClick={() => {
                setActive(t);
                setTab('signals');
              }}
            />
          ))}
          <div
            style={{
              padding: '12px 14px',
              background: 'var(--bg2)',
              border: '1px solid var(--border)',
              marginTop: 4,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 7,
                color: 'var(--grey)',
                letterSpacing: 1.5,
                marginBottom: 4,
              }}
            >
              LIVE PRICE DATA
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                color: 'var(--gold)',
                letterSpacing: 1,
              }}
            >
              COINGECKO API
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 7,
                color: 'var(--grey)',
                marginTop: 3,
              }}
            >
              Updates every 60 seconds
            </div>
            {pricesLoading && (
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 7,
                  color: 'var(--amber)',
                  marginTop: 4,
                }}
              >
                ● Fetching live data...
              </div>
            )}
          </div>
          <div
            style={{
              padding: '12px 14px',
              background: 'var(--bg2)',
              border: '1px solid var(--border)',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 7,
                color: 'var(--grey)',
                letterSpacing: 1.5,
                marginBottom: 4,
              }}
            >
              FLOW INTELLIGENCE
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 9,
                color: 'var(--gold)',
                letterSpacing: 1,
              }}
            >
              NANSEN PREMIUM
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 7,
                color: 'var(--grey)',
                marginTop: 3,
              }}
            >
              Updated every Monday
            </div>
          </div>
        </div>

        {/* RIGHT — Detail */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            minWidth: 0,
          }}
        >
          {/* Asset Header */}
          <div
            className="fade-up"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 9,
                  color: 'var(--grey)',
                  letterSpacing: 2,
                  marginBottom: 5,
                }}
              >
                INSTITUTIONAL FLOW ANALYSIS · {active}
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: isLocked ? 'var(--grey)' : 'var(--white)',
                }}
              >
                {active === 'BTC'
                  ? 'Bitcoin'
                  : active === 'ETH'
                  ? 'Ethereum'
                  : 'Solana'}
              </div>
            </div>
            {!isLocked && priceData && (
              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 20,
                    fontWeight: 600,
                  }}
                >
                  {active === 'BTC'
                    ? '$' +
                      priceData.price.toLocaleString(undefined, {
                        maximumFractionDigits: 0,
                      })
                    : '$' +
                      priceData.price.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                </div>
                <div
                  style={{
                    fontFamily: 'var(--mono)',
                    fontSize: 10,
                    color:
                      priceData.change >= 0 ? 'var(--green2)' : 'var(--red2)',
                  }}
                >
                  {priceData.change >= 0 ? '+' : ''}
                  {priceData.change.toFixed(2)}% 24H
                </div>
              </div>
            )}
            {!isLocked && !priceData && (
              <div className="skeleton" style={{ width: 100, height: 32 }} />
            )}
          </div>

          {isLocked ? (
            <div
              className="fade-up"
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg2)',
                border: '1px solid var(--border)',
                padding: 48,
                gap: 18,
              }}
            >
              <div style={{ fontSize: 44 }}>🔒</div>
              <div
                style={{ fontSize: 20, fontWeight: 800, textAlign: 'center' }}
              >
                SOL Analysis is Pro Only
              </div>
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 10,
                  color: 'var(--grey2)',
                  textAlign: 'center',
                  maxWidth: 320,
                  lineHeight: 1.9,
                }}
              >
                Unlock institutional flow signals for Solana plus full thesis
                breakdowns and risk frameworks.
              </div>
              <button
                onClick={() => setShowUpgrade(true)}
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 2,
                  background: 'var(--gold)',
                  color: 'var(--bg)',
                  border: 'none',
                  padding: '14px 36px',
                  boxShadow: '0 0 32px rgba(212,168,67,.3)',
                }}
              >
                Upgrade to Pro · $29/mo
              </button>
              <div
                style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 8,
                  color: 'var(--grey)',
                  letterSpacing: 1,
                }}
              >
                CANCEL ANYTIME
              </div>
            </div>
          ) : (
            <>
              {/* Score Bar */}
              <div
                className="fade-up"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 1,
                  background: 'var(--border)',
                }}
              >
                {[
                  {
                    label: 'COMPOSITE SCORE',
                    val: score + ' / 10',
                    c: verdictColor(sig.verdictColor),
                  },
                  {
                    label: 'SIGNAL VERDICT',
                    val: sig.verdict,
                    c: verdictColor(sig.verdictColor),
                  },
                  {
                    label: 'SIGNAL WEIGHT',
                    val: '3 SIGNALS ACTIVE',
                    c: 'var(--grey2)',
                  },
                ].map((m, i) => (
                  <div
                    key={i}
                    style={{ background: 'var(--bg2)', padding: '14px 18px' }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 7,
                        color: 'var(--grey)',
                        letterSpacing: 2,
                        marginBottom: 7,
                      }}
                    >
                      {m.label}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 13,
                        color: m.c,
                        fontWeight: 600,
                      }}
                    >
                      {m.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabs */}
              <div
                className="fade-up"
                style={{ display: 'flex', gap: 1, background: 'var(--border)' }}
              >
                {['signals', 'thesis', 'risk'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    style={{
                      flex: 1,
                      padding: '10px',
                      background: tab === t ? 'var(--bg3)' : 'var(--bg2)',
                      border: 'none',
                      fontFamily: 'var(--mono)',
                      fontSize: 8,
                      letterSpacing: 2,
                      color: tab === t ? 'var(--gold)' : 'var(--grey)',
                      textTransform: 'uppercase',
                      borderBottom:
                        tab === t
                          ? '2px solid var(--gold)'
                          : '2px solid transparent',
                    }}
                  >
                    {t.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div
                className="fade-up"
                style={{
                  flex: 1,
                  background: 'var(--bg2)',
                  border: '1px solid var(--border)',
                  padding: '20px 22px',
                }}
              >
                {tab === 'signals' && (
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 8,
                        color: 'var(--grey)',
                        letterSpacing: 2,
                        marginBottom: 14,
                      }}
                    >
                      THREE-SIGNAL BREAKDOWN
                    </div>
                    <SignalBar
                      label="Signal 1 — Exchange Net Flow"
                      value={sig.exchangeFlow.value}
                      score={sig.exchangeFlow.score}
                      note={sig.exchangeFlow.note}
                    />
                    <SignalBar
                      label="Signal 2 — Smart Money Wallets (Nansen)"
                      value={sig.smartMoney.value}
                      score={sig.smartMoney.score}
                      note={sig.smartMoney.note}
                    />
                    <SignalBar
                      label="Signal 3 — Funding Rate / Derivatives"
                      value={sig.fundingRate.value}
                      score={sig.fundingRate.score}
                      note={sig.fundingRate.note}
                    />
                    <div
                      style={{
                        marginTop: 18,
                        padding: '14px 16px',
                        background: 'var(--gold-dim)',
                        border: '1px solid rgba(212,168,67,.15)',
                        display: 'flex',
                        gap: 12,
                      }}
                    >
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>
                        📡
                      </span>
                      <div>
                        <div
                          style={{
                            fontFamily: 'var(--mono)',
                            fontSize: 8,
                            color: 'var(--gold)',
                            letterSpacing: 1.5,
                            marginBottom: 4,
                          }}
                        >
                          DATA RECEIPTS, NOT VIBES
                        </div>
                        <div
                          style={{
                            fontFamily: 'var(--mono)',
                            fontSize: 9,
                            color: 'var(--grey2)',
                            lineHeight: 1.8,
                          }}
                        >
                          Prices: CoinGecko API (live) · Flow data: Nansen
                          Analytics Premium · Updated every Monday morning by
                          analyst @0xbrel
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'thesis' && (
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 8,
                        color: 'var(--grey)',
                        letterSpacing: 2,
                        marginBottom: 18,
                      }}
                    >
                      THIS WEEK'S THESIS
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--gold)',
                        letterSpacing: 1,
                        marginBottom: 14,
                      }}
                    >
                      ◆ ANALYST READ · @0xbrel
                    </div>
                    <div
                      style={{
                        fontSize: 15,
                        color: 'var(--white)',
                        lineHeight: 1.9,
                        fontWeight: 400,
                        marginBottom: 24,
                      }}
                    >
                      {sig.thesis}
                    </div>
                    <div
                      style={{
                        height: 1,
                        background: 'var(--border)',
                        marginBottom: 20,
                      }}
                    />
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 8,
                        color: 'var(--grey2)',
                        letterSpacing: 1,
                        lineHeight: 1.9,
                      }}
                    >
                      Methodology: Three-signal convergence framework. A thesis
                      is only published when two or more signals point in the
                      same direction. Single-signal readings are flagged Watch
                      and not actioned.
                    </div>
                  </div>
                )}

                {tab === 'risk' && (
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 8,
                        color: 'var(--grey)',
                        letterSpacing: 2,
                        marginBottom: 18,
                      }}
                    >
                      RISK INVALIDATION FRAMEWORK
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 9,
                        color: 'var(--grey2)',
                        lineHeight: 1.9,
                        marginBottom: 20,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {sig.riskNotes}
                    </div>
                    <div
                      style={{
                        height: 1,
                        background: 'var(--border)',
                        marginBottom: 20,
                      }}
                    />
                    <div
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: 8,
                        color: 'var(--grey)',
                        letterSpacing: 1,
                        marginBottom: 12,
                      }}
                    >
                      UNIVERSAL RISK FACTORS
                    </div>
                    {[
                      'Macro reversal (DXY spike, Fed hawkish pivot)',
                      'Exchange inflow acceleration (reversal of outflow thesis)',
                      'Smart money distribution (tagged wallets net sell)',
                      'Stablecoin exodus from exchanges',
                    ].map((r, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          gap: 10,
                          padding: '10px 0',
                          borderBottom: '1px solid var(--border)',
                          fontFamily: 'var(--mono)',
                          fontSize: 9,
                          color: 'var(--grey2)',
                        }}
                      >
                        <span style={{ color: 'var(--red2)', flexShrink: 0 }}>
                          !
                        </span>
                        {r}
                      </div>
                    ))}
                    <div
                      style={{
                        marginTop: 18,
                        padding: '12px 16px',
                        background: 'var(--red-dim)',
                        border: '1px solid rgba(192,57,43,.2)',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: 'var(--mono)',
                          fontSize: 8,
                          color: 'var(--red2)',
                          letterSpacing: 1.5,
                          marginBottom: 4,
                        }}
                      >
                        IMPORTANT DISCLAIMER
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--mono)',
                          fontSize: 8,
                          color: 'var(--grey2)',
                          lineHeight: 1.8,
                        }}
                      >
                        This is on-chain intelligence, not financial advice.
                        Past signal clusters do not guarantee future
                        performance. Always conduct your own research.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* FOOTER */}
      <div
        style={{
          borderTop: '1px solid var(--border)',
          padding: '12px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg2)',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 7,
            color: 'var(--grey)',
            letterSpacing: 1,
          }}
        >
          FLOW STATE INTELLIGENCE · @0xbrel · DAR ES SALAAM, TANZANIA · NANSEN
          ANALYTICS PREMIUM
        </div>
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 7,
            color: 'var(--grey)',
            letterSpacing: 1,
          }}
        >
          FOR INFORMATIONAL PURPOSES ONLY · NOT FINANCIAL ADVICE
        </div>
      </div>

      {showUpgrade && (
        <UpgradeModal
          onClose={() => setShowUpgrade(false)}
          onUpgrade={() => {
            setShowUpgrade(false);
          }}
        />
      )}
    </div>
  );
}

// ─── ROOT APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('dashboard'); // dashboard | adminLogin | admin
  const [plan, setPlan] = useState('free');
  const [signals, setSignals] = useState(DEFAULT_SIGNALS);
  const [prices, setPrices] = useState({});
  const [pricesLoading, setPricesLoading] = useState(true);

  // ── Load saved signals from storage ──
  useEffect(() => {
    (async () => {
      try {
        const saved = localstorage.getitem('flowstate_signals');
        if (saved) {
          const saved = JSON.parse(result.value);
          setSignals((prev) => ({ ...prev, ...JSON.parse(saved) }));
        }
      } catch (e) {
        // No saved signals yet — use defaults
      }
    })();
  }, []);

  // ── Fetch live prices from CoinGecko ──
  const fetchPrices = useCallback(async () => {
    try {
      const res = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true'
      );
      if (!res.ok) throw new Error('CoinGecko error');
      const data = await res.json();
      setPrices({
        BTC: { price: data.bitcoin.usd, change: data.bitcoin.usd_24h_change },
        ETH: { price: data.ethereum.usd, change: data.ethereum.usd_24h_change },
        SOL: { price: data.solana.usd, change: data.solana.usd_24h_change },
      });
      setPricesLoading(false);
    } catch (e) {
      console.warn('Price fetch failed:', e);
      setPricesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 60_000); // refresh every minute
    return () => clearInterval(interval);
  }, [fetchPrices]);

  // ── Save signals to storage ──
  const handleSave = async (newSignals) => {
    setSignals(newSignals);
    try {
      localStorage.setItem('flowstate_signals', JSON.stringify(newSignals));
    } catch (e) {
      console.warn('Storage save failed:', e);
    }
  };

  return (
    <>
      <style>{INJECT_CSS}</style>
      {view === 'dashboard' && (
        <Dashboard
          signals={signals}
          prices={prices}
          pricesLoading={pricesLoading}
          plan={plan}
          onUpgrade={() => setPlan('pro')}
          onShowAdmin={() => setView('adminLogin')}
        />
      )}
      {view === 'adminLogin' && <AdminLogin onLogin={() => setView('admin')} />}
      {view === 'admin' && (
        <AdminPanel
          signals={signals}
          onSave={handleSave}
          onLogout={() => setView('dashboard')}
        />
      )}
    </>
  );
}
