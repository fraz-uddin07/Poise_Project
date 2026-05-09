"""
PA #12 — Textbook RSA + PKCS#1 v1.5
======================================
Implements:
  1. RSA key generation using PA#13 Miller-Rabin
  2. Textbook RSA encryption/decryption
  3. PKCS#1 v1.5 padding
  4. Determinism attack on textbook RSA
  5. Simplified Bleichenbacher padding oracle
  6. Interface: Enc(pk, m), Dec(sk, c) for both variants

Dependencies: PA#13 (Miller-Rabin)
"""

import os
import random
from .pa13_miller_rabin import gen_prime, mod_exp


def extended_gcd(a, b):
    """Extended Euclidean Algorithm. Returns (gcd, x, y) where ax + by = gcd."""
    if a == 0:
        return b, 0, 1
    gcd, x1, y1 = extended_gcd(b % a, a)
    x = y1 - (b // a) * x1
    y = x1
    return gcd, x, y


def mod_inverse(a, n):
    """Compute modular inverse a^(-1) mod n using extended Euclidean algorithm."""
    gcd, x, _ = extended_gcd(a % n, n)
    if gcd != 1:
        raise ValueError(f"No modular inverse: gcd({a}, {n}) = {gcd}")
    return x % n


class RSA:
    """
    Textbook RSA + PKCS#1 v1.5 Implementation.
    """
    
    def __init__(self, bits=1024):
        """Generate RSA key pair."""
        self.bits = bits
        self.pk, self.sk, self.params = self.keygen(bits)
    
    @staticmethod
    def keygen(bits):
        """
        RSA key generation.
        1. Choose large primes p, q
        2. N = p * q
        3. phi(N) = (p-1)(q-1)
        4. e = 65537 (standard)
        5. d = e^(-1) mod phi(N)
        """
        half_bits = bits // 2
        
        # Generate two primes
        p = gen_prime(half_bits)
        q = gen_prime(half_bits)
        while p == q:
            q = gen_prime(half_bits)
        
        N = p * q
        phi_N = (p - 1) * (q - 1)
        
        e = 65537
        # Ensure gcd(e, phi_N) = 1
        while True:
            gcd, _, _ = extended_gcd(e, phi_N)
            if gcd == 1:
                break
            # Very rare: try next odd number
            e += 2
        
        d = mod_inverse(e, phi_N)
        
        # CRT parameters for fast decryption (PA#14)
        dp = d % (p - 1)
        dq = d % (q - 1)
        q_inv = mod_inverse(q, p)
        
        pk = (N, e)
        sk = (N, d)
        params = {
            'p': p, 'q': q, 'N': N, 'e': e, 'd': d,
            'phi_N': phi_N, 'dp': dp, 'dq': dq, 'q_inv': q_inv
        }
        
        return pk, sk, params
    
    # ============ Textbook RSA ============
    
    @staticmethod
    def textbook_enc(pk, m):
        """Textbook RSA encryption: C = m^e mod N."""
        N, e = pk
        if isinstance(m, bytes):
            m = int.from_bytes(m, 'big')
        if m >= N:
            raise ValueError("Message too large for modulus")
        return mod_exp(m, e, N)
    
    @staticmethod
    def textbook_dec(sk, c):
        """Textbook RSA decryption: m = c^d mod N."""
        N, d = sk
        return mod_exp(c, d, N)
    
    # ============ PKCS#1 v1.5 ============
    
    def pkcs15_enc(self, pk, m):
        """
        PKCS#1 v1.5 encryption.
        EM = 00 || 02 || PS (random nonzero, >=8 bytes) || 00 || m
        C = EM^e mod N
        """
        N, e = pk
        k = (N.bit_length() + 7) // 8  # Modulus byte length
        
        if isinstance(m, str):
            m = m.encode('utf-8')
        
        if len(m) > k - 11:
            raise ValueError(f"Message too long: {len(m)} > {k - 11}")
        
        # Generate PS (random nonzero bytes, >= 8 bytes)
        ps_len = k - len(m) - 3
        ps = bytearray()
        while len(ps) < ps_len:
            byte = os.urandom(1)[0]
            if byte != 0:
                ps.append(byte)
        
        # Build EM = 00 || 02 || PS || 00 || m
        em = b'\x00\x02' + bytes(ps) + b'\x00' + m
        
        # Encrypt
        em_int = int.from_bytes(em, 'big')
        c = mod_exp(em_int, e, N)
        return c
    
    def pkcs15_dec(self, sk, c):
        """
        PKCS#1 v1.5 decryption.
        Decrypt, then strip and validate padding.
        """
        N, d = sk
        k = (N.bit_length() + 7) // 8
        
        # Decrypt
        em_int = mod_exp(c, d, N)
        em = em_int.to_bytes(k, 'big')
        
        # Validate padding
        if em[0] != 0x00 or em[1] != 0x02:
            return None  # Invalid padding
        
        # Find separator 0x00 after PS
        separator_idx = None
        for i in range(2, len(em)):
            if em[i] == 0x00:
                separator_idx = i
                break
        
        if separator_idx is None or separator_idx < 10:  # PS must be >= 8
            return None  # Invalid padding
        
        # Extract message
        return em[separator_idx + 1:]
    
    def pkcs15_padding_valid(self, sk, c):
        """Padding oracle: returns True if ciphertext has valid PKCS#1 v1.5 padding."""
        N, d = sk
        k = (N.bit_length() + 7) // 8
        em_int = mod_exp(c, d, N)
        em = em_int.to_bytes(k, 'big')
        return em[0] == 0x00 and em[1] == 0x02
    
    # ============ Convenience Methods ============
    
    def encrypt(self, m, mode='pkcs15'):
        if mode == 'textbook':
            if isinstance(m, bytes):
                m_int = int.from_bytes(m, 'big')
            else:
                m_int = m
            return self.textbook_enc(self.pk, m_int)
        else:
            return self.pkcs15_enc(self.pk, m)
    
    def decrypt(self, c, mode='pkcs15'):
        if mode == 'textbook':
            return self.textbook_dec(self.sk, c)
        else:
            return self.pkcs15_dec(self.sk, c)


# ============================================================
# Attack Demos
# ============================================================

def determinism_attack_demo(rsa):
    """
    Textbook RSA is deterministic: same plaintext -> same ciphertext.
    This leaks information (e.g., voting, yes/no choices).
    """
    m = 42  # Simple message (e.g., a vote)
    
    c1 = rsa.textbook_enc(rsa.pk, m)
    c2 = rsa.textbook_enc(rsa.pk, m)
    
    # PKCS#1 v1.5 comparison
    c3 = rsa.pkcs15_enc(rsa.pk, b"vote:yes")
    c4 = rsa.pkcs15_enc(rsa.pk, b"vote:yes")
    
    return {
        'textbook': {
            'c1': c1,
            'c2': c2,
            'identical': c1 == c2,
            'vulnerability': 'Same message always produces same ciphertext'
        },
        'pkcs15': {
            'c3': c3,
            'c4': c4,
            'identical': c3 == c4,
            'secure': c3 != c4,
            'reason': 'Random PS bytes ensure different ciphertexts each time'
        }
    }


def bleichenbacher_simplified_demo(rsa):
    """
    Simplified Bleichenbacher padding oracle attack.
    Demonstrates that a padding oracle can leak plaintext.
    
    In the full attack, ~2^20 adaptive queries recover the plaintext.
    Here we show the oracle concept.
    """
    m = b"Secret!"
    c = rsa.pkcs15_enc(rsa.pk, m)
    
    # The oracle: tells us if padding is valid
    valid = rsa.pkcs15_padding_valid(rsa.sk, c)
    
    # Try some modified ciphertexts
    N, e = rsa.pk
    
    results = []
    for s in range(2, 10):
        # Multiply ciphertext by s^e (homomorphic property)
        c_modified = (c * mod_exp(s, e, N)) % N
        is_valid = rsa.pkcs15_padding_valid(rsa.sk, c_modified)
        results.append({'multiplier': s, 'padding_valid': is_valid})
    
    return {
        'original_valid': valid,
        'oracle_responses': results,
        'explanation': (
            'Each oracle response narrows the range of possible plaintexts. '
            'After ~2^20 queries, the full plaintext can be recovered. '
            'This is why PKCS#1 v1.5 is CPA-secure but NOT CCA-secure.'
        ),
        'mitigation': 'Use OAEP (Optimal Asymmetric Encryption Padding)'
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #12 — Textbook RSA + PKCS#1 v1.5")
    print("=" * 60)
    
    # Generate keys (512-bit for speed)
    print("\n--- Key Generation (512-bit) ---")
    rsa = RSA(bits=512)
    print(f"  N = {rsa.params['N']}")
    print(f"  e = {rsa.params['e']}")
    print(f"  p bits = {rsa.params['p'].bit_length()}")
    print(f"  q bits = {rsa.params['q'].bit_length()}")
    
    # Textbook RSA
    print("\n--- Textbook RSA ---")
    m = 12345
    c = rsa.textbook_enc(rsa.pk, m)
    d = rsa.textbook_dec(rsa.sk, c)
    print(f"  m={m}, c={c}, dec={d}, match={m == d}")
    
    # PKCS#1 v1.5
    print("\n--- PKCS#1 v1.5 ---")
    m = b"Hello, RSA!"
    c = rsa.pkcs15_enc(rsa.pk, m)
    d = rsa.pkcs15_dec(rsa.sk, c)
    print(f"  m='{m.decode()}', dec='{d.decode()}', match={m == d}")
    
    # Determinism attack
    print("\n--- Determinism Attack ---")
    demo = determinism_attack_demo(rsa)
    print(f"  Textbook: identical ciphertexts = {demo['textbook']['identical']}")
    print(f"  PKCS#1 v1.5: identical = {demo['pkcs15']['identical']}")
    
    # Bleichenbacher demo
    print("\n--- Bleichenbacher Oracle Demo ---")
    bleich = bleichenbacher_simplified_demo(rsa)
    print(f"  Original padding valid: {bleich['original_valid']}")
    for r in bleich['oracle_responses'][:3]:
        print(f"  Multiplier {r['multiplier']}: valid={r['padding_valid']}")
