import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { millerRabin, fermatTest } from '../services/cryptoEngine';

const PRESETS = [
  { label: '561 (Carmichael)', value: 561, note: '3×11×17 — fools Fermat!', carmichael: true },
  { label: '1105 (Carmichael)', value: 1105, note: '5×13×17 — fools Fermat!', carmichael: true },
  { label: '8911 (Carmichael)', value: 8911, note: '7×19×67 — fools Fermat!', carmichael: true },
  { label: '104729 (prime)', value: 104729, note: 'Known prime', carmichael: false },
  { label: '65537 (prime)', value: 65537, note: 'Fermat prime F₄', carmichael: false },
  { label: '15 (composite)', value: 15, note: '3×5', carmichael: false },
  { label: '7919 (prime)', value: 7919, note: '1000th prime', carmichael: false },
];

// Run fermat test multiple times and return pass rate
function fermatPassRate(n, trials = 20) {
  if (n < 2) return 0;
  if (n === 2) return 1;
  if (n % 2 === 0) return 0;
  let passes = 0;
  for (let i = 0; i < trials; i++) {
    if (fermatTest(n)) passes++;
  }
  return passes / trials;
}

const badge = (color, text) => (
  <span style={{
    display: 'inline-block', padding: '2px 10px', borderRadius: 4,
    background: `${color}22`, border: `1px solid ${color}66`,
    color, fontSize: '0.7rem', fontWeight: 700, fontFamily: 'var(--font-mono)'
  }}>{text}</span>
);

