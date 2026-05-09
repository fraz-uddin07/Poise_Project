// Mock cryptographic engine — simulates crypto operations frontend-only
const hex = (bytes) => Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
const randomBytes = (n) => {
  const arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  return arr;
};
const hashStr = (str) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0);
};
const toHex32 = (n) => (n >>> 0).toString(16).padStart(8, '0');
const xorHex = (a, b) => {
  const len = Math.min(a.length, b.length);
  let r = '';
  for (let i = 0; i < len; i++) {
    r += (parseInt(a[i], 16) ^ parseInt(b[i], 16)).toString(16);
  }
  return r;
};

// Simulated AES S-Box (first 256 values)
const SBOX = [
  0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
  0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
  0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
  0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
];

function mockAES(key, block) {
  const k = typeof key === 'string' ? key : hex(key);
  const b = typeof block === 'string' ? block : hex(block);
  let result = '';
  for (let i = 0; i < 32; i++) {
    const kb = parseInt(k[i % k.length] || '0', 16);
    const bb = parseInt(b[i % b.length] || '0', 16);
    const idx = (kb ^ bb) & 0x3f;
    result += SBOX[idx].toString(16).padStart(2, '0');
  }
  return result.slice(0, 32);
}

function mockPRG(seed) {
  const s = typeof seed === 'string' ? seed : hex(new Uint8Array([seed]));
  const h1 = toHex32(hashStr(s + 'LEFT'));
  const h2 = toHex32(hashStr(s + 'RIGHT'));
  return { left: h1, right: h2, full: h1 + h2 };
}

function mockPRF(key, input) {
  const k = typeof key === 'string' ? key : toHex32(key);
  const x = typeof input === 'string' ? input : toHex32(input);
  const combined = k + x;
  return toHex32(hashStr(combined));
}

function mockMAC(key, message) {
  return mockPRF(key, message);
}

function mockHash(message) {
  const h = hashStr(message);
  return toHex32(h);
}

function mockHMAC(key, message) {
  const ipad = xorHex(key.padEnd(16, '3'), '36363636363636363636363636363636');
  const opad = xorHex(key.padEnd(16, '5'), '5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c5c');
  const innerHash = mockHash(ipad + message);
  const outerHash = mockHash(opad + innerHash);
  return { innerHash, outerHash, ipad: ipad.slice(0,16), opad: opad.slice(0,16) };
}

// GGM Tree traversal
function mockGGMTree(seed, inputBits) {
  const path = [{ level: 0, seed, label: 'Root', direction: 'start' }];
  let current = seed;
  for (let i = 0; i < inputBits.length; i++) {
    const expanded = mockPRG(current);
    const bit = inputBits[i];
    const next = bit === '0' ? expanded.left : expanded.right;
    path.push({
      level: i + 1,
      seed: next,
      label: `Level ${i + 1}`,
      direction: bit === '0' ? 'left' : 'right',
      expanded,
    });
    current = next;
  }
  return { path, output: current };
}

// CBC/OFB/CTR encryption
function mockCBC(key, plainBlocks, iv) {
  const steps = [];
  let prev = iv;
  for (let i = 0; i < plainBlocks.length; i++) {
    const xored = xorHex(plainBlocks[i], prev);
    const cipher = mockAES(key, xored);
    steps.push({ block: i, plain: plainBlocks[i], xorInput: xored, cipher, prev });
    prev = cipher;
  }
  return steps;
}

function mockOFB(key, plainBlocks, iv) {
  const steps = [];
  let stream = iv;
  for (let i = 0; i < plainBlocks.length; i++) {
    stream = mockAES(key, stream);
    const cipher = xorHex(plainBlocks[i], stream);
    steps.push({ block: i, plain: plainBlocks[i], stream, cipher });
  }
  return steps;
}

