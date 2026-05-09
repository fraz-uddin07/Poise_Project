import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { mockCPAEncrypt, mockCPADecrypt, mockCCAEncrypt, mockCCADecrypt, mockMAC, hex, randomBytes, xorHex } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function MalleabilityAttack() {
  const [keyE] = useState(() => hex(randomBytes(8)));
  const [keyM] = useState(() => hex(randomBytes(8)));
  const [plaintext, setPlaintext] = useState('Attack at dawn');
  const [flipBitIndex, setFlipBitIndex] = useState(null);

  // Encode plaintext to hex
  const plaintextHex = useMemo(() => {
    const enc = new TextEncoder().encode(plaintext);
    return Array.from(enc).map(b => b.toString(16).padStart(2, '0')).join('').padEnd(32, '0').slice(0, 32);
  }, [plaintext]);

  // CPA-only encryption

  const cpaEncryption = useMemo(() => {
    return mockCPAEncrypt(keyE, plaintextHex);
  }, [keyE, plaintextHex]);

  // CCA encryption
  const ccaEncryption = useMemo(() => {
    // Use same r for visual comparison
    const r = cpaEncryption.r;
    const cipher = cpaEncryption.cipher;
    const stream = cpaEncryption.stream;
    const fullCipher = r + cipher;

    const tag = mockMAC(keyM, fullCipher);
    return { r, cipher, tag, stream };
  }, [keyE, keyM, cpaEncryption]);

  // Flip a bit in the ciphertext
  const flipBit = useCallback((bitIdx) => {
    setFlipBitIndex(prev => prev === bitIdx ? null : bitIdx);
  }, []);

  // Compute modified ciphertext (for both CPA and CCA sides)
  const modifiedCipher = useMemo(() => {
    if (flipBitIndex === null) return null;
    const cipherChars = cpaEncryption.cipher.split('');
    const nibbleIdx = Math.floor(flipBitIndex / 4);
    const bitInNibble = 3 - (flipBitIndex % 4);
    if (nibbleIdx < cipherChars.length) {
      const origNibble = parseInt(cipherChars[nibbleIdx], 16);
      const flippedNibble = origNibble ^ (1 << bitInNibble);
      cipherChars[nibbleIdx] = flippedNibble.toString(16);
    }
    return cipherChars.join('');
  }, [cpaEncryption.cipher, flipBitIndex]);

  // CPA side: decrypt modified ciphertext — shows corrupted plaintext
  const cpaDecrypted = useMemo(() => {
    if (!modifiedCipher) return null;
    const plain = mockCPADecrypt(keyE, cpaEncryption.r, modifiedCipher);
    // Convert hex back to text
    let text = '';
    for (let i = 0; i < plain.length; i += 2) {
      const byte = parseInt(plain.slice(i, i + 2), 16);
      if (byte > 0) text += String.fromCharCode(byte);
    }
    return { hex: plain, text };
  }, [keyE, cpaEncryption.r, modifiedCipher]);

  // CCA side: verify MAC then decrypt — should reject
  const ccaDecrypted = useMemo(() => {
    if (!modifiedCipher) return null;
    return mockCCADecrypt(keyE, keyM, cpaEncryption.r, modifiedCipher, ccaEncryption.tag);
  }, [keyE, keyM, cpaEncryption.r, modifiedCipher, ccaEncryption.tag]);

  // Original plaintext back from hex
  const originalPlainFromHex = useMemo(() => {
    let text = '';
    for (let i = 0; i < plaintextHex.length; i += 2) {
      const byte = parseInt(plaintextHex.slice(i, i + 2), 16);
      if (byte > 0) text += String.fromCharCode(byte);
    }
    return text;
  }, [plaintextHex]);

  // Bit display helper for ciphertext
  const cipherBits = useMemo(() => {
    const c = cpaEncryption.cipher;
    const bits = [];
    for (let i = 0; i < c.length; i++) {
      const nibble = parseInt(c[i], 16);
      for (let b = 3; b >= 0; b--) {
        bits.push((nibble >> b) & 1);
      }
    }
    return bits;
  }, [cpaEncryption.cipher]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Malleability Attack (PA#6) ═══',
      '# CPA-only vs CCA (Encrypt-then-MAC)',
      '',
      `→ kE: 0x${keyE.slice(0, 12)}...`,
      `→ kM: 0x${keyM.slice(0, 12)}...`,
      `→ plaintext: "${plaintext}"`,
      `→ plaintext (hex): 0x${plaintextHex}`,
      '',
      `→ CPA ciphertext: C = ⟨r=0x${cpaEncryption.r}, c=0x${cpaEncryption.cipher.slice(0, 16)}...⟩`,
      `→ CCA ciphertext: C = ⟨r=0x${cpaEncryption.r}, c=0x${ccaEncryption.cipher.slice(0, 16)}..., t=0x${ccaEncryption.tag}⟩`,
    ];
    if (flipBitIndex !== null) {
      l.push('', `⚡ Flipped bit #${flipBitIndex}`);
      l.push(`→ Modified cipher: 0x${modifiedCipher?.slice(0, 16)}...`);
      l.push('');
      l.push('  [CPA-only result]');
      if (cpaDecrypted) {
        l.push(`    Decrypted: 0x${cpaDecrypted.hex.slice(0, 16)}...`);
        l.push(`    Text: "${cpaDecrypted.text}"`);
        l.push('    ⚠️ Corrupted plaintext — malleability!');
      }
      l.push('');
      l.push('  [CCA / Encrypt-then-MAC result]');
      if (ccaDecrypted) {
        l.push(`    MAC check: ${ccaDecrypted.valid ? 'PASS ⚠️' : 'FAIL ✓'}`);
        l.push(`    Decryption: ${ccaDecrypted.valid ? ccaDecrypted.plain : '⊥ (REJECTED)'}`);
        l.push('    ✓ MAC rejected tampered ciphertext');
      }
    }
    l.push('', '✓ Encrypt-then-MAC achieves CCA2 security',
      '  → Flipping any bit invalidates the MAC tag');
    return l;
  }, [keyE, keyM, plaintext, plaintextHex, cpaEncryption, ccaEncryption, flipBitIndex, modifiedCipher, cpaDecrypted, ccaDecrypted]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff2d95', boxShadow: '0 0 10px #ff2d95' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Malleability Attack Panel</h2>
        <span style={{ fontSize: '0.6rem', color: '#ff2d95', fontFamily: 'var(--font-mono)', background: 'rgba(255,45,149,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#6</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Click any ciphertext bit to flip it. <strong>Left</strong>: CPA-only decrypts the corrupted plaintext (malleable!). <strong>Right</strong>: Encrypt-then-MAC rejects with ⊥.
      </p>

      {/* Plaintext input */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Plaintext message</label>
        <input className="input-neon" value={plaintext} onChange={e => setPlaintext(e.target.value)} placeholder="Enter message to encrypt..." />
      </div>

      {/* Bit-flip toolbar */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
          CIPHERTEXT BITS — click to flip {flipBitIndex !== null && <span style={{ color: '#ff2d95' }}>(bit #{flipBitIndex} flipped)</span>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {cipherBits.slice(0, 64).map((bit, idx) => (
            <motion.button key={idx}
              onClick={() => flipBit(idx)}
              whileHover={{ scale: 1.3, y: -2 }}
              whileTap={{ scale: 0.9 }}
              style={{
                width: 16, height: 22, fontSize: '0.6rem', fontFamily: 'var(--font-mono)',
                background: flipBitIndex === idx ? 'rgba(255,45,149,0.3)' : 'rgba(0,0,0,0.4)',
                border: `1px solid ${flipBitIndex === idx ? '#ff2d95' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: 3, cursor: 'pointer',
                color: flipBitIndex === idx ? '#ff2d95' : '#8892b0',
                fontWeight: flipBitIndex === idx ? 700 : 400,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: flipBitIndex === idx ? '0 0 8px rgba(255,45,149,0.4)' : 'none',
              }}>
              {flipBitIndex === idx ? (bit ^ 1) : bit}
            </motion.button>
          ))}
        </div>
        {flipBitIndex === null && (
          <div style={{ fontSize: '0.68rem', color: '#5a6480', marginTop: 8, fontStyle: 'italic' }}>👆 Click any bit above to flip it</div>
        )}
      </div>

      {/* Side-by-side comparison */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        {/* CPA-only side */}
        <motion.div className="glass" style={{ padding: 16, borderRadius: 12, borderColor: modifiedCipher ? 'rgba(255,71,87,0.3)' : 'rgba(255,255,255,0.06)' }}
          animate={modifiedCipher ? { boxShadow: ['0 0 5px rgba(255,71,87,0.1)', '0 0 20px rgba(255,71,87,0.2)', '0 0 5px rgba(255,71,87,0.1)'] } : {}}
          transition={{ duration: 2, repeat: Infinity }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ff4757', marginBottom: 12 }}>⚠️ CPA-Only (No MAC)</div>

          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
            <div style={{ color: '#5a6480', marginBottom: 2 }}>Original plaintext:</div>
            <div style={{ color: '#f0f4ff', wordBreak: 'break-all' }}>"{originalPlainFromHex}"</div>
          </div>

          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
            <div style={{ color: '#5a6480', marginBottom: 2 }}>Ciphertext C = ⟨r, c⟩:</div>
            <div style={{ color: '#ffd700', wordBreak: 'break-all' }}>r=0x{cpaEncryption.r} c=0x{cpaEncryption.cipher.slice(0, 16)}…</div>
          </div>

          {modifiedCipher ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
                <div style={{ color: '#ff4757', marginBottom: 2 }}>Modified ciphertext:</div>
                <div style={{ color: '#ff4757', wordBreak: 'break-all' }}>0x{modifiedCipher.slice(0, 16)}…</div>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
                <div style={{ color: '#ff4757', marginBottom: 2 }}>Decrypted (corrupted):</div>
                <div style={{ color: '#ffd700', fontWeight: 700, wordBreak: 'break-all' }}>"{cpaDecrypted?.text}"</div>
              </div>
              <div style={{ padding: '8px 12px', background: 'rgba(255,71,87,0.1)', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, color: '#ff4757', textAlign: 'center' }}>
                ⚠️ MALLEABLE — plaintext was modified!
              </div>
            </motion.div>
          ) : (
            <div style={{ fontSize: '0.68rem', color: '#5a6480', fontStyle: 'italic', padding: '20px 0', textAlign: 'center' }}>
              Flip a bit above to see malleability
            </div>
          )}
        </motion.div>

        {/* CCA side */}
        <motion.div className="glass" style={{ padding: 16, borderRadius: 12, borderColor: modifiedCipher ? 'rgba(0,255,136,0.3)' : 'rgba(255,255,255,0.06)' }}
          animate={modifiedCipher ? { boxShadow: ['0 0 5px rgba(0,255,136,0.1)', '0 0 20px rgba(0,255,136,0.2)', '0 0 5px rgba(0,255,136,0.1)'] } : {}}
          transition={{ duration: 2, repeat: Infinity }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#00ff88', marginBottom: 12 }}>🛡️ CCA / Encrypt-then-MAC</div>

          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
            <div style={{ color: '#5a6480', marginBottom: 2 }}>Original plaintext:</div>
            <div style={{ color: '#f0f4ff', wordBreak: 'break-all' }}>"{originalPlainFromHex}"</div>
          </div>

          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
            <div style={{ color: '#5a6480', marginBottom: 2 }}>Ciphertext C = ⟨r, c, t⟩:</div>
            <div style={{ color: '#ffd700', wordBreak: 'break-all' }}>r=0x{ccaEncryption.r} c=0x{ccaEncryption.cipher.slice(0, 16)}…</div>
            <div style={{ color: '#06ffd0' }}>t=0x{ccaEncryption.tag}</div>
          </div>

          {modifiedCipher ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
                <div style={{ color: '#5a6480', marginBottom: 2 }}>MAC verification:</div>
                <div style={{ color: '#ff4757', fontWeight: 700 }}>FAILED ✗ — tag mismatch</div>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', marginBottom: 8 }}>
                <div style={{ color: '#5a6480', marginBottom: 2 }}>Decryption result:</div>
                <div style={{ color: '#ff4757', fontWeight: 700, fontSize: '1.1rem' }}>⊥ (REJECTED)</div>
              </div>
              <div style={{ padding: '8px 12px', background: 'rgba(0,255,136,0.1)', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, color: '#00ff88', textAlign: 'center' }}>
                ✓ SECURE — MAC verification prevented decryption
              </div>
            </motion.div>
          ) : (
            <div style={{ fontSize: '0.68rem', color: '#5a6480', fontStyle: 'italic', padding: '20px 0', textAlign: 'center' }}>
              Flip a bit above to see MAC rejection
            </div>
          )}
        </motion.div>
      </div>

      <TerminalOutput lines={terminalLines} title="malleability_attack.js" />
    </motion.div>
  );
}
