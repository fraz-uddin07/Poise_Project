// Cryptographic primitives in the Minicrypt Clique
export const FOUNDATIONS = {
  AES: { id: 'AES-128', label: 'AES-128 (PRP)', type: 'PRP', color: '#00d4ff' },
  DLP: { id: 'DLP', label: 'DLP (g^x mod p)', type: 'DLP', color: '#a855f7' },
};

export const PRIMITIVES = [
  { id: 'OWF', label: 'One-Way Function', abbr: 'OWF', group: 'Foundation', color: '#ff6b35', icon: '🔐' },
  { id: 'PRG', label: 'Pseudo-Random Generator', abbr: 'PRG', group: 'Symmetric', color: '#00d4ff', icon: '🎲' },
  { id: 'PRF', label: 'Pseudo-Random Function', abbr: 'PRF', group: 'Symmetric', color: '#06ffd0', icon: '⚡' },
  { id: 'PRP', label: 'Pseudo-Random Permutation', abbr: 'PRP', group: 'Symmetric', color: '#ffd700', icon: '🔄' },
  { id: 'MAC', label: 'Message Auth Code', abbr: 'MAC', group: 'Authentication', color: '#ff2d95', icon: '✅' },
  { id: 'CRHF', label: 'Collision-Resistant Hash', abbr: 'CRHF', group: 'Hashing', color: '#a855f7', icon: '🧬' },
  { id: 'HMAC', label: 'HMAC', abbr: 'HMAC', group: 'Authentication', color: '#ff8c42', icon: '🛡️' },
];

export const PRIMITIVE_MAP = Object.fromEntries(PRIMITIVES.map(p => [p.id, p]));

export const GROUP_COLORS = {
  Foundation: '#ff6b35',
  Symmetric: '#00d4ff',
  Authentication: '#ff2d95',
  Hashing: '#a855f7',
};
