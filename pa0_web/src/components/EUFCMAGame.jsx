import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { hashStr, modPow } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

const badge = (color, text) => (
  <span style={{
    display: 'inline-block', padding: '2px 8px', borderRadius: 4,
    background: `${color}22`, border: `1px solid ${color}66`,
    color, fontSize: '0.65rem', fontWeight: 700, fontFamily: 'var(--font-mono)'
  }}>{text}</span>
);

export default function EUFCMAGame() {
  const [keys] = useState(() => {
    // Generate RSA keypair with e=7 for sigs
    const p = 509, q = 503;
    const N = p * q; // 256027
    const phi = (p - 1) * (q - 1); // 255016
    const e = 7; 
    let [old_r, r] = [e, phi];
    let [old_s, s] = [1, 0];
    while (r !== 0) {
      const qq = Math.floor(old_r / r);
      [old_r, r] = [r, old_r - qq * r];
      [old_s, s] = [s, old_s - qq * s];
    }
    const d = ((old_s % phi) + phi) % phi;
    return { p, q, N, e, d };
  });

  const [mode, setMode] = useState('hash'); // 'hash' | 'raw'
  const [queriedMessages, setQueriedMessages] = useState(new Set());
  const [queriesList, setQueriesList] = useState([]);
  const [queryInput, setQueryInput] = useState('');
  
  const [forgeryMsg, setForgeryMsg] = useState('');
  const [forgerySig, setForgerySig] = useState('');
  const [gameResult, setGameResult] = useState(null);

  const MAX_QUERIES = 50;

  const resetGame = useCallback((newMode) => {
    setMode(newMode);
    setQueriedMessages(new Set());
    setQueriesList([]);
    setQueryInput('');
    setForgeryMsg('');
    setForgerySig('');
    setGameResult(null);
  }, []);

  const askOracle = useCallback(() => {
    const m = queryInput.trim();
    if (!m) return;
    if (queriesList.length >= MAX_QUERIES) return;

    let sig;
    if (mode === 'raw') {
      const val = parseInt(m, 10);
      if (isNaN(val)) {
        alert("For Raw RSA, please enter integer messages only.");
        return;
      }
      sig = Number(modPow(val, keys.d, keys.N));
    } else {
      const h = Math.abs(hashStr(m)) % keys.N;
      sig = Number(modPow(h, keys.d, keys.N));
    }

    setQueriedMessages(prev => new Set(prev).add(m));
    setQueriesList(prev => [...prev, { m, sig }]);
    setQueryInput('');
  }, [queryInput, queriesList.length, mode, keys]);

  const submitForgery = useCallback(() => {
    const mStar = forgeryMsg.trim();
    const sigStar = parseInt(forgerySig, 10);

    if (!mStar || isNaN(sigStar)) {
      setGameResult({ status: 'error', msg: 'Please enter a valid message and integer signature.' });
      return;
    }

    if (queriedMessages.has(mStar)) {
      setGameResult({ status: 'trivial', msg: `Trivial Forgery! You already asked the oracle to sign "${mStar}". You must forge a signature for a NEW message.` });
      return;
    }

    let isValid = false;
    if (mode === 'raw') {
      const val = parseInt(mStar, 10);
      if (isNaN(val)) {
        setGameResult({ status: 'error', msg: 'For Raw RSA, m* must be an integer.' });
        return;
      }
      const verifyLhs = Number(modPow(sigStar, keys.e, keys.N));
      isValid = verifyLhs === (val % keys.N);
    } else {
      const h = Math.abs(hashStr(mStar)) % keys.N;
      const verifyLhs = Number(modPow(sigStar, keys.e, keys.N));
      isValid = verifyLhs === h;
    }

    if (isValid) {
      setGameResult({ status: 'win', msg: `SUCCESS! You forged a valid signature for "${mStar}". You broke EUF-CMA security!` });
    } else {
      setGameResult({ status: 'lose', msg: `FAIL: Invalid signature. Verify(${mStar}, ${sigStar}) = false.` });
    }
  }, [forgeryMsg, forgerySig, queriedMessages, mode, keys]);

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ EUF-CMA Security Game ═══',
      `# Mode: ${mode === 'raw' ? 'Raw RSA (Vulnerable)' : 'Hash-then-Sign (Secure)'}`,
      `→ Public Key: (N=${keys.N}, e=${keys.e})`,
      `→ Oracle Queries: ${queriesList.length} / ${MAX_QUERIES}`,
    ];
    if (queriesList.length > 0) {
      const last = queriesList[queriesList.length - 1];
      l.push(`→ Oracle signed: "${last.m}" -> ${last.sig}`);
    }
    if (gameResult) {
      l.push('', `# Forgery Attempt: m*="${forgeryMsg}", σ*=${forgerySig}`);
      l.push(`  Result: ${gameResult.status.toUpperCase()} - ${gameResult.msg}`);
    }
    return l;
  }, [mode, keys, queriesList, gameResult, forgeryMsg, forgerySig]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>EUF-CMA Security Game</h2>
        <span style={{ fontSize: '0.6rem', color: '#a855f7', fontFamily: 'var(--font-mono)', background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#15</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        <strong>Existential Unforgeability under Chosen Message Attack (EUF-CMA)</strong>. 
        You are the adversary. You can ask the oracle to sign up to 50 messages of your choice. 
        To win, you must output a valid signature <span style={{ fontFamily: 'var(--font-mono)' }}>(m*, σ*)</span> for a message <strong>you did not query</strong>.
      </p>

      {/* Mode toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <motion.button className={mode === 'hash' ? 'tab-button active' : 'tab-button'} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => resetGame('hash')}>
          🛡️ Hash-then-Sign (Provably Secure)
        </motion.button>
        <motion.button className={mode === 'raw' ? 'tab-button active' : 'tab-button'} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => resetGame('raw')}>
          ⚠️ Raw RSA (Vulnerable)
        </motion.button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        {/* ── ORACLE ── */}
        <div className="glass" style={{ padding: 16, borderRadius: 12, borderColor: 'rgba(168,85,247,0.2)' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#a855f7', marginBottom: 12 }}>🔮 Signing Oracle</div>
          <div style={{ fontSize: '0.7rem', color: '#8892b0', marginBottom: 12 }}>
            Queries used: <strong style={{ color: '#f0f4ff' }}>{queriesList.length} / {MAX_QUERIES}</strong>
          </div>
          
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <input className="input-neon" value={queryInput} onChange={e => setQueryInput(e.target.value)}
              placeholder={mode === 'raw' ? "Enter integer..." : "Enter message..."} 
              onKeyDown={e => e.key === 'Enter' && askOracle()}
              style={{ flex: 1 }} />
            <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={askOracle} disabled={queriesList.length >= MAX_QUERIES}>
              Sign
            </motion.button>
          </div>

          <div style={{ maxHeight: 150, overflowY: 'auto', background: 'rgba(0,0,0,0.2)', padding: 10, borderRadius: 8 }}>
            {queriesList.length === 0 ? (
              <div style={{ fontSize: '0.7rem', color: '#5a6480', fontStyle: 'italic', textAlign: 'center' }}>No queries yet</div>
            ) : (
              queriesList.map((q, i) => (
                <div key={i} style={{ fontSize: '0.65rem', fontFamily: 'var(--font-mono)', borderBottom: '1px solid rgba(255,255,255,0.05)', padding: '4px 0' }}>
                  <span style={{ color: '#5a6480' }}>[{i+1}] </span>
                  <span style={{ color: '#06ffd0' }}>m=</span><span style={{ color: '#f0f4ff' }}>{q.m}</span>
                  <span style={{ color: '#5a6480' }}> → </span>
                  <span style={{ color: '#ffd700' }}>σ={q.sig}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ── FORGERY SUBMISSION ── */}
        <div className="glass" style={{ padding: 16, borderRadius: 12, borderColor: 'rgba(255,107,53,0.2)' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ff6b35', marginBottom: 12 }}>🕵️ Submit Forgery</div>
          <div style={{ fontSize: '0.7rem', color: '#8892b0', marginBottom: 12 }}>
            Output <span style={{ fontFamily: 'var(--font-mono)' }}>(m*, σ*)</span>. The message <span style={{ fontFamily: 'var(--font-mono)' }}>m*</span> must NOT be in the oracle list!
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Target Message m*</label>
            <input className="input-neon" value={forgeryMsg} onChange={e => setForgeryMsg(e.target.value)}
              placeholder={mode === 'raw' ? "e.g. 77" : "Target message"} />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: '0.65rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>Forged Signature σ*</label>
            <input className="input-neon" value={forgerySig} onChange={e => setForgerySig(e.target.value)}
              placeholder="e.g. 12345" />
          </div>

          <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={submitForgery} style={{ width: '100%', padding: '10px 0' }}>
            💥 Submit Forgery
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {gameResult && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, textAlign: 'center',
              borderColor: gameResult.status === 'win' ? 'rgba(255,71,87,0.4)' : gameResult.status === 'trivial' ? 'rgba(255,215,0,0.4)' : 'rgba(0,255,136,0.4)',
              boxShadow: gameResult.status === 'win' ? '0 0 20px rgba(255,71,87,0.1)' : 'none' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>
              {gameResult.status === 'win' ? '💀' : gameResult.status === 'trivial' ? '⚠️' : '🛡️'}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: gameResult.status === 'win' ? '#ff4757' : gameResult.status === 'trivial' ? '#ffd700' : '#00ff88', marginBottom: 8 }}>
              {gameResult.msg}
            </div>
            {gameResult.status === 'win' && mode === 'raw' && (
              <div style={{ fontSize: '0.73rem', color: '#b0bec5' }}>
                Because you are playing in <strong>Raw RSA</strong> mode, the math is multiplicatively homomorphic. 
                You likely queried the oracle for factors of m* and multiplied their signatures! This is exactly how you break EUF-CMA in raw RSA.
              </div>
            )}
            {gameResult.status !== 'win' && mode === 'hash' && gameResult.status !== 'error' && (
              <div style={{ fontSize: '0.73rem', color: '#b0bec5' }}>
                Because you are playing in <strong>Hash-then-Sign</strong> mode, multiplicative forgery fails. 
                The hash function acts as a Random Oracle, breaking the homomorphic property. It is computationally infeasible to forge a valid signature!
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="euf_cma_game.js" />
    </motion.div>
  );
}
