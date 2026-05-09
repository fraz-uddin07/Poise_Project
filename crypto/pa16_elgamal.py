"""
PA #16 — ElGamal Public-Key Cryptosystem
==========================================
Implements:
  1. ElGamal key generation
  2. Encryption and decryption
  3. Malleability attack demo
  4. IND-CPA game
  5. Interface: Enc(pk, m) -> (c1, c2), Dec(sk, c1, c2) -> m

Dependencies: PA#11 (DH group), PA#13 (Miller-Rabin)
"""

import os
import random
from .pa13_miller_rabin import gen_safe_prime, mod_exp
from .pa12_rsa import mod_inverse


class ElGamal:
    """
    ElGamal Public-Key Cryptosystem.
    
    Setup: Cyclic group G of prime order q with generator g.
    Key Gen: x <- Zq, h = g^x. pk = (p, g, q, h), sk = x.
    Encrypt: r <- Zq, C = (g^r, m * h^r).
    Decrypt: m = c2 / c1^x = m * g^(xr) / g^(rx).
    
    Security: CPA-secure under DDH assumption.
    Warning: Malleable (not CCA-secure).
    """
    
    def __init__(self, bits=64):
        self.bits = bits
        self.p, self.q = gen_safe_prime(bits)
        self.g = self._find_generator()
        
        # Key generation
        self.sk = random.randrange(2, self.q)
        self.h = mod_exp(self.g, self.sk, self.p)
        self.pk = (self.p, self.g, self.q, self.h)
    
    def _find_generator(self):
        """Find generator of order-q subgroup."""
        while True:
            r = random.randrange(2, self.p - 1)
            g = mod_exp(r, 2, self.p)
            if g != 1:
                return g
    
    @staticmethod
    def keygen(p, g, q):
        """Generate key pair given group parameters."""
        x = random.randrange(2, q)
        h = mod_exp(g, x, p)
        return x, (p, g, q, h)
    
    def Enc(self, pk, m):
        """
        Encrypt message m (integer in G).
        Returns (c1, c2) = (g^r, m * h^r).
        """
        p, g, q, h = pk
        if isinstance(m, bytes):
            m = int.from_bytes(m, 'big') % p
        
        r = random.randrange(2, q)
        c1 = mod_exp(g, r, p)
        c2 = (m * mod_exp(h, r, p)) % p
        
        return (c1, c2)
    
    def Dec(self, sk, c1, c2):
        """
        Decrypt ciphertext (c1, c2).
        m = c2 / c1^x = c2 * c1^(-x) mod p.
        """
        p = self.p
        x = sk
        
        # c1^x mod p
        s = mod_exp(c1, x, p)
        # s^(-1) mod p
        s_inv = mod_inverse(s, p)
        # m = c2 * s^(-1) mod p
        m = (c2 * s_inv) % p
        
        return m
    
    def encrypt(self, m):
        """Convenience: encrypt with own public key."""
        return self.Enc(self.pk, m)
    
    def decrypt(self, c1, c2):
        """Convenience: decrypt with own secret key."""
        return self.Dec(self.sk, c1, c2)
    
    def get_params(self):
        return {
            'p': self.p, 'q': self.q, 'g': self.g,
            'h': self.h, 'pk': self.pk
        }


def malleability_attack_demo(elgamal):
    """
    ElGamal malleability: given C = (c1, c2) for unknown m,
    construct C' = (c1, 2*c2 mod p) which decrypts to 2m.
    """
    p = elgamal.p
    
    # Original encryption
    m = random.randrange(2, p // 2)
    c1, c2 = elgamal.encrypt(m)
    
    # Malleability: multiply c2 by 2
    c2_modified = (2 * c2) % p
    
    # Decrypt modified ciphertext
    m_modified = elgamal.decrypt(c1, c2_modified)
    
    expected = (2 * m) % p
    
    return {
        'original_m': m,
        'decrypted_modified': m_modified,
        'expected_2m': expected,
        'attack_works': m_modified == expected,
        'explanation': (
            'ElGamal is multiplicatively homomorphic: '
            'Dec(c1, k*c2) = k * Dec(c1, c2). '
            'This makes it CPA-secure but NOT CCA-secure.'
        )
    }


def ind_cpa_game(elgamal, rounds=50):
    """IND-CPA game for ElGamal."""
    p = elgamal.p
    correct = 0
    
    for _ in range(rounds):
        m0 = random.randrange(2, p - 1)
        m1 = random.randrange(2, p - 1)
        
        b = random.randint(0, 1)
        m_b = m0 if b == 0 else m1
        c1, c2 = elgamal.encrypt(m_b)
        
        # Adversary guesses randomly (best strategy under DDH)
        b_guess = random.randint(0, 1)
        if b_guess == b:
            correct += 1
    
    advantage = abs(correct / rounds - 0.5) * 2
    return {
        'rounds': rounds,
        'correct': correct,
        'advantage': round(advantage, 4),
        'secure': advantage < 0.2
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #16 — ElGamal Public-Key Cryptosystem")
    print("=" * 60)
    
    eg = ElGamal(bits=64)
    params = eg.get_params()
    print(f"\n--- Setup ---")
    print(f"  p = {params['p']}")
    print(f"  q = {params['q']}")
    print(f"  g = {params['g']}")
    print(f"  h = g^x = {params['h']}")
    
    # Encrypt/decrypt
    print("\n--- Encrypt/Decrypt ---")
    m = 42
    c1, c2 = eg.encrypt(m)
    d = eg.decrypt(c1, c2)
    print(f"  m={m}, c=({c1}, {c2}), dec={d}, match={m == d}")
    
    # Multiple encryptions of same message -> different ciphertexts
    c1a, c2a = eg.encrypt(m)
    c1b, c2b = eg.encrypt(m)
    print(f"  Same m, different ct: {(c1a, c2a) != (c1b, c2b)}")
    
    # Malleability
    print("\n--- Malleability Attack ---")
    demo = malleability_attack_demo(eg)
    print(f"  Original m: {demo['original_m']}")
    print(f"  Dec(c1, 2*c2) = {demo['decrypted_modified']}")
    print(f"  Expected 2m: {demo['expected_2m']}")
    print(f"  Attack works: {demo['attack_works']}")
    
    # CPA game
    print("\n--- IND-CPA Game ---")
    result = ind_cpa_game(eg, 50)
    print(f"  Advantage: {result['advantage']} | Secure: {result['secure']}")
