import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { hastadAttack, toyRSAEncrypt, modPow } from '../services/cryptoEngine';

// ── helpers ────────────────────────────────────────────────────────
function intCubeRootCheck(n) {
  if (n <= 0) return { root: 0, exact: false };
  let x = Math.round(Math.pow(n, 1 / 3));
  for (let d = -2; d <= 2; d++) {
    if ((x + d) ** 3 === n) return { root: x + d, exact: true };
  }
  return { root: Math.floor(Math.pow(n, 1 / 3)), exact: false };
}

function crtSolve(residues, moduli) {
  const N = moduli.reduce((a, b) => BigInt(a) * BigInt(b), 1n);
  let result = 0n;
  for (let i = 0; i < residues.length; i++) {
    const Mi = N / BigInt(moduli[i]);
    const mi = BigInt(moduli[i]);
    let [old_r, r, old_s, s] = [Mi % mi, mi, 1n, 0n];
    while (r !== 0n) {
      const q = old_r / r;
      [old_r, r] = [r, old_r - q * r];
      [old_s, s] = [s, old_s - q * s];
    }
    const yi = ((old_s % mi) + mi) % mi;
    result += BigInt(residues[i]) * Mi * yi;
  }
  return Number(result % N);
}

// Simple pad: prefix message with a large "random" salt per recipient
function pkcsLikePad(m, recipientIdx) {
  const salt = [3127, 5381, 7919][recipientIdx]; // deterministic "random" per recipient
  return m + salt * 1000; // padded value is very different per recipient
}

const CHIP = ({ color, text }) => (
  <span style={{
    display: 'inline-block', padding: '1px 8px', borderRadius: 3,
    background: `${color}18`, border: `1px solid ${color}55`,
    color, fontSize: '0.65rem', fontWeight: 700, fontFamily: 'var(--font-mono)'
  }}>{text}</span>
);

const Arrow = ({ label }) => (
  <div style={{ textAlign: 'center', color: '#5a6480', fontSize: '0.65rem', margin: '6px 0' }}>
    <div style={{ color: '#a855f7' }}>▼</div>
    {label && <div style={{ marginTop: 2 }}>{label}</div>}
  </div>
);

// ── StepBox: one animated "flow" card ─────────────────────────────
const StepBox = ({ step, title, children, color = '#06ffd0', delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.4 }}
    style={{
      background: 'rgba(255,255,255,0.03)',
      border: `1px solid ${color}33`,
      borderRadius: 10,
      padding: '12px 14px',
      marginBottom: 10,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <div style={{
        width: 22, height: 22, borderRadius: '50%',
        background: `${color}22`, border: `1.5px solid ${color}88`,
        color, fontSize: '0.7rem', fontWeight: 800,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}>{step}</div>
      <span style={{ fontSize: '0.72rem', fontWeight: 700, color }}>{title}</span>
    </div>
    {children}
  </motion.div>
);

const mono = (text, color = '#f0f4ff') => (
  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color }}>{text}</span>
);

