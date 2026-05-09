import os
import random

def run_custom(pa_id, input_str):
    try:
        if pa_id == 'PA#13':
            from crypto.pa13_miller_rabin import miller_rabin
            n = int(input_str.strip())
            is_prime = miller_rabin(n)
            return f"Input: {n}\nMiller-Rabin Primality Test Result: {'Prime (probably)' if is_prime else 'Composite'}"
            
        elif pa_id == 'PA#1':
            from crypto.pa1_owf_prg import PRG, DLP_OWF
            owf = DLP_OWF(bits=32)
            prg = PRG(owf)
            seed = int(input_str.strip())
            prg.seed(seed)
            bits = prg.next_bits(128)
            return f"Input Seed: {seed}\nOWF(seed): {owf.evaluate(seed)}\nPRG Output (128 bits): {''.join(map(str, bits))}"
            
        elif pa_id == 'PA#2':
            from crypto.pa2_prf_ggm import GGM_PRF
            ggm = GGM_PRF()
            k = b"secret_key_12345" # 16 bytes
            x = int(input_str.strip())
            res = ggm.evaluate(k, x)
            return f"Key: {k}\nInput: {x}\nGGM PRF Output: {res}"
            
        elif pa_id in ['PA#3', 'PA#4', 'PA#6']:
            from crypto.pa3_cpa_encryption import CPA_Encryption
            enc = CPA_Encryption()
            key = os.urandom(16)
            m = input_str.encode()
            r, c = enc.Enc(key, m)
            d = enc.Dec(key, r, c)
            return f"Message: {input_str}\nKey (random): {key.hex()}\nCiphertext: {c.hex()[:64]}...\nDecrypted: {d.decode()}"
            
        elif pa_id == 'PA#5':
            from crypto.pa5_mac import CBC_MAC
            mac_alg = CBC_MAC()
            key = os.urandom(16)
            m = input_str.encode()
            tag = mac_alg.Mac(key, m)
            valid = mac_alg.Vrfy(key, m, tag)
            return f"Message: {input_str}\nKey (random): {key.hex()}\nCBC-MAC Tag: {tag.hex()}\nVerification: {'Valid' if valid else 'Invalid'}"
            
        elif pa_id in ['PA#7', 'PA#8', 'PA#10']:
            from crypto.pa10_hmac import HMAC
            hmac = HMAC(bits=32)
            k = os.urandom(16)
            m = input_str.encode()
            mac = hmac.Mac(k, m)
            return f"Message: {input_str}\nKey (random): {k.hex()}\nHMAC Tag: {mac}"
            
        elif pa_id == 'PA#9':
            from crypto.pa9_birthday import floyd_cycle_attack
            n = int(input_str.strip())
            from crypto.pa8_dlp_hash import DLP_HashFunction
            h = DLP_HashFunction(bits=n, output_bits=n)
            def hash_func(x):
                return h.hash_int(x.to_bytes((x.bit_length() + 7) // 8 or 1, 'big'))
            x1, x2, evals = floyd_cycle_attack(hash_func, n_bits=n)
            return f"Target Bits: {n}\nExpected evals: {2**(n//2)}\nFound Collision after {evals} evals!\nx1: {x1}\nx2: {x2}\nHash(x1) == Hash(x2) == {hash_func(x1)}"
            
        elif pa_id == 'PA#11':
            from crypto.pa11_diffie_hellman import DiffieHellman
            bits = int(input_str.strip())
            dh = DiffieHellman(bits=bits)
            res = dh.full_exchange()
            return f"Running Diffie-Hellman Key Exchange with {bits}-bit primes...\nShared Key A: {res['K_alice']}\nShared Key B: {res['K_bob']}\nMatch: {res['keys_match']}"
            
        elif pa_id == 'PA#12':
            from crypto.pa12_rsa import RSA
            rsa = RSA(bits=256)
            m = int(input_str.strip())
            c = rsa.textbook_enc(rsa.pk, m)
            d = rsa.textbook_dec(rsa.sk, c)
            return f"Message: {m}\nPublic Key (N,e): {rsa.pk}\nCiphertext: {c}\nDecrypted: {d}"
            
        elif pa_id == 'PA#14':
            from crypto.pa14_crt import crt
            parts = [int(x.strip()) for x in input_str.split(',')]
            if len(parts) < 2: return "Need at least two moduli, e.g. 3, 5"
            n = parts
            a = [i+1 for i in range(len(n))]
            try:
                res = crt(a, n)
                return f"CRT Moduli (n): {n}\nRemainders (a): {a}\nSolution (x): {res}"
            except ValueError as e:
                return f"CRT Error: {e}\n(The Chinese Remainder Theorem requires that all moduli are pairwise coprime.)"
            
        elif pa_id == 'PA#15':
            from crypto.pa15_signatures import RSASignature
            sig = RSASignature(bits=256)
            m = input_str.encode()
            sigma = sig.Sign(m)
            valid = sig.Verify(m, sigma)
            return f"Message: {input_str}\nSignature (sigma): {sigma}\nVerification: {'Valid' if valid else 'Invalid'}"
            
        elif pa_id == 'PA#16':
            from crypto.pa16_elgamal import ElGamal
            eg = ElGamal(bits=64)
            m = int(input_str.strip())
            c1, c2 = eg.encrypt(m)
            d = eg.decrypt(c1, c2)
            return f"Message: {m}\nCiphertext (c1, c2): ({c1}, {c2})\nDecrypted: {d}"
            
        elif pa_id == 'PA#17':
            from crypto.pa17_cca_pkc import CCA_PKC, ind_cca2_game, tamper_contrast_demo, lineage_check
            pkc = CCA_PKC(eg_bits=64, sig_bits=512)
            m = int(input_str.strip())
            c1, c2, sigma, ce = pkc.CCA_PKC_Enc(m)
            d = pkc.CCA_PKC_Dec(c1, c2, sigma, ce)
            
            lines = []
            lines.append("=" * 50)
            lines.append("PA #17 — CCA-Secure PKC (Signcryption)")
            lines.append("=" * 50)
            
            # Encrypt / Decrypt
            lines.append(f"\n--- Encrypt & Decrypt ---")
            lines.append(f"  Message: {m}")
            lines.append(f"  Ciphertext (c1, c2): ({c1}, {c2})")
            lines.append(f"  Signature (σ): {sigma}")
            lines.append(f"  Decrypted: {d}")
            lines.append(f"  Match: {m == d}")
            
            # IND-CCA2 Game
            lines.append(f"\n--- IND-CCA2 Game (30 rounds) ---")
            game = ind_cca2_game(pkc, rounds=30)
            lines.append(f"  Rounds: {game['rounds']}")
            lines.append(f"  Adversary correct: {game['correct']}/{game['rounds']}")
            lines.append(f"  Advantage: {game['advantage']}")
            lines.append(f"  Secure (adv < 0.2): {game['secure']}")
            lines.append(f"  → Modified ciphertexts rejected by signature check (⊥)")
            
            # Tamper Contrast
            lines.append(f"\n--- Tamper Contrast Demo ---")
            demo = tamper_contrast_demo(pkc)
            lines.append(f"  Plain ElGamal malleable: {demo['plain_elgamal']['malleable']}")
            lines.append(f"    Dec(c1, 2·c2) = 2·m: YES (no integrity)")
            lines.append(f"  CCA-Secure tamper blocked: {demo['cca_secure']['blocked']}")
            lines.append(f"    Result: {demo['cca_secure']['result']}")
            
            # Lineage
            lines.append(f"\n--- Lineage Check ---")
            lin = lineage_check()
            lines.append(f"  Chain: {lin['chain']}")
            lines.append(f"  No library substitutions: {lin['no_library_substitutions']}")
            
            return "\n".join(lines)
            
        elif pa_id == 'PA#18':
            parts = input_str.split(',')
            if len(parts) != 3:
                return "Please enter: m0, m1, b (e.g. 42, 99, 0)"
            m0, m1, b = map(int, parts)
            from crypto.pa18_oblivious_transfer import ObliviousTransfer
            ot = ObliviousTransfer(bits=32)
            res = ot.run_ot(m0, m1, b)
            return f"Sender Messages: m0={m0}, m1={m1}\nReceiver Choice: b={b}\nReceiver Decrypted: m_b={res}"
            
        elif pa_id == 'PA#19':
            parts = input_str.split(',')
            if len(parts) != 2:
                return "Please enter: a, b (e.g. 1, 0)"
            a, b = map(int, parts)
            from crypto.pa19_secure_and import SecureGates
            gates = SecureGates(bits=32)
            return f"Input: a={a}, b={b}\nSecure AND Output: {gates.SecureAND(a, b)}\nSecure XOR Output: {gates.SecureXOR(a, b)}"
            
        elif pa_id == 'PA#20':
            parts = input_str.split(',')
            if len(parts) != 2:
                return "Please enter: x, y (e.g. 7, 12)"
            x, y = map(int, parts)
            from crypto.pa20_mpc import build_comparator_circuit, build_adder_circuit, SecureEvaluator, int_to_bits, bits_to_int
            n = 8
            comp = build_comparator_circuit(n)
            add = build_adder_circuit(n)
            ev = SecureEvaluator(use_real_ot=False)
            xb = int_to_bits(x, n)
            yb = int_to_bits(y, n)
            gt = ev.SecureEval(comp, xb, yb)[0]
            sum_res = bits_to_int(ev.SecureEval(add, xb, yb))
            return f"Inputs: x={x}, y={y}\nMillionaire's Problem (x > y): {'True' if gt==1 else 'False'}\nSecure Addition (x + y): {sum_res}"
            
        else:
            return f"Custom input mapping for {pa_id} is not fully set up. Using length of input: {len(input_str)} as dummy demo.\nThis module does not take arbitrary input yet."
            
    except Exception as e:
        import traceback
        return f"Error executing custom input:\n{traceback.format_exc()}"
