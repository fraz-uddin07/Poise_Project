import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { mockBirthdayAttack } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function BirthdayAttackSimulator() {
  const [bitSize, setBitSize] = useState(12);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [count, setCount] = useState(0);
  const [, setHashes] = useState([]);
  const [collisionFound, setCollisionFound] = useState(false);
  const intervalRef = useRef(null);
  const attackRef = useRef(null);

  const expected = useMemo(() => Math.sqrt(Math.PI * (1 << Math.min(bitSize, 20)) / 2), [bitSize]);

  const startAttack = useCallback(() => {
    setRunning(true); setResult(null); setCount(0); setHashes([]); setCollisionFound(false);
    attackRef.current = mockBirthdayAttack(bitSize);
    intervalRef.current = setInterval(() => {
      if (!attackRef.current) return;
      const batchSize = 5;
      for (let i = 0; i < batchSize; i++) {
        const r = attackRef.current.step();
        setCount(r.count);
        if (r.found) {
          setResult(r); setCollisionFound(true); setRunning(false);
          setHashes(r.hashes.slice(-30));
          clearInterval(intervalRef.current);
          return;
        }
      }
      setHashes(prev => {
        const attack = attackRef.current;
        if (!attack) return prev;
        return prev.length > 30 ? prev.slice(-30) : prev;
      });
    }, 30);
  }, [bitSize]);

  const stopAttack = useCallback(() => {
    clearInterval(intervalRef.current); setRunning(false);
  }, []);

  useEffect(() => () => clearInterval(intervalRef.current), []);

  const probability = count > 0 ? 1 - Math.exp(-count * (count - 1) / (2 * (1 << Math.min(bitSize, 20)))) : 0;

  const terminalLines = useMemo(() => {
    const l = ['# ═══ Birthday Attack Simulator ═══', '', `→ Output size: ${bitSize} bits`, `→ Space: 2^${bitSize} = ${1 << Math.min(bitSize, 20)}`, `→ Expected collision: ~${expected.toFixed(1)} hashes`, ''];
    if (running) l.push(`⟳ Searching... ${count} hashes computed`, `  P(collision) ≈ ${(probability * 100).toFixed(2)}%`);
    if (result) {
      l.push('⚡ COLLISION FOUND!', `  Input 1: 0x${result.collision.input1}`, `  Input 2: 0x${result.collision.input2}`, `  Hash:    0x${result.collision.hash}`, `  Hashes computed: ${result.count}`, `  Expected: ~${expected.toFixed(1)}`, `  Ratio: ${(result.count / expected).toFixed(2)}x expected`);
    }
    l.push('', `✓ Birthday bound: O(√|H|) = O(2^${bitSize/2})`);
    return l;
  }, [bitSize, running, count, result, expected, probability]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff6b35', boxShadow: '0 0 10px #ff6b35' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Birthday Attack Simulator</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Find hash collisions via birthday paradox — expected at O(√|H|) hashes.
      </p>

      {/* Bit size slider */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>OUTPUT SIZE: {bitSize} bits</label>
          <span style={{ fontSize: '0.7rem', color: '#ff6b35', fontFamily: 'var(--font-mono)' }}>Space: 2^{bitSize} = {1 << Math.min(bitSize, 20)}</span>
        </div>
        <input type="range" min="4" max="20" value={bitSize} onChange={e => { setBitSize(parseInt(e.target.value)); if (!running) { setResult(null); setCount(0); } }}
          style={{ width: '100%', accentColor: '#ff6b35' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6rem', color: '#5a6480' }}>
          <span>4 bits</span><span>20 bits</span>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={running ? stopAttack : startAttack} style={{ padding: '10px 24px' }}>
          {running ? '⏹ Stop' : '🎂 Start Attack'}
        </motion.button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#5a6480' }}>
          Expected: ~{expected.toFixed(1)} hashes
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <motion.div className="glass" style={{ flex: 1, minWidth: 120, padding: 14, borderRadius: 10, textAlign: 'center' }}>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>HASHES</div>
          <motion.div key={count} initial={running ? { scale: 1.1 } : {}} animate={{ scale: 1 }}
            style={{ fontSize: '1.5rem', fontWeight: 800, color: '#00d4ff', fontFamily: 'var(--font-mono)' }}>{count}</motion.div>
        </motion.div>
        <motion.div className="glass" style={{ flex: 1, minWidth: 120, padding: 14, borderRadius: 10, textAlign: 'center' }}>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>P(COLLISION)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: probability > 0.5 ? '#ffd700' : '#8892b0', fontFamily: 'var(--font-mono)' }}>
            {(probability * 100).toFixed(1)}%
          </div>
        </motion.div>
        <motion.div className="glass" style={{ flex: 1, minWidth: 120, padding: 14, borderRadius: 10, textAlign: 'center' }}
          animate={collisionFound ? { borderColor: ['rgba(255,71,87,0.3)', 'rgba(255,71,87,0.8)', 'rgba(255,71,87,0.3)'] } : {}}
          transition={{ duration: 1, repeat: collisionFound ? 3 : 0 }}>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>STATUS</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: collisionFound ? '#ff4757' : running ? '#ffd700' : '#5a6480' }}>
            {collisionFound ? '💥 COLLISION' : running ? '⟳ Searching' : 'Ready'}
          </div>
        </motion.div>
      </div>

      {/* Probability bar */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>COLLISION PROBABILITY</div>
        <div style={{ height: 12, background: 'rgba(0,0,0,0.3)', borderRadius: 6, overflow: 'hidden', position: 'relative' }}>
          <motion.div animate={{ width: `${Math.min(probability * 100, 100)}%` }} transition={{ duration: 0.3 }}
            style={{ height: '100%', background: probability > 0.8 ? 'linear-gradient(90deg, #ffd700, #ff4757)' : 'linear-gradient(90deg, #00d4ff, #a855f7)', borderRadius: 6 }} />
          {/* Expected marker */}
          <div style={{ position: 'absolute', left: `${Math.min((expected / (expected * 3)) * 100, 95)}%`, top: -4, bottom: -4, width: 2, background: '#ff6b35', borderRadius: 1 }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: '0.55rem', color: '#5a6480' }}>
          <span>0%</span><span style={{ color: '#ff6b35' }}>↑ Expected</span><span>100%</span>
        </div>
      </div>

      {/* Collision result */}
      {result && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass"
          style={{ padding: 16, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(255,71,87,0.3)', background: 'rgba(255,71,87,0.05)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#ff4757', marginBottom: 10 }}>💥 Collision Found!</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
            <div><span style={{ color: '#5a6480' }}>Input 1: </span><span style={{ color: '#06ffd0' }}>0x{result.collision.input1}</span></div>
            <div><span style={{ color: '#5a6480' }}>Input 2: </span><span style={{ color: '#ff2d95' }}>0x{result.collision.input2}</span></div>
            <div><span style={{ color: '#5a6480' }}>Hash:    </span><span style={{ color: '#ffd700' }}>0x{result.collision.hash}</span></div>
            <div style={{ marginTop: 6, color: '#8892b0', fontSize: '0.7rem' }}>
              Found in {result.count} hashes (expected ~{expected.toFixed(1)}, ratio: {(result.count / expected).toFixed(2)}x)
            </div>
          </div>
        </motion.div>
      )}
      <TerminalOutput lines={terminalLines} title="birthday_attack.js" />
    </motion.div>
  );
}
