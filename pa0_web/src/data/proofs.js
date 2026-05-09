export const PROOF_SUMMARIES = {
  'PRP→PRF': {
    title: 'PRP/PRF Switching Lemma',
    chain: ['PRP', 'PRF'],
    theorem: 'Switching Lemma',
    pa: 'PA#2',
    security: 'Adv_PRF(A) ≤ Adv_PRP(A) + q(q-1)/(2·2^n)',
    intuition: 'A PRP like AES is a bijection, while a PRF maps inputs to random outputs. The Switching Lemma shows no efficient adversary can distinguish the two unless it detects the birthday bound collision difference.',
    steps: [
      'Assume adversary A distinguishes PRF from PRP with advantage ε.',
      'The only difference: random function may collide; permutation never does.',
      'Collision probability in q queries: ≤ q(q-1)/(2·2^n).',
      'Therefore: |Pr[A^PRP = 1] - Pr[A^PRF = 1]| ≤ q²/2^(n+1).',
    ],
  },
  'PRG→PRF': {
    title: 'GGM Tree Construction',
    chain: ['PRG', 'PRF'],
    theorem: 'GGM Construction (Goldreich-Goldwasser-Micali)',
    pa: 'PA#2',
    security: 'Adv_PRF(A) ≤ n · Adv_PRG(B)',
    intuition: 'The GGM construction builds a PRF from a length-doubling PRG using a binary tree. The key is the root seed. To evaluate F(k,x), walk down the tree using bits of x.',
    steps: [
      'Start with seed k at root.',
      'For each bit x_i: compute G(seed) = (left || right)',
      'If x_i=0: seed ← left; if x_i=1: seed ← right',
      'Output: F(k,x) = final leaf value.',
      'Security: hybrid argument replaces PRG outputs level by level.',
    ],
  },
  'OWF→PRG': {
    title: 'HILL Theorem',
    chain: ['OWF', 'PRG'],
    theorem: 'Håstad-Impagliazzo-Levin-Luby Theorem',
    pa: 'PA#1',
    security: 'OWF existence ⟹ PRG existence',
    intuition: 'Any OWF can be converted into a PRG by extracting a hardcore bit (Goldreich-Levin): G(s) = f(s) || hc(s).',
    steps: [
      'Start with OWF f: {0,1}^n → {0,1}^n.',
      'Apply Goldreich-Levin: hc(s,r) = ⟨s,r⟩ mod 2.',
      'Construct: G(s,r) = f(s) || r || hc(s,r).',
      'This gives PRG with 1-bit stretch.',
      'Compose for polynomial stretch via iteration.',
    ],
  },
  'PRF→MAC': {
    title: 'PRF-MAC Construction',
    chain: ['PRF', 'MAC'],
    theorem: 'Deterministic MAC from PRF',
    pa: 'PA#5',
    security: 'Adv_MAC(A) ≤ Adv_PRF(B)',
    intuition: 'Tag(k,m) = F(k,m). If an adversary forges a tag, it distinguishes F from random.',
    steps: [
      'Key generation: k ←$ {0,1}^n.',
      'Tag(k,m) = F(k,m). Verify: accept iff t = F(k,m).',
      'Reduction: replace F(k,·) with random function.',
      'Forging probability on new message ≤ 1/2^n.',
    ],
  },
  'PRF→HMAC': {
    title: 'HMAC Construction',
    chain: ['PRF', 'HMAC'],
    theorem: 'Bellare HMAC Construction',
    pa: 'PA#10',
    security: 'If compression function is PRF, HMAC is EUF-CMA',
    intuition: 'HMAC uses nested hashing: HMAC(k,m) = H((k⊕opad) || H((k⊕ipad) || m)).',
    steps: [
      'k₁ = k ⊕ ipad (0x36 repeated).',
      'k₂ = k ⊕ opad (0x5c repeated).',
      'Inner: h = H(k₁ || m).',
      'Outer: HMAC(k,m) = H(k₂ || h).',
    ],
  },
  'AES→PRF': {
    title: 'AES as PRF via Switching Lemma',
    chain: ['AES-128', 'PRF'],
    theorem: 'PRP/PRF Switching Lemma applied to AES',
    pa: 'PA#2',
    security: 'AES is a secure PRP ⟹ PRF via Switching Lemma',
    intuition: 'AES-128 is a PRP on 128-bit blocks. By Switching Lemma, it behaves as a PRF with error q²/2^128.',
    steps: [
      'AES-128: E(k,·) is permutation on {0,1}^128.',
      'Assumption: AES is (t,ε)-secure PRP.',
      'Switching Lemma: Adv_PRF ≤ ε + q²/2^129.',
      'For q ≤ 2^48: error ≈ 2^{-33}, negligible.',
    ],
  },
};

export function getProofForPath(pathIds) {
  const key = pathIds.join('→');
  return PROOF_SUMMARIES[key] || null;
}

export function getAllProofKeys() {
  return Object.keys(PROOF_SUMMARIES);
}
