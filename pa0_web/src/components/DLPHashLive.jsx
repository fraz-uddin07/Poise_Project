import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { mockDLPHash, mockDLPBirthdayAttack, DLP_P, DLP_G, DLP_H_VAL, hex, randomBytes } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function DLPHashLive() {
  const [message, setMessage] = useState('Hello World!');
  const [bitSize, setBitSize] = useState(12);
  const [isRunning, setIsRunning] = useState(false);
  const [attackResult, setAttackResult] = useState(null);
  const [hashCount, setHashCount] = useState(0);
  const [expectedCollisions, setExpectedCollisions] = useState(0);
  const attackRef = useRef(null);
  const intervalRef = useRef(null);

  // Compute DLP hash live
  const hashResult = useMemo(() => mockDLPHash(message), [message]);

  // Avalanche comparison
  const altMessage = useMemo(() => {
    if (!message) return '';
    return message.slice(0, -1) + String.fromCharCode((message.charCodeAt(message.length - 1) + 1) % 128);
  }, [message]);
  const altHash = useMemo(() => message ? mockDLPHash(altMessage) : null, [altMessage, message]);

  // Birthday attack
  const startAttack = useCallback(() => {
    if (isRunning) return;
    const attack = mockDLPBirthdayAttack(bitSize);
    attackRef.current = attack;
    setIsRunning(true);
    setAttackResult(null);
    setHashCount(0);
    setExpectedCollisions(Math.floor(attack.expectedCollisions));

    const batchSize = Math.max(1, Math.min(20, Math.floor(Math.sqrt(1 << bitSize))));

    intervalRef.current = setInterval(() => {
      for (let i = 0; i < batchSize; i++) {
        const result = attackRef.current.step();
        if (result.found) {
          setAttackResult(result);
          setHashCount(result.count);
          setIsRunning(false);
          clearInterval(intervalRef.current);
          return;
        }
        setHashCount(result.count);
      }
    }, 30);
  }, [isRunning, bitSize]);

  const stopAttack = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  // Reset when bitSize changes
  useEffect(() => {
    stopAttack();
    setAttackResult(null);
    setHashCount(0);
  }, [bitSize]);

  const progress = useMemo(() => {
    if (expectedCollisions === 0) return 0;
    return Math.min(100, (hashCount / expectedCollisions) * 100);
  }, [hashCount, expectedCollisions]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ DLP-Based Hash Function (PA#8) ═══',
      '# h(x,y) = g^x · ĥ^y mod p (Collision-Resistant under DLP)',
      '',
      `→ Group: ℤ*_p, p = ${DLP_P} (Fermat prime 2¹⁶+1)`,
      `→ Generator g = ${DLP_G}`,
      `→ ĥ = g^α mod p = ${DLP_H_VAL} (α is discarded)`,
      '',
      `→ Message: "${message}"`,
      `→ Blocks: ${hashResult.blocks.length}`,
      '',
    ];
    hashResult.chain.forEach((c, i) => {
      if (i === 0) l.push(`→ IV: z₀ = ${c.value}`);
      else l.push(`→ h(z${i - 1}, m${i - 1}) = g^${hashResult.chain[i - 1].value} · ĥ^${c.block} = z${i} = ${c.value}`);
    });
    l.push('', `⚡ DLP_Hash("${message}") = 0x${hashResult.fullDigestHex}`);
    l.push(`  Group element: ${hashResult.digest} ∈ ℤ*_${DLP_P}`);
    if (altHash) {
      l.push('', `→ DLP_Hash("${altMessage}") = 0x${altHash.fullDigestHex}`);
      l.push(`  Distinct digests demonstrate CR.`);
    }
    if (attackResult) {
      l.push('', '# ═══ BIRTHDAY ATTACK RESULT ═══',
        `→ Output bit-length: n = ${bitSize}`,
        `→ Expected collisions at: 2^(n/2) = ${Math.floor(Math.sqrt(1 << bitSize))}`,
        `→ Hashes computed: ${attackResult.count}`,
        `→ Ratio: ${(attackResult.count / Math.sqrt(1 << bitSize)).toFixed(2)}`,
        `→ Collision: H(${attackResult.collision.input1}) = H(${attackResult.collision.input2}) = 0x${attackResult.collision.hash}`,
      );
    }
    l.push('', '✓ Collision resistance reduces to DLP hardness');
    l.push('  Finding (x,y)≠(x\',y\') with h(x,y)=h(x\',y\') ⟹ logg(ĥ) = (x−x\')/(y\'−y)');
    return l;
  }, [message, hashResult, altHash, altMessage, attackResult, bitSize]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffd700', boxShadow: '0 0 10px #ffd700' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>DLP Hash — Live</h2>
        <span style={{ fontSize: '0.6rem', color: '#ffd700', fontFamily: 'var(--font-mono)', background: 'rgba(255,215,0,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#8</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Hash messages using the <strong>DLP compression function</strong> h(x,y) = g<sup>x</sup>·ĥ<sup>y</sup> mod p, then hunt for collisions with a birthday attack.
      </p>

      {/* Message input */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Message to hash</label>
        <input className="input-neon" value={message} onChange={e => setMessage(e.target.value)} placeholder="Type any message..." />
      </div>

      {/* Hash result display */}
      <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: 'rgba(255,215,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>DLP HASH OUTPUT</div>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>
            p={DLP_P}, g={DLP_G}, ĥ={DLP_H_VAL}
          </div>
        </div>
        <motion.div
          key={hashResult.digest}
          initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          style={{ fontFamily: 'var(--font-mono)', fontSize: '1.4rem', color: '#ffd700', fontWeight: 700, textAlign: 'center', marginBottom: 12 }}>
          0x{hashResult.fullDigestHex}
        </motion.div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: '#8892b0', textAlign: 'center' }}>
          Group element: <span style={{ color: '#06ffd0' }}>{hashResult.digest}</span> ∈ ℤ*<sub>{DLP_P}</sub>
        </div>
      </div>

      {/* Chain visualization */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16, overflowX: 'auto' }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 10 }}>COMPRESSION CHAIN: z₀ → h(z₀,m₀) → h(z₁,m₁) → ...</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 'max-content', padding: '4px 0' }}>
          {hashResult.chain.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.12 }}
                style={{
                  minWidth: 70, padding: '8px 10px', borderRadius: 8, textAlign: 'center',
                  background: i === hashResult.chain.length - 1 ? 'rgba(255,215,0,0.1)' : 'rgba(0,212,255,0.06)',
                  border: `1px solid ${i === hashResult.chain.length - 1 ? '#ffd700' : '#00d4ff'}33`,
                }}>
                <div style={{ fontSize: '0.55rem', color: i === hashResult.chain.length - 1 ? '#ffd700' : '#00d4ff', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{c.label}</div>
                <div style={{ fontSize: '0.65rem', color: '#f0f4ff', fontFamily: 'var(--font-mono)' }}>{c.value}</div>
                {c.block !== undefined && (
                  <div style={{ fontSize: '0.5rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginTop: 2 }}>m={c.block}</div>
                )}
              </motion.div>
              {i < hashResult.chain.length - 1 && (
                <motion.span animate={{ x: [0, 3, 0] }} transition={{ duration: 1.5, repeat: Infinity }}
                  style={{ color: '#00d4ff', fontSize: '0.9rem' }}>→</motion.span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Avalanche / distinct hash comparison */}
      {altHash && message.length > 0 && (
        <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(168,85,247,0.15)' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#a855f7', marginBottom: 8 }}>🔀 Distinct Digest Demo</div>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
              <div style={{ color: '#5a6480', marginBottom: 2 }}>Original:</div>
              <div style={{ color: '#06ffd0' }}>"{message}" → 0x{hashResult.fullDigestHex}</div>
            </div>
            <div style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
              <div style={{ color: '#5a6480', marginBottom: 2 }}>1-char change:</div>
              <div style={{ color: '#ff2d95' }}>"{altMessage}" → 0x{altHash.fullDigestHex}</div>
            </div>
          </div>
          <div style={{ fontSize: '0.65rem', color: '#8892b0', marginTop: 8 }}>
            {hashResult.digest !== altHash.digest ? '✓ Distinct inputs produce distinct digests' : '⚠️ Collision found! (very rare at full size)'}
          </div>
        </div>
      )}

      {/* Birthday attack section */}
      <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: isRunning ? 'rgba(255,45,149,0.3)' : 'rgba(255,255,255,0.06)' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ff2d95', marginBottom: 12 }}>🎂 Collision Hunt (Birthday Attack on DLP Hash)</div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>
              Output bit-length n = {bitSize} (2<sup>n/2</sup> = {Math.floor(Math.sqrt(1 << bitSize))} expected)
            </label>
            <input type="range" min={8} max={16} step={2} value={bitSize}
              onChange={e => setBitSize(Number(e.target.value))} disabled={isRunning} />
          </div>
          <div>
            {!isRunning ? (
              <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={startAttack} style={{ padding: '10px 24px' }}>
                🎂 Run Attack
              </motion.button>
            ) : (
              <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={stopAttack} style={{ padding: '10px 24px' }}>
                ⏹ Stop
              </motion.button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', fontFamily: 'var(--font-mono)', color: '#5a6480', marginBottom: 4 }}>
            <span>Hashes: {hashCount}</span>
            <span>Expected: 2<sup>n/2</sup> = {Math.floor(Math.sqrt(1 << bitSize))}</span>
          </div>
          <div style={{ height: 8, background: 'rgba(0,0,0,0.4)', borderRadius: 4, overflow: 'hidden', position: 'relative' }}>
            <motion.div
              animate={{ width: `${Math.min(progress, 100)}%` }}
              transition={{ duration: 0.3 }}
              style={{
                height: '100%', borderRadius: 4,
                background: attackResult
                  ? 'linear-gradient(90deg, #00ff88, #06ffd0)'
                  : 'linear-gradient(90deg, #ff2d95, #a855f7)',
              }} />
            {/* Expected collision marker */}
            <div style={{
              position: 'absolute', top: -4, left: '100%', transform: 'translateX(-1px)',
              width: 2, height: 16, background: '#ffd700', borderRadius: 1,
            }} />
          </div>
          <div style={{ fontSize: '0.6rem', color: '#ffd700', fontFamily: 'var(--font-mono)', textAlign: 'right', marginTop: 2 }}>
            ▲ 2<sup>{bitSize}/2</sup> = {Math.floor(Math.sqrt(1 << bitSize))}
          </div>
        </div>

        {/* Collision result */}
        <AnimatePresence>
          {attackResult && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              style={{ background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#00ff88', marginBottom: 10, textAlign: 'center' }}>
                🎉 Collision Found in {attackResult.count} hashes!
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                <div style={{ marginBottom: 6 }}>
                  <span style={{ color: '#5a6480' }}>Input₁: </span>
                  <span style={{ color: '#06ffd0' }}>0x{attackResult.collision.input1}</span>
                </div>
                <div style={{ marginBottom: 6 }}>
                  <span style={{ color: '#5a6480' }}>Input₂: </span>
                  <span style={{ color: '#a855f7' }}>0x{attackResult.collision.input2}</span>
                </div>
                <div style={{ marginBottom: 6 }}>
                  <span style={{ color: '#5a6480' }}>Shared hash: </span>
                  <span style={{ color: '#ffd700', fontWeight: 700 }}>0x{attackResult.collision.hash}</span>
                </div>
                <div style={{ marginTop: 8, fontSize: '0.68rem', color: '#8892b0' }}>
                  Ratio (hashes / 2<sup>n/2</sup>): <span style={{ color: '#06ffd0' }}>{(attackResult.count / Math.sqrt(1 << bitSize)).toFixed(2)}</span>
                  {' '}— confirms O(2<sup>n/2</sup>) birthday bound
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isRunning && !attackResult && (
          <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1.5, repeat: Infinity }}
            style={{ textAlign: 'center', fontSize: '0.78rem', color: '#ff2d95', fontFamily: 'var(--font-mono)' }}>
            ⏳ Hashing... {hashCount} evaluations
          </motion.div>
        )}
      </div>

      <TerminalOutput lines={terminalLines} title="dlp_hash_live.js" />
    </motion.div>
  );
}