function mockCTR(key, plainBlocks, nonce) {
  const steps = [];
  for (let i = 0; i < plainBlocks.length; i++) {
    const ctr = nonce.slice(0, -8) + (parseInt(nonce.slice(-8), 16) + i).toString(16).padStart(8, '0');
    const stream = mockAES(key, ctr);
    const cipher = xorHex(plainBlocks[i], stream);
    steps.push({ block: i, plain: plainBlocks[i], counter: ctr, stream, cipher });
  }
  return steps;
}

// Merkle-Damgård
function mockMerkleDamgard(message) {
  const blockSize = 8;
  const blocks = [];
  for (let i = 0; i < message.length; i += blockSize) {
    blocks.push(message.slice(i, i + blockSize).padEnd(blockSize, '\x00'));
  }
  // Add padding block
  const padBlock = String.fromCharCode(0x80) + '\x00'.repeat(blockSize - 5) + 
    String.fromCharCode((message.length >> 24) & 0xff, (message.length >> 16) & 0xff, 
    (message.length >> 8) & 0xff, message.length & 0xff);
  blocks.push(padBlock);

  const chain = [{ label: 'IV', value: '00000000' }];
  let z = '00000000';
  for (let i = 0; i < blocks.length; i++) {
    const blockHex = hex(new TextEncoder().encode(blocks[i])).slice(0, 16);
    const next = toHex32(hashStr(z + blockHex));
    chain.push({ label: `z${i + 1}`, value: next, blockHex, prevZ: z });
    z = next;
  }
  return { blocks: blocks.map(b => hex(new TextEncoder().encode(b)).slice(0, 16)), chain, digest: z };
}

// Birthday attack simulation
function mockBirthdayAttack(bitSize) {
  const mod = 1 << Math.min(bitSize, 20);
  const seen = new Map();
  let count = 0;
  const hashes = [];

  const step = () => {
    const input = hex(randomBytes(4));
    const h = hashStr(input) % mod;
    count++;
    hashes.push({ input, hash: h.toString(16).padStart(Math.ceil(bitSize/4), '0') });
    if (seen.has(h)) {
      return { found: true, count, collision: { input1: seen.get(h), input2: input, hash: h.toString(16) }, hashes };
    }
    seen.set(h, input);
    return { found: false, count, hashes };
  };

  return { step, expectedCollisions: Math.sqrt(Math.PI * mod / 2) };
}

// String to hex blocks
function stringToHexBlocks(str, blockSize = 16) {
  const encoded = hex(new TextEncoder().encode(str));
  const blocks = [];
  for (let i = 0; i < encoded.length; i += blockSize) {
    blocks.push(encoded.slice(i, i + blockSize).padEnd(blockSize, '0'));
  }
  if (blocks.length === 0) blocks.push('0'.repeat(blockSize));
  return blocks;
}

// --- PA#6: CPA Encrypt/Decrypt (C = <r, F_k(r) XOR m>) ---
function mockCPAEncrypt(key, messageHex) {
  const r = hex(randomBytes(4));
  const pad = messageHex.padEnd(32, '0').slice(0, 32);
  const stream = mockPRF(key, r).padEnd(32, '0');
  const cipher = xorHex(pad, stream);
  return { r, cipher, stream };
}

function mockCPADecrypt(key, r, cipherHex) {
  const stream = mockPRF(key, r).padEnd(32, '0');
  const plain = xorHex(cipherHex, stream);
  return plain;
}

// --- PA#6: CCA Encrypt-then-MAC ---
function mockCCAEncrypt(keyE, keyM, messageHex) {
  const { r, cipher, stream } = mockCPAEncrypt(keyE, messageHex);
  const fullCipher = r + cipher;
  const tag = mockMAC(keyM, fullCipher);
  return { r, cipher, tag, stream };
}

function mockCCADecrypt(keyE, keyM, r, cipherHex, tag) {
  const fullCipher = r + cipherHex;
  const expectedTag = mockMAC(keyM, fullCipher);
  if (expectedTag !== tag) {
    return { valid: false, plain: null };
  }
  const plain = mockCPADecrypt(keyE, r, cipherHex);
  return { valid: true, plain };
}

