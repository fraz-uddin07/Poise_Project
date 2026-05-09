import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { mockCBC, mockOFB, mockCTR, stringToHexBlocks } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

function BlockBox({ label, value, color, delay, flash }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay, duration: 0.4, type: 'spring' }}
      style={{
        background: flash ? 'rgba(255,71,87,0.2)' : 'rgba(0,0,0,0.4)',
        border: `1px solid ${flash ? '#ff4757' : color}44`,
        borderRadius: 8, padding: '8px 12px', textAlign: 'center',
        minWidth: 90, position: 'relative', overflow: 'hidden',
      }}
    >
      {flash && (
        <motion.div
          animate={{ opacity: [0, 0.6, 0] }}
          transition={{ duration: 0.8, repeat: Infinity }}
          style={{
            position: 'absolute', inset: 0,
            background: 'rgba(255,71,87,0.15)',
          }}
        />
      )}
      <div style={{ fontSize: '0.6rem', color: '#5a6480', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>{label}</div>
      <div style={{
        fontSize: '0.7rem', color, fontFamily: 'var(--font-mono)',
        wordBreak: 'break-all', position: 'relative',
      }}>
        {value?.slice(0, 12) || '---'}
      </div>
    </motion.div>
  );
}

function FlowArrow({ direction = 'right', delay, color = '#00d4ff', label }) {
  const isDown = direction === 'down';
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay, duration: 0.3 }}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        padding: isDown ? '4px 0' : '0 4px', minWidth: isDown ? 'auto' : 30,
      }}
    >
      <motion.span
        animate={isDown ? { y: [0, 4, 0] } : { x: [0, 4, 0] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        style={{ color, fontSize: '1rem' }}
      >
        {isDown ? '↓' : '→'}
      </motion.span>
      {label && (
        <span style={{ fontSize: '0.55rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</span>
      )}
    </motion.div>
  );
}

function XORBox({ delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.3, type: 'spring' }}
      style={{
        width: 32, height: 32, borderRadius: '50%',
        background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#a855f7', fontSize: '0.9rem', fontWeight: 700,
        boxShadow: '0 0 15px rgba(168,85,247,0.2)',
      }}
    >
      ⊕
    </motion.div>
  );
}

function AESBox({ delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.3, type: 'spring' }}
      style={{
        padding: '4px 12px', borderRadius: 6,
        background: 'rgba(255,215,0,0.1)', border: '1px solid rgba(255,215,0,0.3)',
        color: '#ffd700', fontSize: '0.65rem', fontFamily: 'var(--font-mono)',
        fontWeight: 600, textAlign: 'center',
        boxShadow: '0 0 10px rgba(255,215,0,0.1)',
      }}
    >
      E<sub>k</sub>
    </motion.div>
  );
}

function SingleBlockFlow({ step, index }) {
  const d = index * 0.3;
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: d, duration: 0.5 }}
      style={{
        display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
        padding: 12, background: 'rgba(0,0,0,0.2)', borderRadius: 10,
        border: '1px solid rgba(0,212,255,0.06)', marginBottom: 8,
      }}
    >
      <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', minWidth: 50 }}>
        Block {index}
      </div>
      <BlockBox label="Plain" value={step.plain} color="#06ffd0" delay={d + 0.1} />
      <FlowArrow delay={d + 0.15} />
      <XORBox delay={d + 0.2} />
      <FlowArrow delay={d + 0.25} />
      <AESBox delay={d + 0.3} />
      <FlowArrow delay={d + 0.35} />
      <BlockBox label="Cipher" value={step.cipher} color="#ffd700" delay={d + 0.4} />
    </motion.div>
  );
}

