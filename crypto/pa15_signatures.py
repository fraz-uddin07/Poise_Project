"""
PA #15 — Digital Signatures
==============================
Implements:
  1. RSA signature: sign(sk, m) = H(m)^d mod N
  2. Hash-then-sign (prevents multiplicative forgery)
  3. EUF-CMA game
  4. Multiplicative homomorphism attack on raw RSA
  5. Interface: Sign(sk, m) -> sigma, Verify(vk, m, sigma) -> bool

Dependencies: PA#12 (RSA), PA#8 (DLP Hash)
"""

import os
import random
from .pa12_rsa import RSA, mod_exp, mod_inverse
from .pa8_dlp_hash import DLP_HashFunction


class RSASignature:
    """
    RSA Digital Signature Scheme.
    
    Sign: σ = H(m)^d mod N
    Verify: σ^e mod N == H(m)
    """
    
    def __init__(self, rsa=None, hash_fn=None, bits=512):
        if rsa is None:
            self.rsa = RSA(bits=bits)
        else:
            self.rsa = rsa
        
        if hash_fn is None:
            self.hash_fn = DLP_HashFunction(bits=32)
        else:
            self.hash_fn = hash_fn
    
    def _hash_message(self, m):
        """Hash message to a value < N."""
        if isinstance(m, str):
            m = m.encode('utf-8')
        h = self.hash_fn.hash(m)
        h_int = int.from_bytes(h, 'big')
        return h_int % self.rsa.params['N']
    
    def Sign(self, m):
        """Sign message m: σ = H(m)^d mod N."""
        h = self._hash_message(m)
        N, d = self.rsa.sk
        sigma = mod_exp(h, d, N)
        return sigma
    
    def Verify(self, m, sigma):
        """Verify signature: σ^e mod N == H(m)."""
        h = self._hash_message(m)
        N, e = self.rsa.pk
        recovered = mod_exp(sigma, e, N)
        return recovered == h
    
    def Sign_raw(self, m_int):
        """Raw RSA signing without hashing (INSECURE — for demo only)."""
        N, d = self.rsa.sk
        return mod_exp(m_int % N, d, N)
    
    def Verify_raw(self, m_int, sigma):
        """Raw RSA verification without hashing."""
        N, e = self.rsa.pk
        return mod_exp(sigma, e, N) == m_int % N


def euf_cma_game(sig_scheme, num_queries=50):
    """
    EUF-CMA game: adversary gets signing oracle, tries to forge.
    """
    # Adversary queries signing oracle
    signed = []
    for _ in range(num_queries):
        m = os.urandom(random.randint(1, 64))
        sigma = sig_scheme.Sign(m)
        signed.append((m, sigma))
    
    # Adversary tries to forge on a new message
    attempts = 20
    successes = 0
    
    for _ in range(attempts):
        m_new = os.urandom(random.randint(1, 64))
        while any(m_new == m for m, _ in signed):
            m_new = os.urandom(random.randint(1, 64))
        
        # Try random signature
        sigma_forge = random.randrange(2, sig_scheme.rsa.params['N'])
        if sig_scheme.Verify(m_new, sigma_forge):
            successes += 1
    
    return {
        'queries': num_queries,
        'forgery_attempts': attempts,
        'successful_forgeries': successes,
        'secure': successes == 0
    }


def multiplicative_forgery_demo(sig_scheme):
    """
    Demonstrate multiplicative homomorphism attack on raw RSA signatures.
    
    Given σ1 = m1^d and σ2 = m2^d, adversary computes:
    σ_forge = σ1 * σ2 = (m1 * m2)^d — a valid signature on m1*m2.
    
    This attack fails with hash-then-sign because H(m1*m2) != H(m1)*H(m2).
    """
    N = sig_scheme.rsa.params['N']
    
    # Choose two messages
    m1 = 42
    m2 = 17
    m_product = (m1 * m2) % N
    
    # Sign raw (no hashing)
    sigma1 = sig_scheme.Sign_raw(m1)
    sigma2 = sig_scheme.Sign_raw(m2)
    
    # Forge signature on m1*m2
    sigma_forged = (sigma1 * sigma2) % N
    
    # Verify the forgery
    raw_forgery_works = sig_scheme.Verify_raw(m_product, sigma_forged)
    
    # Now try with hash-then-sign
    sigma1_hash = sig_scheme.Sign(m1.to_bytes(8, 'big'))
    sigma2_hash = sig_scheme.Sign(m2.to_bytes(8, 'big'))
    sigma_forged_hash = (sigma1_hash * sigma2_hash) % N
    hash_forgery_works = sig_scheme.Verify(
        m_product.to_bytes(8, 'big'), sigma_forged_hash
    )
    
    return {
        'raw_rsa': {
            'm1': m1, 'm2': m2, 'm1*m2': m_product,
            'forgery_valid': raw_forgery_works,
            'vulnerability': 'Multiplicative homomorphism allows forgery'
        },
        'hash_then_sign': {
            'forgery_valid': hash_forgery_works,
            'secure': not hash_forgery_works,
            'reason': 'H(m1*m2) != H(m1)*H(m2) — hash breaks homomorphism'
        }
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #15 — Digital Signatures")
    print("=" * 60)
    
    sig = RSASignature(bits=512)
    
    # Basic sign/verify
    print("\n--- Sign & Verify ---")
    m = b"Hello, Digital Signatures!"
    sigma = sig.Sign(m)
    valid = sig.Verify(m, sigma)
    print(f"  Message: '{m.decode()}'")
    print(f"  Signature valid: {valid}")
    
    # Tamper detection
    tamper = sig.Verify(b"Tampered message!", sigma)
    print(f"  Tampered verify: {tamper}")
    
    # EUF-CMA game
    print("\n--- EUF-CMA Game ---")
    result = euf_cma_game(sig)
    print(f"  Forgery successes: {result['successful_forgeries']} / {result['forgery_attempts']}")
    print(f"  Secure: {result['secure']}")
    
    # Multiplicative forgery
    print("\n--- Multiplicative Forgery Demo ---")
    demo = multiplicative_forgery_demo(sig)
    print(f"  Raw RSA forgery works: {demo['raw_rsa']['forgery_valid']}")
    print(f"  Hash-then-sign forgery works: {demo['hash_then_sign']['forgery_valid']}")
