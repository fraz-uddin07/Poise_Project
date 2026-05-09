"""
PA #2 — Pseudorandom Functions via GGM Tree
=============================================
Implements:
  1. GGM PRF from PA#1 PRG (forward direction)
  2. PRG from PRF (backward direction)
  3. AES plug-in PRF (own AES implementation)
  4. Distinguishing game demo
  5. Interface: F(k, x) for use by PA#3, PA#4, PA#5

Dependencies: PA#1 (PRG)
"""

import os
import random
from .pa1_owf_prg import PRG, DLP_OWF, run_test_suite


# ============================================================
# Own AES-128 Implementation (S-box, MixColumns, etc.)
# ============================================================

# AES S-Box
AES_SBOX = [
    0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
    0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
    0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
    0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
    0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
    0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
    0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
    0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
    0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
    0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
    0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
    0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
    0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
    0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
    0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
    0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]

AES_INV_SBOX = [0] * 256
for i in range(256):
    AES_INV_SBOX[AES_SBOX[i]] = i

AES_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]


def _xtime(a):
    """Multiply by x in GF(2^8)."""
    return ((a << 1) ^ 0x1b) & 0xff if a & 0x80 else (a << 1) & 0xff


def _gf_mult(a, b):
    """Multiply two numbers in GF(2^8)."""
    result = 0
    for _ in range(8):
        if b & 1:
            result ^= a
        a = _xtime(a)
        b >>= 1
    return result


def _sub_bytes(state):
    return [AES_SBOX[b] for b in state]


def _inv_sub_bytes(state):
    return [AES_INV_SBOX[b] for b in state]


def _shift_rows(state):
    """Shift rows of the 4x4 state matrix."""
    # State is stored column-major: state[row + 4*col]
    s = state[:]
    # Row 1: shift left by 1
    s[1], s[5], s[9], s[13] = s[5], s[9], s[13], s[1]
    # Row 2: shift left by 2
    s[2], s[6], s[10], s[14] = s[10], s[14], s[2], s[6]
    # Row 3: shift left by 3
    s[3], s[7], s[11], s[15] = s[15], s[3], s[7], s[11]
    return s


def _inv_shift_rows(state):
    s = state[:]
    s[1], s[5], s[9], s[13] = s[13], s[1], s[5], s[9]
    s[2], s[6], s[10], s[14] = s[10], s[14], s[2], s[6]
    s[3], s[7], s[11], s[15] = s[7], s[11], s[15], s[3]
    return s


def _mix_columns(state):
    s = state[:]
    for i in range(4):
        col = i * 4
        a = [s[col], s[col+1], s[col+2], s[col+3]]
        s[col]   = _gf_mult(2, a[0]) ^ _gf_mult(3, a[1]) ^ a[2] ^ a[3]
        s[col+1] = a[0] ^ _gf_mult(2, a[1]) ^ _gf_mult(3, a[2]) ^ a[3]
        s[col+2] = a[0] ^ a[1] ^ _gf_mult(2, a[2]) ^ _gf_mult(3, a[3])
        s[col+3] = _gf_mult(3, a[0]) ^ a[1] ^ a[2] ^ _gf_mult(2, a[3])
    return s


def _inv_mix_columns(state):
    s = state[:]
    for i in range(4):
        col = i * 4
        a = [s[col], s[col+1], s[col+2], s[col+3]]
        s[col]   = _gf_mult(14, a[0]) ^ _gf_mult(11, a[1]) ^ _gf_mult(13, a[2]) ^ _gf_mult(9, a[3])
        s[col+1] = _gf_mult(9, a[0]) ^ _gf_mult(14, a[1]) ^ _gf_mult(11, a[2]) ^ _gf_mult(13, a[3])
        s[col+2] = _gf_mult(13, a[0]) ^ _gf_mult(9, a[1]) ^ _gf_mult(14, a[2]) ^ _gf_mult(11, a[3])
        s[col+3] = _gf_mult(11, a[0]) ^ _gf_mult(13, a[1]) ^ _gf_mult(9, a[2]) ^ _gf_mult(14, a[3])
    return s


