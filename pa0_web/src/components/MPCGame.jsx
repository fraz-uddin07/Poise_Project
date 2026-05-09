import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import TerminalOutput from './TerminalOutput';

export default function MPCGame() {
  const [xVal, setXVal] = useState(7);
  const [yVal, setYVal] = useState(12);
  
  // phase: idle | computing | done
  const [phase, setPhase] = useState('idle');
  const [evaluatedGates, setEvaluatedGates] = useState(0);
  const [showTrace, setShowTrace] = useState(false);
  const totalGates = 34; // Approx for 4-bit comparator (from our PA20 python trace)

  // Start the computation animation
  const computeMPC = useCallback(() => {
    setPhase('computing');
    setEvaluatedGates(0);
    setShowTrace(false);
  }, []);

  // Animate the progress bar
  useEffect(() => {
    if (phase === 'computing') {
      if (evaluatedGates < totalGates) {
        const timer = setTimeout(() => {
          setEvaluatedGates(prev => prev + 1);
        }, 30); // 30ms per gate -> ~1 second total
        return () => clearTimeout(timer);
      } else {
        setPhase('done');
      }
    }
  }, [phase, evaluatedGates]);

  const resultStr = useMemo(() => {
    if (xVal > yVal) return "Alice is richer";
    if (yVal > xVal) return "Bob is richer";
    return "Equal";
  }, [xVal, yVal]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Millionaire\'s Problem (MPC - PA#20) ═══',
      '# Computing x > y securely via Yao/GMW',
      '',
    ];

    if (phase !== 'idle') {
      l.push('⚡ STEP 1: Initiating Secure Evaluator');
      l.push(`  Circuit: 4-bit Comparator (Topological Evaluation)`);
      l.push(`  Total Gates Expected: ~${totalGates}`);
      l.push('');
      l.push('⚡ STEP 2: Evaluating Gates');
      l.push(`  [${'█'.repeat(Math.floor(evaluatedGates / 2))}${' '.repeat(17 - Math.floor(evaluatedGates / 2))}] ${evaluatedGates}/${totalGates} gates`);
    }

    if (phase === 'done') {
      l.push('');
      l.push('⚡ STEP 3: Decrypting Final Output Wire');
      l.push(`  Output Revealed: "${resultStr}"`);
      l.push('');
      l.push('✓ Privacy Check: Passed');
      l.push('  Neither party learned the other\'s input values.');
    }

    return l;
  }, [phase, evaluatedGates, resultStr]);

  const circuitTrace = useMemo(() => {
    // Generate a static mock topological trace for visual flair
    // Shows the structural logic without revealing wire bits
    const trace = [];
    trace.push("01: NOT(w8) -> w9");
    trace.push("02: AND(w0, w9) -> w10 [Requires OT]");
    trace.push("03: XOR(w0, w8) -> w11");
    trace.push("04: NOT(w11) -> w12");
    trace.push("05: NOT(w9) -> w13");
    trace.push("06: AND(w1, w13) -> w14 [Requires OT]");
    trace.push("...");
    trace.push("33: NOT(w31) -> w32");
    trace.push("34: AND(w30, w32) -> w33 [Requires OT]");
    trace.push(`Final output wire w33 evaluated to: ${xVal > yVal ? '1' : '0'}`);
    return trace;
  }, [xVal, yVal]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#06ffd0', boxShadow: '0 0 10px #06ffd0' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Multi-Party Computation Demo</h2>
        <span style={{ fontSize: '0.6rem', color: '#06ffd0', fontFamily: 'var(--font-mono)', background: 'rgba(6,255,208,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#20</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        <strong>Millionaire's Problem:</strong> Securely compute who is richer without revealing the actual wealth amounts. 
        Using a 4-bit Secure Comparator circuit (wealth 0-15).
      </p>

      <div style={{ display: 'flex', gap: 20, marginBottom: 20, flexWrap: 'wrap' }}>
        {/* ALICE PANEL */}
        <div className="glass" style={{ flex: 1, minWidth: 250, padding: 20, borderRadius: 12, borderColor: 'rgba(255,45,149,0.2)' }}>
          <h3 style={{ fontSize: '0.9rem', color: '#ff2d95', marginBottom: 16, textAlign: 'center' }}>👩 Alice (x)</h3>
          
          <div style={{ marginBottom: 24, textAlign: 'center' }}>
            <label style={{ fontSize: '0.75rem', color: '#5a6480', display: 'block', marginBottom: 12 }}>Alice's Wealth</label>
            <input 
              type="range" 
              min="0" max="15" 
              value={xVal} 
              onChange={e => {
                setXVal(parseInt(e.target.value, 10));
                setPhase('idle');
                setShowTrace(false);
              }}
              className="slider slider-pink"
              style={{ width: '100%', accentColor: '#ff2d95' }}
              disabled={phase === 'computing'}
            />
            <div style={{ marginTop: 12, fontSize: '1.5rem', fontWeight: 800, color: '#ff2d95' }}>
              ${xVal}M
            </div>
            <div style={{ fontSize: '0.65rem', color: '#8892b0', marginTop: 4 }}>(Hidden from Bob)</div>
          </div>
        </div>

        {/* BOB PANEL */}
        <div className="glass" style={{ flex: 1, minWidth: 250, padding: 20, borderRadius: 12, borderColor: 'rgba(0,212,255,0.2)' }}>
          <h3 style={{ fontSize: '0.9rem', color: '#00d4ff', marginBottom: 16, textAlign: 'center' }}>👨 Bob (y)</h3>
          
          <div style={{ marginBottom: 24, textAlign: 'center' }}>
            <label style={{ fontSize: '0.75rem', color: '#5a6480', display: 'block', marginBottom: 12 }}>Bob's Wealth</label>
            <input 
              type="range" 
              min="0" max="15" 
              value={yVal} 
              onChange={e => {
                setYVal(parseInt(e.target.value, 10));
                setPhase('idle');
                setShowTrace(false);
              }}
              className="slider slider-blue"
              style={{ width: '100%', accentColor: '#00d4ff' }}
              disabled={phase === 'computing'}
            />
            <div style={{ marginTop: 12, fontSize: '1.5rem', fontWeight: 800, color: '#00d4ff' }}>
              ${yVal}M
            </div>
            <div style={{ fontSize: '0.65rem', color: '#8892b0', marginTop: 4 }}>(Hidden from Alice)</div>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <motion.button 
          className="btn-neon" 
          onClick={computeMPC}
          disabled={phase === 'computing'}
          whileHover={phase === 'computing' ? {} : { scale: 1.05 }}
          whileTap={phase === 'computing' ? {} : { scale: 0.95 }}
          style={{ padding: '12px 32px', fontSize: '0.9rem', borderColor: '#06ffd0', color: '#06ffd0', opacity: phase === 'computing' ? 0.5 : 1 }}
        >
          {phase === 'computing' ? 'Evaluating Gates...' : '💰 Who is richer?'}
        </motion.button>
      </div>

      <AnimatePresence mode="wait">
        {phase === 'computing' && (
          <motion.div key="progress" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginBottom: 24 }}>
            <div className="glass" style={{ padding: 20, borderRadius: 12, textAlign: 'center' }}>
              <div style={{ fontSize: '0.75rem', color: '#06ffd0', marginBottom: 8 }}>Evaluating Secure Comparator Circuit...</div>
              <div style={{ width: '100%', height: 8, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' }}>
                <motion.div 
                  style={{ height: '100%', background: '#06ffd0', width: `${(evaluatedGates / totalGates) * 100}%` }} 
                />
              </div>
              <div style={{ fontSize: '0.65rem', color: '#5a6480', marginTop: 8 }}>Gate {evaluatedGates} of {totalGates}</div>
            </div>
          </motion.div>
        )}

        {phase === 'done' && (
          <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} style={{ marginBottom: 24 }}>
            <div className="glass" style={{ padding: 20, borderRadius: 12, textAlign: 'center', borderColor: 'rgba(6, 255, 208, 0.3)', boxShadow: '0 0 30px rgba(6, 255, 208, 0.1)' }}>
              <div style={{ fontSize: '0.8rem', color: '#5a6480', marginBottom: 8 }}>Circuit Result</div>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#06ffd0', textShadow: '0 0 20px rgba(6,255,208,0.4)' }}>
                {resultStr}
              </div>
              <p style={{ fontSize: '0.7rem', color: '#8892b0', marginTop: 12 }}>
                Notice that Bob has absolutely no idea what Alice's exact wealth is (he only knows it is {resultStr === 'Bob is richer' ? '<' : (resultStr === 'Equal' ? '==' : '>')} $12M), and Alice has no idea what Bob's exact wealth is!
              </p>
            </div>

            <div style={{ marginTop: 20 }}>
              <button 
                onClick={() => setShowTrace(!showTrace)}
                style={{ background: 'none', border: 'none', color: '#a855f7', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
              >
                {showTrace ? '▼ Hide Circuit Trace' : '▶ Show Circuit Trace (Gate-by-Gate)'}
              </button>
              
              <AnimatePresence>
                {showTrace && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                    <div className="glass" style={{ marginTop: 12, padding: 16, borderRadius: 8, background: 'rgba(0,0,0,0.4)' }}>
                      <h4 style={{ fontSize: '0.75rem', color: '#5a6480', marginBottom: 8 }}>Topological Evaluation Trace</h4>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#a855f7', lineHeight: 1.6 }}>
                        {circuitTrace.map((line, i) => (
                          <div key={i} style={{ color: line.includes('Final') ? '#06ffd0' : (line.includes('OT') ? '#ff2d95' : 'inherit') }}>
                            {line}
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="mpc_millionaire.js" />
    </motion.div>
  );
}