export default function CipherModesAnimator({ seedHex }) {
  const [mode, setMode] = useState('CBC');
  const [plaintext, setPlaintext] = useState('Hello World!');
  const [showBitFlip, setShowBitFlip] = useState(false);
  const [showIVReuse, setShowIVReuse] = useState(false);

  const key = seedHex || 'deadbeefcafebabe';
  const iv = '0123456789abcdef';
  const blocks = useMemo(() => stringToHexBlocks(plaintext), [plaintext]);

  const steps = useMemo(() => {
    switch (mode) {
      case 'CBC': return mockCBC(key, blocks, iv);
      case 'OFB': return mockOFB(key, blocks, iv);
      case 'CTR': return mockCTR(key, blocks, iv);
      default: return [];
    }
  }, [mode, key, blocks, iv]);

  // Bit-flip attack simulation
  const bitFlipSteps = useMemo(() => {
    if (!showBitFlip || steps.length < 2) return null;
    const flipped = [...steps];
    const original = flipped[0].cipher;
    const flippedByte = original[0] === 'f' ? '0' : 'f';
    const corruptedCipher = flippedByte + original.slice(1);
    return {
      originalCipher: original,
      corruptedCipher,
      affectedBlock: mode === 'CBC' ? 1 : 0,
      mode,
    };
  }, [showBitFlip, steps, mode]);

  const terminalLines = useMemo(() => {
    const lines = [];
    lines.push('# ═══════════════════════════════════════');
    lines.push(`# ${mode} Mode Encryption`);
    lines.push(`# Key: 0x${key.slice(0, 16)}`);
    lines.push(`# IV/Nonce: 0x${iv}`);
    lines.push(`# Blocks: ${blocks.length}`);
    lines.push('# ═══════════════════════════════════════');
    lines.push('');
    steps.forEach((s, i) => {
      lines.push(`→ Block ${i}:`);
      lines.push(`  Plaintext:  0x${s.plain}`);
      if (mode === 'CBC') {
        lines.push(`  XOR Input:  0x${s.xorInput}`);
      } else if (mode === 'CTR') {
        lines.push(`  Counter:    0x${s.counter}`);
        lines.push(`  Keystream:  0x${s.stream}`);
      } else if (mode === 'OFB') {
        lines.push(`  Keystream:  0x${s.stream}`);
      }
      lines.push(`  Ciphertext: 0x${s.cipher}`);
      lines.push('');
    });
    if (showBitFlip && bitFlipSteps) {
      lines.push('⚡ BIT-FLIP ATTACK SIMULATION:');
      lines.push(`  Original C₀: 0x${bitFlipSteps.originalCipher}`);
      lines.push(`  Flipped  C₀: 0x${bitFlipSteps.corruptedCipher}`);
      lines.push(`✗ Affected: Block ${bitFlipSteps.affectedBlock} (${mode === 'CBC' ? 'predictable XOR corruption' : 'single-bit flip in plaintext'})`);
    }
    lines.push(`✓ ${mode} encryption complete`);
    return lines;
  }, [mode, steps, key, iv, blocks, showBitFlip, bitFlipSteps]);

  const modes = ['CBC', 'OFB', 'CTR'];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffd700', boxShadow: '0 0 10px #ffd700' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Cipher Modes Animator</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Visualize CBC, OFB, and CTR block cipher modes with bit-flip attack demonstrations.
      </p>

      {/* Mode tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {modes.map(m => (
          <motion.button
            key={m}
            className={`tab-button ${mode === m ? 'active' : ''}`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setMode(m)}
          >
            {m}
          </motion.button>
        ))}
      </div>

      {/* Input */}
      <input
        className="input-neon"
        value={plaintext}
        onChange={e => setPlaintext(e.target.value)}
        placeholder="Enter plaintext message..."
        style={{ marginBottom: 12 }}
      />

      {/* Attack toggles */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <motion.button
          className={showBitFlip ? 'btn-neon-pink' : 'btn-neon'}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowBitFlip(!showBitFlip)}
          style={{ fontSize: '0.78rem', padding: '8px 16px' }}
        >
          {showBitFlip ? '🔴 Bit-Flip Active' : '⚡ Bit-Flip Attack'}
        </motion.button>
        <motion.button
          className={showIVReuse ? 'btn-neon-pink' : 'btn-neon'}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowIVReuse(!showIVReuse)}
          style={{ fontSize: '0.78rem', padding: '8px 16px' }}
        >
          {showIVReuse ? '🔴 IV Reuse Active' : '🔑 IV Reuse Demo'}
        </motion.button>
      </div>

      {/* Mode description */}
      <div className="glass" style={{
        padding: 16, borderRadius: 10, marginBottom: 16,
        borderColor: 'rgba(255,215,0,0.15)',
      }}>
        <div style={{ fontSize: '0.7rem', color: '#ffd700', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
          {mode} MODE — {mode === 'CBC' ? 'Cipher Block Chaining' : mode === 'OFB' ? 'Output Feedback' : 'Counter Mode'}
        </div>
        <div style={{ fontSize: '0.78rem', color: '#8892b0', lineHeight: 1.6 }}>
          {mode === 'CBC' && 'Each plaintext block is XORed with the previous ciphertext block before encryption. Requires padding. Error in one ciphertext block affects two plaintext blocks.'}
          {mode === 'OFB' && 'Generates a keystream by repeatedly encrypting the IV. Turns block cipher into stream cipher. Bit-flip in ciphertext causes bit-flip in same position of plaintext.'}
          {mode === 'CTR' && 'Encrypts an incrementing counter concatenated with nonce. Parallelizable. Bit-flip in ciphertext causes corresponding bit-flip in plaintext.'}
        </div>
      </div>

      {/* Block flow */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: '0.7rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
          ENCRYPTION FLOW — {blocks.length} BLOCK{blocks.length > 1 ? 'S' : ''}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={mode + plaintext}>
            {/* IV/Nonce header */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                display: 'inline-flex', padding: '6px 14px', background: 'rgba(0,212,255,0.08)',
                border: '1px solid rgba(0,212,255,0.2)', borderRadius: 8, marginBottom: 8,
                fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#00d4ff',
              }}
            >
              {mode === 'CTR' ? 'Nonce' : 'IV'}: 0x{iv}
            </motion.div>

            {steps.map((step, i) => (
              <SingleBlockFlow key={i} step={step} index={i} mode={mode} />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bit flip visualization */}
      {showBitFlip && bitFlipSteps && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="glass"
          style={{
            padding: 16, borderRadius: 10, marginBottom: 16,
            borderColor: 'rgba(255,71,87,0.3)', background: 'rgba(255,71,87,0.05)',
          }}
        >
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ff4757', marginBottom: 8 }}>
            ⚠️ Bit-Flip Attack Demonstration
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <BlockBox label="Original C₀" value={bitFlipSteps.originalCipher} color="#06ffd0" delay={0} />
            <FlowArrow delay={0.1} label="flip" color="#ff4757" />
            <BlockBox label="Corrupted C₀" value={bitFlipSteps.corruptedCipher} color="#ff4757" delay={0.2} flash />
            <FlowArrow delay={0.3} label="decrypt" />
            <BlockBox label={`Affected P${bitFlipSteps.affectedBlock}`} value="CORRUPTED" color="#ff4757" delay={0.4} flash />
          </div>
          <div style={{ fontSize: '0.72rem', color: '#ff4757', marginTop: 12, fontFamily: 'var(--font-mono)' }}>
            {mode === 'CBC' ? '✗ CBC: Bit-flip in Cᵢ causes predictable XOR damage in Pᵢ₊₁ and random corruption in Pᵢ' :
              `✗ ${mode}: Bit-flip in Cᵢ causes bit-flip in same position of Pᵢ`}
          </div>
        </motion.div>
      )}

      {/* IV Reuse Warning */}
      {showIVReuse && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="glass"
          style={{
            padding: 16, borderRadius: 10, marginBottom: 16,
            borderColor: 'rgba(255,215,0,0.3)', background: 'rgba(255,215,0,0.05)',
          }}
        >
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ffd700', marginBottom: 8 }}>
            ⚠️ IV/Nonce Reuse Vulnerability
          </div>
          <div style={{ fontSize: '0.78rem', color: '#8892b0', lineHeight: 1.6 }}>
            {mode === 'CBC' && 'Reusing IV in CBC allows adversary to detect if two messages share a common prefix, breaking IND-CPA security.'}
            {mode === 'OFB' && 'Reusing IV in OFB produces identical keystream → XOR of ciphertexts = XOR of plaintexts. Completely broken.'}
            {mode === 'CTR' && 'Reusing nonce in CTR mode produces identical keystream → XOR of ciphertexts reveals XOR of plaintexts. Fatal.'}
          </div>
          <div style={{
            marginTop: 8, fontSize: '0.7rem', fontFamily: 'var(--font-mono)',
            padding: '8px 12px', background: 'rgba(0,0,0,0.3)', borderRadius: 6, color: '#ffd700',
          }}>
            C₁ ⊕ C₂ = (P₁ ⊕ KS) ⊕ (P₂ ⊕ KS) = P₁ ⊕ P₂
          </div>
        </motion.div>
      )}

      <TerminalOutput lines={terminalLines} title={`${mode.toLowerCase()}_mode.js`} />
    </motion.div>
  );
}
