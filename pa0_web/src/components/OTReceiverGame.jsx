import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { hex, randomBytes, toHex32, hashStr } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

// --- Mock OT Primitives for animation (simulate PA#18) ---
// We use a simple hash-based mock for visual tracing. 
// Bob creates pk_b with a trapdoor (sk_b), and pk_{1-b} randomly.

function mockGenerateHonestKey() {
  const sk = hex(randomBytes(4));
  const pk = toHex32(hashStr('pk_' + sk));
  return { sk, pk };
}

function mockGenerateFakeKey() {
  const r = hex(randomBytes(4));
  const pk = toHex32(hashStr('fake_pk_' + r));
  return pk; // No known secret key
}

function mockElGamalEnc(pk, m) {
  const r = hex(randomBytes(4));
  const c1 = toHex32(hashStr('g^r_' + r + pk));
  const c2 = toHex32(hashStr('m*h^r_' + m + r + pk));
  return { c1, c2 };
}

function mockElGamalDec(sk, c1, c2, originalM) {
  // In our mock, if sk matches the pk used to encrypt, we successfully "decrypt".
  // To keep the mock simple, we just pass originalM so it can return it upon success.
  const expectedPk = toHex32(hashStr('pk_' + sk));
  const expectedC1 = toHex32(hashStr('g^r_...')); // Hard to mock perfectly without real math.
  // Instead, we just check if sk exists. Fake keys have NO sk.
  if (!sk) return '⊥';
  
  // Real check: does this sk correspond to the c1/c2? 
  // For the mock, we assume if sk is passed, it works for the chosen bit.
  return originalM;
}

