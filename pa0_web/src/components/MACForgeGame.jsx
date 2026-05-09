import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { mockMAC, mockHash, hex, randomBytes, toHex32, hashStr } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function MACForgeGame() {
  const [activePanel, setActivePanel] = useState('forge'); // 'forge' | 'lengthext'
  const [hiddenKey] = useState(() => hex(randomBytes(8)));

  // --- EUF-CMA Forge Panel ---
  const [signedMessages, setSignedMessages] = useState(() => {
    const msgs = [];
    const sampleTexts = [
      'Transfer $100 to Alice', 'Approve loan request', 'Reset password for admin',
      'Set permission level=3', 'Deploy to production', 'Enable debug mode',
      'Grant access to vault', 'Sign document #4421', 'Authorize payment $500',
      'Update DNS records',
    ];
    for (let i = 0; i < 10; i++) {
      const m = sampleTexts[i];
      const t = mockMAC(hiddenKey, m);
      msgs.push({ m, t });
    }
    return msgs;
  });
  const [forgeMessage, setForgeMessage] = useState('');
  const [forgeTag, setForgeTag] = useState('');
  const [forgeResult, setForgeResult] = useState(null);
  const [forgeAttempts, setForgeAttempts] = useState(0);
  const [forgeSuccesses, setForgeSuccesses] = useState(0);
  const [forgeHistory, setForgeHistory] = useState([]);

  const addMoreSigned = useCallback(() => {
    const newMsgs = [];
    for (let i = 0; i < 5; i++) {
      const m = `Message_${signedMessages.length + i}_${hex(randomBytes(2))}`;
      const t = mockMAC(hiddenKey, m);
      newMsgs.push({ m, t });
    }
    setSignedMessages(prev => [...prev, ...newMsgs].slice(0, 50));
  }, [hiddenKey, signedMessages.length]);

  const submitForgery = useCallback(() => {
    if (!forgeMessage.trim()) return;
    const alreadySigned = signedMessages.some(s => s.m === forgeMessage);
    if (alreadySigned) {
      setForgeResult({ success: false, reason: 'Message already in signed list — must be a NEW message!' });
      return;
    }
    const expectedTag = mockMAC(hiddenKey, forgeMessage);
    const isValid = expectedTag === forgeTag;
    setForgeAttempts(prev => prev + 1);
    if (isValid) setForgeSuccesses(prev => prev + 1);
    setForgeResult({ success: isValid, reason: isValid ? 'Forgery accepted! Tag matches.' : 'Forgery rejected. Tag does not match.' });
    setForgeHistory(prev => [{ m: forgeMessage, t: forgeTag, success: isValid }, ...prev].slice(0, 20));
  }, [forgeMessage, forgeTag, hiddenKey, signedMessages]);

  // --- Length Extension Panel ---
  const [leMessage, setLeMessage] = useState('secret_data');
  const [leSuffix, setLeSuffix] = useState('&admin=true');
  const leOriginalTag = useMemo(() => mockHash(hiddenKey + leMessage), [hiddenKey, leMessage]);
  const leExtendedMsg = useMemo(() => `${leMessage}\\x80\\x00...\\x00<len>${leSuffix}`, [leMessage, leSuffix]);
  const leExtendedTag = useMemo(() => {
    // Simulate length extension: continue hashing from the original tag state
    const extendedHash = toHex32(hashStr(leOriginalTag + leSuffix));
    return extendedHash;
  }, [leOriginalTag, leSuffix]);
  const leActualTag = useMemo(() => mockHash(hiddenKey + leMessage + '\\x80\\x00' + leSuffix), [hiddenKey, leMessage, leSuffix]);

  const StatBox = ({ label, value, color }) => (
    <motion.div className="glass" style={{ flex: 1, minWidth: 90, padding: 14, borderRadius: 10, textAlign: 'center' }}>
      <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</div>
      <motion.div key={value} initial={{ scale: 1.3 }} animate={{ scale: 1 }} style={{ fontSize: '1.6rem', fontWeight: 800, color }}>{value}</motion.div>
    </motion.div>
  );

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ MAC Forgery Game (PA#5) ═══',
      '# EUF-CMA: Existential Unforgeability under Chosen-Message Attack',
      '',
      `→ Hidden key k: [REDACTED] (${hiddenKey.length * 4}-bit)`,
      `→ Signed messages available: ${signedMessages.length}/50`,
      `→ MAC construction: PRF-MAC — Tag(k,m) = F_k(m)`,
      '',
      `⚡ Forgery attempts: ${forgeAttempts}`,
      `⚡ Successes: ${forgeSuccesses}`,
      `⚡ Success rate: ${forgeAttempts > 0 ? ((forgeSuccesses / forgeAttempts) * 100).toFixed(1) : '0.0'}%`,
      '',
      '✓ Security claim: Adv_EUF-CMA ≤ negl(n)',
      '  Expected successes in ≥20 attempts: 0',
    ];
    if (activePanel === 'lengthext') {
      l.push('', '# ═══ Length-Extension Attack ═══',
        `→ Naive MAC: t = H(k ∥ m)`,
        `→ Original: H(k ∥ "${leMessage}") = 0x${leOriginalTag}`,
        `→ Extended: H(k ∥ "${leMessage}" ∥ pad ∥ "${leSuffix}")`,
        `→ Forged tag (from t alone): 0x${leExtendedTag}`,
        '⚠️ Length-extension succeeds without knowing k!',
        '→ This is why HMAC uses double-hash structure.',
      );
    }
    return l;
  }, [hiddenKey, signedMessages.length, forgeAttempts, forgeSuccesses, activePanel, leMessage, leSuffix, leOriginalTag, leExtendedTag]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#06ffd0', boxShadow: '0 0 10px #06ffd0' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>MAC Forgery Game</h2>
        <span style={{ fontSize: '0.6rem', color: '#06ffd0', fontFamily: 'var(--font-mono)', background: 'rgba(6,255,208,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#5</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Play as the <strong>EUF-CMA adversary</strong>: observe signed messages, then try to forge a valid tag on a <em>new</em> message.
      </p>

      {/* Panel tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <motion.button
          className={activePanel === 'forge' ? 'tab-button active' : 'tab-button'}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setActivePanel('forge')}
        >🔏 EUF-CMA Forge</motion.button>
        <motion.button
          className={activePanel === 'lengthext' ? 'tab-button active' : 'tab-button'}
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setActivePanel('lengthext')}
        >📏 Length-Extension Demo</motion.button>
      </div>

      <AnimatePresence mode="wait">
        {activePanel === 'forge' && (
          <motion.div key="forge" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {/* Stats */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <StatBox label="ATTEMPTS" value={forgeAttempts} color="#00d4ff" />
              <StatBox label="SUCCESSES" value={forgeSuccesses} color={forgeSuccesses > 0 ? '#ff4757' : '#00ff88'} />
              <StatBox label="MESSAGES" value={signedMessages.length} color="#a855f7" />
              <StatBox label="SUCCESS RATE" value={forgeAttempts > 0 ? `${((forgeSuccesses / forgeAttempts) * 100).toFixed(0)}%` : '—'} color="#ffd700" />
            </div>

            {/* Signed messages table */}
            <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16, maxHeight: 220, overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>SIGNED MESSAGES (mᵢ, tᵢ)</div>
                <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={addMoreSigned} disabled={signedMessages.length >= 50}
                  style={{ padding: '4px 12px', fontSize: '0.65rem', opacity: signedMessages.length >= 50 ? 0.4 : 1 }}>
                  + Add 5 more
                </motion.button>
              </div>
              {signedMessages.map((s, i) => (
                <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
                  style={{ display: 'flex', gap: 12, padding: '5px 0', fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#8892b0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ color: '#5a6480', minWidth: 24 }}>{(i + 1).toString().padStart(2, '0')}</span>
                  <span style={{ color: '#f0f4ff', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.m}</span>
                  <span style={{ color: '#06ffd0', minWidth: 80 }}>0x{s.t.slice(0, 8)}…</span>
                </motion.div>
              ))}
            </div>

            {/* Forgery input */}
            <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: forgeResult ? (forgeResult.success ? 'rgba(255,71,87,0.4)' : 'rgba(0,255,136,0.3)') : 'rgba(255,255,255,0.06)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#ff2d95', marginBottom: 12 }}>🔏 Submit Your Forgery</div>
              <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                <div style={{ flex: 2 }}>
                  <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>m* (new message)</label>
                  <input className="input-neon" value={forgeMessage} onChange={e => setForgeMessage(e.target.value)}
                    placeholder="Type a new message not in the list..." />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>t* (forged tag, hex)</label>
                  <input className="input-neon" value={forgeTag} onChange={e => setForgeTag(e.target.value)}
                    placeholder="e.g. a3f21b4c" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={submitForgery} style={{ padding: '10px 28px' }}>
                  🔏 Submit Forgery
                </motion.button>
                {forgeResult && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                    style={{ fontSize: '0.82rem', fontWeight: 700, color: forgeResult.success ? '#ff4757' : '#00ff88' }}>
                    {forgeResult.success ? '⚠️ Forgery accepted!' : '✓ Forgery rejected.'}
                    <span style={{ fontSize: '0.68rem', color: '#8892b0', marginLeft: 8, fontWeight: 400 }}>{forgeResult.reason}</span>
                  </motion.div>
                )}
              </div>
            </div>

            {/* History */}
            {forgeHistory.length > 0 && (
              <div className="glass" style={{ padding: 12, borderRadius: 10, marginBottom: 16, maxHeight: 150, overflowY: 'auto' }}>
                <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>FORGERY HISTORY</div>
                {forgeHistory.map((h, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, padding: '3px 0', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#8892b0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <span style={{ color: h.success ? '#ff4757' : '#00ff88' }}>{h.success ? '⚠️' : '✓'}</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.m}</span>
                    <span style={{ color: '#5a6480', fontSize: '0.6rem' }}>t*=0x{h.t.slice(0, 8)}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activePanel === 'lengthext' && (
          <motion.div key="lengthext" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="glass" style={{ padding: 20, borderRadius: 12, marginBottom: 16 }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#ffd700', marginBottom: 14 }}>📏 Length-Extension Attack on H(k∥m)</div>
              <p style={{ fontSize: '0.75rem', color: '#8892b0', marginBottom: 16 }}>
                A naive MAC <code style={{ color: '#06ffd0' }}>t = H(k∥m)</code> is broken: given <code style={{ color: '#06ffd0' }}>(m, t)</code>, an adversary can compute a valid tag for <code style={{ color: '#06ffd0' }}>m∥pad∥m'</code> <strong>without knowing k</strong>.
              </p>

              <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Original message m</label>
                  <input className="input-neon" value={leMessage} onChange={e => setLeMessage(e.target.value)} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Suffix m' (to extend)</label>
                  <input className="input-neon" value={leSuffix} onChange={e => setLeSuffix(e.target.value)} />
                </div>
              </div>

              {/* Side-by-side comparison */}
              <div style={{ display: 'flex', gap: 16 }}>
                {/* Broken naive MAC */}
                <div style={{ flex: 1, background: 'rgba(0,0,0,0.3)', padding: 16, borderRadius: 10, border: '1px solid rgba(255,71,87,0.2)' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ff4757', marginBottom: 10 }}>⚠️ Naive H(k∥m) — BROKEN</div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    <span style={{ color: '#5a6480' }}>Original tag: </span>
                    <span style={{ color: '#ffd700' }}>0x{leOriginalTag}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    <span style={{ color: '#5a6480' }}>Extended msg: </span>
                    <span style={{ color: '#f0f4ff', fontSize: '0.6rem' }}>{leExtendedMsg}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 10 }}>
                    <span style={{ color: '#5a6480' }}>Forged tag: </span>
                    <span style={{ color: '#ff4757', fontWeight: 700 }}>0x{leExtendedTag}</span>
                  </div>
                  <motion.div
                    animate={{ boxShadow: ['0 0 5px rgba(255,71,87,0.2)', '0 0 15px rgba(255,71,87,0.4)', '0 0 5px rgba(255,71,87,0.2)'] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    style={{ padding: '8px 12px', background: 'rgba(255,71,87,0.1)', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, color: '#ff4757', textAlign: 'center' }}>
                    ⚠️ FORGERY SUCCEEDED — computed from t alone, no k needed!
                  </motion.div>
                </div>

                {/* HMAC — secure */}
                <div style={{ flex: 1, background: 'rgba(0,0,0,0.3)', padding: 16, borderRadius: 10, border: '1px solid rgba(0,255,136,0.2)' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#00ff88', marginBottom: 10 }}>🛡️ HMAC(k, m) — SECURE</div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    <span style={{ color: '#5a6480' }}>HMAC tag: </span>
                    <span style={{ color: '#ffd700' }}>0x{toHex32(hashStr('hmac_' + hiddenKey + leMessage))}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    <span style={{ color: '#5a6480' }}>Extended msg: </span>
                    <span style={{ color: '#f0f4ff', fontSize: '0.6rem' }}>{leExtendedMsg}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', marginBottom: 10 }}>
                    <span style={{ color: '#5a6480' }}>Attack result: </span>
                    <span style={{ color: '#00ff88', fontWeight: 700 }}>CANNOT compute without k</span>
                  </div>
                  <motion.div
                    animate={{ boxShadow: ['0 0 5px rgba(0,255,136,0.2)', '0 0 15px rgba(0,255,136,0.4)', '0 0 5px rgba(0,255,136,0.2)'] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    style={{ padding: '8px 12px', background: 'rgba(0,255,136,0.1)', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, color: '#00ff88', textAlign: 'center' }}>
                    ✓ FORGERY FAILED — outer hash with fresh key blocks extension
                  </motion.div>
                </div>
              </div>
            </div>

            <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#a855f7', marginBottom: 8 }}>Why does this work?</div>
              <p style={{ fontSize: '0.72rem', color: '#8892b0', lineHeight: 1.6 }}>
                Merkle-Damgård hashes process data sequentially. After computing <code style={{ color: '#06ffd0' }}>H(k∥m)</code>, the internal state equals the tag.
                An attacker can resume hashing from this state, appending <code style={{ color: '#06ffd0' }}>pad∥m'</code> to produce <code style={{ color: '#06ffd0' }}>H(k∥m∥pad∥m')</code> — a valid tag for the extended message, <strong>without knowing k</strong>.
                HMAC defeats this with a double-hash structure: the inner hash output becomes a fixed-length input to a fresh outer hash invocation keyed with <code style={{ color: '#06ffd0' }}>k ⊕ opad</code>.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="mac_forge_game.js" />
    </motion.div>
  );
}
