"""
PA #9 — Birthday Attack (Collision Finding)
=============================================
Implements:
  1. Naive birthday algorithm (sort/dict-based)
  2. Floyd's cycle detection (space-efficient)
  3. Attack on toy hash functions (n=8,12,16 bits)
  4. Attack on truncated DLP hash
  5. Empirical birthday curve (100 trials per n)
  6. MD5/SHA-1 context computation

Dependencies: PA#8 (DLP Hash)
"""

import os
import random
import math
import time


def naive_birthday_attack(hash_fn, n_bits, max_trials=None):
    """
    Naive birthday algorithm.
    
    Hash k = ceil(1.2 * 2^(n/2)) random inputs, store in dictionary,
    return first collision pair (x, x') with H(x) = H(x').
    
    Time: O(k), Space: O(k)
    """
    if max_trials is None:
        max_trials = int(1.5 * (2 ** (n_bits / 2))) + 100
    
    seen = {}  # hash_output -> input
    evaluations = 0
    
    for _ in range(max_trials):
        x = os.urandom(max(1, n_bits // 4))
        h = hash_fn(x)
        evaluations += 1
        
        if h in seen and seen[h] != x:
            return {
                'collision_found': True,
                'evaluations': evaluations,
                'expected': int(2 ** (n_bits / 2)),
                'input1': seen[h],
                'input2': x,
                'hash': h,
                'ratio': round(evaluations / (2 ** (n_bits / 2)), 2)
            }
        seen[h] = x
    
    return {
        'collision_found': False,
        'evaluations': evaluations,
        'expected': int(2 ** (n_bits / 2))
    }


def floyd_cycle_attack(hash_fn, n_bits, max_iterations=None):
    """
    Floyd's cycle-finding birthday attack (space-efficient).
    
    Treat hash as f: {0,1}^n -> {0,1}^n.
    Use tortoise-and-hare to find cycle, then extract collision.
    
    Time: O(2^(n/2)), Space: O(1)
    """
    if max_iterations is None:
        max_iterations = 3 * (2 ** (n_bits / 2)) + 1000
    
    # Initial value
    x0 = os.urandom(max(1, (n_bits + 7) // 8))
    
    # Truncation function to make output fit as input
    def f(x):
        h = hash_fn(x)
        # Truncate/pad to consistent size
        size = max(1, (n_bits + 7) // 8)
        if len(h) > size:
            h = h[:size]
        elif len(h) < size:
            h = h + b'\x00' * (size - len(h))
        return h
    
    # Phase 1: Find a point in the cycle (tortoise and hare)
    tortoise = f(x0)
    hare = f(f(x0))
    evaluations = 3
    
    iterations = 0
    while tortoise != hare and iterations < max_iterations:
        tortoise = f(tortoise)
        hare = f(f(hare))
        evaluations += 3
        iterations += 1
    
    if iterations >= max_iterations:
        return {
            'collision_found': False,
            'evaluations': evaluations,
            'reason': 'max iterations reached'
        }
    
    # Phase 2: Find the start of the cycle
    tortoise = x0
    while tortoise != hare:
        prev_tortoise = tortoise
        prev_hare = hare
        tortoise = f(tortoise)
        hare = f(hare)
        evaluations += 2
    
    # Phase 3: Find two distinct inputs that collide
    # Go around the cycle to find collision
    x1 = tortoise
    x2 = f(tortoise)
    evaluations += 1
    step = 0
    
    while f(x1) != f(x2) and step < max_iterations:
        x2 = f(x2)
        evaluations += 2
        step += 1
    
    if x1 != x2 and f(x1) == f(x2):
        return {
            'collision_found': True,
            'evaluations': evaluations,
            'expected': int(2 ** (n_bits / 2)),
            'input1': x1,
            'input2': x2,
            'hash': f(x1),
            'ratio': round(evaluations / (2 ** (n_bits / 2)), 2)
        }
    
    return {
        'collision_found': False,
        'evaluations': evaluations,
        'expected': int(2 ** (n_bits / 2)),
        'reason': 'cycle found but no distinct collision extracted'
    }


def make_toy_hash(n_bits):
    """
    Create a deliberately weak hash function with n-bit output.
    Uses simple mixing for speed.
    """
    mask = (1 << n_bits) - 1
    
    def toy_hash(data):
        if isinstance(data, str):
            data = data.encode()
        
        # Simple hash: multiply-shift
        h = 0x12345678
        for b in data:
            h = ((h * 31) + b) & 0xFFFFFFFF
            h ^= (h >> 16)
        
        h &= mask
        return h.to_bytes((n_bits + 7) // 8, 'big')
    
    return toy_hash


def attack_toy_hashes():
    """
    Run birthday attacks on toy hashes with n=8,12,16 bits.
    Plot evaluations needed vs 2^(n/2).
    """
    results = {}
    
    for n in [8, 12, 16]:
        toy = make_toy_hash(n)
        
        # Naive attack
        naive_result = naive_birthday_attack(toy, n)
        
        results[n] = {
            'n_bits': n,
            'expected_2_n_2': 2 ** (n // 2),
            'naive_evaluations': naive_result['evaluations'],
            'naive_found': naive_result['collision_found'],
            'naive_ratio': naive_result.get('ratio', 'N/A')
        }
    
    return results


def attack_truncated_dlp_hash(dlp_hash_fn, n_bits=16):
    """
    Attack truncated DLP hash with birthday attack.
    Truncate to n_bits and find collision.
    """
    mask = (1 << n_bits) - 1
    
    def truncated(data):
        h = dlp_hash_fn.hash(data)
        h_int = int.from_bytes(h, 'big') & mask
        return h_int.to_bytes((n_bits + 7) // 8, 'big')
    
    return naive_birthday_attack(truncated, n_bits)


def empirical_birthday_curve(n_bits=10, num_trials=100):
    """
    Run many independent trials and plot distribution
    of queries until first collision.
    """
    toy = make_toy_hash(n_bits)
    collision_counts = []
    
    for _ in range(num_trials):
        seen = {}
        count = 0
        
        while True:
            x = os.urandom(max(1, n_bits // 4))
            h = toy(x)
            count += 1
            
            if h in seen:
                collision_counts.append(count)
                break
            seen[h] = x
            
            if count > 5 * (2 ** (n_bits / 2)):
                collision_counts.append(count)
                break
    
    avg = sum(collision_counts) / len(collision_counts)
    expected = math.sqrt(math.pi / 2) * (2 ** (n_bits / 2))
    
    return {
        'n_bits': n_bits,
        'trials': num_trials,
        'average_queries': round(avg, 1),
        'expected_queries': round(expected, 1),
        'median_queries': sorted(collision_counts)[num_trials // 2],
        'min_queries': min(collision_counts),
        'max_queries': max(collision_counts),
        'ratio_avg_expected': round(avg / expected, 2),
        'distribution': collision_counts
    }


def md5_sha1_context():
    """
    Compute 2^(n/2) for MD5 (n=128) and SHA-1 (n=160).
    Express in terms of modern CPU speed.
    """
    cpu_hashes_per_sec = 1e9  # 10^9 hashes/sec
    
    md5_work = 2 ** 64
    sha1_work = 2 ** 80
    sha256_work = 2 ** 128
    
    return {
        'MD5': {
            'output_bits': 128,
            'birthday_work': '2^64',
            'seconds': md5_work / cpu_hashes_per_sec,
            'years': md5_work / (cpu_hashes_per_sec * 3600 * 24 * 365.25),
            'status': 'BROKEN (2005)',
            'note': 'Collisions found in practice'
        },
        'SHA-1': {
            'output_bits': 160,
            'birthday_work': '2^80',
            'seconds': sha1_work / cpu_hashes_per_sec,
            'years': sha1_work / (cpu_hashes_per_sec * 3600 * 24 * 365.25),
            'status': 'DEPRECATED (2017)',
            'note': 'SHAttered attack found collision'
        },
        'SHA-256': {
            'output_bits': 256,
            'birthday_work': '2^128',
            'seconds': sha256_work / cpu_hashes_per_sec,
            'years': sha256_work / (cpu_hashes_per_sec * 3600 * 24 * 365.25),
            'status': 'SECURE',
            'note': 'Currently secure, standard recommendation'
        }
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #9 — Birthday Attack (Collision Finding)")
    print("=" * 60)
    
    # Attack toy hashes
    print("\n--- Toy Hash Attacks ---")
    results = attack_toy_hashes()
    for n, r in results.items():
        print(f"  n={n}: expected ~{r['expected_2_n_2']}, actual {r['naive_evaluations']}, "
              f"ratio={r['naive_ratio']}, found={r['naive_found']}")
    
    # Empirical curve
    print("\n--- Empirical Birthday Curve (n=10, 50 trials) ---")
    curve = empirical_birthday_curve(10, 50)
    print(f"  Average queries: {curve['average_queries']}")
    print(f"  Expected: {curve['expected_queries']}")
    print(f"  Ratio: {curve['ratio_avg_expected']}")
    
    # MD5/SHA-1 context
    print("\n--- MD5/SHA-1/SHA-256 Context ---")
    ctx = md5_sha1_context()
    for name, info in ctx.items():
        print(f"  {name}: {info['birthday_work']} ops, ~{info['years']:.2e} years @ 10^9 H/s | {info['status']}")