// --- PA#8: DLP-based Hash (toy: g^x * h^y mod p) ---
// Using toy prime p=65537 (2^16+1), g=3, h=g^alpha for secret alpha
const DLP_P = 65537;
const DLP_G = 3;
const DLP_ALPHA = 12345; // secret
const DLP_H_VAL = modPow(DLP_G, DLP_ALPHA, DLP_P);

function modPow(base, exp, mod) {
  let result = 1n;
  let b = BigInt(base) % BigInt(mod);
  let e = BigInt(exp < 0 ? exp + Number(mod) : exp);
  const m = BigInt(mod);
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    e >>= 1n;
    b = (b * b) % m;
  }
  return Number(result);
}

function dlpCompress(x, y) {
  // h(x,y) = g^x * h^y mod p
  const gx = modPow(DLP_G, ((x % DLP_P) + DLP_P) % DLP_P, DLP_P);
  const hy = modPow(DLP_H_VAL, ((y % DLP_P) + DLP_P) % DLP_P, DLP_P);
  return (gx * hy) % DLP_P;
}

function mockDLPHash(message) {
  // Merkle-Damgård using DLP compression
  const bytes = new TextEncoder().encode(message);
  const blockSize = 4; // 4 bytes per block (toy)
  const blocks = [];
  for (let i = 0; i < bytes.length; i += blockSize) {
    let val = 0;
    for (let j = 0; j < blockSize && i + j < bytes.length; j++) {
      val = (val << 8) | bytes[i + j];
    }
    blocks.push(val);
  }
  if (blocks.length === 0) blocks.push(0);
  // Add padding block with length
  blocks.push(bytes.length);

  let z = 1; // IV
  const chain = [{ label: 'IV', value: z }];
  for (let i = 0; i < blocks.length; i++) {
    z = dlpCompress(z, blocks[i]);
    chain.push({ label: `z${i + 1}`, value: z, block: blocks[i] });
  }
  return {
    digest: z,
    digestHex: z.toString(16).padStart(4, '0'),
    fullDigestHex: z.toString(16).padStart(8, '0'),
    chain,
    blocks,
  };
}

function mockDLPHashTruncated(message, bits) {
  const result = mockDLPHash(message);
  const mod = 1 << bits;
  return result.digest % mod;
}

// Birthday attack on DLP hash
function mockDLPBirthdayAttack(bitSize) {
  const mod = 1 << Math.min(bitSize, 20);
  const seen = new Map();
  let count = 0;
  const hashes = [];

  const step = () => {
    const inputBytes = randomBytes(4);
    const input = hex(inputBytes);
    // Use DLP compression directly for speed
    const val1 = (inputBytes[0] << 8) | inputBytes[1];
    const val2 = (inputBytes[2] << 8) | inputBytes[3];
    const h = dlpCompress(val1 || 1, val2 || 1) % mod;
    count++;
    const hStr = h.toString(16).padStart(Math.ceil(bitSize / 4), '0');
    hashes.push({ input, hash: hStr, rawHash: h });
    if (seen.has(h)) {
      return { found: true, count, collision: { input1: seen.get(h), input2: input, hash: hStr }, hashes };
    }
    seen.set(h, input);
    return { found: false, count, hashes };
  };

  return { step, expectedCollisions: Math.sqrt(Math.PI * mod / 2) };
}

