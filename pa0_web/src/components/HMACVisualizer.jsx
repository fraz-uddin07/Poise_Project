import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { mockHMAC } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

function FlowStep({ label, value, color, delay, icon }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, type: 'spring' }}
      className="glass"
      style={{ padding: '10px 14px', borderRadius: 8, borderColor: `${color}33`, minWidth: 160 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <span style={{ fontSize: '0.9rem' }}>{icon}</span>
        <span style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</span>
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color, wordBreak: 'break-all' }}>
        0x{value}
      </div>
    </motion.div>
  );
}

function FlowArrow({ delay, label, direction = 'down' }) {
  const isDown = direction === 'down';
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.3 }}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: isDown ? '4px 0' : '0 8px' }}
    >
      {label && <span style={{ fontSize: '0.5rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</span>}
      <motion.span
        animate={isDown ? { y: [0, 3, 0] } : { x: [0, 3, 0] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        style={{ color: '#00d4ff', fontSize: '0.9rem' }}
      >{isDown ? '↓' : '→'}</motion.span>
    </motion.div>
  );
}

export default function HMACVisualizer({ seedHex }) {
  const [key, setKey] = useState(seedHex || 'secretkey123');
  const [message, setMessage] = useState('Authenticate this message');

  const hmacResult = useMemo(() => mockHMAC(key, message), [key, message]);

  const keyHex = useMemo(() => Array.from(new TextEncoder().encode(key)).map(b => b.toString(16).padStart(2, '0')).join(''), [key]);
  const ipadXor = hmacResult.ipad;
  const opadXor = hmacResult.opad;

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ HMAC Computation ═══', '',
      `→ Key: "${key}" (0x${keyHex.slice(0, 16)})`,
      `→ Message: "${message}"`, '',
      '→ Step 1: Key Padding',
      `  k_hex = 0x${keyHex.slice(0, 16)}...`,
      '',
      '→ Step 2: Inner Hash',
      `  ipad = 0x363636...`,
      `  k ⊕ ipad = 0x${ipadXor}`,
      `  inner = H((k ⊕ ipad) || m)`,
      `  inner = 0x${hmacResult.innerHash}`,
      '',
      '→ Step 3: Outer Hash',
      `  opad = 0x5c5c5c...`,
      `  k ⊕ opad = 0x${opadXor}`,
      `  HMAC = H((k ⊕ opad) || inner)`,
      `  HMAC = 0x${hmacResult.outerHash}`,
      '',
      `⚡ HMAC(k, m) = 0x${hmacResult.outerHash}`,
      '✓ HMAC is PRF + EUF-CMA secure (Bellare et al.)',
    ];
    return l;
  }, [key, keyHex, message, hmacResult, ipadXor, opadXor]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff8c42', boxShadow: '0 0 10px #ff8c42' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>HMAC Visualizer</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Step-by-step HMAC computation: ipad/opad flow, inner hash, outer hash.
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>KEY</label>
          <input className="input-neon" value={key} onChange={e => setKey(e.target.value)} placeholder="Enter key..." />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>MESSAGE</label>
          <input className="input-neon" value={message} onChange={e => setMessage(e.target.value)} placeholder="Enter message..." />
        </div>
      </div>

      {/* HMAC Flow Diagram */}
      <div className="glass" style={{ padding: 20, borderRadius: 12, marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 16 }}>HMAC FLOW: H((k ⊕ opad) ‖ H((k ⊕ ipad) ‖ m))</div>

        {/* Key */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <FlowStep label="KEY" value={keyHex.slice(0, 16)} color="#ffd700" delay={0} icon="🔑" />
        </div>

        {/* Split into ipad/opad paths */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 80, marginBottom: 4 }}>
          <FlowArrow delay={0.1} label="⊕ ipad" />
          <FlowArrow delay={0.1} label="⊕ opad" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 4 }}>
          <FlowStep label="k ⊕ ipad (0x36)" value={ipadXor} color="#00d4ff" delay={0.2} icon="🔵" />
          <FlowStep label="k ⊕ opad (0x5c)" value={opadXor} color="#a855f7" delay={0.2} icon="🟣" />
        </div>

        {/* Inner hash path */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 80, marginBottom: 4 }}>
          <FlowArrow delay={0.3} label="|| message" />
          <div style={{ width: 80 }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 4 }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35 }}
            style={{
              padding: '8px 20px', borderRadius: 8,
              background: 'rgba(0,212,255,0.1)', border: '1px solid rgba(0,212,255,0.3)',
              color: '#00d4ff', fontSize: '0.75rem', fontFamily: 'var(--font-mono)',
              fontWeight: 600, textAlign: 'center',
            }}
          >
            H( (k⊕ipad) ‖ m )
          </motion.div>
          <div style={{ width: 160 }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 80, marginBottom: 4 }}>
          <FlowArrow delay={0.4} label="inner hash" />
          <div style={{ width: 80 }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 4 }}>
          <FlowStep label="INNER HASH" value={hmacResult.innerHash} color="#06ffd0" delay={0.45} icon="⚡" />
          <div style={{ width: 160 }} />
        </div>

        {/* Connect inner hash to outer */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <FlowArrow delay={0.5} label="concat with (k⊕opad)" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.55 }}
            style={{
              padding: '8px 20px', borderRadius: 8,
              background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)',
              color: '#a855f7', fontSize: '0.75rem', fontFamily: 'var(--font-mono)',
              fontWeight: 600, textAlign: 'center',
            }}
          >
            H( (k⊕opad) ‖ inner_hash )
          </motion.div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <FlowArrow delay={0.6} label="final HMAC" />
        </div>

        {/* Final output */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, boxShadow: ['0 0 10px rgba(6,255,208,0.2)', '0 0 25px rgba(6,255,208,0.4)', '0 0 10px rgba(6,255,208,0.2)'] }}
            transition={{ delay: 0.65, boxShadow: { duration: 2, repeat: Infinity } }}
            className="glass"
            style={{ padding: '12px 24px', borderRadius: 10, borderColor: 'rgba(6,255,208,0.3)', textAlign: 'center' }}
          >
            <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>HMAC OUTPUT</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.9rem', color: '#06ffd0', fontWeight: 700 }}>
              0x{hmacResult.outerHash}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Formula reference */}
      <div className="glass" style={{ padding: 14, borderRadius: 10, marginBottom: 16, borderColor: 'rgba(255,140,66,0.2)' }}>
        <div style={{ fontSize: '0.7rem', color: '#ff8c42', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>HMAC DEFINITION</div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#f0f4ff', lineHeight: 1.8 }}>
          HMAC(k, m) = H( (k ⊕ opad) ‖ H( (k ⊕ ipad) ‖ m ) )
        </div>
        <div style={{ fontSize: '0.7rem', color: '#8892b0', marginTop: 8, lineHeight: 1.6 }}>
          • ipad = 0x36 repeated to block size<br />
          • opad = 0x5c repeated to block size<br />
          • Proven secure as PRF if compression function is PRF (Bellare 2006)
        </div>
      </div>

      <TerminalOutput lines={terminalLines} title="hmac_compute.js" />
    </motion.div>
  );
}