def _add_round_key(state, round_key):
    return [s ^ k for s, k in zip(state, round_key)]


def _key_expansion(key):
    """AES-128 key expansion to generate 11 round keys."""
    # Key is 16 bytes = 4 words
    w = []
    for i in range(4):
        w.append(key[4*i:4*i+4])
    
    for i in range(4, 44):
        temp = list(w[i-1])
        if i % 4 == 0:
            # RotWord + SubWord + Rcon
            temp = [AES_SBOX[temp[1]], AES_SBOX[temp[2]], AES_SBOX[temp[3]], AES_SBOX[temp[0]]]
            temp[0] ^= AES_RCON[i // 4 - 1]
        w.append([a ^ b for a, b in zip(w[i-4], temp)])
    
    # Convert to round keys (each 16 bytes)
    round_keys = []
    for r in range(11):
        rk = []
        for j in range(4):
            rk.extend(w[r * 4 + j])
        round_keys.append(rk)
    
    return round_keys


def aes_encrypt_block(plaintext, key):
    """
    AES-128 encryption of a single 16-byte block.
    Own implementation — no library.
    """
    if len(plaintext) != 16 or len(key) != 16:
        raise ValueError("AES-128 requires 16-byte plaintext and key")
    
    state = list(plaintext)
    round_keys = _key_expansion(list(key))
    
    # Initial round
    state = _add_round_key(state, round_keys[0])
    
    # Rounds 1-9
    for r in range(1, 10):
        state = _sub_bytes(state)
        state = _shift_rows(state)
        state = _mix_columns(state)
        state = _add_round_key(state, round_keys[r])
    
    # Final round (no MixColumns)
    state = _sub_bytes(state)
    state = _shift_rows(state)
    state = _add_round_key(state, round_keys[10])
    
    return bytes(state)


def aes_decrypt_block(ciphertext, key):
    """AES-128 decryption of a single 16-byte block."""
    if len(ciphertext) != 16 or len(key) != 16:
        raise ValueError("AES-128 requires 16-byte ciphertext and key")
    
    state = list(ciphertext)
    round_keys = _key_expansion(list(key))
    
    # Initial round
    state = _add_round_key(state, round_keys[10])
    
    # Rounds 9-1
    for r in range(9, 0, -1):
        state = _inv_shift_rows(state)
        state = _inv_sub_bytes(state)
        state = _add_round_key(state, round_keys[r])
        state = _inv_mix_columns(state)
    
    # Final round
    state = _inv_shift_rows(state)
    state = _inv_sub_bytes(state)
    state = _add_round_key(state, round_keys[0])
    
    return bytes(state)


# ============================================================
# GGM Tree PRF Construction
# ============================================================

class GGM_PRF:
    """
    GGM Tree construction: PRF from PRG.
    
    Given a length-doubling PRG G: {0,1}^n -> {0,1}^{2n},
    write G(s) = G0(s) || G1(s).
    
    F_k(b1 b2 ... bn) = G_{bn}(G_{bn-1}(... G_{b1}(k) ...))
    """
    
    def __init__(self, prg=None, block_size=16):
        """
        Initialize GGM PRF.
        prg: a PRG instance from PA#1 (or None for AES-based)
        block_size: output size in bytes
        """
        self.block_size = block_size
        if prg is not None:
            self.prg = prg
            self.use_aes = False
        else:
            self.prg = None
            self.use_aes = True
    
    def _prg_expand(self, seed_bytes):
        """
        Length-doubling PRG: {0,1}^n -> {0,1}^{2n}.
        Returns (left_half, right_half) = (G0(s), G1(s)).
        """
        if self.use_aes:
            # Use AES as PRG: G(s) = AES_s(0) || AES_s(1)
            if len(seed_bytes) < 16:
                seed_bytes = seed_bytes + b'\x00' * (16 - len(seed_bytes))
            seed_bytes = seed_bytes[:16]
            
            left = aes_encrypt_block(b'\x00' * 16, seed_bytes)
            right = aes_encrypt_block(b'\x01' + b'\x00' * 15, seed_bytes)
            return left, right
        else:
            # Use PA#1 PRG
            seed_int = int.from_bytes(seed_bytes, 'big')
            self.prg.seed(seed_int)
            output = self.prg.next_bytes(self.block_size * 2)
            return output[:self.block_size], output[self.block_size:]
    
    def evaluate(self, key, x):
        """
        Evaluate F_k(x) using GGM tree traversal.
        
        key: bytes (the PRF key)
        x: int or bit string (the input query)
        
        Returns: bytes (the PRF output)
        """
        if isinstance(key, int):
            key = key.to_bytes(self.block_size, 'big')
        
        # Convert x to bits
        if isinstance(x, int):
            x_bits = []
            if x == 0:
                x_bits = [0]
            else:
                temp = x
                while temp > 0:
                    x_bits.append(temp & 1)
                    temp >>= 1
                x_bits.reverse()
        elif isinstance(x, (list, tuple)):
            x_bits = list(x)
        elif isinstance(x, bytes):
            x_bits = []
            for byte in x:
                for i in range(7, -1, -1):
                    x_bits.append((byte >> i) & 1)
        else:
            x_bits = [int(b) for b in str(x)]
        
        # Traverse GGM tree
        current = key
        for bit in x_bits:
            left, right = self._prg_expand(current)
            current = left if bit == 0 else right
        
        return current
    
    def evaluate_detailed(self, key, x):
        """
        Evaluate with step-by-step trace for interactive demo.
        """
        if isinstance(key, int):
            key = key.to_bytes(self.block_size, 'big')
        
        if isinstance(x, int):
            x_bits = []
            if x == 0:
                x_bits = [0]
            else:
                temp = x
                while temp > 0:
                    x_bits.append(temp & 1)
                    temp >>= 1
                x_bits.reverse()
        else:
            x_bits = [int(b) for b in str(x)]
        
        steps = []
        current = key
        for i, bit in enumerate(x_bits):
            left, right = self._prg_expand(current)
            chosen = left if bit == 0 else right
            steps.append({
                'depth': i + 1,
                'bit': bit,
                'input': current.hex(),
                'G0': left.hex(),
                'G1': right.hex(),
                'chosen': 'G0 (left)' if bit == 0 else 'G1 (right)',
                'output': chosen.hex()
            })
            current = chosen
        
        return {
            'key': key.hex(),
            'query': ''.join(str(b) for b in x_bits),
            'steps': steps,
            'result': current.hex()
        }


class AES_PRF:
    """
    AES-128 as a PRF directly: F_k(x) = AES_k(x).
    By the PRP/PRF switching lemma, AES (a PRP) is computationally
    indistinguishable from a PRF for polynomial-time adversaries.
    """
    
    def __init__(self):
        self.block_size = 16
    
    def evaluate(self, key, x):
        """
        F_k(x) = AES_k(x).
        key: 16 bytes
        x: 16 bytes (or int, padded to 16 bytes)
        """
        if isinstance(key, int):
            key = key.to_bytes(16, 'big')
        if isinstance(x, int):
            x = x.to_bytes(16, 'big')
        
        key = key[:16].ljust(16, b'\x00')
        x = x[:16].ljust(16, b'\x00')
        
        return aes_encrypt_block(x, key)


# ============================================================
# Unified PRF Interface
# ============================================================

class PRF:
    """
    Unified PRF interface for use by PA#3, PA#4, PA#5.
    Can use either GGM tree or AES directly.
    """
    
    def __init__(self, mode='aes', prg=None, block_size=16):
        """
        mode: 'aes' for AES-based PRF, 'ggm' for GGM tree PRF
        """
        self.mode = mode
        self.block_size = block_size
        
        if mode == 'aes':
            self._prf = AES_PRF()
        elif mode == 'ggm':
            self._prf = GGM_PRF(prg=prg, block_size=block_size)
        else:
            raise ValueError(f"Unknown PRF mode: {mode}")
    
    def F(self, k, x):
        """
        Evaluate PRF: F_k(x) -> output bytes.
        This is the primary interface for PA#3, PA#4, PA#5.
        """
        return self._prf.evaluate(k, x)
    
    def evaluate(self, k, x):
        """Alias for F(k, x)."""
        return self.F(k, x)


def prg_from_prf(prf, key):
    """
    Backward direction: PRG from PRF.
    G(s) = F_s(0) || F_s(1)
    """
    left = prf.F(key, 0)
    right = prf.F(key, 1)
    return left + right


# ============================================================
# Distinguishing Game
# ============================================================

def distinguishing_game(prf, num_queries=100):
    """
    PRF distinguishing game: query the PRF and a random function
    on the same inputs, confirm no statistical difference.
    """
    key = os.urandom(16)
    
    # Collect PRF outputs
    prf_outputs = []
    random_outputs = []
    
    for _ in range(num_queries):
        x = os.urandom(16)
        prf_out = prf.F(key, x)
        rand_out = os.urandom(16)
        
        prf_outputs.append(prf_out)
        random_outputs.append(rand_out)
    
    # Simple statistical comparison: check byte distribution
    prf_byte_sum = sum(sum(out) for out in prf_outputs)
    rand_byte_sum = sum(sum(out) for out in random_outputs)
    
    prf_mean = prf_byte_sum / (num_queries * 16)
    rand_mean = rand_byte_sum / (num_queries * 16)
    
    # Both should be close to 127.5
    return {
        'queries': num_queries,
        'prf_mean_byte': round(prf_mean, 2),
        'random_mean_byte': round(rand_mean, 2),
        'expected_mean': 127.5,
        'prf_deviation': round(abs(prf_mean - 127.5), 2),
        'random_deviation': round(abs(rand_mean - 127.5), 2),
        'distinguishable': abs(prf_mean - rand_mean) > 20,
        'conclusion': 'PRF appears pseudorandom' if abs(prf_mean - rand_mean) <= 20 else 'WARNING: distinguishable'
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #2 — Pseudorandom Functions via GGM Tree")
    print("=" * 60)
    
    # Test AES
    print("\n--- AES-128 Test ---")
    key = bytes(range(16))
    pt = bytes(range(16))
    ct = aes_encrypt_block(pt, key)
    dt = aes_decrypt_block(ct, key)
    print(f"  Key:       {key.hex()}")
    print(f"  Plaintext: {pt.hex()}")
    print(f"  Encrypted: {ct.hex()}")
    print(f"  Decrypted: {dt.hex()}")
    print(f"  Correct:   {pt == dt}")
    
    # Test GGM PRF
    print("\n--- GGM PRF (AES-based) ---")
    ggm = GGM_PRF()
    k = os.urandom(16)
    for x in range(4):
        result = ggm.evaluate(k, x)
        print(f"  F_k({x}) = {result.hex()}")
    
    # Detailed trace
    print("\n--- GGM Tree Trace (x=0b101) ---")
    detail = ggm.evaluate_detailed(k, '101')
    for step in detail['steps']:
        print(f"  Depth {step['depth']}: bit={step['bit']}, {step['chosen']} -> {step['output'][:16]}...")
    print(f"  Result: {detail['result']}")
    
    # Test unified PRF
    print("\n--- Unified PRF Interface ---")
    prf = PRF(mode='aes')
    k = os.urandom(16)
    print(f"  F_k(0) = {prf.F(k, 0).hex()}")
    print(f"  F_k(1) = {prf.F(k, 1).hex()}")
    
    # Backward: PRG from PRF
    print("\n--- Backward: PRG from PRF ---")
    prg_output = prg_from_prf(prf, k)
    print(f"  G(k) = F_k(0)||F_k(1) = {prg_output.hex()}")
    
    # Run NIST tests on PRG-from-PRF output
    bits = []
    for byte in prg_output:
        for i in range(7, -1, -1):
            bits.append((byte >> i) & 1)
    tests = run_test_suite(bits)
    print(f"  Frequency test: {'PASS' if tests['frequency']['pass'] else 'FAIL'}")
    
    # Distinguishing game
    print("\n--- Distinguishing Game ---")
    result = distinguishing_game(prf, 100)
    print(f"  PRF mean byte: {result['prf_mean_byte']}")
    print(f"  Random mean byte: {result['random_mean_byte']}")
    print(f"  Conclusion: {result['conclusion']}")