// --- PA#13: Miller-Rabin Primality Testing ---
function millerRabin(n, k = 10) {
  if (n < 2) return { prime: false, witnesses: [] };
  if (n === 2 || n === 3) return { prime: true, witnesses: [] };
  if (n % 2 === 0) return { prime: false, witnesses: [{ a: 2, reason: 'Even number', steps: [] }] };

  // Write n-1 = 2^s * d
  let s = 0, d = n - 1;
  while (d % 2 === 0) { d /= 2; s++; }

  const witnesses = [];
  for (let i = 0; i < k; i++) {
    const a = 2 + Math.floor(Math.random() * (n - 4));
    let x = Number(modPow(a, d, n));
    const steps = [{ r: 0, value: x }];

    if (x === 1 || x === n - 1) {
      witnesses.push({ a, steps, result: 'PASS', reason: 'x=1 or x=n-1 after a^d' });
      continue;
    }

    let passed = false;
    for (let r = 1; r < s; r++) {
      x = Number(modPow(x, 2, n));
      steps.push({ r, value: x });
      if (x === n - 1) { passed = true; break; }
    }

    if (passed) {
      witnesses.push({ a, steps, result: 'PASS', reason: 'Found x=n-1 during squaring' });
    } else {
      witnesses.push({ a, steps, result: 'FAIL', reason: 'COMPOSITE witness found' });
      return { prime: false, witnesses };
    }
  }
  return { prime: true, witnesses };
}

function gcd(a, b) {
  while (b !== 0) {
    let temp = b;
    b = a % b;
    a = temp;
  }
  return a;
}

// Fermat primality test — single round (picks base coprime to n to show Carmichael flaw)
function fermatTest(n) {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  let a;
  do {
    a = 2 + Math.floor(Math.random() * (n - 3));
  } while (gcd(a, n) !== 1);
  return Number(modPow(a, n - 1, n)) === 1;
}

// --- PA#14: Toy RSA + Håstad Attack ---
function toyRSAKeygen(bitHint = 32) {
  // Use small known primes for fast browser computation
  // Filter: p mod 3 != 1, so gcd(3, p-1) = 1 (needed for e=3)
  const allPrimes = [251, 257, 263, 269, 271, 277, 281, 283, 293, 307, 311, 313,
    317, 331, 337, 347, 349, 353, 359, 367, 373, 379, 383, 389, 397, 401, 409,
    419, 421, 431, 433, 439, 443, 449, 457, 461, 463, 467, 479, 487, 491, 499,
    503, 509, 521, 523, 541, 547, 557, 563, 569, 571, 577, 587, 593, 599, 601];
  const primes = allPrimes.filter(p => (p - 1) % 3 !== 0);
  const p = primes[Math.floor(Math.random() * primes.length)];
  let q = primes[Math.floor(Math.random() * primes.length)];
  while (q === p) q = primes[Math.floor(Math.random() * primes.length)];
  const N = p * q;
  const phi = (p - 1) * (q - 1);
  const e = 3; // small e for Håstad demo
  // Compute d = e^-1 mod phi using extended Euclidean
  const d = modInverse(e, phi);
  return { p, q, N, e, d, phi };
}

