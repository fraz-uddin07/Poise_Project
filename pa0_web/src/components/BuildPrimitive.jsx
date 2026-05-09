import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PRIMITIVES } from '../data/primitives';
import { mockPRG, mockPRF, mockAES, mockMAC, mockHash, toHex32, hashStr } from '../services/cryptoEngine';
import ReductionStepCard from './ReductionStepCard';

function computeReductionChain(foundation, target, seedHex) {
  const chains = {
    'AES': {
      'OWF': [
        { theorem: 'PRP is trivially a OWF', description: 'AES(k,·) is hard to invert without key k.', inputHex: seedHex, outputHex: mockAES(seedHex, seedHex).slice(0, 16), security: 'If AES is (t,ε)-PRP then AES(k,·) is (t,ε)-OWF', pa: 'PA#1' },
      ],
      'PRG': [
        { theorem: 'AES-128 → PRP (Assumption)', description: 'AES is assumed to be a secure PRP on 128-bit blocks.', inputHex: seedHex, outputHex: mockAES(seedHex, '00000000000000000000000000000000').slice(0, 16), security: 'AES is a (t,ε)-PRP by design assumption', pa: 'PA#2' },
        { theorem: 'HILL Construction: OWF → PRG', description: 'Extract hardcore bit via Goldreich-Levin, then iterate.', inputHex: seedHex, outputHex: mockPRG(seedHex).full.slice(0, 16), security: 'G(s) = f(s)||hc(s) is a PRG with 1-bit stretch', pa: 'PA#1' },
      ],
      'PRF': [
        { theorem: 'AES-128 → PRF via Switching Lemma', description: 'PRP/PRF switching lemma: AES behaves as PRF for poly-many queries.', inputHex: seedHex, outputHex: mockAES(seedHex, seedHex).slice(0, 16), security: 'Adv_PRF ≤ Adv_PRP + q²/2^129', pa: 'PA#2' },
      ],
      'PRP': [
        { theorem: 'AES-128 IS the PRP', description: 'AES-128 is directly instantiated as the foundation PRP.', inputHex: seedHex, outputHex: mockAES(seedHex, seedHex).slice(0, 16), security: 'AES is assumed (t,ε)-PRP for practical parameters', pa: 'PA#2' },
      ],
      'MAC': [
        { theorem: 'AES → PRF (Switching Lemma)', description: 'First obtain PRF from AES via the switching lemma.', inputHex: seedHex, outputHex: mockPRF(seedHex, 'message').slice(0, 16), security: 'Adv_PRF ≤ Adv_PRP + q²/2^129', pa: 'PA#2' },
        { theorem: 'PRF-MAC: Tag(k,m) = F(k,m)', description: 'Directly use the PRF output as a deterministic MAC tag.', inputHex: seedHex, outputHex: mockMAC(seedHex, 'msg'), security: 'Adv_MAC ≤ Adv_PRF (tight reduction)', pa: 'PA#5' },
      ],
      'CRHF': [
        { theorem: 'AES → PRF → Compression', description: 'Use PRF in Davies-Meyer mode as compression function.', inputHex: seedHex, outputHex: mockHash(seedHex), security: 'CR under ideal cipher model', pa: 'PA#8' },
      ],
      'HMAC': [
        { theorem: 'AES → PRF (Switching Lemma)', description: 'Obtain PRF from AES.', inputHex: seedHex, outputHex: mockPRF(seedHex, 'x'), security: 'PRF security from PRP', pa: 'PA#2' },
        { theorem: 'PRF → HMAC (Bellare)', description: 'HMAC(k,m) = H((k⊕opad)||H((k⊕ipad)||m))', inputHex: seedHex, outputHex: toHex32(hashStr(seedHex + 'hmac')), security: 'HMAC is PRF + EUF-CMA if compression is PRF', pa: 'PA#10' },
      ],
    },
    'DLP': {
      'OWF': [
        { theorem: 'DLP → OWF: f(x) = g^x mod p', description: 'Exponentiation in DLP-hard group is one-way.', inputHex: seedHex, outputHex: toHex32(hashStr('dlp_owf_' + seedHex)), security: 'Inverting ≡ solving DLP', pa: 'PA#1' },
      ],
      'PRG': [
        { theorem: 'DLP OWF → PRG (HILL)', description: 'Apply HILL theorem to DLP-based OWF.', inputHex: seedHex, outputHex: mockPRG(seedHex).full.slice(0, 16), security: 'PRG from DLP-OWF via hardcore bits', pa: 'PA#1' },
      ],
      'PRF': [
        { theorem: 'DLP → OWF → PRG → PRF (GGM)', description: 'Full chain: DLP OWF, then HILL PRG, then GGM tree PRF.', inputHex: seedHex, outputHex: mockPRF(seedHex, 'input'), security: 'n·Adv_PRG reduction per GGM level', pa: 'PA#2' },
      ],
      'PRP': [
        { theorem: 'DLP → PRF → PRP (Luby-Rackoff)', description: 'DLP chain to PRF, then 3-round Feistel for PRP.', inputHex: seedHex, outputHex: toHex32(hashStr('prp_' + seedHex)), security: 'Adv_PRP ≤ Adv_PRF + q²/2^n', pa: 'PA#2' },
      ],
      'MAC': [
        { theorem: 'DLP → PRF → MAC', description: 'Chain through OWF→PRG→PRF→MAC.', inputHex: seedHex, outputHex: mockMAC(seedHex, 'msg'), security: 'Adv_MAC ≤ Adv_PRF', pa: 'PA#5' },
      ],
      'CRHF': [
        { theorem: 'DLP → CRHF directly', description: 'H(x₁,x₂) = g^x₁ · h^x₂ mod p. Finding collisions ≡ DLP.', inputHex: seedHex, outputHex: mockHash('dlp_crhf_' + seedHex), security: 'CR reduces to DLP hardness', pa: 'PA#8' },
      ],
      'HMAC': [
        { theorem: 'DLP → CRHF + PRF → HMAC', description: 'Use DLP-based hash in HMAC construction.', inputHex: seedHex, outputHex: toHex32(hashStr('hmac_dlp_' + seedHex)), security: 'HMAC security from DLP assumptions', pa: 'PA#10' },
      ],
    },
  };
  return chains[foundation]?.[target] || [];
}

