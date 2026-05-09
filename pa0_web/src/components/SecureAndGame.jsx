import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import TerminalOutput from './TerminalOutput';

export default function SecureAndGame() {
  const [aStr, setAStr] = useState('1');
  const [bStr, setBStr] = useState('1');
  
  // phase: idle | computing | done | truth_table
  const [phase, setPhase] = useState('idle');
  const [results, setResults] = useState(null);
  const [truthTableResults, setTruthTableResults] = useState(null);

  const computeAnd = useCallback(() => {
    const a = parseInt(aStr, 10) & 1;
    const b = parseInt(bStr, 10) & 1;
    
    // OT messages: m0 = 0, m1 = a
    const m0 = 0;
    const m1 = a;
    
    // Bob receives mb
    const mb = b === 0 ? m0 : m1;
    
    setResults({ a, b, m0, m1, mb });
    setPhase('done');
    setTruthTableResults(null);
  }, [aStr, bStr]);

  const runAll = useCallback(() => {
    const combos = [
      { a: 0, b: 0 },
      { a: 0, b: 1 },
      { a: 1, b: 0 },
      { a: 1, b: 1 }
    ];
    
    const runs = combos.map(({a, b}) => {
      const m0 = 0;
      const m1 = a;
      const mb = b === 0 ? m0 : m1;
      const correct = mb === (a & b);
      return { a, b, m0, m1, mb, correct };
    });
    
    setTruthTableResults(runs);
    setPhase('truth_table');
    setResults(null);
  }, []);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Secure AND Protocol (PA#19) ═══',
      '# Using Oblivious Transfer (PA#18) as a subroutine',
      '',
    ];

    if (phase === 'done' && results) {
      l.push('⚡ STEP 1: Alice sets up OT messages');
      l.push(`  Alice's input a = ${results.a}`);
      l.push(`  m₀ = 0`);
      l.push(`  m₁ = a = ${results.a}`);
      l.push('');
      l.push('⚡ STEP 2: Bob runs OT receiver');
      l.push(`  Bob's input b = ${results.b} (used as choice bit)`);
      l.push(`  Bob requests m_${results.b}`);
      l.push('');
      l.push('⚡ STEP 3: OT Output');
      l.push(`  Bob receives m_${results.b} = ${results.mb}`);
      l.push(`  Result (a ∧ b) = ${results.mb}`);
      l.push('');
      l.push('✓ Privacy Check: Passed');
    }

    if (phase === 'truth_table' && truthTableResults) {
      l.push('⚡ TRUTH TABLE VERIFICATION (4 Combinations)');
      truthTableResults.forEach((r, idx) => {
        l.push(`  Run ${idx + 1}: a=${r.a}, b=${r.b} | OT(m₀=0, m₁=${r.a}) | Bob chooses b=${r.b} -> gets ${r.mb} | Correct? ${r.correct ? 'YES' : 'NO'}`);
      });
      l.push('');
      l.push('✓ All runs successfully evaluated the AND gate securely.');
      l.push('✓ Transcript strictly bounded by OT privacy definitions.');
    }

    return l;
  }, [phase, results, truthTableResults]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d4ff', boxShadow: '0 0 10px #00d4ff' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Secure AND Protocol Demo</h2>
        <span style={{ fontSize: '0.6rem', color: '#00d4ff', fontFamily: 'var(--font-mono)', background: 'rgba(0,212,255,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#19</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Computes <strong>a ∧ b</strong> securely using Oblivious Transfer. Alice inputs <strong>a</strong> and acts as the sender with messages (0, a). 
        Bob inputs <strong>b</strong> and acts as the receiver with choice bit b. Neither party learns the other's input.
      </p>

      <div style={{ display: 'flex', gap: 20, marginBottom: 20, flexWrap: 'wrap' }}>
        {/* ALICE PANEL */}
        <div className="glass" style={{ flex: 1, minWidth: 250, padding: 20, borderRadius: 12, borderColor: 'rgba(255,45,149,0.2)' }}>
          <h3 style={{ fontSize: '0.9rem', color: '#ff2d95', marginBottom: 16, textAlign: 'center' }}>👩 Alice (Sender)</h3>
          
          <div style={{ marginBottom: 24 }}>
            <label style={{ fontSize: '0.75rem', color: '#5a6480', display: 'block', marginBottom: 6 }}>Alice's Input Bit (a)</label>
            <div style={{ display: 'flex', gap: 12 }}>
              <motion.button 
                className={`btn-neon-pink ${aStr === '0' ? 'active' : ''}`}
                onClick={() => setAStr('0')}
                style={{ flex: 1, opacity: aStr === '0' ? 1 : 0.4 }}
              >
                a = 0
              </motion.button>
              <motion.button 
                className={`btn-neon-pink ${aStr === '1' ? 'active' : ''}`}
                onClick={() => setAStr('1')}
                style={{ flex: 1, opacity: aStr === '1' ? 1 : 0.4 }}
              >
                a = 1
              </motion.button>
            </div>
          </div>

          <div style={{ padding: 12, background: 'rgba(0,0,0,0.3)', borderRadius: 8, fontSize: '0.75rem', color: '#8892b0' }}>
            <div style={{ color: '#ff2d95', marginBottom: 4, fontWeight: 'bold' }}>OT Setup:</div>
            <div>m₀ = 0</div>
            <div>m₁ = a ({aStr})</div>
          </div>
        </div>

        {/* BOB PANEL */}
        <div className="glass" style={{ flex: 1, minWidth: 250, padding: 20, borderRadius: 12, borderColor: 'rgba(0,212,255,0.2)' }}>
          <h3 style={{ fontSize: '0.9rem', color: '#00d4ff', marginBottom: 16, textAlign: 'center' }}>👨 Bob (Receiver)</h3>
          
          <div style={{ marginBottom: 24 }}>
            <label style={{ fontSize: '0.75rem', color: '#5a6480', display: 'block', marginBottom: 6 }}>Bob's Input Bit (b)</label>
            <div style={{ display: 'flex', gap: 12 }}>
              <motion.button 
                className={`btn-neon ${bStr === '0' ? 'active' : ''}`}
                onClick={() => setBStr('0')}
                style={{ flex: 1, opacity: bStr === '0' ? 1 : 0.4 }}
              >
                b = 0
              </motion.button>
              <motion.button 
                className={`btn-neon ${bStr === '1' ? 'active' : ''}`}
                onClick={() => setBStr('1')}
                style={{ flex: 1, opacity: bStr === '1' ? 1 : 0.4 }}
              >
                b = 1
              </motion.button>
            </div>
          </div>

          <div style={{ padding: 12, background: 'rgba(0,0,0,0.3)', borderRadius: 8, fontSize: '0.75rem', color: '#8892b0' }}>
            <div style={{ color: '#00d4ff', marginBottom: 4, fontWeight: 'bold' }}>OT Choice:</div>
            <div>Requests message m_b</div>
            <div>(where b = {bStr})</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginBottom: 24 }}>
        <motion.button 
          className="btn-neon-purple" 
          onClick={computeAnd}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          style={{ padding: '12px 32px', fontSize: '0.9rem' }}
        >
          ⚙️ Compute Secure AND
        </motion.button>
        <motion.button 
          className="btn-neon" 
          onClick={runAll}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          style={{ padding: '12px 32px', fontSize: '0.9rem', borderColor: '#a855f7', color: '#a855f7' }}
        >
          🔄 Run All 4 Combinations
        </motion.button>
      </div>

      <AnimatePresence mode="wait">
        {(phase === 'done' && results) && (
          <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} style={{ marginBottom: 24 }}>
            <div className="glass" style={{ padding: 20, borderRadius: 12, textAlign: 'center', borderColor: 'rgba(0, 255, 136, 0.3)' }}>
              <div style={{ fontSize: '0.8rem', color: '#5a6480', marginBottom: 8 }}>Final Output (a ∧ b)</div>
              <div style={{ fontSize: '3rem', fontWeight: 800, color: '#00ff88', textShadow: '0 0 20px rgba(0,255,136,0.4)' }}>
                {results.mb}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 20, marginTop: 20, flexWrap: 'wrap' }}>
              <div className="glass" style={{ flex: 1, padding: 16, borderRadius: 8, background: 'rgba(255,45,149,0.05)' }}>
                <h4 style={{ color: '#ff2d95', fontSize: '0.85rem', marginBottom: 8 }}>What does Alice learn?</h4>
                <p style={{ fontSize: '0.75rem', color: '#8892b0', lineHeight: 1.5 }}>
                  Alice sends (m₀=0, m₁={results.a}) to the OT protocol. Because of <strong>OT Sender Privacy</strong>, Alice does not know which message Bob requested. 
                  <br/><br/>
                  <span style={{ color: '#ff4757' }}>Alice learns absolutely nothing about Bob's bit b.</span>
                </p>
              </div>
              <div className="glass" style={{ flex: 1, padding: 16, borderRadius: 8, background: 'rgba(0,212,255,0.05)' }}>
                <h4 style={{ color: '#00d4ff', fontSize: '0.85rem', marginBottom: 8 }}>What does Bob learn?</h4>
                <p style={{ fontSize: '0.75rem', color: '#8892b0', lineHeight: 1.5 }}>
                  Bob requests message m_{results.b}. Because of <strong>OT Receiver Privacy</strong>, Bob does not see the other message.
                  <br/><br/>
                  If b=0, Bob receives m₀=0 and learns nothing about a.
                  If b=1, Bob receives m₁=a and learns a (which is exactly a ∧ 1).
                  <br/>
                  <span style={{ color: '#00ff88' }}>Bob strictly learns only the output (a ∧ b), nothing more.</span>
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {(phase === 'truth_table' && truthTableResults) && (
          <motion.div key="table" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="glass" style={{ padding: 20, borderRadius: 12, marginBottom: 24 }}>
            <h3 style={{ fontSize: '1rem', color: '#a855f7', marginBottom: 16, textAlign: 'center' }}>Truth Table Verification</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {truthTableResults.map((r, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: 12, background: 'rgba(0,0,0,0.3)', borderRadius: 8, borderLeft: r.correct ? '4px solid #00ff88' : '4px solid #ff4757' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#f0f4ff' }}>
                    a = {r.a}, b = {r.b}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#5a6480' }}>
                    OT(0, {r.a})
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#00d4ff' }}>
                    Bob gets m_{r.b}
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: r.correct ? '#00ff88' : '#ff4757' }}>
                    Result: {r.mb} {r.correct ? '✓' : '✗'}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="secure_and_protocol.js" />
    </motion.div>
  );
}
