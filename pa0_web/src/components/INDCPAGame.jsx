import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { mockAES, hex, randomBytes } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function INDCPAGame({ seedHex }) {
  const [m0, setM0] = useState('Attack at dawn');
  const [m1, setM1] = useState('Defend the fort');
  const [challengeActive, setChallengeActive] = useState(false);
  const [challengeBit, setChallengeBit] = useState(null);
  const [challengeCipher, setChallengeCipher] = useState('');
  const [guess, setGuess] = useState(null);
  const [results, setResults] = useState([]);
  const [totalGames, setTotalGames] = useState(0);
  const [wins, setWins] = useState(0);
  const key = seedHex || 'deadbeefcafebabe';

  const startChallenge = useCallback(() => {
    const b = Math.random() < 0.5 ? 0 : 1;
    const message = b === 0 ? m0 : m1;
    const msgHex = Array.from(new TextEncoder().encode(message)).map(x => x.toString(16).padStart(2, '0')).join('');
    const iv = hex(randomBytes(8));
    const cipher = mockAES(key, iv + msgHex.slice(0, 16));
    setChallengeBit(b); setChallengeCipher(iv + cipher);
    setChallengeActive(true); setGuess(null);
  }, [m0, m1, key]);

  const makeGuess = useCallback((g) => {
    if (!challengeActive) return;
    setGuess(g);
    const correct = g === challengeBit;
    setResults(prev => [{ guess: g, actual: challengeBit, correct, cipher: challengeCipher }, ...prev].slice(0, 20));
    setTotalGames(prev => prev + 1);
    if (correct) setWins(prev => prev + 1);
    setChallengeActive(false);
  }, [challengeActive, challengeBit, challengeCipher]);

  const advantage = totalGames > 0 ? Math.abs((wins / totalGames) - 0.5) : 0;

  const terminalLines = useMemo(() => {
    const l = ['# ═══ IND-CPA Security Game ═══', '', `→ Key: 0x${key.slice(0, 16)}`, `→ m₀ = "${m0}"`, `→ m₁ = "${m1}"`, ''];
    if (challengeActive) { l.push('⚡ CHALLENGE ACTIVE:', `  c* = 0x${challengeCipher.slice(0, 32)}...`, '  Waiting for guess...'); }
    else if (guess !== null) { l.push(`→ Guess: b'=${guess}`, `→ Actual: b=${results[0]?.actual}`, results[0]?.correct ? '✓ CORRECT!' : '✗ INCORRECT!'); }
    l.push('', `⚡ Stats: ${wins}/${totalGames} (${totalGames > 0 ? ((wins/totalGames)*100).toFixed(1) : 0}%)`, `  Advantage: ${advantage.toFixed(4)}`, '✓ IND-CPA requires advantage ≤ negl(n)');
    return l;
  }, [key, m0, m1, challengeActive, challengeCipher, guess, results, wins, totalGames, advantage]);

  const StatBox = ({ label, value, color }) => (
    <motion.div className="glass" style={{ flex: 1, minWidth: 120, padding: 14, borderRadius: 10, textAlign: 'center' }}>
      <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</div>
      <motion.div key={value} initial={{ scale: 1.3 }} animate={{ scale: 1 }} style={{ fontSize: '1.6rem', fontWeight: 800, color }}>{value}</motion.div>
    </motion.div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff2d95', boxShadow: '0 0 10px #ff2d95' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>IND-CPA Game Simulator</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Play as the adversary — submit two messages, receive an encryption of one, guess which.
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#06ffd0', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>m₀</label>
          <input className="input-neon" value={m0} onChange={e => setM0(e.target.value)} disabled={challengeActive} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#ff2d95', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>m₁</label>
          <input className="input-neon" value={m1} onChange={e => setM1(e.target.value)} disabled={challengeActive} />
        </div>
      </div>

      <div className="glass" style={{ padding: 20, borderRadius: 12, marginBottom: 16, borderColor: challengeActive ? 'rgba(255,45,149,0.3)' : 'rgba(0,212,255,0.1)' }}>
        {!challengeActive && guess === null && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.85rem', color: '#8892b0', marginBottom: 16 }}>Submit two messages, then guess which was encrypted.</div>
            <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={startChallenge} style={{ padding: '12px 32px', fontSize: '0.9rem' }}>
              🎮 Start Challenge
            </motion.button>
          </div>
        )}
        {!challengeActive && guess !== null && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} style={{ textAlign: 'center' }}>
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} style={{ fontSize: '2.5rem', marginBottom: 8 }}>{results[0]?.correct ? '🎯' : '❌'}</motion.div>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: results[0]?.correct ? '#00ff88' : '#ff4757', marginBottom: 6 }}>{results[0]?.correct ? 'Correct!' : 'Wrong!'}</div>
            <div style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 14 }}>Encrypted m{results[0]?.actual}. You guessed m{guess}.</div>
            <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={startChallenge} style={{ padding: '10px 28px' }}>🔄 Next</motion.button>
          </motion.div>
        )}
        {challengeActive && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <motion.div animate={{ opacity: [0.7, 1, 0.7] }} transition={{ duration: 2, repeat: Infinity }} style={{ fontSize: '0.7rem', color: '#ffd700', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>⟳ CHALLENGE CIPHERTEXT</motion.div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#ffd700', background: 'rgba(0,0,0,0.4)', padding: '12px 16px', borderRadius: 8, border: '1px solid rgba(255,215,0,0.2)', wordBreak: 'break-all', boxShadow: '0 0 20px rgba(255,215,0,0.1)' }}>
                c* = 0x{challengeCipher}
              </div>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#f0f4ff', textAlign: 'center', marginBottom: 14 }}>Which message was encrypted?</div>
            <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
              <motion.button className="btn-neon" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} onClick={() => makeGuess(0)} style={{ padding: '14px 36px', fontSize: '0.95rem', borderColor: 'rgba(6,255,208,0.4)', color: '#06ffd0', background: 'rgba(6,255,208,0.08)' }}>b' = 0 (m₀)</motion.button>
              <motion.button className="btn-neon-pink" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} onClick={() => makeGuess(1)} style={{ padding: '14px 36px', fontSize: '0.95rem' }}>b' = 1 (m₁)</motion.button>
            </div>
          </motion.div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <StatBox label="GAMES" value={totalGames} color="#00d4ff" />
        <StatBox label="WIN RATE" value={totalGames > 0 ? `${((wins/totalGames)*100).toFixed(0)}%` : '—'} color={totalGames > 0 ? (wins/totalGames > 0.6 ? '#00ff88' : '#ffd700') : '#5a6480'} />
        <StatBox label="ADVANTAGE" value={advantage.toFixed(3)} color={advantage > 0.2 ? '#ff4757' : '#00ff88'} />
      </div>

      {results.length > 0 && (
        <div className="glass" style={{ padding: 12, borderRadius: 10, marginBottom: 16, maxHeight: 150, overflowY: 'auto' }}>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>HISTORY</div>
          {results.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, padding: '3px 0', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#8892b0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
              <span style={{ color: r.correct ? '#00ff88' : '#ff4757' }}>{r.correct ? '✓' : '✗'}</span>
              <span>g={r.guess} b={r.actual}</span>
              <span style={{ color: '#5a6480', fontSize: '0.6rem' }}>0x{r.cipher?.slice(0, 12)}…</span>
            </div>
          ))}
        </div>
      )}
      <TerminalOutput lines={terminalLines} title="ind_cpa_game.js" />
    </motion.div>
  );
}