export default function BuildPrimitive({ foundation, seedHex, setSeedHex }) {
  const [selectedPrimitive, setSelectedPrimitive] = useState('PRF');

  const chain = useMemo(
    () => computeReductionChain(foundation, selectedPrimitive, seedHex || 'deadbeef'),
    [foundation, selectedPrimitive, seedHex]
  );

  return (
    <motion.div
      className="glass"
      style={{ padding: 24, borderRadius: 16, height: '100%' }}
      initial={{ opacity: 0, x: -40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%', background: '#00d4ff',
          boxShadow: '0 0 10px #00d4ff',
        }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Build Source Primitive</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Visualize {foundation === 'AES' ? 'AES-128' : 'DLP'} → Primitive construction
      </p>

      {/* Primitive selector */}
      <select
        className="select-neon"
        value={selectedPrimitive}
        onChange={e => setSelectedPrimitive(e.target.value)}
        style={{ marginBottom: 12 }}
      >
        {PRIMITIVES.map(p => (
          <option key={p.id} value={p.id}>{p.icon} {p.label} ({p.abbr})</option>
        ))}
      </select>

      {/* Hex seed input */}
      <input
        className="input-neon"
        type="text"
        placeholder="Enter hex seed/key (e.g. deadbeef)"
        value={seedHex}
        onChange={e => setSeedHex(e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 32))}
        style={{ marginBottom: 20, fontFamily: 'var(--font-mono)' }}
      />

      {/* Reduction steps */}
      <div style={{ fontSize: '0.7rem', color: '#5a6480', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
        REDUCTION CHAIN: {foundation === 'AES' ? 'AES-128' : 'DLP'} → {selectedPrimitive}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={selectedPrimitive + seedHex}>
          {chain.map((step, i) => (
            <ReductionStepCard key={i} step={step} index={i} total={chain.length} />
          ))}
          {chain.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{
                padding: 20, textAlign: 'center', color: '#5a6480',
                fontSize: '0.85rem',
              }}
            >
              No reduction chain available for this selection.
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
