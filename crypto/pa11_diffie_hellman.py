"""
PA #11 — Diffie-Hellman Key Exchange
=======================================
Implements:
  1. Group parameter generation (safe prime)
  2. DH key exchange protocol (Alice & Bob)
  3. MITM attack demo
  4. CDH hardness demo

Dependencies: PA#13 (Miller-Rabin)
"""

import os
import random
from .pa13_miller_rabin import gen_safe_prime, mod_exp, gen_prime


class DiffieHellman:
    """
    Diffie-Hellman Key Exchange.
    
    Public parameters: Prime p, generator g of Z*_p (order q).
    1. Alice samples a <- Zq, sends A = g^a mod p.
    2. Bob samples b <- Zq, sends B = g^b mod p.
    3. Alice computes K = B^a = g^(ab).
       Bob computes K = A^b = g^(ab).
    Both share K = g^(ab).
    """
    
    def __init__(self, bits=64):
        """Generate group parameters."""
        self.p, self.q = gen_safe_prime(bits)
        self.g = self._find_generator()
        self.bits = bits
    
    def _find_generator(self):
        """Find generator of order-q subgroup of Z*_p."""
        while True:
            h = random.randrange(2, self.p - 1)
            g = mod_exp(h, 2, self.p)
            if g != 1:
                return g
    
    def alice_step1(self):
        """Alice generates private exponent a and public value A = g^a mod p."""
        a = random.randrange(2, self.q)
        A = mod_exp(self.g, a, self.p)
        return (a, A)
    
    def bob_step1(self):
        """Bob generates private exponent b and public value B = g^b mod p."""
        b = random.randrange(2, self.q)
        B = mod_exp(self.g, b, self.p)
        return (b, B)
    
    def alice_step2(self, a, B):
        """Alice computes shared secret K = B^a mod p."""
        return mod_exp(B, a, self.p)
    
    def bob_step2(self, b, A):
        """Bob computes shared secret K = A^b mod p."""
        return mod_exp(A, b, self.p)
    
    def full_exchange(self):
        """Run complete DH exchange, return both parties' computed keys."""
        a, A = self.alice_step1()
        b, B = self.bob_step1()
        K_alice = self.alice_step2(a, B)
        K_bob = self.bob_step2(b, A)
        return {
            'alice_private': a, 'alice_public': A,
            'bob_private': b, 'bob_public': B,
            'K_alice': K_alice, 'K_bob': K_bob,
            'keys_match': K_alice == K_bob,
            'shared_secret': K_alice
        }
    
    def get_params(self):
        return {'p': self.p, 'q': self.q, 'g': self.g}


def mitm_attack_demo(dh):
    """
    Man-in-the-Middle attack on unauthenticated DH.
    Eve intercepts and substitutes her own values.
    """
    # Alice and Bob generate their values
    a, A = dh.alice_step1()
    b, B = dh.bob_step1()
    
    # Eve intercepts and creates her own key pair
    e = random.randrange(2, dh.q)
    E = mod_exp(dh.g, e, dh.p)
    
    # Eve sends E to both Alice and Bob instead of forwarding
    # Alice thinks she's talking to Bob
    K_alice_eve = dh.alice_step2(a, E)  # Alice computes g^(ae)
    K_eve_alice = mod_exp(A, e, dh.p)   # Eve computes g^(ae)
    
    # Bob thinks he's talking to Alice
    K_bob_eve = dh.bob_step2(b, E)      # Bob computes g^(be)
    K_eve_bob = mod_exp(B, e, dh.p)     # Eve computes g^(be)
    
    return {
        'alice_thinks_key': K_alice_eve,
        'eve_alice_key': K_eve_alice,
        'eve_has_alice_key': K_alice_eve == K_eve_alice,
        'bob_thinks_key': K_bob_eve,
        'eve_bob_key': K_eve_bob,
        'eve_has_bob_key': K_bob_eve == K_eve_bob,
        'alice_bob_different': K_alice_eve != K_bob_eve,
        'eve_can_read_all_traffic': True,
        'mitigation': 'Use authenticated DH with digital signatures (PA#15)'
    }


def cdh_hardness_demo(bits=20):
    """
    CDH hardness: given g^a and g^b, computing g^(ab) without a or b
    requires brute force.
    """
    import time
    
    dh = DiffieHellman(bits=bits)
    a, A = dh.alice_step1()
    b, B = dh.bob_step1()
    target = mod_exp(dh.g, a * b, dh.p)  # The actual g^(ab)
    
    # Brute-force: try all possible values of a
    start = time.time()
    found = False
    attempts = 0
    
    for guess_a in range(1, min(dh.q, 100000)):
        attempts += 1
        if mod_exp(dh.g, guess_a, dh.p) == A:
            # Found a, can compute K
            K_found = mod_exp(B, guess_a, dh.p)
            found = K_found == target
            break
    
    elapsed = time.time() - start
    
    return {
        'bits': bits,
        'brute_force_attempts': attempts,
        'time_seconds': round(elapsed, 3),
        'found': found,
        'group_order': dh.q,
        'note': 'Brute force complexity grows exponentially with bit size'
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #11 — Diffie-Hellman Key Exchange")
    print("=" * 60)
    
    dh = DiffieHellman(bits=32)
    params = dh.get_params()
    print(f"\n--- Group Parameters ---")
    print(f"  p = {params['p']}")
    print(f"  q = {params['q']}")
    print(f"  g = {params['g']}")
    
    # Full exchange
    print("\n--- Full Key Exchange ---")
    result = dh.full_exchange()
    print(f"  Alice public: {result['alice_public']}")
    print(f"  Bob public: {result['bob_public']}")
    print(f"  K_Alice = K_Bob: {result['keys_match']}")
    print(f"  Shared secret: {result['shared_secret']}")
    
    # MITM attack
    print("\n--- MITM Attack Demo ---")
    mitm = mitm_attack_demo(dh)
    print(f"  Eve has Alice's key: {mitm['eve_has_alice_key']}")
    print(f"  Eve has Bob's key: {mitm['eve_has_bob_key']}")
    print(f"  Alice/Bob keys differ: {mitm['alice_bob_different']}")
    
    # CDH hardness
    print("\n--- CDH Hardness Demo ---")
    cdh = cdh_hardness_demo(bits=20)
    print(f"  Brute force attempts: {cdh['brute_force_attempts']}")
    print(f"  Time: {cdh['time_seconds']}s")
