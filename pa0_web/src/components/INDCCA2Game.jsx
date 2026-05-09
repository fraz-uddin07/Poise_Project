import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { mockAES, hex, randomBytes, toHex32, hashStr, xorHex } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

// --- Simulated signcryption primitives (client-side, for animation) ---

function mockElGamalEnc(pk, m) {
  const r = hex(randomBytes(4));
  const c1 = toHex32(hashStr('g^r_' + r + pk));
  const c2 = toHex32(hashStr('m*h^r_' + m + r + pk));
  return { c1, c2, r };
}

function mockRSASign(sk, data) {
  return toHex32(hashStr('sig_' + sk + data));
}

function mockRSAVerify(vk, data, sigma) {
  const expected = toHex32(hashStr('sig_' + vk + data));
  return expected === sigma;
}

// Simulated Encrypt-then-Sign (PA#17 signcryption)
function mockSigncrypt(pkEnc, skSign, m) {
  const { c1, c2, r } = mockElGamalEnc(pkEnc, m);
  const ceBytes = c1 + c2;
  const sigma = mockRSASign(skSign, ceBytes);
  return { c1, c2, sigma, ceBytes, r };
}

function mockVerifyDecrypt(skEnc, vkSign, c1, c2, sigma) {
  const ceBytes = c1 + c2;
  const valid = mockRSAVerify(vkSign, ceBytes, sigma);
  if (!valid) return { valid: false, m: null };
  const m = toHex32(hashStr('dec_' + skEnc + c1 + c2));
  return { valid: true, m };
}

// -----------------------------------------------------------------------

