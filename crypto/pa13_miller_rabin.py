"""
PA #13 — Miller-Rabin Primality Testing
========================================
Implements:
  1. miller_rabin(n, k) - probabilistic primality test
  2. gen_prime(bits) - generate a random probable prime
  3. mod_exp(base, exp, mod) - fast modular exponentiation (square-and-multiply)
  4. Carmichael number demo (561)
  5. Performance benchmarking

No external crypto libraries used.
"""

import os
import random
import time


def mod_exp(base, exp, mod):
    """
    Fast modular exponentiation using square-and-multiply.
    Computes base^exp mod mod without using Python's built-in pow(base, exp, mod).
    
    We implement this ourselves as required by the assignment spec.
    """
    if mod == 1:
        return 0
    result = 1
    base = base % mod
    while exp > 0:
        # If exp is odd, multiply result with base
        if exp & 1:
            result = (result * base) % mod
        # exp must be even now
        exp >>= 1
        base = (base * base) % mod
    return result


def miller_rabin(n, k=40):
    """
    Miller-Rabin primality test.
    
    Input: Odd integer n > 2; number of rounds k.
    Returns: True if n is probably prime, False if definitely composite.
    Error probability: <= 4^(-k) for k rounds.
    
    Algorithm:
    1. Write n-1 = 2^s * d with d odd.
    2. For each round:
       a. Choose random witness a in [2, n-2]
       b. Compute x = a^d mod n
       c. Check for non-trivial square roots of 1
    """
    # Handle small cases
    if n < 2:
        return False
    if n == 2 or n == 3:
        return True
    if n % 2 == 0:
        return False
    
    # Small prime check for efficiency
    small_primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]
    for p in small_primes:
        if n == p:
            return True
        if n % p == 0:
            return False
    
    # Write n-1 = 2^s * d with d odd
    s = 0
    d = n - 1
    while d % 2 == 0:
        d //= 2
        s += 1
    
    # Run k rounds of Miller-Rabin
    for _ in range(k):
        # Choose random witness a in [2, n-2]
        a = random.randrange(2, n - 1)
        
        # Compute x = a^d mod n
        x = mod_exp(a, d, n)
        
        if x == 1 or x == n - 1:
            continue
        
        # Square x repeatedly
        composite = True
        for r in range(s - 1):
            x = mod_exp(x, 2, n)
            if x == n - 1:
                composite = False
                break
        
        if composite:
            return False
    
    return True


def is_prime(n):
    """Convenience wrapper: test primality with 40 rounds."""
    return miller_rabin(n, 40)


