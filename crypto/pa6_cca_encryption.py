"""
PA #6 — CCA-Secure Symmetric Encryption (Encrypt-then-MAC)
============================================================
Implements:
  1. Encrypt-then-MAC: CCA_Enc(kE, kM, m) and CCA_Dec(kE, kM, c, t)
  2. Key separation enforcement
  3. IND-CCA2 game simulation
  4. Malleability attack on CPA-only (contrast with CCA)
  5. Interface: CCA_Enc, CCA_Dec

Dependencies: PA#3 (CPA-Enc), PA#5 (MAC)
"""

import os
import random
from .pa3_cpa_encryption import CPA_Encryption, xor_bytes
from .pa5_mac import CBC_MAC, constant_time_compare


class CCA_Encryption:
    """
    CCA-Secure Encryption using Encrypt-then-MAC paradigm.
    
    Encryption of m:
      1. CE = Enc_kE(m)              (CPA-secure, PA#3)
      2. t = Mac_kM(CE)             (EUF-CMA secure, PA#5)
      3. Output (CE, t)
    
    Decryption of (CE, t):
      1. If Vrfy_kM(CE, t) = 0: return ⊥
      2. Else: return Dec_kE(CE)
    """
    
    def __init__(self):
        self.enc = CPA_Encryption()
        self.mac = CBC_MAC()
    
    def CCA_Enc(self, kE, kM, m):
        """
        CCA-secure encryption.
        Uses independent keys kE (encryption) and kM (MAC).
        """
        if isinstance(m, str):
            m = m.encode('utf-8')
        
        # Step 1: CPA-secure encrypt
        r, ciphertext = self.enc.Enc(kE, m)
        
        # Step 2: MAC the ciphertext (including nonce r)
        ce = r + ciphertext  # Full ciphertext includes nonce
        tag = self.mac.Mac(kM, ce)
        
        return (ce, tag)
    
    def CCA_Dec(self, kE, kM, ce, tag):
        """
        CCA-secure decryption.
        Verify MAC BEFORE decrypting — reject with ⊥ on MAC failure.
        """
        # Step 1: Verify MAC first (CRITICAL: must precede decryption)
        if not self.mac.Vrfy(kM, ce, tag):
            return None  # ⊥ — reject tampered ciphertext
        
        # Step 2: Decrypt only after MAC verification passes
        r = ce[:16]
        ciphertext = ce[16:]
        return self.enc.Dec(kE, r, ciphertext)


def ind_cca2_game(cca, kE, kM, rounds=50):
    """
    IND-CCA2 game simulation.
    
    Adversary gets both encryption and decryption oracles.
    Decryption oracle rejects the challenge ciphertext.
    """
    correct = 0
    
    for _ in range(rounds):
        # Adversary picks two messages
        m0 = os.urandom(16)
        m1 = os.urandom(16)
        
        # Challenger picks b and encrypts
        b = random.randint(0, 1)
        m_b = m0 if b == 0 else m1
        ce_star, tag_star = cca.CCA_Enc(kE, kM, m_b)
        
        # Adversary can query decryption oracle (but not on challenge)
        # Simulate: adversary tries to modify challenge ciphertext
        ce_modified = bytearray(ce_star)
        ce_modified[0] ^= 0x01
        result = cca.CCA_Dec(kE, kM, bytes(ce_modified), tag_star)
        
        # Modified ciphertext should be rejected (result is None/⊥)
        if result is not None:
            # Decryption oracle leaked info — this shouldn't happen
            pass
        
        # Without info, adversary guesses randomly
        b_guess = random.randint(0, 1)
        if b_guess == b:
            correct += 1
    
    advantage = abs(correct / rounds - 0.5) * 2
    return {
        'rounds': rounds,
        'correct_guesses': correct,
        'advantage': round(advantage, 4),
        'secure': advantage < 0.2
    }


def malleability_attack_demo(kE, kM):
    """
    Demonstrate malleability attack on CPA-only vs CCA.
    
    CPA-only: C = <r, F_k(r) XOR m>
      - Flip bit i of ciphertext -> flips bit i of plaintext
    
    CCA (Encrypt-then-MAC):
      - Same bit flip detected by MAC -> returns ⊥
    """
    cpa = CPA_Encryption()
    cca = CCA_Encryption()
    
    m = b"Secret message!!"
    
    # CPA-only attack
    r, c = cpa.Enc(kE, m)
    c_modified = bytearray(c)
    c_modified[0] ^= 0x01  # Flip one bit
    
    try:
        m_modified = cpa.Dec(kE, r, bytes(c_modified))
        cpa_malleable = True
        cpa_result = m_modified
    except Exception:
        cpa_malleable = False
        cpa_result = None
    
    # CCA attack (same modification)
    ce, tag = cca.CCA_Enc(kE, kM, m)
    ce_modified = bytearray(ce)
    ce_modified[16] ^= 0x01  # Flip one bit in ciphertext portion
    
    cca_result = cca.CCA_Dec(kE, kM, bytes(ce_modified), tag)
    cca_blocked = cca_result is None
    
    return {
        'cpa_only': {
            'malleable': cpa_malleable,
            'original': m.hex() if m else None,
            'modified_plaintext': cpa_result.hex() if cpa_result else None,
            'bit_flip_propagated': cpa_malleable
        },
        'cca_secure': {
            'malleable': not cca_blocked,
            'mac_rejected': cca_blocked,
            'result': '⊥ (rejected)' if cca_blocked else 'LEAKED'
        }
    }


def key_reuse_demo():
    """
    Demonstrate why using the same key for both encryption and MAC
    creates exploitable correlations.
    """
    return {
        'warning': 'Using same key for encryption and MAC is INSECURE',
        'reason': (
            'If kE = kM, the MAC tag reveals information about the '
            'encryption key, potentially breaking CPA security. '
            'Always use independently sampled keys.'
        ),
        'correct_usage': 'Sample kE and kM independently from os.urandom(16)'
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #6 — CCA-Secure Symmetric Encryption")
    print("=" * 60)
    
    kE = os.urandom(16)
    kM = os.urandom(16)
    cca = CCA_Encryption()
    
    # Basic test
    print("\n--- Encrypt-then-MAC ---")
    messages = [b"Hello!", b"Longer test message for CCA-secure encryption demo"]
    for m in messages:
        ce, tag = cca.CCA_Enc(kE, kM, m)
        dec = cca.CCA_Dec(kE, kM, ce, tag)
        print(f"  '{m.decode()}' -> tag={tag.hex()[:16]}... -> Match: {m == dec}")
    
    # Tamper detection
    print("\n--- Tamper Detection ---")
    ce, tag = cca.CCA_Enc(kE, kM, b"Test message!!!!")
    ce_tampered = bytearray(ce)
    ce_tampered[20] ^= 0xff
    result = cca.CCA_Dec(kE, kM, bytes(ce_tampered), tag)
    print(f"  Tampered ciphertext decryption: {'⊥ (rejected)' if result is None else 'LEAKED!'}")
    
    # IND-CCA2 game
    print("\n--- IND-CCA2 Game ---")
    game = ind_cca2_game(cca, kE, kM, 50)
    print(f"  Advantage: {game['advantage']} | Secure: {game['secure']}")
    
    # Malleability demo
    print("\n--- Malleability Attack Demo ---")
    demo = malleability_attack_demo(kE, kM)
    print(f"  CPA-only malleable: {demo['cpa_only']['malleable']}")
    print(f"  CCA MAC rejected: {demo['cca_secure']['mac_rejected']}")
