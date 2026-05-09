#!/usr/bin/env python3
"""
CS8.401: Principles of Information Security
Master Test Runner — All Programming Assignments (PA#1–PA#20)

Runs each PA module's tests and reports results.
"""

import sys
import time
import traceback

def run_test(name, test_fn):
    """Run a test function and report results."""
    print(f"\n{'='*70}")
    print(f"  {name}")
    print(f"{'='*70}")
    try:
        start = time.time()
        test_fn()
        elapsed = time.time() - start
        print(f"\n  ✅ {name} — PASSED ({elapsed:.2f}s)")
        return True
    except Exception as e:
        print(f"\n  ❌ {name} — FAILED: {e}")
        traceback.print_exc()
        return False


def test_pa13():
    """PA#13 — Miller-Rabin Primality Testing"""
    from crypto.pa13_miller_rabin import miller_rabin, gen_prime, mod_exp, carmichael_demo
    
    # Basic tests
    assert miller_rabin(2) == True
    assert miller_rabin(3) == True
    assert miller_rabin(4) == False
    assert miller_rabin(17) == True
    assert miller_rabin(561) == False  # Carmichael number
    print("  Basic primality tests: OK")
    
    # Generate primes
    for bits in [32, 64]:
        p = gen_prime(bits)
        assert miller_rabin(p, 100)
        print(f"  Generated {bits}-bit prime: {p}")
    
    # Carmichael demo
    demo = carmichael_demo()
    assert demo['miller_rabin_40_rounds'] == False
    print(f"  Carmichael 561: Fermat pass rate={demo['fermat_pass_rate']:.0%}, MR rejects correctly")


def test_pa1():
    """PA#1 — OWF + PRG"""
    from crypto.pa1_owf_prg import DLP_OWF, PRG, run_test_suite
    
    owf = DLP_OWF(bits=32)
    assert owf.evaluate(5) != owf.evaluate(6)
    print(f"  OWF f(5)={owf.evaluate(5)}, f(6)={owf.evaluate(6)}")
    
    prg = PRG(owf)
    prg.seed(42)
    bits = prg.next_bits(256)
    assert len(bits) == 256
    print(f"  PRG output: {len(bits)} bits")
    
    tests = run_test_suite(bits)
    print(f"  Frequency test: {'PASS' if tests['frequency']['pass'] else 'FAIL'}")


def test_pa2():
    """PA#2 — PRF via GGM Tree + AES"""
    from crypto.pa2_prf_ggm import aes_encrypt_block, aes_decrypt_block, GGM_PRF, PRF
    import os
    
    # AES correctness
    key = bytes(range(16))
    pt = bytes(range(16))
    ct = aes_encrypt_block(pt, key)
    dt = aes_decrypt_block(ct, key)
    assert pt == dt, "AES encrypt/decrypt mismatch"
    print(f"  AES-128: encrypt+decrypt OK")
    
    # GGM PRF
    ggm = GGM_PRF()
    k = os.urandom(16)
    r1 = ggm.evaluate(k, 0)
    r2 = ggm.evaluate(k, 1)
    assert r1 != r2
    print(f"  GGM PRF: F(k,0) != F(k,1) OK")
    
    # Unified PRF
    prf = PRF(mode='aes')
    assert prf.F(k, 0) != prf.F(k, 1)
    print(f"  Unified PRF interface: OK")


def test_pa3():
    """PA#3 — CPA-Secure Encryption"""
    from crypto.pa3_cpa_encryption import CPA_Encryption
    import os
    
    enc = CPA_Encryption()
    key = os.urandom(16)
    
    for m in [b"Hi", b"A" * 16, b"Multi-block message!"]:
        r, c = enc.Enc(key, m)
        d = enc.Dec(key, r, c)
        assert m == d, f"Decrypt failed for '{m}'"
    print(f"  Encrypt/Decrypt: 3/3 tests passed")


def test_pa4():
    """PA#4 — Modes of Operation"""
    from crypto.pa4_modes import Encrypt, Decrypt
    import os
    
    key = os.urandom(16)
    m = b"Test message for modes of operation padding."
    
    for mode in ['CBC', 'OFB', 'CTR']:
        enc_data = Encrypt(mode, key, m)
        dec = Decrypt(mode, key, enc_data)
        assert m == dec, f"{mode} decrypt failed"
    print(f"  CBC, OFB, CTR: all 3 modes OK")


def test_pa5():
    """PA#5 — MACs"""
    from crypto.pa5_mac import CBC_MAC, PRF_MAC
    import os
    
    key = os.urandom(16)
    
    # CBC-MAC
    mac = CBC_MAC()
    t = mac.Mac(key, b"Hello")
    assert mac.Vrfy(key, b"Hello", t)
    assert not mac.Vrfy(key, b"Tampered", t)
    print(f"  CBC-MAC: sign+verify OK, tamper detected")
    
    # PRF-MAC
    prf_mac = PRF_MAC()
    t = prf_mac.Mac(key, b"Test")
    assert prf_mac.Vrfy(key, b"Test", t)
    print(f"  PRF-MAC: OK")


