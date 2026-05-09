"""
PA #14 — Chinese Remainder Theorem & Breaking Textbook RSA
============================================================
Implements:
  1. CRT solver
  2. CRT-based RSA decryption (Garner's algorithm)
  3. Performance comparison (standard vs CRT)
  4. Håstad's broadcast attack
  5. Integer nth root (Newton's method)
  6. Padding defeats the attack demo

Dependencies: PA#12 (RSA), PA#13 (Miller-Rabin)
"""

import os
import time
import random
from .pa12_rsa import RSA, mod_exp, mod_inverse, extended_gcd


def crt(residues, moduli):
    """
    Chinese Remainder Theorem solver.
    
    Given a list of (a_i, n_i) pairs with pairwise coprime n_i,
    find unique x mod (n1*n2*...*nk) satisfying:
      x ≡ a_i (mod n_i) for all i.
    
    Uses the constructive formula:
      x = sum(a_i * M_i * (M_i^(-1) mod n_i)) mod N
    where M_i = N / n_i
    """
    if len(residues) != len(moduli):
        raise ValueError("residues and moduli must have same length")
    
    # Verify pairwise coprime
    for i in range(len(moduli)):
        for j in range(i + 1, len(moduli)):
            g, _, _ = extended_gcd(moduli[i], moduli[j])
            if g != 1:
                raise ValueError(f"Moduli {moduli[i]} and {moduli[j]} are not coprime")
    
    N = 1
    for n in moduli:
        N *= n
    
    x = 0
    for a_i, n_i in zip(residues, moduli):
        M_i = N // n_i
        M_i_inv = mod_inverse(M_i, n_i)
        x += a_i * M_i * M_i_inv
    
    return x % N


def rsa_dec_crt(sk_params, c):
    """
    CRT-based RSA decryption (Garner's algorithm).
    
    Given C and private key params (p, q, dp, dq, q_inv):
      mp = C^dp mod p
      mq = C^dq mod q
      h = q_inv * (mp - mq) mod p
      m = mq + h * q
    
    ~4x faster than standard RSA decryption.
    """
    p = sk_params['p']
    q = sk_params['q']
    dp = sk_params['dp']
    dq = sk_params['dq']
    q_inv = sk_params['q_inv']
    
    # Compute mp and mq
    mp = mod_exp(c, dp, p)
    mq = mod_exp(c, dq, q)
    
    # Garner's recombination
    h = (q_inv * ((mp - mq) % p)) % p
    m = mq + h * q
    
    return m


def performance_comparison(bits=1024, num_trials=100):
    """
    Benchmark standard RSA dec vs CRT dec.
    Expected speedup: ~3-4x.
    """
    rsa = RSA(bits=bits)
    
    # Generate test ciphertexts
    messages = [random.randrange(2, rsa.params['N'] - 1) for _ in range(num_trials)]
    ciphertexts = [rsa.textbook_enc(rsa.pk, m) for m in messages]
    
    # Standard decryption
    start = time.time()
    for c in ciphertexts:
        rsa.textbook_dec(rsa.sk, c)
    standard_time = time.time() - start
    
    # CRT decryption
    start = time.time()
    for c in ciphertexts:
        rsa_dec_crt(rsa.params, c)
    crt_time = time.time() - start
    
    # Verify correctness
    for m, c in zip(messages[:10], ciphertexts[:10]):
        m_standard = rsa.textbook_dec(rsa.sk, c)
        m_crt = rsa_dec_crt(rsa.params, c)
        assert m_standard == m_crt == m, "CRT decryption mismatch!"
    
    return {
        'bits': bits,
        'trials': num_trials,
        'standard_time': round(standard_time, 4),
        'crt_time': round(crt_time, 4),
        'speedup': round(standard_time / crt_time, 2) if crt_time > 0 else float('inf'),
        'correct': True
    }


