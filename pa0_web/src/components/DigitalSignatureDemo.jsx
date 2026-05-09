import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toyRSAKeygen, mockRSASign_PA15, mockRSAVerify_PA15, hashStr } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function DigitalSignatureDemo() {
  const [keys] = useState(() => {
    // Generate RSA keypair with e=65537-like for sigs
    // Use small primes for demo
    const p = 509, q = 503;
    const N = p * q; // 256027
    const phi = (p - 1) * (q - 1); // 255016
    const e = 7; // small e coprime to phi
    // d = e^-1 mod phi
    let [old_r, r] = [e, phi];
    let [old_s, s] = [1, 0];
    while (r !== 0) {
      const qq = Math.floor(old_r / r);
      [old_r, r] = [r, old_r - qq * r];
      [old_s, s] = [s, old_s - qq * s];
    }
    const d = ((old_s % phi) + phi) % phi;
    return { p, q, N, e, d };
  });
  const [message, setMessage] = useState('Sign this document');
  const [signature, setSignature] = useState(null);
  const [verifyResult, setVerifyResult] = useState(null);
  const [tampered, setTampered] = useState(false);
  const [rawMode, setRawMode] = useState(false);

  // Hash the message
  const msgHash = useMemo(() => Math.abs(hashStr(message)) % keys.N, [message, keys.N]);

  const sign = useCallback(() => {
    const h = rawMode ? (Math.abs(hashStr(message)) % keys.N) : msgHash;
    const input = rawMode ? (message.length < 6 ? parseInt(message) || msgHash : msgHash) : msgHash;
    const sigma = mockRSASign_PA15(keys.d, keys.N, input);
    setSignature(sigma);
    setVerifyResult(null);
    setTampered(false);
  }, [message, msgHash, keys, rawMode]);

  const verify = useCallback(() => {
    if (signature === null) return;
    const tamperedMsg = tampered ? message + '!' : message;
    const h = rawMode
      ? (tamperedMsg.length < 6 ? parseInt(tamperedMsg) || Math.abs(hashStr(tamperedMsg)) % keys.N : Math.abs(hashStr(tamperedMsg)) % keys.N)
      : Math.abs(hashStr(tamperedMsg)) % keys.N;
    const valid = mockRSAVerify_PA15(keys.e, keys.N, h, signature);
    setVerifyResult({ valid, hash: h, tamperedMsg });
  }, [signature, message, tampered, keys, rawMode]);

  const tamperMessage = useCallback(() => {
    setTampered(true);
    setVerifyResult(null);
  }, []);

  // Raw RSA multiplicative forgery demo
  const [m1] = useState(7);
  const [m2] = useState(11);
  const rawForgery = useMemo(() => {
    if (!rawMode) return null;
    const sig1 = mockRSASign_PA15(keys.d, keys.N, m1);
    const sig2 = mockRSASign_PA15(keys.d, keys.N, m2);
    const m1m2 = (m1 * m2) % keys.N;
    const forgedSig = (sig1 * sig2) % keys.N;
    const valid = mockRSAVerify_PA15(keys.e, keys.N, m1m2, forgedSig);
    return { sig1, sig2, m1m2, forgedSig, valid };
  }, [rawMode, keys, m1, m2]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Digital Signatures (PA#15) ═══',
      '# RSA Sign: σ = H(m)^d mod N | Verify: σ^e mod N ?= H(m)',
      '',
      `→ pk: (N=${keys.N}, e=${keys.e})`,
      `→ sk: (N=${keys.N}, d=${keys.d})`,
      '',
      `→ Message: "${message}"`,
      `→ H(m) = ${msgHash}`,
    ];
    if (signature !== null) {
      l.push(`→ σ = H(m)^d mod N = ${signature}`);
    }
    if (verifyResult) {
      l.push('', `⚡ Verify: σ^e mod N ?= H("${verifyResult.tamperedMsg}")`);
      l.push(`  σ^e mod N = ${Number(BigInt(signature) ** BigInt(keys.e) % BigInt(keys.N))}`);
      l.push(`  H(m') = ${verifyResult.hash}`);
      l.push(`  Result: ${verifyResult.valid ? 'VALID ✓' : 'INVALID ✗'}`);
    }
    if (rawMode && rawForgery) {
      l.push('', '# Raw RSA Multiplicative Forgery:',
        `  σ(${m1}) = ${rawForgery.sig1}, σ(${m2}) = ${rawForgery.sig2}`,
        `  Forged σ(${m1}·${m2}) = σ(${m1}) · σ(${m2}) mod N = ${rawForgery.forgedSig}`,
        `  Verify(${rawForgery.m1m2}, ${rawForgery.forgedSig}): ${rawForgery.valid ? 'VALID ⚠️' : 'INVALID'}`,
        '  ⚠️ Forgery succeeded WITHOUT the private key!',
        '  → This is why we must hash before signing.');
    }
    return l;
  }, [message, msgHash, keys, signature, verifyResult, rawMode, rawForgery, m1, m2]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Digital Signatures — Sign & Verify</h2>
        <span style={{ fontSize: '0.6rem', color: '#a855f7', fontFamily: 'var(--font-mono)', background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#15</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Sign messages with RSA. <strong>Tamper</strong> to see verification fail. Toggle <strong>"Raw RSA"</strong> to see multiplicative forgery.
      </p>

      {/* Toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <motion.button className={!rawMode ? 'tab-button active' : 'tab-button'} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => { setRawMode(false); setSignature(null); setVerifyResult(null); }}>
          🛡️ Hash-then-Sign (secure)
        </motion.button>
        <motion.button className={rawMode ? 'tab-button active' : 'tab-button'} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => { setRawMode(true); setSignature(null); setVerifyResult(null); }}>
          ⚠️ Raw RSA Sign (no hash)
        </motion.button>
      </div>

      {/* Message & actions */}
      <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16 }}>
        <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Message to sign</label>
        <input className="input-neon" value={message} onChange={e => { setMessage(e.target.value); setSignature(null); setVerifyResult(null); setTampered(false); }}
          placeholder="Type any message..." style={{ marginBottom: 12 }} />

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={sign}>
            ✍️ Sign
          </motion.button>
          <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={verify} disabled={signature === null} style={{ opacity: signature === null ? 0.4 : 1 }}>
            🔍 Verify
          </motion.button>
          <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={tamperMessage} disabled={signature === null} style={{ opacity: signature === null ? 0.4 : 1 }}>
            💥 Tamper
          </motion.button>
        </div>
      </div>

      {/* Signature display */}
      <AnimatePresence>
        {signature !== null && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                <div style={{ marginBottom: 8 }}>
                  <span style={{ color: '#5a6480' }}>H(m) = </span><span style={{ color: '#06ffd0' }}>{msgHash}</span>
                </div>
                <div style={{ marginBottom: 8 }}>
                  <span style={{ color: '#5a6480' }}>σ = H(m)<sup>d</sup> mod N = </span>
                  <span style={{ color: '#ffd700', fontSize: '1.1rem', fontWeight: 700 }}>{signature}</span>
                </div>
                {tampered && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    style={{ padding: '6px 12px', background: 'rgba(255,45,149,0.1)', borderRadius: 6, marginBottom: 8, display: 'inline-block' }}>
                    <span style={{ color: '#ff2d95', fontSize: '0.72rem', fontWeight: 700 }}>💥 Message tampered: "{message}" → "{message}!"</span>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Verify result */}
      <AnimatePresence>
        {verifyResult && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, textAlign: 'center',
              borderColor: verifyResult.valid ? 'rgba(0,255,136,0.3)' : 'rgba(255,71,87,0.3)',
              boxShadow: verifyResult.valid ? '0 0 20px rgba(0,255,136,0.1)' : '0 0 20px rgba(255,71,87,0.1)' }}>
            <div style={{ fontSize: '2rem', marginBottom: 4 }}>{verifyResult.valid ? '✅' : '❌'}</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: verifyResult.valid ? '#00ff88' : '#ff4757' }}>
              {verifyResult.valid ? 'SIGNATURE VALID' : 'SIGNATURE INVALID'}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#8892b0', fontFamily: 'var(--font-mono)', marginTop: 6 }}>
              σ<sup>e</sup> mod N = {Number(BigInt(signature) ** BigInt(keys.e) % BigInt(keys.N))} {verifyResult.valid ? '==' : '≠'} H(m) = {verifyResult.hash}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Raw RSA forgery demo */}
      <AnimatePresence>
        {rawMode && rawForgery && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: 'rgba(255,215,0,0.2)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ffd700', marginBottom: 12 }}>⚠️ Multiplicative Forgery (Raw RSA without hashing)</div>
            <p style={{ fontSize: '0.72rem', color: '#8892b0', marginBottom: 12 }}>
              Given σ(m₁) and σ(m₂), compute σ(m₁·m₂) = σ(m₁)·σ(m₂) mod N — <strong>no private key needed!</strong>
            </p>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
              <div style={{ display: 'flex', gap: 20, marginBottom: 8, flexWrap: 'wrap' }}>
                <div><span style={{ color: '#5a6480' }}>m₁ = </span><span style={{ color: '#06ffd0' }}>{m1}</span><span style={{ color: '#5a6480' }}>, σ(m₁) = </span><span style={{ color: '#ffd700' }}>{rawForgery.sig1}</span></div>
                <div><span style={{ color: '#5a6480' }}>m₂ = </span><span style={{ color: '#06ffd0' }}>{m2}</span><span style={{ color: '#5a6480' }}>, σ(m₂) = </span><span style={{ color: '#ffd700' }}>{rawForgery.sig2}</span></div>
              </div>
              <div style={{ marginBottom: 8 }}>
                <span style={{ color: '#5a6480' }}>m₁·m₂ = </span><span style={{ color: '#a855f7' }}>{rawForgery.m1m2}</span>
              </div>
              <div style={{ marginBottom: 12 }}>
                <span style={{ color: '#5a6480' }}>Forged σ = σ(m₁)·σ(m₂) mod N = </span><span style={{ color: '#ff2d95', fontWeight: 700 }}>{rawForgery.forgedSig}</span>
              </div>
              <motion.div
                animate={{ boxShadow: ['0 0 5px rgba(255,71,87,0.2)', '0 0 15px rgba(255,71,87,0.4)', '0 0 5px rgba(255,71,87,0.2)'] }}
                transition={{ duration: 2, repeat: Infinity }}
                style={{ padding: '8px 16px', background: 'rgba(255,71,87,0.1)', borderRadius: 6, textAlign: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: rawForgery.valid ? '#ff4757' : '#00ff88' }}>
                  {rawForgery.valid ? '⚠️ FORGERY ACCEPTED — multiplicative homomorphism breaks raw RSA!' : '✓ Forgery failed'}
                </span>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="digital_signature.js" />
    </motion.div>
  );
}