// ── Main component ─────────────────────────────────────────────────
export default function HastadAttackDemo() {
  const [message, setMessage] = useState(42);
  const [mode, setMode] = useState('no-padding'); // 'no-padding' | 'padding'
  const [data, setData] = useState(null);
  const [step, setStep] = useState(0); // animated reveal step

  const run = useCallback(() => {
    const m = parseInt(message, 10);
    if (isNaN(m) || m < 2 || m > 200) return;

    const base = hastadAttack(m);

    // Without padding: all 3 recipients encrypt raw m
    const noPad = {
      plaintexts: [m, m, m],
      ciphertexts: base.ciphertexts,
      moduli: base.moduli,
      keys: base.keys,
      m3: base.m3,
      cubeRoot: intCubeRootCheck(base.m3),
    };

    // With PKCS-like padding: each recipient gets a different padded value
    const padded = base.keys.map((k, i) => pkcsLikePad(m, i));
    const paddedCiphertexts = base.keys.map((k, i) =>
      Number(modPow(padded[i] % k.N, 3, k.N))
    );
    const paddedM3 = crtSolve(paddedCiphertexts, base.moduli);
    const paddedCubeRoot = intCubeRootCheck(paddedM3);

    const withPad = {
      plaintexts: padded,
      ciphertexts: paddedCiphertexts,
      moduli: base.moduli,
      keys: base.keys,
      m3: paddedM3,
      cubeRoot: paddedCubeRoot,
    };

    setData({ m, noPad, withPad });
    setStep(1);
  }, [message]);

  const d = data ? (mode === 'no-padding' ? data.noPad : data.withPad) : null;
  const attackSucceeds = d && d.cubeRoot.exact && d.cubeRoot.root === data?.m;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff6b35', boxShadow: '0 0 10px #ff6b35' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Håstad Broadcast Attack</h2>
        <span style={{ fontSize: '0.6rem', color: '#ff6b35', fontFamily: 'var(--font-mono)', background: 'rgba(255,107,53,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#14</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Alice sends the same message <strong>m</strong> to 3 recipients all using <strong>e = 3</strong> RSA.
        Watch how an attacker recovers m — and how PKCS padding stops it completely.
      </p>

      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div>
          <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Plaintext m (2 – 200)</label>
          <input className="input-neon" type="number" min={2} max={200} value={message}
            onChange={e => { setMessage(e.target.value); setData(null); setStep(0); }}
            style={{ width: 120 }} />
        </div>
        <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={run} style={{ padding: '10px 24px' }}>
          ⚡ Run
        </motion.button>
      </div>

      {/* Mode toggle — only show after running */}
      <AnimatePresence>
        {data && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ display: 'flex', gap: 0, marginBottom: 20, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)', width: 'fit-content' }}>
            {[
              { id: 'no-padding', label: '🔓 Without PKCS Padding', color: '#ff4757' },
              { id: 'padding', label: '🔐 With PKCS Padding', color: '#00ff88' },
            ].map(opt => (
              <motion.button key={opt.id}
                onClick={() => setMode(opt.id)}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                style={{
                  padding: '8px 22px', fontSize: '0.75rem', fontWeight: 700,
                  background: mode === opt.id ? `${opt.color}18` : 'rgba(255,255,255,0.02)',
                  color: mode === opt.id ? opt.color : '#5a6480',
                  border: 'none', borderRight: '1px solid rgba(255,255,255,0.08)',
                  cursor: 'pointer', transition: 'all 0.2s',
                  borderBottom: mode === opt.id ? `2px solid ${opt.color}` : '2px solid transparent',
                }}>
                {opt.label}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step-by-step flow */}
      <AnimatePresence mode="wait">
        {data && d && (
          <motion.div key={mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>

            {/* ── STEP 1: Setup ── */}
            <StepBox step="1" title="Setup — Alice sends m to 3 recipients (all use e = 3)" color="#a855f7" delay={0}>
              <div style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 8 }}>
                {mode === 'no-padding'
                  ? 'No padding: every recipient encrypts the exact same plaintext m.'
                  : 'PKCS padding: before encrypting, each recipient\'s copy of m is padded with unique random bytes.'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                {d.keys.map((k, i) => (
                  <div key={i} style={{ background: 'rgba(168,85,247,0.07)', border: '1px solid rgba(168,85,247,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.65rem', color: '#a855f7', fontWeight: 700, marginBottom: 6 }}>📬 Recipient {i + 1}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.63rem', color: '#8892b0', lineHeight: 1.7 }}>
                      <div>N{i + 1} = <span style={{ color: '#f0f4ff' }}>{k.N}</span></div>
                      <div>p={k.p}, q={k.q}</div>
                      {mode === 'padding' && (
                        <div style={{ marginTop: 4 }}>
                          pad = <span style={{ color: '#ffd700' }}>{pkcsLikePad(data.m, i) - data.m}</span>
                          <br />
                          <span style={{ color: '#ff9800' }}>m′ = m + pad = {d.plaintexts[i]}</span>
                        </div>
                      )}
                      {mode === 'no-padding' && (
                        <div style={{ marginTop: 4, color: '#00d4ff' }}>m = {d.plaintexts[i]}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </StepBox>

            {/* ── STEP 2: Encryption ── */}
            <StepBox step="2" title="Encryption — each recipient computes cᵢ = m³ mod Nᵢ" color="#00d4ff" delay={0.1}>
              <div style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 8 }}>
                {mode === 'no-padding'
                  ? 'All 3 encrypt the same m → ciphertexts are structurally linked by CRT.'
                  : 'Each encrypts a DIFFERENT padded value → no structural link between ciphertexts.'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                {d.ciphertexts.map((c, i) => (
                  <div key={i} style={{ background: 'rgba(0,212,255,0.06)', border: '1px solid rgba(0,212,255,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: '0.63rem', fontFamily: 'var(--font-mono)', color: '#5a6480', marginBottom: 4 }}>
                      {mode === 'no-padding'
                        ? `c${i + 1} = ${d.plaintexts[i]}³ mod ${d.moduli[i]}`
                        : `c${i + 1} = ${d.plaintexts[i]}³ mod ${d.moduli[i]}`}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 700, color: '#ffd700' }}>{c}</div>
                    <div style={{ fontSize: '0.6rem', color: '#5a6480', marginTop: 4 }}>← attacker intercepts this</div>
                  </div>
                ))}
              </div>
            </StepBox>

            {/* ── STEP 3: CRT ── */}
            <StepBox step="3" title="CRT — attacker combines all 3 ciphertexts" color="#ffd700" delay={0.2}>
              <div style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 10 }}>
                Using the Chinese Remainder Theorem to find <mono text="X" color="#ffd700" /> such that
                {' '}<mono text={`X ≡ c₁(mod N₁), X ≡ c₂(mod N₂), X ≡ c₃(mod N₃)`} color="#8892b0" />
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', lineHeight: 2 }}>
                <div><span style={{ color: '#5a6480' }}>N₁·N₂·N₃ = </span><span style={{ color: '#f0f4ff' }}>{d.moduli.reduce((a, b) => a * b, 1).toLocaleString()}</span></div>
                <div>
                  <span style={{ color: '#5a6480' }}>CRT result = </span>
                  <span style={{ color: '#ffd700', fontWeight: 700 }}>{d.m3.toLocaleString()}</span>
                  <span style={{ color: '#5a6480', fontSize: '0.62rem', marginLeft: 8 }}>
                    {mode === 'no-padding'
                      ? `= m³ = ${data.m}³ (exact integer, no mod wrap!)`
                      : `= (m′₁³, m′₂³, m′₃³ combined) ← garbage, NOT a perfect cube`}
                  </span>
                </div>
              </div>
            </StepBox>

            {/* ── STEP 4: Cube root ── */}
            <StepBox step="4" title="Cube Root — extract m from m³" color={attackSucceeds ? '#ff4757' : '#00ff88'} delay={0.3}>
              <div style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 10 }}>
                {mode === 'no-padding'
                  ? 'Since m < each Nᵢ, we have m³ < N₁·N₂·N₃ — so CRT gives m³ exactly as an integer. Integer cube root works perfectly.'
                  : 'The CRT result is NOT a perfect cube (different padded values were used). Cube root gives a non-integer → attack fails.'}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', lineHeight: 2 }}>
                <div>
                  <span style={{ color: '#5a6480' }}>∛({d.m3.toLocaleString()}) = </span>
                  <span style={{ color: d.cubeRoot.exact ? '#ff4757' : '#00ff88', fontWeight: 700, fontSize: '0.85rem' }}>
                    {d.cubeRoot.exact ? d.cubeRoot.root : '≈ ' + d.cubeRoot.root + ' (NOT exact)'}
                  </span>
                </div>
                {d.cubeRoot.exact && (
                  <div>
                    <span style={{ color: '#5a6480' }}>Verify: {d.cubeRoot.root}³ = </span>
                    <span style={{ color: '#ff4757' }}>{(d.cubeRoot.root ** 3).toLocaleString()}</span>
                    <span style={{ color: '#5a6480' }}> = m³ </span>
                    <CHIP color="#ff4757" text="EXACT MATCH" />
                  </div>
                )}
              </div>
            </StepBox>

            {/* ── FINAL VERDICT ── */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5 }}
              style={{
                padding: '18px 24px', borderRadius: 14, textAlign: 'center', marginBottom: 16,
                background: attackSucceeds ? 'rgba(255,71,87,0.07)' : 'rgba(0,255,136,0.07)',
                border: `1.5px solid ${attackSucceeds ? 'rgba(255,71,87,0.4)' : 'rgba(0,255,136,0.4)'}`,
                boxShadow: attackSucceeds ? '0 0 28px rgba(255,71,87,0.12)' : '0 0 28px rgba(0,255,136,0.12)',
              }}>
              <div style={{ fontSize: '2rem', marginBottom: 6 }}>{attackSucceeds ? '💀' : '🛡️'}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: attackSucceeds ? '#ff4757' : '#00ff88', marginBottom: 8 }}>
                {attackSucceeds
                  ? `ATTACK SUCCEEDED — m = ${d.cubeRoot.root} recovered without any private key!`
                  : 'ATTACK DEFEATED — Cube root is not exact. m is NOT recovered.'}
              </div>

              {/* Explanation */}
              <div style={{
                fontSize: '0.73rem', color: '#b0bec5', lineHeight: 1.7, maxWidth: 600, margin: '0 auto',
                background: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: '10px 16px', textAlign: 'left', marginTop: 8
              }}>
                {attackSucceeds ? (
                  <>
                    <strong style={{ color: '#ff4757' }}>Why it works:</strong> Every recipient encrypted the same raw <mono text={`m = ${data.m}`} color="#ffd700" />.
                    The three ciphertexts satisfy <mono text="cᵢ ≡ m³ (mod Nᵢ)" />, and since <mono text="m³ < N₁·N₂·N₃" />,
                    CRT reconstructs <mono text="m³" color="#ffd700" /> as an exact integer — no private key needed.
                    Taking the cube root gives <mono text={`m = ${d.cubeRoot.root}`} color="#ff4757" /> directly.
                    <br /><br />
                    <strong style={{ color: '#ff9800' }}>Fix:</strong> Use PKCS padding → toggle above to see.
                  </>
                ) : (
                  <>
                    <strong style={{ color: '#00ff88' }}>Why it fails:</strong> Each recipient encrypted a <em>different</em> padded value:
                    {' '}<mono text={`m′₁=${d.plaintexts[0]}, m′₂=${d.plaintexts[1]}, m′₃=${d.plaintexts[2]}`} color="#ffd700" />.
                    CRT combines <mono text="m′₁³, m′₂³, m′₃³" /> — but these three cubes belong to <em>different</em> plaintexts.
                    The result is NOT a perfect cube. Cube root gives a non-integer, so the attacker cannot recover m.
                    <br /><br />
                    <strong style={{ color: '#00ff88' }}>Key insight:</strong> PKCS padding ensures each plaintext is unique per recipient,
                    breaking the mathematical assumption that CRT exploits.
                  </>
                )}
              </div>
            </motion.div>

            {/* Side-by-side comparison summary */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ background: 'rgba(255,71,87,0.06)', border: '1px solid rgba(255,71,87,0.25)', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ff4757', marginBottom: 10 }}>❌ Without Padding (Textbook RSA)</div>
                {[
                  ['Same plaintext m', 'to all 3 recipients'],
                  ['c₁ ≡ m³ mod N₁', 'same cube everywhere'],
                  ['CRT → m³', 'exact integer'],
                  ['∛(m³) = m', '⚠️ Attack works!'],
                ].map(([a, b], i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: '0.68rem', fontFamily: 'var(--font-mono)' }}>
                    <span style={{ color: '#f0f4ff' }}>{a}</span>
                    <span style={{ color: '#5a6480' }}>{b}</span>
                  </div>
                ))}
              </div>
              <div style={{ background: 'rgba(0,255,136,0.05)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#00ff88', marginBottom: 10 }}>✅ With PKCS Padding</div>
                {[
                  ['m′ᵢ = m + padᵢ', 'unique per recipient'],
                  ['cᵢ = m′ᵢ³ mod Nᵢ', 'different plaintexts'],
                  ['CRT → garbage', 'not a perfect cube'],
                  ['∛ fails', '✅ Attack defeated!'],
                ].map(([a, b], i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: '0.68rem', fontFamily: 'var(--font-mono)' }}>
                    <span style={{ color: '#f0f4ff' }}>{a}</span>
                    <span style={{ color: '#5a6480' }}>{b}</span>
                  </div>
                ))}
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

      {/* Hint before running */}
      {!data && (
        <div style={{ padding: '14px 18px', borderRadius: 8, background: 'rgba(255,107,53,0.05)', border: '1px solid rgba(255,107,53,0.15)', fontSize: '0.73rem', color: '#5a6480' }}>
          💡 Enter a message (try <strong style={{ color: '#ff6b35' }}>42</strong>) and click <strong style={{ color: '#ff6b35' }}>⚡ Run</strong>.
          Then toggle between <em>Without Padding</em> and <em>With PKCS Padding</em> to see exactly why padding defeats the attack.
        </div>
      )}

    </motion.div>
  );
}