export default function INDCCA2Game() {
  const [m0, setM0] = useState('Transfer $100');
  const [m1, setM1] = useState('Transfer $999');
  const [phase, setPhase] = useState('idle');  // idle | challenge | tamper | guess | result
  const [challengeBit, setChallengeBit] = useState(null);
  const [challengeData, setChallengeData] = useState(null);
  const [tamperResult, setTamperResult] = useState(null);
  const [guess, setGuess] = useState(null);
  const [results, setResults] = useState([]);
  const [totalGames, setTotalGames] = useState(0);
  const [wins, setWins] = useState(0);
  const [tampersBlocked, setTampersBlocked] = useState(0);
  const [totalTampers, setTotalTampers] = useState(0);

  // Generate fresh keys each game
  const [keys] = useState(() => ({
    pkEnc: hex(randomBytes(8)),
    skEnc: hex(randomBytes(8)),
    skSign: hex(randomBytes(8)),
    vkSign: hex(randomBytes(8)),
  }));

  const startChallenge = useCallback(() => {
    const b = Math.random() < 0.5 ? 0 : 1;
    const message = b === 0 ? m0 : m1;
    const msgHex = Array.from(new TextEncoder().encode(message))
      .map(x => x.toString(16).padStart(2, '0')).join('');
    const ct = mockSigncrypt(keys.pkEnc, keys.skSign, msgHex);
    setChallengeBit(b);
    setChallengeData(ct);
    setTamperResult(null);
    setGuess(null);
    setPhase('challenge');
  }, [m0, m1, keys]);

  const tryTamper = useCallback(() => {
    if (!challengeData) return;
    setTotalTampers(prev => prev + 1);

    // Adversary modifies c2 (multiplicative malleability attempt)
    const origC2 = challengeData.c2;
    const tampered = toHex32((parseInt(origC2, 16) ^ 0x42) >>> 0);

    // Verify-then-Decrypt rejects because signature doesn't match
    const result = mockVerifyDecrypt(
      keys.skEnc, keys.skSign,
      challengeData.c1, tampered, challengeData.sigma
    );

    setTamperResult({
      originalC2: origC2,
      tamperedC2: tampered,
      signatureValid: result.valid,
      decryptionResult: result.valid ? result.m : '⊥ (REJECTED)',
      elGamalDecryptionResult: '2 × m (MALLEABILITY SUCCESS)',
    });

    if (!result.valid) {
      setTampersBlocked(prev => prev + 1);
    }

    setPhase('tamper');
  }, [challengeData, keys]);

  const proceedToGuess = useCallback(() => {
    setPhase('guess');
  }, []);

  const makeGuess = useCallback((g) => {
    setGuess(g);
    const correct = g === challengeBit;
    setResults(prev => [{
      guess: g,
      actual: challengeBit,
      correct,
      c1: challengeData?.c1,
      tampered: tamperResult !== null,
      blocked: tamperResult?.signatureValid === false,
    }, ...prev].slice(0, 20));
    setTotalGames(prev => prev + 1);
    if (correct) setWins(prev => prev + 1);
    setPhase('result');
  }, [challengeBit, challengeData, tamperResult]);

  const advantage = totalGames > 0 ? Math.abs((wins / totalGames) - 0.5) : 0;

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ IND-CCA2 Security Game (PA#17) ═══',
      '# Encrypt-then-Sign: ElGamal + RSA Signature',
      '',
      `→ pk_enc: 0x${keys.pkEnc.slice(0, 12)}...`,
      `→ vk_sign: 0x${keys.vkSign.slice(0, 12)}...`,
      `→ m₀ = "${m0}"`,
      `→ m₁ = "${m1}"`,
      '',
    ];

    if (phase === 'challenge' && challengeData) {
      l.push('⚡ CHALLENGE CIPHERTEXT (signcrypted):');
      l.push(`  c₁ = 0x${challengeData.c1}`);
      l.push(`  c₂ = 0x${challengeData.c2}`);
      l.push(`  σ  = 0x${challengeData.sigma}`);
      l.push('', '→ You may tamper with the ciphertext or guess directly.');
    }

    if (phase === 'tamper' && tamperResult) {
      l.push('🔧 TAMPER ATTEMPT:');
      l.push(`  Original c₂: 0x${tamperResult.originalC2}`);
      l.push(`  Modified c₂: 0x${tamperResult.tamperedC2}`);
      l.push('');
      l.push('  [Plain ElGamal]');
      l.push(`    Decryption oracle: ${tamperResult.elGamalDecryptionResult}`);
      l.push('    ⚠️ Info leaked!');
      l.push('');
      l.push('  [Encrypt-then-Sign]');
      l.push(`    Signature valid? ${tamperResult.signatureValid ? 'YES ⚠️' : 'NO ✓'}`);
      l.push(`    Decryption oracle: ${tamperResult.decryptionResult}`);
      l.push('    ✓ Signature rejected — no information gained!');
    }

    if (phase === 'result' && guess !== null) {
      const r = results[0];
      l.push(`→ Your guess: b' = ${guess}`);
      l.push(`→ Actual bit: b  = ${r?.actual}`);
      l.push(r?.correct ? '🎯 CORRECT!' : '❌ INCORRECT!');
      if (r?.tampered) l.push(`  (tamper was ${r?.blocked ? 'BLOCKED ✓' : 'allowed ⚠️'})`);
    }

    l.push('');
    l.push(`⚡ Stats: ${wins}/${totalGames} (${totalGames > 0 ? ((wins/totalGames)*100).toFixed(1) : 0}%)`);
    l.push(`  Advantage: ${advantage.toFixed(4)}`);
    l.push(`  Tampers blocked: ${tampersBlocked}/${totalTampers}`);
    l.push('✓ IND-CCA2 requires advantage ≤ negl(n)');
    l.push('  → Signature check prevents ciphertext malleability');

    return l;
  }, [keys, m0, m1, phase, challengeData, tamperResult, guess, results, wins, totalGames, advantage, tampersBlocked, totalTampers]);

  const StatBox = ({ label, value, color }) => (
    <motion.div className="glass" style={{ flex: 1, minWidth: 100, padding: 14, borderRadius: 10, textAlign: 'center' }}>
      <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>{label}</div>
      <motion.div key={value} initial={{ scale: 1.3 }} animate={{ scale: 1 }} style={{ fontSize: '1.6rem', fontWeight: 800, color }}>{value}</motion.div>
    </motion.div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>IND-CCA2 Game Simulator</h2>
        <span style={{ fontSize: '0.6rem', color: '#a855f7', fontFamily: 'var(--font-mono)', background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#17</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Play as the CCA2 adversary — submit two messages, receive a <strong>signcrypted</strong> challenge.
        Try tampering with the ciphertext (the signature will block you!), then guess which message was encrypted.
      </p>

      {/* Message inputs */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#06ffd0', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>m₀</label>
          <input className="input-neon" value={m0} onChange={e => setM0(e.target.value)} disabled={phase !== 'idle' && phase !== 'result'} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#ff2d95', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>m₁</label>
          <input className="input-neon" value={m1} onChange={e => setM1(e.target.value)} disabled={phase !== 'idle' && phase !== 'result'} />
        </div>
      </div>

      {/* Main game area */}
      <div className="glass" style={{
        padding: 20, borderRadius: 12, marginBottom: 16,
        borderColor: phase === 'challenge' ? 'rgba(168,85,247,0.3)'
          : phase === 'tamper' ? 'rgba(255,45,149,0.3)'
          : 'rgba(0,212,255,0.1)',
      }}>
        <AnimatePresence mode="wait">
          {/* IDLE */}
          {phase === 'idle' && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.85rem', color: '#8892b0', marginBottom: 16 }}>
                Submit two messages. The challenger will <span style={{ color: '#a855f7' }}>signcrypt</span> one using Encrypt-then-Sign (ElGamal + RSA Signature).
              </div>
              <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={startChallenge}
                style={{ padding: '12px 32px', fontSize: '0.9rem', borderColor: '#a855f7', color: '#a855f7', background: 'rgba(168,85,247,0.08)' }}>
                🔒 Start CCA2 Challenge
              </motion.button>
            </motion.div>
          )}

          {/* CHALLENGE — show ciphertext, offer tamper or guess */}
          {phase === 'challenge' && challengeData && (
            <motion.div key="challenge" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              
              <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
                {/* Vulnerable Plain ElGamal */}
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.7rem', color: '#ff4757', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    ⚠️ PLAIN ELGAMAL
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', background: 'rgba(0,0,0,0.4)', padding: '14px 16px', borderRadius: 8, border: '1px solid rgba(255,71,87,0.2)', wordBreak: 'break-all', boxShadow: '0 0 20px rgba(255,71,87,0.1)', textAlign: 'left' }}>
                    <div><span style={{ color: '#5a6480' }}>c₁ =</span> <span style={{ color: '#ffd700' }}>0x{challengeData.c1}</span></div>
                    <div><span style={{ color: '#5a6480' }}>c₂ =</span> <span style={{ color: '#ffd700' }}>0x{challengeData.c2}</span></div>
                  </div>
                </div>

                {/* Secure Signcryption */}
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <motion.div animate={{ opacity: [0.7, 1, 0.7] }} transition={{ duration: 2, repeat: Infinity }}
                    style={{ fontSize: '0.7rem', color: '#a855f7', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                    🛡️ SIGNCRYPTED (CCA2)
                  </motion.div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', background: 'rgba(0,0,0,0.4)', padding: '14px 16px', borderRadius: 8, border: '1px solid rgba(168,85,247,0.2)', wordBreak: 'break-all', boxShadow: '0 0 20px rgba(168,85,247,0.1)', textAlign: 'left' }}>
                    <div><span style={{ color: '#5a6480' }}>c₁ =</span> <span style={{ color: '#ffd700' }}>0x{challengeData.c1}</span></div>
                    <div><span style={{ color: '#5a6480' }}>c₂ =</span> <span style={{ color: '#ffd700' }}>0x{challengeData.c2}</span></div>
                    <div style={{ marginTop: 4, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                      <span style={{ color: '#5a6480' }}>σ  =</span> <span style={{ color: '#06ffd0' }}>0x{challengeData.sigma}</span>
                      <span style={{ fontSize: '0.6rem', color: '#5a6480', marginLeft: 8 }}>(RSA sig)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.85rem', color: '#f0f4ff', textAlign: 'center', marginBottom: 14 }}>
                As a CCA2 adversary, you have access to a <span style={{ color: '#ff2d95' }}>decryption oracle</span>.
              </div>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <motion.button className="btn-neon-pink" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={tryTamper} style={{ padding: '12px 28px', fontSize: '0.85rem' }}>
                  🔧 Tamper & Query Oracle
                </motion.button>
                <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={proceedToGuess} style={{ padding: '12px 28px', fontSize: '0.85rem' }}>
                  🎯 Skip to Guess
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* TAMPER — show rejection, then proceed */}
          {phase === 'tamper' && tamperResult && (
            <motion.div key="tamper" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              
              <div style={{ fontFamily: 'var(--font-mono)', textAlign: 'center', fontSize: '0.72rem', background: 'rgba(0,0,0,0.4)', padding: 10, borderRadius: 8, marginBottom: 16 }}>
                <span style={{ color: '#5a6480' }}>Original c₂: </span><span style={{ color: '#ffd700' }}>0x{tamperResult.originalC2}</span>
                <br/>
                <span style={{ color: '#5a6480' }}>Tampered c₂: </span><span style={{ color: '#ff4757' }}>0x{tamperResult.tamperedC2}</span>
                <span style={{ color: '#ff4757', fontSize: '0.6rem', marginLeft: 6 }}>← XOR 0x42</span>
              </div>

              <div style={{ display: 'flex', gap: 20, marginBottom: 16 }}>
                {/* Plain ElGamal Result */}
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>⚠️</div>
                  <div style={{ fontSize: '1rem', fontWeight: 700, color: '#ffd700', marginBottom: 8 }}>
                    Plain ElGamal
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', background: 'rgba(0,0,0,0.4)', padding: 14, borderRadius: 8, border: '1px solid rgba(255,215,0,0.2)', textAlign: 'left' }}>
                    <div>
                      <span style={{ color: '#5a6480' }}>Oracle output: </span>
                      <br/>
                      <span style={{ color: '#ffd700', fontWeight: 700 }}>{tamperResult.elGamalDecryptionResult}</span>
                    </div>
                    <div style={{ marginTop: 8, fontSize: '0.65rem', color: '#ff4757' }}>
                      Information leaked!
                    </div>
                  </div>
                </div>

                {/* Signcryption Result */}
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}
                    style={{ fontSize: '2.5rem', marginBottom: 8 }}>
                    🛡️
                  </motion.div>
                  <div style={{ fontSize: '1rem', fontWeight: 700, color: '#ff4757', marginBottom: 8 }}>
                    Encrypt-then-Sign
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', background: 'rgba(0,0,0,0.4)', padding: 14, borderRadius: 8, border: '1px solid rgba(255,45,149,0.2)', textAlign: 'left' }}>
                    <div style={{ marginBottom: 6 }}>
                      <span style={{ color: '#5a6480' }}>Signature check: </span>
                      <span style={{ color: '#ff4757', fontWeight: 700 }}>FAILED ✗</span>
                    </div>
                    <div>
                      <span style={{ color: '#5a6480' }}>Oracle output: </span>
                      <br/>
                      <span style={{ color: '#ff4757', fontWeight: 700 }}>{tamperResult.decryptionResult}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.78rem', color: '#8892b0', textAlign: 'center', marginBottom: 14 }}>
                The signature over the <em>original</em> ciphertext doesn't match the tampered one.
                <br />No information leaked — you must guess blindly.
              </div>

              <div style={{ textAlign: 'center' }}>
                <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={proceedToGuess} style={{ padding: '10px 28px' }}>
                  🎯 Proceed to Guess
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* GUESS */}
          {phase === 'guess' && (
            <motion.div key="guess" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div style={{ fontSize: '0.85rem', color: '#f0f4ff', textAlign: 'center', marginBottom: 14 }}>
                Which message was signcrypted?
              </div>
              <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
                <motion.button className="btn-neon" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
                  onClick={() => makeGuess(0)}
                  style={{ padding: '14px 36px', fontSize: '0.95rem', borderColor: 'rgba(6,255,208,0.4)', color: '#06ffd0', background: 'rgba(6,255,208,0.08)' }}>
                  b' = 0 (m₀)
                </motion.button>
                <motion.button className="btn-neon-pink" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
                  onClick={() => makeGuess(1)}
                  style={{ padding: '14px 36px', fontSize: '0.95rem' }}>
                  b' = 1 (m₁)
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* RESULT */}
          {phase === 'result' && (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} style={{ textAlign: 'center' }}>
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}
                style={{ fontSize: '2.5rem', marginBottom: 8 }}>
                {results[0]?.correct ? '🎯' : '❌'}
              </motion.div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: results[0]?.correct ? '#00ff88' : '#ff4757', marginBottom: 6 }}>
                {results[0]?.correct ? 'Correct!' : 'Wrong!'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 6 }}>
                Signcrypted m<sub>{results[0]?.actual}</sub>. You guessed m<sub>{guess}</sub>.
              </div>
              {results[0]?.tampered && (
                <div style={{ fontSize: '0.7rem', color: '#a855f7', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                  Tamper attempt was {results[0]?.blocked ? '🛡️ BLOCKED (no info gained)' : '⚠️ accepted'}
                </div>
              )}
              <motion.button className="btn-neon-purple" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={startChallenge} style={{ padding: '10px 28px', marginTop: 8 }}>
                🔄 Next Round
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <StatBox label="GAMES" value={totalGames} color="#00d4ff" />
        <StatBox label="WIN RATE" value={totalGames > 0 ? `${((wins/totalGames)*100).toFixed(0)}%` : '—'}
          color={totalGames > 0 ? (wins/totalGames > 0.6 ? '#00ff88' : '#ffd700') : '#5a6480'} />
        <StatBox label="ADVANTAGE" value={advantage.toFixed(3)}
          color={advantage > 0.2 ? '#ff4757' : '#00ff88'} />
        <StatBox label="TAMPERS BLOCKED" value={`${tampersBlocked}/${totalTampers}`}
          color={totalTampers > 0 ? '#a855f7' : '#5a6480'} />
      </div>

      {/* History */}
      {results.length > 0 && (
        <div className="glass" style={{ padding: 12, borderRadius: 10, marginBottom: 16, maxHeight: 150, overflowY: 'auto' }}>
          <div style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>HISTORY</div>
          {results.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, padding: '3px 0', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#8892b0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
              <span style={{ color: r.correct ? '#00ff88' : '#ff4757' }}>{r.correct ? '✓' : '✗'}</span>
              <span>g={r.guess} b={r.actual}</span>
              {r.tampered && <span style={{ color: '#a855f7', fontSize: '0.6rem' }}>🔧tampered</span>}
              {r.blocked && <span style={{ color: '#ff4757', fontSize: '0.6rem' }}>🛡️blocked</span>}
              <span style={{ color: '#5a6480', fontSize: '0.6rem' }}>0x{r.c1?.slice(0, 8)}…</span>
            </div>
          ))}
        </div>
      )}

      <TerminalOutput lines={terminalLines} title="ind_cca2_game.js" />
    </motion.div>
  );
}