export default function MillerRabinDemo() {
  const [inputStr, setInputStr] = useState('561');
  const [rounds, setRounds] = useState(10);
  const [result, setResult] = useState(null);
  const [fermatRate, setFermatRate] = useState(null);
  const [fermatTrials] = useState(20);

  const runTest = useCallback(() => {
    const n = parseInt(inputStr, 10);
    if (isNaN(n) || n < 2) return;
    const t0 = performance.now();
    const mr = millerRabin(n, rounds);
    const elapsed = (performance.now() - t0).toFixed(2);
    const rate = fermatPassRate(n, fermatTrials);
    setResult({ ...mr, n, elapsed });
    setFermatRate(rate);
  }, [inputStr, rounds, fermatTrials]);

  const isCarmichael = result && !result.prime && fermatRate !== null && fermatRate > 0.5;
  const fermatFooled = result && !result.prime && fermatRate !== null && fermatRate > 0;
  const fermatColor = fermatRate === null ? '#5a6480'
    : fermatRate >= 0.8 ? '#ffd700'
    : fermatRate > 0 ? '#ff9800'
    : '#00ff88';

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#06ffd0', boxShadow: '0 0 10px #06ffd0' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Miller-Rabin Primality Tester</h2>
        <span style={{ fontSize: '0.6rem', color: '#06ffd0', fontFamily: 'var(--font-mono)', background: 'rgba(6,255,208,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#13</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 14 }}>
        Test any integer. Try <strong>561</strong> — the smallest Carmichael number: composite, but Fermat says PRIME.
      </p>

      {/* Presets */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {PRESETS.map(p => (
          <motion.button key={p.value} className="tab-button"
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => { setInputStr(String(p.value)); setResult(null); setFermatRate(null); }}
            style={{
              fontSize: '0.68rem', padding: '5px 12px',
              borderColor: p.carmichael ? 'rgba(255,215,0,0.4)' : undefined,
              color: p.carmichael ? '#ffd700' : undefined,
            }}>
            {p.label}
          </motion.button>
        ))}
      </div>

      {/* Inputs */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 2, minWidth: 160 }}>
          <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Number to test</label>
          <input className="input-neon" value={inputStr}
            onChange={e => { setInputStr(e.target.value); setResult(null); setFermatRate(null); }}
            placeholder="Enter any integer..." />
        </div>
        <div style={{ flex: 1, minWidth: 120 }}>
          <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>MR Rounds k = {rounds}</label>
          <input type="range" min={1} max={40} value={rounds} onChange={e => setRounds(Number(e.target.value))} style={{ width: '100%' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={runTest} style={{ padding: '10px 24px' }}>
            🧪 Test
          </motion.button>
        </div>
      </div>

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

            {/* Two-column comparison: Miller-Rabin vs Fermat */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>

              {/* Miller-Rabin Result */}
              <motion.div className="glass" initial={{ scale: 0.95 }} animate={{ scale: 1 }}
                style={{
                  padding: 20, borderRadius: 12, textAlign: 'center',
                  borderColor: 'rgba(0,255,136,0.35)',
                  boxShadow: '0 0 24px rgba(0,255,136,0.12)',
                }}>
                <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 2 }}>Miller-Rabin ({rounds} rounds)</div>
                <div style={{ fontSize: '2.2rem', marginBottom: 4 }}>{result.prime ? '✅' : '🛡️'}</div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#00ff88', marginBottom: 6 }}>
                  {result.prime ? 'PROBABLY PRIME' : 'COMPOSITE'}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
                  n = {result.n} | {result.elapsed}ms
                </div>
                <div style={{ fontSize: '0.68rem', color: '#5a6480' }}>
                  Error bound: ≤ 4<sup>−{rounds}</sup> = {Math.pow(4, -rounds).toExponential(1)}
                </div>
                {badge('#00ff88', result.prime ? 'SECURE' : 'CORRECTLY REJECTED')}
              </motion.div>

              {/* Fermat Result */}
              <motion.div className="glass" initial={{ scale: 0.95 }} animate={{ scale: 1 }} transition={{ delay: 0.1 }}
                style={{
                  padding: 20, borderRadius: 12, textAlign: 'center',
                  borderColor: fermatFooled ? 'rgba(255,215,0,0.45)' : 'rgba(0,255,136,0.25)',
                  boxShadow: fermatFooled ? '0 0 24px rgba(255,215,0,0.15)' : '0 0 20px rgba(0,0,0,0.1)',
                }}>
                <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 2 }}>Fermat Test ({fermatTrials} trials)</div>
                <div style={{ fontSize: '2.2rem', marginBottom: 4 }}>
                  {fermatRate >= 0.8 ? '⚠️' : fermatRate > 0 ? '🟡' : '✅'}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: fermatColor, marginBottom: 6 }}>
                  {fermatRate >= 0.8 ? 'FOOLED (says PRIME)' : fermatRate > 0 ? 'PARTIALLY FOOLED' : 'CORRECTLY REJECTED'}
                </div>
                {/* Pass rate bar */}
                <div style={{ margin: '8px 0', fontSize: '0.7rem', color: '#8892b0' }}>
                  Pass rate: <strong style={{ color: fermatColor }}>{(fermatRate * 100).toFixed(0)}%</strong>
                </div>
                <div style={{ height: 6, background: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'hidden', marginBottom: 10 }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${fermatRate * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }}
                    style={{ height: '100%', background: fermatRate >= 0.8 ? '#ffd700' : fermatRate > 0 ? '#ff9800' : '#00ff88', borderRadius: 3 }} />
                </div>
                {badge(
                  fermatRate >= 0.8 ? '#ffd700' : fermatRate > 0 ? '#ff9800' : '#00ff88',
                  fermatRate >= 0.8 ? 'VULNERABLE' : fermatRate > 0 ? 'PARTIAL' : 'SAFE'
                )}
              </motion.div>
            </div>

            {/* Carmichael Warning Banner */}
            <AnimatePresence>
              {isCarmichael && (
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                  style={{
                    padding: '14px 20px', borderRadius: 10, marginBottom: 16,
                    background: 'rgba(255,215,0,0.07)', border: '1px solid rgba(255,215,0,0.35)',
                    display: 'flex', gap: 12, alignItems: 'flex-start'
                  }}>
                  <span style={{ fontSize: '1.4rem' }}>🎭</span>
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#ffd700', marginBottom: 4 }}>
                      Carmichael Number Detected!
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#b0bec5', lineHeight: 1.6 }}>
                      <strong style={{ color: '#ffd700' }}>n = {result.n}</strong> is composite, but Fermat's test said PRIME {(fermatRate * 100).toFixed(0)}% of the time.
                      This is exactly why Fermat's test is insecure — Carmichael numbers satisfy a^(n-1) ≡ 1 (mod n)
                      for <em>all</em> bases a coprime to n. Miller-Rabin <strong style={{ color: '#00ff88' }}>correctly rejected it</strong> every time.
                    </div>
                  </div>
                </motion.div>
              )}
              {!isCarmichael && fermatFooled && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{
                    padding: '10px 16px', borderRadius: 8, marginBottom: 16,
                    background: 'rgba(255,152,0,0.08)', border: '1px solid rgba(255,152,0,0.3)',
                    fontSize: '0.73rem', color: '#b0bec5'
                  }}>
                  ⚠️ Fermat was partially fooled ({(fermatRate * 100).toFixed(0)}% pass rate). Miller-Rabin remains reliable.
                </motion.div>
              )}
            </AnimatePresence>

            {/* Side-by-side algorithm explanation */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div className="glass" style={{ padding: 12, borderRadius: 10 }}>
                <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>FERMAT TEST — HOW IT WORKS</div>
                {[
                  'Pick random a in [2, n-2]',
                  `Check: a^(n-1) mod n == 1?`,
                  'If YES → call it prime (naive!)',
                  'If NO  → definitely composite',
                  '⚠️ Carmichael numbers ALWAYS pass',
                ].map((line, i) => (
                  <div key={i} style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: i === 4 ? '#ffd700' : '#8892b0', padding: '2px 0' }}>
                    {i + 1}. {line}
                  </div>
                ))}
              </div>
              <div className="glass" style={{ padding: 12, borderRadius: 10 }}>
                <div style={{ fontSize: '0.65rem', color: '#06ffd0', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>MILLER-RABIN — HOW IT WORKS</div>
                {[
                  'Write n-1 = 2^s × d (d odd)',
                  'Pick random witness a',
                  'Compute x = a^d mod n',
                  'Square x up to s-1 times',
                  '✅ Catches all Carmichael numbers',
                ].map((line, i) => (
                  <div key={i} style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: i === 4 ? '#00ff88' : '#8892b0', padding: '2px 0' }}>
                    {i + 1}. {line}
                  </div>
                ))}
              </div>
            </div>

            {/* Witness rounds table */}
            <div className="glass" style={{ padding: 14, borderRadius: 10, maxHeight: 220, overflowY: 'auto' }}>
              <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>MILLER-RABIN WITNESS ROUNDS</div>
              {result.witnesses.map((w, i) => (
                <motion.div key={i}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  style={{ display: 'flex', gap: 12, padding: '5px 0', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#8892b0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ color: w.result === 'PASS' ? '#00ff88' : '#ff4757', minWidth: 54 }}>
                    {w.result === 'PASS' ? '✓ PASS' : '✗ FAIL'}
                  </span>
                  <span style={{ minWidth: 60 }}>a = {w.a}</span>
                  <span style={{ color: '#5a6480', flex: 1 }}>{w.reason}</span>
                  {w.steps && w.steps.length > 0 && (
                    <span style={{ color: '#a855f7', fontSize: '0.6rem' }}>
                      [{w.steps.slice(0, 4).map(s => s.value).join(' → ')}{w.steps.length > 4 ? '…' : ''}]
                    </span>
                  )}
                </motion.div>
              ))}
            </div>

          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom info bar */}
      {!result && (
        <div style={{ padding: '12px 16px', borderRadius: 8, background: 'rgba(6,255,208,0.04)', border: '1px solid rgba(6,255,208,0.12)', fontSize: '0.73rem', color: '#5a6480' }}>
          💡 Enter a number and click <strong style={{ color: '#06ffd0' }}>Test</strong> to see both Fermat and Miller-Rabin results side-by-side. Try Carmichael numbers (yellow presets) to see Fermat fail!
        </div>
      )}

    </motion.div>
  );
}
