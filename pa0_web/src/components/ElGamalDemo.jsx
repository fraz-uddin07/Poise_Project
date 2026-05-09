import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { elgamalKeygen, elgamalEncrypt, elgamalDecrypt, EG_P, EG_G } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function ElGamalDemo() {
  const [keys] = useState(() => elgamalKeygen());
  const [plaintext, setPlaintext] = useState(12345);
  const [ciphertext, setCiphertext] = useState(null);
  const [multiplier, setMultiplier] = useState(2);
  const [mallResult, setMallResult] = useState(null);
  const [successCount, setSuccessCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const encrypt = useCallback(() => {
    const m = parseInt(plaintext, 10);
    if (isNaN(m) || m < 1 || m >= EG_P) return;
    const ct = elgamalEncrypt(keys.h, m);
    setCiphertext(ct);
    setMallResult(null);
  }, [plaintext, keys]);

  const malleabilityAttack = useCallback(() => {
    if (!ciphertext) return;
    const mul = parseInt(multiplier, 10);
    if (isNaN(mul) || mul < 2) return;

    // Malleable: (c1, mul * c2 mod p)
    const modifiedC2 = (ciphertext.c2 * mul) % EG_P;
    const decrypted = elgamalDecrypt(keys.x, ciphertext.c1, modifiedC2);
    const originalM = parseInt(plaintext, 10);
    const expected = (originalM * mul) % EG_P;
    const success = decrypted === expected;

    setMallResult({ modifiedC2, decrypted, expected, success, mul });
    setTotalCount(prev => prev + 1);
    if (success) setSuccessCount(prev => prev + 1);
  }, [ciphertext, multiplier, keys, plaintext]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ ElGamal Encryption & Malleability (PA#16) ═══',
      '# CPA-secure under DDH, but NOT CCA-secure',
      '',
      `→ Group: ℤ*_${EG_P}, g = ${EG_G}`,
      `→ Public key h = g^x mod p = ${keys.h}`,
      `→ Private key x = [REDACTED]`,
      '',
      `→ Plaintext: m = ${plaintext}`,
    ];
    if (ciphertext) {
      l.push(`→ Encryption: C = (g^r, m·h^r) = (${ciphertext.c1}, ${ciphertext.c2})`, `  r = ${ciphertext.r}`);
    }
    if (mallResult) {
      l.push('', '# Malleability Attack:',
        `→ Modified: C' = (c₁, ${mallResult.mul}·c₂ mod p) = (${ciphertext.c1}, ${mallResult.modifiedC2})`,
        `→ Dec(C') = ${mallResult.decrypted}`,
        `→ Expected: ${mallResult.mul} × m = ${mallResult.mul} × ${plaintext} mod p = ${mallResult.expected}`,
        mallResult.success ? '⚠️ MALLEABILITY SUCCEEDED — predictable plaintext transformation!' : '✗ Unexpected result',
        '',
        `→ Success rate: ${successCount}/${totalCount} (${totalCount > 0 ? ((successCount / totalCount) * 100).toFixed(0) : 0}%)`,
        '  Expected: 100% — ElGamal is multiplicatively homomorphic');
    }
    l.push('', '✓ CPA-secure (DDH assumption)',
      '✗ NOT CCA-secure — malleable');
    return l;
  }, [plaintext, keys, ciphertext, mallResult, multiplier, successCount, totalCount]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d4ff', boxShadow: '0 0 10px #00d4ff' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>ElGamal Encryption & Malleability</h2>
        <span style={{ fontSize: '0.6rem', color: '#00d4ff', fontFamily: 'var(--font-mono)', background: 'rgba(0,212,255,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#16</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Encrypt a group element, then <strong>multiply c₂ by k</strong> — decryption gives <strong>k·m</strong>, proving ElGamal is malleable (not CCA-secure).
      </p>

      {/* Plaintext input & encrypt */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Plaintext m (integer, 1 to {EG_P - 1})</label>
          <input className="input-neon" type="number" min={1} max={EG_P - 1} value={plaintext}
            onChange={e => { setPlaintext(e.target.value); setCiphertext(null); setMallResult(null); }} />
        </div>
        <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={encrypt} style={{ padding: '10px 24px' }}>
          🔒 Encrypt
        </motion.button>
      </div>

      {/* Ciphertext display */}
      <AnimatePresence>
        {ciphertext && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: 'rgba(0,212,255,0.15)' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#00d4ff', marginBottom: 10 }}>Ciphertext C = (c₁, c₂)</div>
              <div style={{ display: 'flex', gap: 20, fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                <div>
                  <span style={{ color: '#5a6480' }}>c₁ = g<sup>r</sup> = </span>
                  <span style={{ color: '#ffd700', fontWeight: 700 }}>{ciphertext.c1}</span>
                </div>
                <div>
                  <span style={{ color: '#5a6480' }}>c₂ = m·h<sup>r</sup> = </span>
                  <span style={{ color: '#ffd700', fontWeight: 700 }}>{ciphertext.c2}</span>
                </div>
                <div>
                  <span style={{ color: '#5a6480' }}>r = </span>
                  <span style={{ color: '#a855f7' }}>{ciphertext.r}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Malleability attack */}
      {ciphertext && (
        <motion.div className="glass" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: 'rgba(255,45,149,0.2)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ff2d95', marginBottom: 12 }}>⚡ Malleability Attack</div>
          <p style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 12 }}>
            Multiply c₂ by a scalar <strong>k</strong>. The ciphertext now decrypts to <strong>k·m</strong> — without knowing m or x!
          </p>

          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <div style={{ width: 120 }}>
              <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Multiplier k</label>
              <input className="input-neon" type="number" min={2} max={100} value={multiplier}
                onChange={e => setMultiplier(e.target.value)} />
            </div>
            <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={malleabilityAttack} style={{ padding: '10px 24px' }}>
              ×{multiplier} Multiply c₂
            </motion.button>
          </div>

          <AnimatePresence>
            {mallResult && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 12 }}>
                  {/* Original */}
                  <div style={{ background: 'rgba(0,0,0,0.3)', padding: 14, borderRadius: 10, border: '1px solid rgba(0,212,255,0.15)' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#00d4ff', marginBottom: 6 }}>Original Ciphertext</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem' }}>
                      <div><span style={{ color: '#5a6480' }}>C = (</span><span style={{ color: '#f0f4ff' }}>{ciphertext.c1}, {ciphertext.c2}</span><span style={{ color: '#5a6480' }}>)</span></div>
                      <div><span style={{ color: '#5a6480' }}>Dec(C) = </span><span style={{ color: '#00ff88', fontWeight: 700 }}>{plaintext}</span></div>
                    </div>
                  </div>
                  {/* Modified */}
                  <div style={{ background: 'rgba(0,0,0,0.3)', padding: 14, borderRadius: 10, border: '1px solid rgba(255,45,149,0.2)' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#ff2d95', marginBottom: 6 }}>Modified Ciphertext</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem' }}>
                      <div><span style={{ color: '#5a6480' }}>C' = (</span><span style={{ color: '#f0f4ff' }}>{ciphertext.c1}, <span style={{ color: '#ff2d95' }}>{mallResult.modifiedC2}</span></span><span style={{ color: '#5a6480' }}>)</span></div>
                      <div><span style={{ color: '#5a6480' }}>Dec(C') = </span><span style={{ color: '#ff4757', fontWeight: 700 }}>{mallResult.decrypted}</span></div>
                      <div style={{ marginTop: 4 }}><span style={{ color: '#5a6480' }}>Expected: {mallResult.mul}×{plaintext} mod p = </span><span style={{ color: '#ffd700' }}>{mallResult.expected}</span></div>
                    </div>
                  </div>
                </div>

                <motion.div
                  animate={{ boxShadow: ['0 0 5px rgba(255,71,87,0.2)', '0 0 15px rgba(255,71,87,0.4)', '0 0 5px rgba(255,71,87,0.2)'] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  style={{ padding: '10px 16px', background: mallResult.success ? 'rgba(255,71,87,0.1)' : 'rgba(0,255,136,0.1)', borderRadius: 8, textAlign: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: mallResult.success ? '#ff4757' : '#00ff88' }}>
                    {mallResult.success
                      ? `⚠️ MALLEABILITY SUCCEEDED — Dec(c₁, ${mallResult.mul}·c₂) = ${mallResult.mul}·m = ${mallResult.decrypted}`
                      : '✓ Unexpected result'}
                  </span>
                </motion.div>

                {/* Counter */}
                <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
                  <div className="glass" style={{ padding: '8px 16px', borderRadius: 8, textAlign: 'center' }}>
                    <div style={{ fontSize: '0.55rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>SUCCESS RATE</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ff4757' }}>
                      {successCount}/{totalCount} ({totalCount > 0 ? ((successCount / totalCount) * 100).toFixed(0) : 0}%)
                    </div>
                    <div style={{ fontSize: '0.6rem', color: '#5a6480' }}>Expected: 100%</div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* CPA panel */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16 }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#06ffd0', marginBottom: 8 }}>Why is ElGamal not CCA-secure?</div>
        <p style={{ fontSize: '0.72rem', color: '#8892b0', lineHeight: 1.6 }}>
          ElGamal is <strong>multiplicatively homomorphic</strong>: given C = (g<sup>r</sup>, m·h<sup>r</sup>), anyone can compute
          C' = (g<sup>r</sup>, k·m·h<sup>r</sup>) which decrypts to k·m. A CCA adversary submits C' to the decryption oracle and gets k·m back,
          from which they recover m = (k·m)/k. This is why PA#17 adds signatures to block tampered ciphertexts.
        </p>
      </div>

      <TerminalOutput lines={terminalLines} title="elgamal_demo.js" />
    </motion.div>
  );
}