def integer_nth_root(x, n):
    """
    Compute the integer n-th root of x using Newton's method.
    Returns floor(x^(1/n)).
    """
    if x < 0:
        raise ValueError("Cannot compute nth root of negative number")
    if x == 0:
        return 0
    if n == 1:
        return x
    
    # Initial guess
    guess = int(x ** (1.0 / n)) + 1
    
    # Newton's method
    while True:
        new_guess = ((n - 1) * guess + x // (guess ** (n - 1))) // n
        if new_guess >= guess:
            break
        guess = new_guess
    
    # Verify
    if guess ** n == x:
        return guess
    if (guess - 1) ** n == x:
        return guess - 1
    # Return floor
    while guess ** n > x:
        guess -= 1
    return guess


def hastad_attack(ciphertexts, moduli, e):
    """
    Håstad's Broadcast Attack.
    
    If same message m is encrypted with e different RSA keys (all using
    exponent e), CRT recovers m^e exactly, and we take the e-th root.
    
    For e=3: three ciphertexts suffice.
    """
    if len(ciphertexts) < e:
        raise ValueError(f"Need at least {e} ciphertexts for e={e}")
    
    # Use first e ciphertexts/moduli
    c_list = ciphertexts[:e]
    n_list = moduli[:e]
    
    # Apply CRT to recover m^e mod (N1*N2*...*Ne)
    m_e = crt(c_list, n_list)
    
    # Since m < Ni for all i, m^e < N1*N2*...*Ne
    # So m^e mod (N1*...*Ne) = m^e exactly as an integer
    
    # Take the integer e-th root
    m = integer_nth_root(m_e, e)
    
    # Verify
    if m ** e == m_e:
        return {
            'success': True,
            'recovered_m': m,
            'm_e': m_e,
            'verification': m ** e == m_e
        }
    else:
        return {
            'success': False,
            'closest_m': m,
            'note': 'Integer root not exact — message may be padded'
        }


def hastad_attack_demo(bits=64, e=3):
    """
    Full demo: generate e RSA key pairs, encrypt same message, recover it.
    """
    # Generate e key pairs all with exponent e
    keys = []
    for _ in range(e):
        rsa = RSA(bits=bits)
        # Force small exponent
        rsa.params['e'] = e
        rsa.pk = (rsa.params['N'], e)
        # Recompute d for e=3
        try:
            d = mod_inverse(e, rsa.params['phi_N'])
            rsa.params['d'] = d
            rsa.sk = (rsa.params['N'], d)
            keys.append(rsa)
        except ValueError:
            continue  # gcd(3, phi) != 1, retry
    
    if len(keys) < e:
        return {'error': 'Could not generate enough keys with e=3'}
    
    # Choose a small message
    min_N = min(k.params['N'] for k in keys)
    m = random.randrange(2, min(min_N, 1000))
    
    # Encrypt under each key
    ciphertexts = [rsa.textbook_enc(rsa.pk, m) for rsa in keys]
    moduli = [rsa.params['N'] for rsa in keys]
    
    # Attack
    result = hastad_attack(ciphertexts, moduli, e)
    result['original_m'] = m
    result['match'] = result.get('recovered_m') == m
    
    return result


def padding_defeats_attack_demo(bits=64, e=3):
    """
    Show that PKCS#1 v1.5 padding defeats Håstad's attack.
    Each padded message is different -> CRT recovers garbage.
    """
    keys = []
    for _ in range(e + 2):
        rsa = RSA(bits=bits)
        rsa.params['e'] = e
        rsa.pk = (rsa.params['N'], e)
        try:
            d = mod_inverse(e, rsa.params['phi_N'])
            rsa.params['d'] = d
            rsa.sk = (rsa.params['N'], d)
            keys.append(rsa)
        except ValueError:
            continue
    
    if len(keys) < e:
        return {'error': 'Could not generate enough keys'}
    
    m = b"Hi"
    
    # With padding, each ciphertext encrypts different padded value
    ciphertexts = [rsa.pkcs15_enc(rsa.pk, m) for rsa in keys[:e]]
    moduli = [rsa.params['N'] for rsa in keys[:e]]
    
    result = hastad_attack(ciphertexts, moduli, e)
    
    return {
        'attack_success': result.get('success', False) and result.get('recovered_m') == int.from_bytes(m, 'big'),
        'padding_protected': not (result.get('success', False) and result.get('recovered_m') == int.from_bytes(m, 'big')),
        'explanation': (
            'With PKCS#1 v1.5, each encryption adds random padding, '
            'so different recipients encrypt different padded values. '
            'CRT does not recover m^e and the cube root fails.'
        )
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #14 — CRT & Håstad Broadcast Attack")
    print("=" * 60)
    
    # CRT test
    print("\n--- CRT Solver ---")
    x = crt([2, 3, 1], [3, 5, 7])
    print(f"  x ≡ 2(mod 3), 3(mod 5), 1(mod 7): x = {x}")
    assert x % 3 == 2 and x % 5 == 3 and x % 7 == 1
    
    # CRT RSA decryption
    print("\n--- CRT RSA Decryption ---")
    rsa = RSA(bits=512)
    m = 12345
    c = rsa.textbook_enc(rsa.pk, m)
    m_std = rsa.textbook_dec(rsa.sk, c)
    m_crt = rsa_dec_crt(rsa.params, c)
    print(f"  Standard: {m_std}, CRT: {m_crt}, Match: {m_std == m_crt == m}")
    
    # Integer nth root
    print("\n--- Integer nth Root ---")
    print(f"  cube_root(27) = {integer_nth_root(27, 3)}")
    print(f"  cube_root(125) = {integer_nth_root(125, 3)}")
    
    # Håstad attack
    print("\n--- Håstad Broadcast Attack ---")
    demo = hastad_attack_demo(bits=128, e=3)
    print(f"  Original m: {demo.get('original_m')}")
    print(f"  Recovered m: {demo.get('recovered_m')}")
    print(f"  Match: {demo.get('match')}")
