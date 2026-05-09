// Reduction edges between primitives in the Minicrypt Clique
export const REDUCTIONS = [
  // Foundation → OWF
  {
    from: 'PRP', to: 'OWF',
    theorem: 'PRP ⇒ OWF (Trivial)',
    description: 'Any PRP is trivially a OWF since it is hard to invert without the key.',
    security: 'If F is a (t, ε)-PRP, then F(k, ·) is a (t, ε)-OWF.',
    pa: 'PA#1',
  },
  // OWF → PRG
  {
    from: 'OWF', to: 'PRG',
    theorem: 'HILL Theorem (OWF ⇒ PRG)',
    description: 'Håstad, Impagliazzo, Levin, Luby showed any OWF implies a PRG via hardcore bit extraction.',
    security: 'If f is a (t, ε)-OWF, then G(s) = f(s) || hc(s) is a (t\', ε\')-PRG with stretch 1.',
    pa: 'PA#1',
  },
  // PRG → PRF
  {
    from: 'PRG', to: 'PRF',
    theorem: 'GGM Construction (PRG ⇒ PRF)',
    description: 'Goldreich, Goldwasser, Micali tree construction builds a PRF from any length-doubling PRG.',
    security: 'If G is a (t, ε)-PRG with 2n output, then GGM-PRF is a (t\', q·ε)-PRF for q queries.',
    pa: 'PA#2',
  },
  // PRF → PRP
  {
    from: 'PRF', to: 'PRP',
    theorem: 'Luby-Rackoff (PRF ⇒ PRP)',
    description: '3-round Feistel network converts any PRF into a PRP (Luby-Rackoff theorem).',
    security: 'If F is a (t, ε)-PRF, then 3-round Feistel is a (t\', ε + q²/2^n)-PRP.',
    pa: 'PA#2',
  },
  // PRP → PRF
  {
    from: 'PRP', to: 'PRF',
    theorem: 'Switching Lemma (PRP ⇒ PRF)',
    description: 'A PRP is indistinguishable from a PRF by the PRP/PRF switching lemma for poly-many queries.',
    security: 'Adv_PRF ≤ Adv_PRP + q²/(2·2^n) where q = number of queries.',
    pa: 'PA#2',
  },
  // PRF → MAC
  {
    from: 'PRF', to: 'MAC',
    theorem: 'PRF-MAC Construction',
    description: 'Tag(k, m) = F(k, m). Unforgeability follows from PRF security.',
    security: 'If F is a (t, ε)-PRF, then PRF-MAC is (t\', ε)-EUF-CMA secure.',
    pa: 'PA#5',
  },
  // PRF → CPA Encryption
  {
    from: 'PRF', to: 'CPA-ENC',
    theorem: 'CTR-Mode Encryption (PRF ⇒ CPA)',
    description: 'Counter mode encryption using PRF gives IND-CPA secure symmetric encryption.',
    security: 'If F is a (t, ε)-PRF, then CTR[F] is (t\', ε + q²/2^n)-IND-CPA secure.',
    pa: 'PA#3',
  },
  // CRHF → MAC (CBC-MAC variant)
  {
    from: 'CRHF', to: 'MAC',
    theorem: 'Hash-then-MAC',
    description: 'Compose CRHF with a fixed-length MAC to get variable-length MAC.',
    security: 'If H is (t, ε₁)-CR and MAC is (t, ε₂)-EUF-CMA, then Hash-then-MAC is (t\', ε₁+ε₂)-EUF-CMA.',
    pa: 'PA#5',
  },
  // PRF + CRHF → HMAC
  {
    from: 'PRF', to: 'HMAC',
    theorem: 'HMAC Construction (Bellare et al.)',
    description: 'HMAC(k,m) = H((k⊕opad) || H((k⊕ipad) || m)). Proven secure as PRF under certain assumptions.',
    security: 'If the compression function is a PRF, HMAC is a (t\', ε)-PRF and EUF-CMA secure.',
    pa: 'PA#10',
  },
  // OWF → CRHF (via DLP)
  {
    from: 'OWF', to: 'CRHF',
    theorem: 'DLP-Based CRHF',
    description: 'Collision-resistant hash functions can be built from DLP-hard groups.',
    security: 'Finding collisions reduces to solving DLP in the underlying group.',
    pa: 'PA#8',
  },
];

// Build adjacency for graph traversal
export function buildAdjacency(reductions) {
  const adj = {};
  for (const r of reductions) {
    if (!adj[r.from]) adj[r.from] = [];
    adj[r.from].push(r);
  }
  return adj;
}

// BFS to find reduction path
export function findReductionPath(from, to, reductions) {
  const adj = buildAdjacency(reductions);
  const visited = new Set();
  const queue = [[from, []]];
  visited.add(from);

  while (queue.length > 0) {
    const [current, path] = queue.shift();
    if (current === to) return path;

    for (const edge of (adj[current] || [])) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push([edge.to, [...path, edge]]);
      }
    }
  }
  return null; // no path found
}

// Get all reductions from a given primitive
export function getReductionsFrom(primitiveId) {
  return REDUCTIONS.filter(r => r.from === primitiveId);
}

// Get all reductions to a given primitive
export function getReductionsTo(primitiveId) {
  return REDUCTIONS.filter(r => r.to === primitiveId);
}