function modInverse(a, m) {
  let [old_r, r] = [a, m];
  let [old_s, s] = [1, 0];
  while (r !== 0) {
    const q = Math.floor(old_r / r);
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  return ((old_s % m) + m) % m;
}

function toyRSAEncrypt(N, e, m) {
  return Number(modPow(m, e, N));
}

function toyRSADecrypt(N, d, c) {
  return Number(modPow(c, d, N));
}

// Integer cube root (Newton's method)
function intCubeRoot(n) {
  if (n <= 0) return 0;
  let x = Math.ceil(Math.pow(n, 1/3));
  // Refine
  for (let i = 0; i < 100; i++) {
    const x3 = x * x * x;
    if (x3 === n) return x;
    if (x3 < n) { x++; continue; }
    x--;
    if (x * x * x <= n) return x * x * x === n ? x : -1;
  }
  return x * x * x === n ? x : -1;
}

// CRT solver for 2-3 congruences
function crtSolve(residues, moduli) {
  const N = moduli.reduce((a, b) => BigInt(a) * BigInt(b), 1n);
  let result = 0n;
  for (let i = 0; i < residues.length; i++) {
    const Mi = N / BigInt(moduli[i]);
    const mi = BigInt(moduli[i]);
    let [old_r, r, old_s, s] = [Mi % mi, mi, 1n, 0n];
    while (r !== 0n) {
      const q = old_r / r;
      [old_r, r] = [r, old_r - q * r];
      [old_s, s] = [s, old_s - q * s];
    }
    const yi = ((old_s % mi) + mi) % mi;
    result += BigInt(residues[i]) * Mi * yi;
  }
  return Number(result % N);
}

function hastadAttack(message) {
  // Generate 3 independent RSA keypairs with e=3
  const keys = [];
  const usedN = new Set();
  for (let i = 0; i < 3; i++) {
    let kp;
    do { kp = toyRSAKeygen(); } while (usedN.has(kp.N) || kp.d === undefined || kp.N <= message);
    usedN.add(kp.N);
    keys.push(kp);
  }
  const ciphertexts = keys.map(k => toyRSAEncrypt(k.N, 3, message));
  const moduli = keys.map(k => k.N);
  const m3 = crtSolve(ciphertexts, moduli);
  const recovered = intCubeRoot(m3);
  return { keys, ciphertexts, moduli, m3, recovered, success: recovered === message };
}

// --- PA#15: Digital Signatures (RSA-based) ---
function mockRSASign_PA15(sk_d, N, messageHash) {
  // σ = H(m)^d mod N
  return Number(modPow(messageHash % N, sk_d, N));
}

function mockRSAVerify_PA15(e, N, messageHash, sigma) {
  // σ^e mod N == H(m) mod N?
  const lhs = Number(modPow(sigma, e, N));
  const rhs = messageHash % N;
  return lhs === rhs;
}

// --- PA#16: ElGamal Encryption (toy params) ---
// Using a small safe prime group
const EG_P = 65537; // 2^16+1, Fermat prime
const EG_G = 3;
const EG_Q = 65536; // order (p-1 for Fermat prime)

function elgamalKeygen() {
  const x = 2 + Math.floor(Math.random() * (EG_Q - 3)); // private key
  const h = Number(modPow(EG_G, x, EG_P)); // public key
  return { x, h, p: EG_P, g: EG_G, q: EG_Q };
}

function elgamalEncrypt(pk_h, m) {
  const r = 2 + Math.floor(Math.random() * (EG_Q - 3));
  const c1 = Number(modPow(EG_G, r, EG_P));
  const hr = Number(modPow(pk_h, r, EG_P));
  const c2 = (m * hr) % EG_P;
  return { c1, c2, r };
}

function elgamalDecrypt(sk_x, c1, c2) {
  const c1x = Number(modPow(c1, sk_x, EG_P));
  const c1x_inv = Number(modPow(c1x, EG_P - 2, EG_P)); // Fermat inverse
  return (c2 * c1x_inv) % EG_P;
}

export {
  hex, randomBytes, hashStr, toHex32, xorHex,
  mockAES, mockPRG, mockPRF, mockMAC, mockHash, mockHMAC,
  mockGGMTree, mockCBC, mockOFB, mockCTR,
  mockMerkleDamgard, mockBirthdayAttack, stringToHexBlocks,
  mockCPAEncrypt, mockCPADecrypt, mockCCAEncrypt, mockCCADecrypt,
  mockDLPHash, mockDLPHashTruncated, mockDLPBirthdayAttack,
  dlpCompress, DLP_P, DLP_G, DLP_H_VAL, modPow,
  millerRabin, fermatTest,
  toyRSAKeygen, toyRSAEncrypt, toyRSADecrypt, modInverse, crtSolve, intCubeRoot, hastadAttack,
  mockRSASign_PA15, mockRSAVerify_PA15,
  elgamalKeygen, elgamalEncrypt, elgamalDecrypt, EG_P, EG_G, EG_Q,
};

