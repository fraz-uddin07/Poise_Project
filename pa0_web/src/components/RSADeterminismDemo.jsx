import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toyRSAKeygen, toyRSAEncrypt, toyRSADecrypt, modPow, hex, randomBytes, modInverse } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function RSADeterminismDemo() {
  // Generate a RSA keypair with e=65537 for the determinism demo
  const [keys] = useState(() => {
    const p = 509, q = 503;
    const N = p * q; // 256027
    const phi = (p - 1) * (q - 1);
    const e = 7;
    const d = modInverse(e, phi);
    return { p, q, N, e, d, phi };
  });
  const [message, setMessage] = useState('yes');
  const [mode, setMode] = useState('textbook'); // 'textbook' | 'pkcs'
  const [encrypted, setEncrypted] = useState(null);

  // Encode message to integer
  const msgAsInt = useMemo(() => {
    let val = 0;
    for (let i = 0; i < message.length && i < 4; i++) {
      val = (val << 8) | message.charCodeAt(i);
    }
    return val % keys.N;
  }, [message, keys.N]);

  const encryptTwice = useCallback(() => {
    if (mode === 'textbook') {
      // Deterministic: same input → same output
      const c1 = Number(modPow(msgAsInt, keys.e, keys.N));
      const c2 = Number(modPow(msgAsInt, keys.e, keys.N));
      setEncrypted({ c1, c2, identical: c1 === c2, m1: msgAsInt, m2: msgAsInt, ps1: null, ps2: null });
    } else {
      // PKCS#1 v1.5: random padding makes ciphertexts different
      const pad1 = 2 + Math.floor(Math.random() * 10000);
      let pad2 = 2 + Math.floor(Math.random() * 10000);
      while (pad2 === pad1) pad2 = 2 + Math.floor(Math.random() * 10000);
      const padded1 = ((pad1 << 16) | msgAsInt) % keys.N;
      const padded2 = ((pad2 << 16) | msgAsInt) % keys.N;
      const c1 = Number(modPow(padded1, keys.e, keys.N));
      const c2 = Number(modPow(padded2, keys.e, keys.N));
      // Generate display PS bytes
      const ps1Hex = pad1.toString(16).padStart(4, '0');
      const ps2Hex = pad2.toString(16).padStart(4, '0');
      setEncrypted({ c1, c2, identical: c1 === c2, m1: padded1, m2: padded2, ps1: ps1Hex, ps2: ps2Hex });
    }
  }, [mode, msgAsInt, keys]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Textbook RSA Determinism Attack (PA#12) ═══',
      '',
      `→ pk: (N=${keys.N}, e=${keys.e})`,
      `→ Message: "${message}" → m = ${msgAsInt}`,
      `→ Mode: ${mode === 'textbook' ? 'Textbook RSA (deterministic)' : 'PKCS#1 v1.5 (randomized)'}`,
    ];
    if (encrypted) {
      l.push('', `⚡ Encrypt #1: C₁ = m^e mod N = ${encrypted.c1}`);
      l.push(`⚡ Encrypt #2: C₂ = m^e mod N = ${encrypted.c2}`);
      l.push('');
      if (encrypted.identical) {
        l.push('⚠️ C₁ = C₂ — IDENTICAL ciphertexts!',
          '  → Plaintext leaked: attacker can tell if two ciphertexts encrypt the same message.',
          '  → E.g., a vote for "yes" always produces the same ciphertext.');
      } else {
        l.push('✓ C₁ ≠ C₂ — different ciphertexts for the same message.',
          `  → PS₁ = 0x${encrypted.ps1} (random padding bytes)`,
          `  → PS₂ = 0x${encrypted.ps2} (different random padding)`,
          '  → PKCS#1 v1.5 randomness prevents determinism.');
      }
    }
    return l;
  }, [keys, message, msgAsInt, mode, encrypted]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff6b35', boxShadow: '0 0 10px #ff6b35' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Textbook RSA Determinism Attack</h2>
        <span style={{ fontSize: '0.6rem', color: '#ff6b35', fontFamily: 'var(--font-mono)', background: 'rgba(255,107,53,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#12</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Textbook RSA is <strong>deterministic</strong> — same plaintext always gives the same ciphertext. PKCS#1 v1.5 padding adds randomness to fix this.
      </p>

      {/* Mode toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <motion.button className={mode === 'textbook' ? 'tab-button active' : 'tab-button'}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => { setMode('textbook'); setEncrypted(null); }}
          style={{ borderColor: mode === 'textbook' ? 'rgba(255,71,87,0.4)' : undefined, color: mode === 'textbook' ? '#ff4757' : undefined }}>
          ⚠️ Textbook RSA
        </motion.button>
        <motion.button className={mode === 'pkcs' ? 'tab-button active' : 'tab-button'}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => { setMode('pkcs'); setEncrypted(null); }}
          style={{ borderColor: mode === 'pkcs' ? 'rgba(0,255,136,0.4)' : undefined, color: mode === 'pkcs' ? '#00ff88' : undefined }}>
          🛡️ PKCS#1 v1.5
        </motion.button>
      </div>

      {/* Message input */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Short message (e.g. a vote)</label>
          <input className="input-neon" value={message} onChange={e => { setMessage(e.target.value); setEncrypted(null); }}
            placeholder='Type "yes" or "no"...' maxLength={4} />
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#5a6480', marginBottom: 10 }}>
          m = {msgAsInt}
        </div>
        <motion.button className={mode === 'textbook' ? 'btn-neon-pink' : 'btn-neon'} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={encryptTwice} style={{ padding: '10px 24px' }}>
          🔐 Encrypt Twice
        </motion.button>
      </div>

      {/* Results */}
      <AnimatePresence>
        {encrypted && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {/* Two ciphertext panels */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div className="glass" style={{ padding: 14, borderRadius: 10, borderColor: encrypted.identical ? 'rgba(255,71,87,0.2)' : 'rgba(0,255,136,0.15)' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ffd700', marginBottom: 8 }}>Encryption #1</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                  {mode === 'pkcs' && encrypted.ps1 && (
                    <div style={{ marginBottom: 4 }}><span style={{ color: '#5a6480' }}>PS: </span><span style={{ color: '#06ffd0' }}>0x{encrypted.ps1}</span></div>
                  )}
                  <div><span style={{ color: '#5a6480' }}>Padded m: </span><span style={{ color: '#f0f4ff' }}>{encrypted.m1}</span></div>
                  <div style={{ marginTop: 4 }}><span style={{ color: '#5a6480' }}>C₁ = </span>
                    <span style={{ color: '#ffd700', fontWeight: 700, fontSize: '1rem' }}>{encrypted.c1}</span></div>
                </div>
              </div>
              <div className="glass" style={{ padding: 14, borderRadius: 10, borderColor: encrypted.identical ? 'rgba(255,71,87,0.2)' : 'rgba(0,255,136,0.15)' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#a855f7', marginBottom: 8 }}>Encryption #2</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                  {mode === 'pkcs' && encrypted.ps2 && (
                    <div style={{ marginBottom: 4 }}><span style={{ color: '#5a6480' }}>PS: </span><span style={{ color: '#ff2d95' }}>0x{encrypted.ps2}</span></div>
                  )}
                  <div><span style={{ color: '#5a6480' }}>Padded m: </span><span style={{ color: '#f0f4ff' }}>{encrypted.m2}</span></div>
                  <div style={{ marginTop: 4 }}><span style={{ color: '#5a6480' }}>C₂ = </span>
                    <span style={{ color: '#a855f7', fontWeight: 700, fontSize: '1rem' }}>{encrypted.c2}</span></div>
                </div>
              </div>
            </div>

            {/* Result banner */}
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }}
              style={{ padding: '14px 20px', borderRadius: 10, textAlign: 'center', marginBottom: 16,
                background: encrypted.identical ? 'rgba(255,71,87,0.08)' : 'rgba(0,255,136,0.08)',
                border: `1px solid ${encrypted.identical ? '#ff4757' : '#00ff88'}33`,
                boxShadow: encrypted.identical ? '0 0 20px rgba(255,71,87,0.1)' : '0 0 20px rgba(0,255,136,0.1)' }}>
              {encrypted.identical ? (
                <div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#ff4757', marginBottom: 4 }}>
                    ⚠️ Identical ciphertexts: plaintext leaked!
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#8892b0' }}>
                    C₁ = C₂ = {encrypted.c1}. An adversary can tell that both ciphertexts encrypt "{message}."
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#00ff88', marginBottom: 4 }}>
                    ✅ Different ciphertexts — plaintext is hidden!
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#8892b0' }}>
                    C₁ ≠ C₂ even though both encrypt "{message}." Random padding makes each encryption unique.
                  </div>
                </div>
              )}
            </motion.div>

            {/* Padding bytes panel (PKCS mode) */}
            {mode === 'pkcs' && encrypted.ps1 && (
              <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(168,85,247,0.15)' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#a855f7', marginBottom: 8 }}>🎲 Random Padding Bytes (PS)</div>
                <div style={{ display: 'flex', gap: 20, fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                  <div>
                    <span style={{ color: '#5a6480' }}>Enc #1 PS: </span>
                    <span style={{ color: '#06ffd0', fontWeight: 700 }}>0x{encrypted.ps1}</span>
                  </div>
                  <div>
                    <span style={{ color: '#5a6480' }}>Enc #2 PS: </span>
                    <span style={{ color: '#ff2d95', fontWeight: 700 }}>0x{encrypted.ps2}</span>
                  </div>
                  <div style={{ color: '#ffd700' }}>
                    {encrypted.ps1 !== encrypted.ps2 ? '✓ Different padding' : '⚠️ Same padding (very rare)'}
                  </div>
                </div>
                <p style={{ fontSize: '0.68rem', color: '#5a6480', marginTop: 8 }}>
                  PKCS#1 v1.5 prepends: 0x00 ∥ 0x02 ∥ PS (≥8 random bytes) ∥ 0x00 ∥ message
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="rsa_determinism.js" />
    </motion.div>
  );
}