def test_pa6():
    """PA#6 — CCA-Secure Encryption"""
    from crypto.pa6_cca_encryption import CCA_Encryption
    import os
    
    kE = os.urandom(16)
    kM = os.urandom(16)
    cca = CCA_Encryption()
    
    m = b"CCA test message!"
    ce, tag = cca.CCA_Enc(kE, kM, m)
    dec = cca.CCA_Dec(kE, kM, ce, tag)
    assert m == dec
    
    # Tamper rejection
    ce_t = bytearray(ce)
    ce_t[20] ^= 0xff
    assert cca.CCA_Dec(kE, kM, bytes(ce_t), tag) is None
    print(f"  Encrypt-then-MAC: OK, tamper rejected")


def test_pa7():
    """PA#7 — Merkle-Damgård"""
    from crypto.pa7_merkle_damgard import create_toy_hash
    
    toy = create_toy_hash()
    h1 = toy.hash(b"Hello")
    h2 = toy.hash(b"Hello")
    h3 = toy.hash(b"World")
    assert h1 == h2
    assert h1 != h3
    print(f"  Merkle-Damgard: deterministic={h1==h2}, distinct={h1!=h3}")


def test_pa8():
    """PA#8 — DLP Hash"""
    from crypto.pa8_dlp_hash import DLP_HashFunction
    
    dlp = DLP_HashFunction(bits=32)
    h1 = dlp.hash(b"Test1")
    h2 = dlp.hash(b"Test2")
    h3 = dlp.hash(b"Test1")
    assert h1 == h3
    assert h1 != h2
    print(f"  DLP Hash: deterministic and distinct OK")


def test_pa9():
    """PA#9 — Birthday Attack"""
    from crypto.pa9_birthday import naive_birthday_attack, make_toy_hash
    
    toy = make_toy_hash(12)
    result = naive_birthday_attack(toy, 12)
    assert result['collision_found']
    print(f"  Birthday attack (n=12): collision in {result['evaluations']} evals "
          f"(expected ~{result['expected']})")


def test_pa10():
    """PA#10 — HMAC"""
    from crypto.pa10_hmac import HMAC
    import os
    
    hmac = HMAC(bits=32)
    k = os.urandom(16)
    
    t = hmac.Mac(k, b"Test")
    assert hmac.Vrfy(k, b"Test", t)
    assert not hmac.Vrfy(k, b"Tampered", t)
    print(f"  HMAC: sign+verify OK, tamper detected")


def test_pa11():
    """PA#11 — Diffie-Hellman"""
    from crypto.pa11_diffie_hellman import DiffieHellman
    
    dh = DiffieHellman(bits=32)
    result = dh.full_exchange()
    assert result['keys_match']
    print(f"  DH key exchange: keys match = {result['keys_match']}")


def test_pa12():
    """PA#12 — RSA"""
    from crypto.pa12_rsa import RSA
    
    rsa = RSA(bits=512)
    
    # Textbook
    m = 12345
    c = rsa.textbook_enc(rsa.pk, m)
    d = rsa.textbook_dec(rsa.sk, c)
    assert m == d
    
    # PKCS#1 v1.5
    m_bytes = b"Hello RSA!"
    c = rsa.pkcs15_enc(rsa.pk, m_bytes)
    d = rsa.pkcs15_dec(rsa.sk, c)
    assert m_bytes == d
    print(f"  RSA: textbook + PKCS#1 v1.5 OK")


def test_pa14():
    """PA#14 — CRT"""
    from crypto.pa14_crt import crt, integer_nth_root
    
    x = crt([2, 3, 1], [3, 5, 7])
    assert x % 3 == 2 and x % 5 == 3 and x % 7 == 1
    
    assert integer_nth_root(27, 3) == 3
    assert integer_nth_root(125, 3) == 5
    print(f"  CRT solver: OK, nth root: OK")


def test_pa15():
    """PA#15 — Digital Signatures"""
    from crypto.pa15_signatures import RSASignature
    
    sig = RSASignature(bits=512)
    m = b"Sign this message"
    sigma = sig.Sign(m)
    assert sig.Verify(m, sigma)
    assert not sig.Verify(b"Tampered", sigma)
    print(f"  RSA Signatures: sign+verify OK, tamper detected")


