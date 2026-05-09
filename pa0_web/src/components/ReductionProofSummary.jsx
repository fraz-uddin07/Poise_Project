import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PROOF_SUMMARIES, getAllProofKeys } from '../data/proofs';

function ProofCard({ proof, isExpanded, onToggle }) {
  return (
    <motion.div
      className="glass glass-hover"
      style={{ borderRadius: 12, overflow: 'hidden', marginBottom: 10, cursor: 'pointer', borderColor: isExpanded ? 'rgba(0,212,255,0.2)' : undefined }}
      layout
    >
      <div onClick={onToggle} style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            {proof.chain.map((p, i) => (
              <React.Fragment key={i}>
                <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#00d4ff', background: 'rgba(0,212,255,0.1)', padding: '2px 8px', borderRadius: 4 }}>{p}</span>
                {i < proof.chain.length - 1 && <span style={{ color: '#5a6480', fontSize: '0.72rem' }}>→</span>}
              </React.Fragment>
            ))}
          </div>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#f0f4ff' }}>{proof.title}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: '#a855f7', background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 4 }}>{proof.pa}</span>
          <motion.span animate={{ rotate: isExpanded ? 180 : 0 }} style={{ color: '#5a6480', fontSize: '0.8rem' }}>▼</motion.span>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '0 18px 18px', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ paddingTop: 14 }}>
                {/* Theorem */}
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>THEOREM</div>
                  <div style={{ fontSize: '0.82rem', color: '#ffd700', fontWeight: 600 }}>{proof.theorem}</div>
                </div>

                {/* Security claim */}
                <div style={{ marginBottom: 12, padding: '8px 12px', background: 'rgba(0,255,136,0.05)', border: '1px solid rgba(0,255,136,0.1)', borderRadius: 6 }}>
                  <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>SECURITY CLAIM</div>
                  <div style={{ fontSize: '0.75rem', color: '#00ff88', fontFamily: 'var(--font-mono)' }}>{proof.security}</div>
                </div>

                {/* Intuition */}
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 4 }}>PROOF INTUITION</div>
                  <div style={{ fontSize: '0.78rem', color: '#8892b0', lineHeight: 1.7 }}>{proof.intuition}</div>
                </div>

                {/* Steps */}
                <div>
                  <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>REDUCTION STEPS</div>
                  {proof.steps.map((step, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                      style={{ display: 'flex', gap: 8, marginBottom: 6, fontSize: '0.75rem' }}
                    >
                      <span style={{ color: '#00d4ff', fontFamily: 'var(--font-mono)', fontWeight: 600, minWidth: 20 }}>{i + 1}.</span>
                      <span style={{ color: '#f0f4ff', lineHeight: 1.5 }}>{step}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ReductionProofSummary() {
  const [expandedKey, setExpandedKey] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const proofKeys = getAllProofKeys();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="glass"
      style={{ borderRadius: 16, overflow: 'hidden', marginTop: 24 }}
    >
      {/* Header */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '18px 24px', cursor: 'pointer',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: isOpen ? 'rgba(0,212,255,0.03)' : undefined,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffd700', boxShadow: '0 0 10px #ffd700' }} />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Reduction Proof Summary</h2>
          <span style={{
            fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: '#5a6480',
            background: 'rgba(255,255,255,0.04)', padding: '2px 8px', borderRadius: 4,
          }}>
            {proofKeys.length} proofs
          </span>
        </div>
        <motion.span animate={{ rotate: isOpen ? 180 : 0 }} style={{ color: '#5a6480', fontSize: '1rem' }}>▼</motion.span>
      </div>

      {/* Content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '0 24px 24px' }}>
              <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16, lineHeight: 1.6 }}>
                Formal reduction proofs and security statements for the Minicrypt Clique primitives.
                Each reduction shows how breaking one primitive implies breaking another.
              </p>
              {proofKeys.map(key => (
                <ProofCard
                  key={key}
                  proof={PROOF_SUMMARIES[key]}
                  isExpanded={expandedKey === key}
                  onToggle={() => setExpandedKey(expandedKey === key ? null : key)}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