def gen_prime(bits):
    """
    Generate a random probable prime of the specified bit length.
    
    Repeatedly samples random odd integers of 'bits' bits and tests
    with k=40 rounds of Miller-Rabin until a probable prime is found.
    Then verifies with 100 additional rounds as a sanity check.
    """
    while True:
        # Generate random odd number with the top bit set (ensures correct bit length)
        n = int.from_bytes(os.urandom((bits + 7) // 8), 'big')
        # Ensure it's exactly 'bits' bits
        n |= (1 << (bits - 1))  # Set top bit
        n |= 1  # Ensure odd
        # Mask to exact bit length
        n &= (1 << bits) - 1
        n |= (1 << (bits - 1))  # Re-set top bit after mask
        n |= 1  # Re-ensure odd
        
        if miller_rabin(n, 40):
            # Sanity check with 100 rounds
            if miller_rabin(n, 100):
                return n


def gen_safe_prime(bits):
    """
    Generate a safe prime p = 2q + 1 where both p and q are prime.
    Used for Diffie-Hellman and ElGamal group generation.
    """
    while True:
        q = gen_prime(bits - 1)
        p = 2 * q + 1
        if miller_rabin(p, 40):
            return p, q


def fermat_test(n, k=40):
    """
    Naive Fermat primality test (for comparison with Miller-Rabin).
    Fails on Carmichael numbers.
    """
    if n < 2:
        return False
    if n == 2:
        return True
    if n % 2 == 0:
        return False
    
    for _ in range(k):
        a = random.randrange(2, n)
        if mod_exp(a, n - 1, n) != 1:
            return False
    return True


def carmichael_demo():
    """
    Demonstrate that n=561 (smallest Carmichael number) passes Fermat
    but is correctly rejected by Miller-Rabin.
    """
    n = 561  # 561 = 3 * 11 * 17
    
    results = {
        'n': n,
        'factorization': '3 × 11 × 17',
        'fermat_results': [],
        'miller_rabin_results': []
    }
    
    # Run Fermat test multiple times
    fermat_passes = 0
    for _ in range(100):
        if fermat_test(n, 1):
            fermat_passes += 1
    results['fermat_pass_rate'] = fermat_passes / 100
    
    # Run Miller-Rabin
    mr_passes = 0
    for _ in range(100):
        if miller_rabin(n, 1):
            mr_passes += 1
    results['miller_rabin_pass_rate'] = mr_passes / 100
    
    # Miller-Rabin with multiple rounds should always reject
    results['miller_rabin_40_rounds'] = miller_rabin(n, 40)
    
    return results


def performance_benchmark():
    """
    Benchmark prime generation for various bit sizes.
    Reports average candidates sampled and time taken.
    """
    import math
    
    results = {}
    for bits in [512, 1024, 2048]:
        start = time.time()
        candidates = 0
        
        # Generate one prime and count attempts
        while True:
            candidates += 1
            n = int.from_bytes(os.urandom((bits + 7) // 8), 'big')
            n |= (1 << (bits - 1))
            n |= 1
            n &= (1 << bits) - 1
            n |= (1 << (bits - 1))
            n |= 1
            
            if miller_rabin(n, 40):
                break
        
        elapsed = time.time() - start
        theoretical = math.log(2 ** bits) * 0.5  # ~ln(n)/2 for odd candidates
        
        results[bits] = {
            'candidates_sampled': candidates,
            'time_seconds': round(elapsed, 3),
            'theoretical_expected': round(theoretical, 1),
            'prime_found': n
        }
    
    return results


def miller_rabin_detailed(n, k=1):
    """
    Detailed Miller-Rabin test showing all witness values.
    Used for interactive demo.
    """
    if n < 2:
        return {'result': 'COMPOSITE', 'reason': 'n < 2'}
    if n == 2 or n == 3:
        return {'result': 'PROBABLY PRIME', 'reason': 'small prime'}
    if n % 2 == 0:
        return {'result': 'COMPOSITE', 'reason': 'even number'}
    
    # Write n-1 = 2^s * d
    s = 0
    d = n - 1
    while d % 2 == 0:
        d //= 2
        s += 1
    
    rounds = []
    for i in range(k):
        a = random.randrange(2, n - 1)
        x = mod_exp(a, d, n)
        
        round_info = {
            'round': i + 1,
            'witness': a,
            'a^d mod n': x,
            'squarings': []
        }
        
        if x == 1 or x == n - 1:
            round_info['verdict'] = 'PASS (initial check)'
            rounds.append(round_info)
            continue
        
        found = False
        for r in range(s - 1):
            x = mod_exp(x, 2, n)
            round_info['squarings'].append(x)
            if x == n - 1:
                round_info['verdict'] = f'PASS (found n-1 at squaring {r+1})'
                found = True
                break
        
        if not found:
            round_info['verdict'] = 'FAIL (composite witness found)'
            rounds.append(round_info)
            return {
                'result': 'COMPOSITE',
                'n': n,
                's': s,
                'd': d,
                'rounds': rounds
            }
        
        rounds.append(round_info)
    
    return {
        'result': 'PROBABLY PRIME',
        'n': n,
        's': s,
        'd': d,
        'rounds': rounds
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #13 — Miller-Rabin Primality Testing")
    print("=" * 60)
    
    # Test basic primality
    print("\n--- Basic Tests ---")
    test_numbers = [2, 3, 4, 17, 561, 1009, 1024]
    for n in test_numbers:
        result = miller_rabin(n, 40)
        print(f"  is_prime({n}) = {result}")
    
    # Carmichael demo
    print("\n--- Carmichael Number Demo (n=561) ---")
    demo = carmichael_demo()
    print(f"  n = {demo['n']} = {demo['factorization']}")
    print(f"  Fermat pass rate: {demo['fermat_pass_rate']:.0%}")
    print(f"  Miller-Rabin (1 round) pass rate: {demo['miller_rabin_pass_rate']:.0%}")
    print(f"  Miller-Rabin (40 rounds): {'PRIME' if demo['miller_rabin_40_rounds'] else 'COMPOSITE'}")
    
    # Generate primes
    print("\n--- Prime Generation ---")
    for bits in [64, 128, 256]:
        p = gen_prime(bits)
        print(f"  {bits}-bit prime: {p}")
    
    # Detailed test
    print("\n--- Detailed Test on 561 ---")
    detail = miller_rabin_detailed(561, 3)
    print(f"  Result: {detail['result']}")
    for r in detail.get('rounds', []):
        print(f"  Round {r['round']}: witness={r['witness']}, a^d mod n={r['a^d mod n']}, verdict={r['verdict']}")
