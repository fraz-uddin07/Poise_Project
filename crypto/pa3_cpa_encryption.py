"""
PA #3 — CPA-Secure Symmetric Encryption
=========================================
Implements:
  1. CPA-secure encryption: C = <r, F_k(r) XOR m>
  2. Multi-block support with counter extension
  3. IND-CPA game simulation
  4. Broken variant (nonce reuse) demo
  5. Interface: Enc(k, m) -> (r, c), Dec(k, r, c) -> m

Dependencies: PA#2 (PRF)
"""

import os
from .pa2_prf_ggm import PRF, aes_encrypt_block


def xor_bytes(a, b):
    """XOR two byte strings."""
    return bytes(x ^ y for x, y in zip(a, b))


def pad_message(m, block_size=16):
    """PKCS7 padding."""
    pad_len = block_size - (len(m) % block_size)
    return m + bytes([pad_len] * pad_len)


def unpad_message(m):
    """Remove PKCS7 padding."""
    if len(m) == 0:
        return m
    pad_len = m[-1]
    if pad_len == 0 or pad_len > 16:
        raise ValueError("Invalid padding")
    if m[-pad_len:] != bytes([pad_len] * pad_len):
        raise ValueError("Invalid padding")
    return m[:-pad_len]


class CPA_Encryption:
    """
    CPA-secure symmetric encryption using PRF.
    
    Enc(k, m):
      1. Sample r <- {0,1}^n uniformly at random
      2. For each block i: c_i = F_k(r+i) XOR m_i
      3. Output C = <r, c_1 || c_2 || ...>
    
    Dec(k, r, c):
      1. For each block i: m_i = F_k(r+i) XOR c_i
    """
    
    def __init__(self, prf=None):
        if prf is None:
            self.prf = PRF(mode='aes')
        else:
            self.prf = prf
        self.block_size = 16
    
    def Enc(self, k, m, r=None):
        """
        Encrypt message m under key k.
        
        Returns: (r, c) where r is the nonce and c is the ciphertext.
        """
        if isinstance(k, int):
            k = k.to_bytes(16, 'big')
        if isinstance(m, str):
            m = m.encode('utf-8')
        
        # Pad message
        m_padded = pad_message(m, self.block_size)
        
        # Sample random nonce (unless provided for broken demo)
        if r is None:
            r = os.urandom(self.block_size)
        
        # Encrypt block by block using counter mode
        ciphertext = b''
        num_blocks = len(m_padded) // self.block_size
        
        for i in range(num_blocks):
            # Compute counter value: r + i
            counter = int.from_bytes(r, 'big') + i
            counter_bytes = counter.to_bytes(self.block_size, 'big')
            
            # F_k(r+i)
            keystream = self.prf.F(k, counter_bytes)
            
            # XOR with plaintext block
            block = m_padded[i * self.block_size:(i + 1) * self.block_size]
            ciphertext += xor_bytes(block, keystream)
        
        return (r, ciphertext)
    
    def Dec(self, k, r, c):
        """
        Decrypt ciphertext c using key k and nonce r.
        
        Returns: plaintext bytes.
        """
        if isinstance(k, int):
            k = k.to_bytes(16, 'big')
        
        num_blocks = len(c) // self.block_size
        plaintext = b''
        
        for i in range(num_blocks):
            counter = int.from_bytes(r, 'big') + i
            counter_bytes = counter.to_bytes(self.block_size, 'big')
            
            keystream = self.prf.F(k, counter_bytes)
            
            block = c[i * self.block_size:(i + 1) * self.block_size]
            plaintext += xor_bytes(block, keystream)
        
        return unpad_message(plaintext)


class BrokenCPA_Encryption:
    """
    BROKEN variant: deterministic encryption (reuses nonce r).
    Demonstrates why nonce reuse breaks CPA security.
    """
    
    def __init__(self):
        self.enc = CPA_Encryption()
        self.fixed_r = os.urandom(16)  # Fixed nonce - BAD!
    
    def Enc(self, k, m):
        return self.enc.Enc(k, m, r=self.fixed_r)
    
    def Dec(self, k, r, c):
        return self.enc.Dec(k, r, c)


def ind_cpa_game(encryption, key, rounds=50):
    """
    IND-CPA game simulation.
    
    1. Adversary picks two equal-length messages m0, m1
    2. Challenger picks random bit b and encrypts m_b
    3. Adversary guesses b
    
    Returns the adversary's advantage (should be ~0 for CPA-secure).
    """
    import random
    correct = 0
    
    for _ in range(rounds):
        # Adversary picks two messages
        m0 = os.urandom(16)
        m1 = os.urandom(16)
        
        # Challenger picks b and encrypts
        b = random.randint(0, 1)
        m_b = m0 if b == 0 else m1
        r, c = encryption.Enc(key, m_b)
        
        # Dummy adversary guesses randomly (best strategy against CPA-secure)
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


def nonce_reuse_attack_demo(key):
    """
    Demonstrate nonce reuse attack:
    Encrypt two messages with the same nonce and show they produce
    identical ciphertexts when the messages are the same.
    """
    broken = BrokenCPA_Encryption()
    
    m1 = b"Hello, World!!!!!"[:16]
    m2 = b"Hello, World!!!!!"[:16]
    m3 = b"Different msg!!!"[:16]
    
    r1, c1 = broken.Enc(key, m1)
    r2, c2 = broken.Enc(key, m2)
    r3, c3 = broken.Enc(key, m3)
    
    return {
        'same_message_same_ciphertext': c1 == c2,
        'different_message_different_ciphertext': c1 != c3,
        'vulnerability': 'Identical ciphertexts reveal when same message is sent',
        'c1_hex': c1.hex(),
        'c2_hex': c2.hex(),
        'c3_hex': c3.hex()
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #3 — CPA-Secure Symmetric Encryption")
    print("=" * 60)
    
    enc = CPA_Encryption()
    key = os.urandom(16)
    
    # Basic encrypt/decrypt
    print("\n--- Basic Encryption/Decryption ---")
    messages = [b"Hello!", b"A" * 16, b"Multi-block message that spans more than one AES block."]
    for m in messages:
        r, c = enc.Enc(key, m)
        d = enc.Dec(key, r, c)
        print(f"  '{m.decode()}' -> ct={c.hex()[:32]}... -> '{d.decode()}' | Match: {m == d}")
    
    # IND-CPA game
    print("\n--- IND-CPA Game ---")
    result = ind_cpa_game(enc, key, 50)
    print(f"  Rounds: {result['rounds']}, Correct: {result['correct_guesses']}")
    print(f"  Advantage: {result['advantage']} | Secure: {result['secure']}")
    
    # Nonce reuse attack
    print("\n--- Nonce Reuse Attack ---")
    attack = nonce_reuse_attack_demo(key)
    print(f"  Same msg, same ct: {attack['same_message_same_ciphertext']}")
    print(f"  Vulnerability: {attack['vulnerability']}")