def test_pa16():
    """PA#16 — ElGamal"""
    from crypto.pa16_elgamal import ElGamal
    
    eg = ElGamal(bits=64)
    m = 42
    c1, c2 = eg.encrypt(m)
    d = eg.decrypt(c1, c2)
    assert m == d
    print(f"  ElGamal: encrypt+decrypt OK")


def test_pa17():
    """PA#17 — CCA-Secure PKC"""
    from crypto.pa17_cca_pkc import CCA_PKC
    
    cca = CCA_PKC(eg_bits=64, sig_bits=512)
    m = 42
    result = cca.encrypt_and_decrypt(m)
    assert result == m
    print(f"  CCA-PKC: encrypt+decrypt OK")


def test_pa18():
    """PA#18 — Oblivious Transfer"""
    from crypto.pa18_oblivious_transfer import ObliviousTransfer
    import random
    
    ot = ObliviousTransfer(bits=32)
    m0, m1 = 42, 99
    
    for b in [0, 1]:
        result = ot.run_ot(m0, m1, b)
        expected = m0 if b == 0 else m1
        assert result == expected, f"OT failed for b={b}"
    print(f"  OT: b=0 and b=1 both correct")


def test_pa19():
    """PA#19 — Secure AND"""
    from crypto.pa19_secure_and import SecureGatesSimulated, truth_table_test
    
    gates = SecureGatesSimulated()
    results = truth_table_test(gates, 10)
    assert results['all_pass']
    print(f"  Secure AND/XOR/NOT: all truth table tests pass")


def test_pa20():
    """PA#20 — MPC"""
    from crypto.pa20_mpc import (
        build_comparator_circuit, build_equality_circuit,
        build_adder_circuit, SecureEvaluator, int_to_bits, bits_to_int
    )
    
    evaluator = SecureEvaluator()
    n = 4
    
    # Comparator
    comp = build_comparator_circuit(n)
    x_bits = int_to_bits(7, n)
    y_bits = int_to_bits(12, n)
    result = evaluator.SecureEval(comp, x_bits, y_bits)
    assert result[0] == 0, "7 > 12 should be False"
    
    result2 = evaluator.SecureEval(comp, int_to_bits(12, n), int_to_bits(7, n))
    assert result2[0] == 1, "12 > 7 should be True"
    print(f"  Comparator: 7>12=False, 12>7=True OK")
    
    # Equality
    eq = build_equality_circuit(n)
    r = evaluator.SecureEval(eq, int_to_bits(5, n), int_to_bits(5, n))
    assert r[0] == 1
    r = evaluator.SecureEval(eq, int_to_bits(5, n), int_to_bits(6, n))
    assert r[0] == 0
    print(f"  Equality: 5==5=True, 5==6=False OK")
    
    # Adder
    add = build_adder_circuit(n)
    r = evaluator.SecureEval(add, int_to_bits(3, n), int_to_bits(5, n))
    assert bits_to_int(r) == 8
    r = evaluator.SecureEval(add, int_to_bits(7, n), int_to_bits(8, n))
    assert bits_to_int(r) == 15
    print(f"  Adder: 3+5=8, 7+8=15 OK")


if __name__ == '__main__':
    tests = [
        ("PA#13 — Miller-Rabin Primality", test_pa13),
        ("PA#1  — OWF + PRG", test_pa1),
        ("PA#2  — PRF (GGM + AES)", test_pa2),
        ("PA#3  — CPA-Secure Encryption", test_pa3),
        ("PA#4  — Modes of Operation", test_pa4),
        ("PA#5  — MACs", test_pa5),
        ("PA#6  — CCA-Secure Encryption", test_pa6),
        ("PA#7  — Merkle-Damgård", test_pa7),
        ("PA#8  — DLP Hash", test_pa8),
        ("PA#9  — Birthday Attack", test_pa9),
        ("PA#10 — HMAC", test_pa10),
        ("PA#11 — Diffie-Hellman", test_pa11),
        ("PA#12 — RSA", test_pa12),
        ("PA#14 — CRT & Håstad", test_pa14),
        ("PA#15 — Digital Signatures", test_pa15),
        ("PA#16 — ElGamal", test_pa16),
        ("PA#17 — CCA-Secure PKC", test_pa17),
        ("PA#18 — Oblivious Transfer", test_pa18),
        ("PA#19 — Secure AND", test_pa19),
        ("PA#20 — MPC", test_pa20),
    ]
    
    print("🔐 CS8.401 — Complete Cryptographic Stack Test Suite")
    print("=" * 70)
    
    passed = 0
    failed = 0
    
    for name, test_fn in tests:
        if run_test(name, test_fn):
            passed += 1
        else:
            failed += 1
    
    print(f"\n{'='*70}")
    print(f"  RESULTS: {passed}/{passed+failed} tests passed, {failed} failed")
    print(f"{'='*70}")
    
    sys.exit(0 if failed == 0 else 1)
