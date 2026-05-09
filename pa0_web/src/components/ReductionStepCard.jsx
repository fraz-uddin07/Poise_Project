import { motion } from 'framer-motion';

export default function ReductionStepCard({ step, index, total }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -30, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ delay: index * 0.15, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="glass"
      style={{
        padding: '16px 20px',
        marginBottom: 12,
        borderColor: 'rgba(0,212,255,0.15)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Glow accent */}
      <div style={{
        position: 'absolute', top: 0, left: 0, width: 3, height: '100%',
        background: 'linear-gradient(180deg, #00d4ff, #a855f7)',
        borderRadius: '0 2px 2px 0',
      }} />

      <div style={{ marginLeft: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{
            fontSize: '0.65rem', fontFamily: 'var(--font-mono)',
            background: 'rgba(0,212,255,0.12)', color: '#00d4ff',
            padding: '2px 8px', borderRadius: 4,
          }}>
            STEP {index + 1}/{total}
          </span>
          <span style={{
            fontSize: '0.65rem', fontFamily: 'var(--font-mono)',
            background: 'rgba(168,85,247,0.12)', color: '#a855f7',
            padding: '2px 8px', borderRadius: 4,
          }}>
            {step.pa || 'REDUCTION'}
          </span>
        </div>

        <h4 style={{
          fontSize: '0.9rem', fontWeight: 600, color: '#f0f4ff',
          marginBottom: 4,
        }}>
          {step.theorem}
        </h4>

        <p style={{
          fontSize: '0.78rem', color: '#8892b0', marginBottom: 10,
          lineHeight: 1.5,
        }}>
          {step.description}
        </p>

        {step.inputHex && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
            <div style={{ flex: 1, minWidth: 120 }}>
              <div style={{ fontSize: '0.65rem', color: '#5a6480', marginBottom: 2, fontFamily: 'var(--font-mono)' }}>INPUT</div>
              <div style={{
                fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
                color: '#06ffd0', background: 'rgba(0,0,0,0.3)',
                padding: '6px 10px', borderRadius: 6, wordBreak: 'break-all',
              }}>
                0x{step.inputHex}
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 120 }}>
              <div style={{ fontSize: '0.65rem', color: '#5a6480', marginBottom: 2, fontFamily: 'var(--font-mono)' }}>OUTPUT</div>
              <div style={{
                fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
                color: '#ffd700', background: 'rgba(0,0,0,0.3)',
                padding: '6px 10px', borderRadius: 6, wordBreak: 'break-all',
              }}>
                0x{step.outputHex}
              </div>
            </div>
          </div>
        )}

        <div style={{
          fontSize: '0.72rem', color: '#00ff88', fontFamily: 'var(--font-mono)',
          background: 'rgba(0,255,136,0.05)', padding: '6px 10px', borderRadius: 6,
          border: '1px solid rgba(0,255,136,0.1)',
        }}>
          ✓ {step.security}
        </div>
      </div>

      {/* Connector arrow */}
      {index < total - 1 && (
        <motion.div
          animate={{ opacity: [0.3, 0.8, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{
            textAlign: 'center', marginTop: 12, color: '#00d4ff',
            fontSize: '1.2rem',
          }}
        >
          ↓
        </motion.div>
      )}
    </motion.div>
  );
}
