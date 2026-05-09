import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { modPow, hex, randomBytes } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

// Toy safe prime: p = 2q+1 where p and q are both prime
// p = 4294967579 is a prime near 2^32, g = 2 generates a large subgroup
const DH_P = 65537; // Fermat prime 2^16+1 for instant UI
const DH_G = 3;     // generator

export default function DHExchangeDemo() {
  const [alicePriv, setAlicePriv] = useState(1234);
  const [bobPriv, setBobPriv] = useState(5678);
  const [eveEnabled, setEveEnabled] = useState(false);
  const [evePriv] = useState(9999);
  const [exchanged, setExchanged] = useState(false);
  const [animStep, setAnimStep] = useState(0); // 0=idle, 1=sending A, 2=sending B, 3=done

  const alicePub = useMemo(() => Number(modPow(DH_G, alicePriv, DH_P)), [alicePriv]);
  const bobPub = useMemo(() => Number(modPow(DH_G, bobPriv, DH_P)), [bobPriv]);
  const evePub = useMemo(() => Number(modPow(DH_G, evePriv, DH_P)), [evePriv]);

  // Without Eve
  const sharedAlice = useMemo(() => Number(modPow(bobPub, alicePriv, DH_P)), [bobPub, alicePriv]);
  const sharedBob = useMemo(() => Number(modPow(alicePub, bobPriv, DH_P)), [alicePub, bobPriv]);

  // With Eve (MITM)
  const eveAliceShared = useMemo(() => Number(modPow(alicePub, evePriv, DH_P)), [alicePub, evePriv]);
  const eveBobShared = useMemo(() => Number(modPow(bobPub, evePriv, DH_P)), [bobPub, evePriv]);
  const aliceWithEve = useMemo(() => Number(modPow(evePub, alicePriv, DH_P)), [evePub, alicePriv]);
  const bobWithEve = useMemo(() => Number(modPow(evePub, bobPriv, DH_P)), [evePub, bobPriv]);

  const randomise = useCallback((who) => {
    const val = 2 + Math.floor(Math.random() * (DH_P - 4));
    if (who === 'alice') setAlicePriv(val);
    else setBobPriv(val);
    setExchanged(false);
    setAnimStep(0);
  }, []);

  const runExchange = useCallback(() => {
    setAnimStep(1);
    setTimeout(() => setAnimStep(2), 600);
    setTimeout(() => { setAnimStep(3); setExchanged(true); }, 1200);
  }, []);

  const keysMatch = !eveEnabled && sharedAlice === sharedBob;

  const terminalLines = useMemo(() => {
    const l = [
      '# ═══ Diffie-Hellman Key Exchange (PA#11) ═══',
      '',
      `→ Public parameters: p = ${DH_P}, g = ${DH_G}`,
      '',
      `→ Alice: a = ${alicePriv}, A = g^a mod p = ${alicePub}`,
      `→ Bob:   b = ${bobPriv}, B = g^b mod p = ${bobPub}`,
    ];
    if (exchanged) {
      if (!eveEnabled) {
        l.push('', '⚡ Exchange complete:',
          `  Alice computes K = B^a = ${sharedAlice}`,
          `  Bob   computes K = A^b = ${sharedBob}`,
          sharedAlice === sharedBob ? '  ✓ K_Alice = K_Bob — shared secret established!' : '  ✗ Mismatch (error)');
      } else {
        l.push('', '⚠️ MITM Attack (Eve):',
          `  Eve\'s private: e = ${evePriv}, E = g^e = ${evePub}`,
          '',
          '  Alice ↔ Eve:',
          `    Alice sends A=${alicePub} → Eve intercepts, sends E=${evePub} to Bob`,
          `    Alice computes K_AE = E^a = ${aliceWithEve}`,
          `    Eve   computes K_AE = A^e = ${eveAliceShared}`,
          '',
          '  Eve ↔ Bob:',
          `    Bob sends B=${bobPub} → Eve intercepts, sends E=${evePub} to Alice`,
          `    Bob   computes K_EB = E^b = ${bobWithEve}`,
          `    Eve   computes K_EB = B^e = ${eveBobShared}`,
          '',
          '  ⚠️ Eve holds BOTH shared secrets!',
          '  → She can decrypt & re-encrypt all traffic.');
      }
    }
    return l;
  }, [alicePriv, bobPriv, alicePub, bobPub, sharedAlice, sharedBob, eveEnabled, evePriv, evePub, aliceWithEve, bobWithEve, eveAliceShared, eveBobShared, exchanged]);

  const Panel = ({ name, color, priv, pub, setPriv, onRandom, shared, icon }) => (
    <div className="glass" style={{ padding: 16, borderRadius: 12, flex: 1, borderColor: `${color}33` }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 700, color, marginBottom: 10 }}>{icon} {name}</div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ fontSize: '0.6rem', color: '#5a6480', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4 }}>
          Private exponent
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="input-neon" type="number" value={priv} onChange={e => { setPriv(Number(e.target.value)); setExchanged(false); setAnimStep(0); }}
            style={{ flex: 1, fontSize: '0.75rem' }} />
          <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={onRandom} style={{ padding: '6px 12px', fontSize: '0.65rem' }}>🎲</motion.button>
        </div>
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', marginBottom: 6 }}>
        <span style={{ color: '#5a6480' }}>Public: g<sup>{name === 'Alice' ? 'a' : 'b'}</sup> = </span>
        <span style={{ color: '#ffd700' }}>0x{pub.toString(16)}</span>
      </div>
      {exchanged && shared !== undefined && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginTop: 8, padding: '8px 12px',
            background: `rgba(${keysMatch ? '0,255,136' : '255,71,87'},0.08)`, borderRadius: 6, border: `1px solid ${keysMatch ? '#00ff88' : '#ff4757'}33` }}>
          <span style={{ color: '#5a6480' }}>K = </span>
          <span style={{ color: keysMatch ? '#00ff88' : '#ff4757', fontWeight: 700, fontSize: '0.9rem' }}>
            0x{shared.toString(16)}
          </span>
        </motion.div>
      )}
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d4ff', boxShadow: '0 0 10px #00d4ff' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Live Diffie-Hellman Exchange</h2>
        <span style={{ fontSize: '0.6rem', color: '#00d4ff', fontFamily: 'var(--font-mono)', background: 'rgba(0,212,255,0.1)', padding: '2px 8px', borderRadius: 4 }}>PA#11</span>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Alice and Bob establish a shared secret over a public channel. <strong>Enable Eve</strong> to see a MITM attack.
      </p>

      {/* Eve toggle */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
        <motion.button className="btn-neon" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={runExchange} style={{ padding: '10px 28px' }}>
          🔄 Exchange
        </motion.button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: eveEnabled ? '#ff4757' : '#8892b0', cursor: 'pointer', fontWeight: eveEnabled ? 700 : 400 }}>
          <input type="checkbox" checked={eveEnabled} onChange={e => { setEveEnabled(e.target.checked); setExchanged(false); setAnimStep(0); }}
            style={{ accentColor: '#ff4757' }} />
          🕵️ Enable Eve (MITM)
        </label>
      </div>

      {/* Alice and Bob panels */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
        <Panel name="Alice" color="#06ffd0" icon="👩" priv={alicePriv} pub={alicePub}
          setPriv={setAlicePriv} onRandom={() => randomise('alice')}
          shared={exchanged ? (eveEnabled ? aliceWithEve : sharedAlice) : undefined} />

        {/* Arrow animation between panels */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 8, minWidth: 80 }}>
          <AnimatePresence>
            {animStep >= 1 && (
              <motion.div initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }}
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: '#06ffd0', textAlign: 'center' }}>
                g<sup>a</sup> →<br />
                <span style={{ color: '#ffd700' }}>0x{alicePub.toString(16)}</span>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {animStep >= 2 && (
              <motion.div initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }}
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: '#a855f7', textAlign: 'center' }}>
                ← g<sup>b</sup><br />
                <span style={{ color: '#ffd700' }}>0x{bobPub.toString(16)}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Panel name="Bob" color="#a855f7" icon="👨" priv={bobPriv} pub={bobPub}
          setPriv={setBobPriv} onRandom={() => randomise('bob')}
          shared={exchanged ? (eveEnabled ? bobWithEve : sharedBob) : undefined} />
      </div>

      {/* Match banner */}
      <AnimatePresence>
        {exchanged && !eveEnabled && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            style={{ padding: '12px 20px', borderRadius: 10, textAlign: 'center', marginBottom: 16,
              background: keysMatch ? 'rgba(0,255,136,0.08)' : 'rgba(255,71,87,0.08)',
              border: `1px solid ${keysMatch ? '#00ff88' : '#ff4757'}33`,
              boxShadow: keysMatch ? '0 0 20px rgba(0,255,136,0.1)' : '0 0 20px rgba(255,71,87,0.1)' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: keysMatch ? '#00ff88' : '#ff4757' }}>
              {keysMatch ? '✅ Shared secret established! K_Alice = K_Bob' : '❌ Keys do not match (error)'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Eve panel */}
      <AnimatePresence>
        {eveEnabled && exchanged && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass" style={{ padding: 16, borderRadius: 12, marginBottom: 16, borderColor: 'rgba(255,71,87,0.3)',
              boxShadow: '0 0 20px rgba(255,71,87,0.1)' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#ff4757', marginBottom: 12 }}>🕵️ EVE (Man-in-the-Middle)</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
              <div style={{ marginBottom: 4 }}><span style={{ color: '#5a6480' }}>Eve's private e = </span><span style={{ color: '#ff2d95' }}>{evePriv}</span></div>
              <div style={{ marginBottom: 8 }}><span style={{ color: '#5a6480' }}>Eve's public E = g<sup>e</sup> = </span><span style={{ color: '#ff2d95' }}>0x{evePub.toString(16)}</span></div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: 12, borderRadius: 8, border: '1px solid rgba(6,255,208,0.15)' }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, color: '#06ffd0', marginBottom: 6 }}>Alice ↔ Eve</div>
                  <div><span style={{ color: '#5a6480' }}>K_AE = A<sup>e</sup> = </span><span style={{ color: '#ffd700' }}>0x{eveAliceShared.toString(16)}</span></div>
                  <div><span style={{ color: '#5a6480' }}>Alice's K = E<sup>a</sup> = </span><span style={{ color: '#06ffd0' }}>0x{aliceWithEve.toString(16)}</span></div>
                  <div style={{ fontSize: '0.6rem', color: eveAliceShared === aliceWithEve ? '#00ff88' : '#ff4757', marginTop: 4 }}>
                    {eveAliceShared === aliceWithEve ? '✓ Eve shares Alice\'s key' : '✗ Mismatch'}
                  </div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: 12, borderRadius: 8, border: '1px solid rgba(168,85,247,0.15)' }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, color: '#a855f7', marginBottom: 6 }}>Eve ↔ Bob</div>
                  <div><span style={{ color: '#5a6480' }}>K_EB = B<sup>e</sup> = </span><span style={{ color: '#ffd700' }}>0x{eveBobShared.toString(16)}</span></div>
                  <div><span style={{ color: '#5a6480' }}>Bob's K = E<sup>b</sup> = </span><span style={{ color: '#a855f7' }}>0x{bobWithEve.toString(16)}</span></div>
                  <div style={{ fontSize: '0.6rem', color: eveBobShared === bobWithEve ? '#00ff88' : '#ff4757', marginTop: 4 }}>
                    {eveBobShared === bobWithEve ? '✓ Eve shares Bob\'s key' : '✗ Mismatch'}
                  </div>
                </div>
              </div>

              <motion.div
                animate={{ boxShadow: ['0 0 5px rgba(255,71,87,0.2)', '0 0 15px rgba(255,71,87,0.4)', '0 0 5px rgba(255,71,87,0.2)'] }}
                transition={{ duration: 2, repeat: Infinity }}
                style={{ marginTop: 12, padding: '8px 16px', background: 'rgba(255,71,87,0.1)', borderRadius: 6, textAlign: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#ff4757' }}>
                  ⚠️ Eve holds BOTH keys — can decrypt & re-encrypt all traffic!
                </span>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalOutput lines={terminalLines} title="dh_exchange.js" />
    </motion.div>
  );
}
