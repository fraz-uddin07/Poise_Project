import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { mockMerkleDamgard } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

function ChainNode({ label, value, index, isDigest }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.15, duration: 0.4, type: 'spring' }}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
    >
      <motion.div
        animate={isDigest ? { boxShadow: ['0 0 10px rgba(6,255,208,0.2)', '0 0 25px rgba(6,255,208,0.5)', '0 0 10px rgba(6,255,208,0.2)'] } : {}}
        transition={{ duration: 2, repeat: Infinity }}
        style={{
          width: 70, height: 70, borderRadius: '50%', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: isDigest ? 'rgba(6,255,208,0.12)' : 'rgba(0,212,255,0.08)',
          border: `2px solid ${isDigest ? '#06ffd0' : '#00d4ff'}44`,
        }}
      >
        <div style={{ fontSize: '0.6rem', color: isDigest ? '#06ffd0' : '#00d4ff', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{label}</div>
        <div style={{ fontSize: '0.5rem', color: '#8892b0', fontFamily: 'var(--font-mono)' }}>{value?.slice(0, 8)}</div>
      </motion.div>
    </motion.div>
  );
}

function ChainArrow({ index, blockHex }) {
  return (
    <motion.div
      initial={{ opacity: 0, scaleX: 0 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ delay: index * 0.15 + 0.08, duration: 0.3 }}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}
    >
      <div style={{ fontSize: '0.5rem', color: '#5a6480', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
        {blockHex ? `m${index}` : ''}
      </div>
      <motion.div
        animate={{ x: [0, 4, 0] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        style={{ color: '#00d4ff', fontSize: '1rem' }}
      >→</motion.div>
      {blockHex && (
        <div style={{ fontSize: '0.45rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>
          {blockHex?.slice(0, 8)}
        </div>
      )}
    </motion.div>
  );
}

export default function MerkleDamgardViewer() {
  const [message, setMessage] = useState('Hello World!');

  const result = useMemo(() => mockMerkleDamgard(message), [message]);

  // Avalanche: change one char
  const avalancheResult = useMemo(() => {
    if (message.length === 0) return null;
    const altered = message.slice(0, -1) + String.fromCharCode((message.charCodeAt(message.length - 1) + 1) % 128);
    return mockMerkleDamgard(altered);
  }, [message]);

  const avalancheDiff = useMemo(() => {
    if (!avalancheResult) return 0;
    const a = result.digest, b = avalancheResult.digest;
    let diff = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      diff += (xor & 1) + ((xor >> 1) & 1) + ((xor >> 2) & 1) + ((xor >> 3) & 1);
    }
    return diff;
  }, [result, avalancheResult]);

  const terminalLines = useMemo(() => {
    const l = ['# ═══ Merkle-Damgård Hash ═══', '', `→ Message: "${message}"`, `→ Blocks: ${result.blocks.length}`, ''];
    result.chain.forEach((c, i) => {
      if (i === 0) l.push(`→ IV: z₀ = 0x${c.value}`);
      else l.push(`→ h(z${i-1}, m${i-1}) = z${i} = 0x${c.value}`);
    });
    l.push('', `⚡ Digest: 0x${result.digest}`);
    if (avalancheResult) {
      l.push('', '→ AVALANCHE EFFECT:', `  Original digest:  0x${result.digest}`, `  1-char change:    0x${avalancheResult.digest}`, `  Bits changed: ${avalancheDiff}/${result.digest.length * 4}`);
    }
    l.push('✓ Merkle-Damgård with strengthening padding');
    return l;
  }, [message, result, avalancheResult, avalancheDiff]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Merkle-Damgård Chain Viewer</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Message block splitting, padding, chaining values, and avalanche effect visualization.
      </p>

      <input className="input-neon" value={message} onChange={e => setMessage(e.target.value)} placeholder="Enter message to hash..." style={{ marginBottom: 16 }} />

      {/* Padding visualization */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>MESSAGE BLOCKS (with padding)</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {result.blocks.map((b, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              style={{ padding: '8px 12px', background: 'rgba(0,0,0,0.3)', border: `1px solid ${i === result.blocks.length - 1 ? '#ffd700' : '#00d4ff'}33`, borderRadius: 6 }}>
              <div style={{ fontSize: '0.55rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{i === result.blocks.length - 1 ? 'PAD BLOCK' : `BLOCK ${i}`}</div>
              <div style={{ fontSize: '0.68rem', color: i === result.blocks.length - 1 ? '#ffd700' : '#06ffd0', fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>0x{b}</div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Chain visualization */}
      <div className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, overflowX: 'auto' }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 12 }}>HASH CHAIN</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 'max-content', padding: '8px 0' }}>
          {result.chain.map((c, i) => (
            <React.Fragment key={i}>
              <ChainNode label={c.label} value={c.value} index={i} total={result.chain.length} isDigest={i === result.chain.length - 1} />
              {i < result.chain.length - 1 && <ChainArrow index={i} blockHex={result.chain[i + 1]?.blockHex} />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Digest */}
      <div className="glass" style={{ padding: 16, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(6,255,208,0.2)' }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>FINAL DIGEST</div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem', color: '#06ffd0', wordBreak: 'break-all', fontWeight: 600 }}>0x{result.digest}</div>
      </div>

      {/* Avalanche effect */}
      {avalancheResult && message.length > 0 && (
        <div className="glass" style={{ padding: 16, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(168,85,247,0.2)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#a855f7', marginBottom: 10 }}>🌊 Avalanche Effect</div>
          <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
            <div style={{ display: 'flex', gap: 8, fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}>
              <span style={{ color: '#5a6480', minWidth: 70 }}>Original:</span>
              <span style={{ color: '#06ffd0' }}>0x{result.digest}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}>
              <span style={{ color: '#5a6480', minWidth: 70 }}>1-char Δ:</span>
              <span style={{ color: '#ff2d95' }}>0x{avalancheResult.digest}</span>
            </div>
          </div>
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, height: 6, background: 'rgba(0,0,0,0.3)', borderRadius: 3, overflow: 'hidden' }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(avalancheDiff / (result.digest.length * 4)) * 100}%` }} transition={{ duration: 1, delay: 0.3 }}
                style={{ height: '100%', background: 'linear-gradient(90deg, #a855f7, #ff2d95)', borderRadius: 3 }} />
            </div>
            <span style={{ fontSize: '0.7rem', color: '#a855f7', fontFamily: 'var(--font-mono)' }}>{avalancheDiff}/{result.digest.length * 4} bits</span>
          </div>
        </div>
      )}

      <TerminalOutput lines={terminalLines} title="merkle_damgard.js" />
    </motion.div>
  );
}