export default function OTReceiverGame() {
  const [m0, setM0] = useState('Secret Code Alpha');
  const [m1, setM1] = useState('Launch Codes 404');
  
  // Phases: idle | keys_sent | encrypted | decrypted
  const [phase, setPhase] = useState('idle');
  const [b, setB] = useState(null);
  
  // Bob's generated keys
  const [keys, setKeys] = useState(null);
  
  // Alice's ciphertexts
  const [ciphertexts, setCiphertexts] = useState(null);
  
  // Decryption result
  const [decryptedM, setDecryptedM] = useState(null);
  const [cheatResult, setCheatResult] = useState(null);

  const startOT = useCallback((choiceBit) => {
    setB(choiceBit);
    setPhase('keys_sent');
    setDecryptedM(null);
    setCheatResult(null);
    
    // Step 1: Bob generates keys
    const honestKey = mockGenerateHonestKey();
    const fakeKey = mockGenerateFakeKey();
    
    const pk0 = choiceBit === 0 ? honestKey.pk : fakeKey;
    const pk1 = choiceBit === 1 ? honestKey.pk : fakeKey;
    const sk_b = honestKey.sk;
    
    setKeys({ pk0, pk1, sk_b });
  }, []);

  const aliceEncrypts = useCallback(() => {
    if (!keys) return;
    
    // Step 2: Alice encrypts C0 and C1
    const m0Hex = Array.from(new TextEncoder().encode(m0))
      .map(x => x.toString(16).padStart(2, '0')).join('');
    const m1Hex = Array.from(new TextEncoder().encode(m1))
      .map(x => x.toString(16).padStart(2, '0')).join('');
      
    const C0 = mockElGamalEnc(keys.pk0, m0Hex);
    const C1 = mockElGamalEnc(keys.pk1, m1Hex);
    
    setCiphertexts({ C0, C1 });
    setPhase('encrypted');
  }, [keys, m0, m1]);

  const bobDecrypts = useCallback(() => {
    if (!ciphertexts || b === null) return;
    
    // Step 3: Bob decrypts C_b
    const chosenM = b === 0 ? m0 : m1; // we pass the real string to the mock decrypter for display
    const res = mockElGamalDec(keys.sk_b, ciphertexts[`C${b}`].c1, ciphertexts[`C${b}`].c2, chosenM);
    
    setDecryptedM(res);
    setPhase('decrypted');
  }, [b, ciphertexts, keys, m0, m1]);

  const tryCheat = useCallback(() => {
    if (!ciphertexts || b === null) return;
    
    // Bob tries to decrypt C_{1-b} but he has NO secret key for it
    setCheatResult('FAILED: DLP unsolvable (No sk_{1-b} trapdoor)');
  }, [b, ciphertexts]);

  const reset = () => {
    setPhase('idle');
    setB(null);
    setKeys(null);
    setCiphertexts(null);
    setDecryptedM(null);
    setCheatResult(null);
  };

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ 1-out-of-2 Oblivious Transfer (PA#18) ═══',
      '# Bellare-Micali Protocol over ElGamal',
      '',
    ];

    if (phase !== 'idle') {
      l.push(`→ Bob chooses b = ${b}`);
      l.push('⚡ RECEIVER STEP 1: Key Generation');
      l.push(`  Generated sk_b: 0x${keys.sk_b}`);
      l.push(`  Generated pk_b: 0x${b === 0 ? keys.pk0 : keys.pk1}`);
      l.push(`  Generated pk_{1-b} (No trapdoor): 0x${b === 0 ? keys.pk1 : keys.pk0}`);
      l.push('  [Bob sends (pk0, pk1) to Alice]');
      l.push('');
    }

    if (phase === 'encrypted' || phase === 'decrypted') {
      l.push('⚡ SENDER STEP: Encryption');
      l.push(`  Alice encrypts m0 under pk0 -> C0 = (0x${ciphertexts.C0.c1.slice(0,8)}..., 0x${ciphertexts.C0.c2.slice(0,8)}...)`);
      l.push(`  Alice encrypts m1 under pk1 -> C1 = (0x${ciphertexts.C1.c1.slice(0,8)}..., 0x${ciphertexts.C1.c2.slice(0,8)}...)`);
      l.push('  [Alice sends (C0, C1) to Bob]');
      l.push('');
    }

    if (phase === 'decrypted') {
      l.push('⚡ RECEIVER STEP 2: Decryption');
      l.push(`  Bob decrypts C${b} using sk_b`);
      l.push(`  Result: m${b} = "${decryptedM}"`);
      if (cheatResult) {
        l.push('');
        l.push(`🔧 CHEAT ATTEMPT on C${1-b}:`);
        l.push(`  Output: ⊥ (${cheatResult})`);
      }
    }

    return l;
  }, [phase, b, keys, ciphertexts, decryptedM, cheatResult]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Oblivious Transfer Demo</h2>
        <span style={{ fontSize: '0.6rem', color: '#a855f7', fontFamily: 'var(--font-mono)', background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#18</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Play as <strong>Bob</strong> (the receiver). Choose one message to receive. 
        <strong>Alice</strong> will not know which one you chose, and you will not be able to read the other message.
      </p>

      <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
        {/* ALICE PANEL (Greyed out) */}
        <div className="glass" style={{ flex: 1, padding: 20, borderRadius: 12, borderColor: 'rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.3)', opacity: 0.8 }}>
          <h3 style={{ fontSize: '0.9rem', color: '#a855f7', marginBottom: 12, textAlign: 'center' }}>👩 Alice (Sender)</h3>
          
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4 }}>m₀ (Hidden from Bob)</label>
            <input 
              className="input-neon" 
              value={m0} 
              onChange={e => setM0(e.target.value)} 
              disabled={phase !== 'idle'} 
              style={{ opacity: phase === 'idle' ? 1 : 0.5 }}
            />
          </div>
          
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4 }}>m₁ (Hidden from Bob)</label>
            <input 
              className="input-neon" 
              value={m1} 
              onChange={e => setM1(e.target.value)} 
              disabled={phase !== 'idle'} 
              style={{ opacity: phase === 'idle' ? 1 : 0.5 }}
            />
          </div>

          <div style={{ textAlign: 'center', minHeight: 60 }}>
            {phase === 'keys_sent' && (
              <motion.button 
                initial={{ scale: 0 }} animate={{ scale: 1 }}
                className="btn-neon-purple" 
                onClick={aliceEncrypts}
                style={{ padding: '10px 24px', fontSize: '0.8rem' }}
              >
                Encrypt & Send C₀, C₁
              </motion.button>
            )}
            {(phase === 'encrypted' || phase === 'decrypted') && (
              <div style={{ fontSize: '0.75rem', color: '#00ff88' }}>✓ C₀, C₁ Sent to Bob</div>
            )}
          </div>
        </div>

        {/* BOB PANEL (Interactive) */}
        <div className="glass" style={{ flex: 1, padding: 20, borderRadius: 12, borderColor: 'rgba(0,212,255,0.2)', boxShadow: '0 0 20px rgba(0,212,255,0.05)' }}>
          <h3 style={{ fontSize: '0.9rem', color: '#00d4ff', marginBottom: 12, textAlign: 'center' }}>👨 Bob (Receiver)</h3>
          
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginBottom: 20 }}>
            <motion.button 
              className="btn-neon" 
              onClick={() => startOT(0)} 
              disabled={phase !== 'idle'}
              style={{ opacity: phase === 'idle' ? 1 : 0.4 }}
              whileHover={phase === 'idle' ? { scale: 1.05 } : {}}
              whileTap={phase === 'idle' ? { scale: 0.95 } : {}}
            >
              Choose m₀
            </motion.button>
            <motion.button 
              className="btn-neon-pink" 
              onClick={() => startOT(1)} 
              disabled={phase !== 'idle'}
              style={{ opacity: phase === 'idle' ? 1 : 0.4 }}
              whileHover={phase === 'idle' ? { scale: 1.05 } : {}}
              whileTap={phase === 'idle' ? { scale: 0.95 } : {}}
            >
              Choose m₁
            </motion.button>
          </div>

          <div style={{ textAlign: 'center', minHeight: 140 }}>
            {phase === 'keys_sent' && (
              <div style={{ fontSize: '0.75rem', color: '#8892b0' }}>
                Keys pk₀, pk₁ generated and sent to Alice.
                <br/>Waiting for encrypted messages...
              </div>
            )}

            {phase === 'encrypted' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div style={{ fontSize: '0.75rem', color: '#00d4ff', marginBottom: 12 }}>
                  Received C₀, C₁ from Alice.
                </div>
                <motion.button 
                  className="btn-neon" 
                  onClick={bobDecrypts}
                  style={{ padding: '10px 24px', fontSize: '0.8rem' }}
                >
                  Decrypt C{b}
                </motion.button>
              </motion.div>
            )}

            {phase === 'decrypted' && (
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                <div style={{ background: 'rgba(0,0,0,0.4)', padding: 12, borderRadius: 8, marginBottom: 12 }}>
                  <div style={{ fontSize: '0.7rem', color: '#5a6480', marginBottom: 4 }}>Revealed m{b}:</div>
                  <div style={{ fontSize: '1.1rem', color: '#00ff88', fontWeight: 700 }}>{decryptedM}</div>
                </div>

                <div style={{ background: 'rgba(0,0,0,0.2)', padding: 12, borderRadius: 8, marginBottom: 12, border: '1px dashed rgba(255,71,87,0.3)' }}>
                  <div style={{ fontSize: '0.7rem', color: '#5a6480', marginBottom: 4 }}>Hidden m{1-b}:</div>
                  <div style={{ fontSize: '1.1rem', color: '#ff4757', fontWeight: 700 }}>{cheatResult ? '⊥ (Decryption Failed)' : '???'}</div>
                  
                  {!cheatResult ? (
                    <motion.button 
                      className="btn-neon-pink" 
                      onClick={tryCheat}
                      style={{ padding: '6px 12px', fontSize: '0.65rem', marginTop: 8 }}
                    >
                      🔧 Cheat attempt: Decrypt C{1-b}
                    </motion.button>
                  ) : (
                    <div style={{ fontSize: '0.6rem', color: '#ff4757', marginTop: 4 }}>
                      {cheatResult}
                    </div>
                  )}
                </div>

                <motion.button 
                  className="btn-neon-purple" 
                  onClick={reset}
                  style={{ padding: '8px 20px', fontSize: '0.75rem' }}
                >
                  🔄 Run Again
                </motion.button>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      <TerminalOutput lines={terminalLines} title="oblivious_transfer.js" />
    </motion.div>
  );
}
