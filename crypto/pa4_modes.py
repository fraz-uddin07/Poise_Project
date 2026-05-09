"""
PA #4 — Modes of Operation (CBC, OFB, CTR)
============================================
Implements:
  1. CBC mode encryption/decryption
  2. OFB mode encryption/decryption
  3. Randomized CTR mode
  4. Unified mode selector interface
  5. Attack demos (IV reuse, keystream reuse)
  6. Correctness tests

Dependencies: PA#2 (PRF/AES block cipher)
"""

import os
from .pa2_prf_ggm import aes_encrypt_block, aes_decrypt_block
from .pa3_cpa_encryption import xor_bytes, pad_message, unpad_message


class CBC:
    """
    Cipher Block Chaining (CBC) mode.
    C_i = E_k(C_{i-1} XOR M_i), where C_0 = IV.
    
    Properties:
    - Sequential encryption (cannot parallelize)
    - Parallel decryption
    - One-block error propagation
    - Requires random IV
    """
    
    def __init__(self, block_size=16):
        self.block_size = block_size
    
    def encrypt(self, key, iv, plaintext):
        """CBC encryption. IV must be random per encryption."""
        if isinstance(plaintext, str):
            plaintext = plaintext.encode('utf-8')
        
        padded = pad_message(plaintext, self.block_size)
        blocks = [padded[i:i+self.block_size] for i in range(0, len(padded), self.block_size)]
        
        ciphertext = b''
        prev = iv
        
        for block in blocks:
            xored = xor_bytes(block, prev)
            encrypted = aes_encrypt_block(xored, key)
            ciphertext += encrypted
            prev = encrypted
        
        return ciphertext
    
    def decrypt(self, key, iv, ciphertext):
        """CBC decryption."""
        blocks = [ciphertext[i:i+self.block_size] for i in range(0, len(ciphertext), self.block_size)]
        
        plaintext = b''
        prev = iv
        
        for block in blocks:
            decrypted = aes_decrypt_block(block, key)
            plaintext += xor_bytes(decrypted, prev)
            prev = block
        
        return unpad_message(plaintext)


class OFB:
    """
    Output Feedback (OFB) mode.
    Keystream: O_i = E_k(O_{i-1}), O_0 = IV.
    C_i = M_i XOR O_i.
    
    Properties:
    - Pre-computable keystream
    - Encryption = Decryption
    - No error propagation (bit flip -> bit flip)
    """
    
    def __init__(self, block_size=16):
        self.block_size = block_size
    
    def encrypt(self, key, iv, plaintext):
        """OFB encryption."""
        if isinstance(plaintext, str):
            plaintext = plaintext.encode('utf-8')
        
        padded = pad_message(plaintext, self.block_size)
        blocks = [padded[i:i+self.block_size] for i in range(0, len(padded), self.block_size)]
        
        ciphertext = b''
        output_block = iv
        
        for block in blocks:
            output_block = aes_encrypt_block(output_block, key)
            ciphertext += xor_bytes(block, output_block)
        
        return ciphertext
    
    def decrypt(self, key, iv, ciphertext):
        """OFB decryption (identical to encryption)."""
        blocks = [ciphertext[i:i+self.block_size] for i in range(0, len(ciphertext), self.block_size)]
        
        plaintext = b''
        output_block = iv
        
        for block in blocks:
            output_block = aes_encrypt_block(output_block, key)
            plaintext += xor_bytes(block, output_block)
        
        return unpad_message(plaintext)
    
    def precompute_keystream(self, key, iv, num_blocks):
        """Demonstrate that keystream can be pre-computed."""
        keystream = []
        output_block = iv
        for _ in range(num_blocks):
            output_block = aes_encrypt_block(output_block, key)
            keystream.append(output_block)
        return keystream


class CTR:
    """
    Randomized Counter (CTR) mode.
    C_i = M_i XOR F_k(r+i), where r is a random nonce.
    
    Properties:
    - Fully parallelizable (both enc and dec)
    - Turns block cipher into stream cipher
    - Nonce must be unique per key
    """
    
    def __init__(self, block_size=16):
        self.block_size = block_size
    
    def encrypt(self, key, plaintext, nonce=None):
        """CTR encryption. Nonce sampled internally if not provided."""
        if isinstance(plaintext, str):
            plaintext = plaintext.encode('utf-8')
        
        padded = pad_message(plaintext, self.block_size)
        blocks = [padded[i:i+self.block_size] for i in range(0, len(padded), self.block_size)]
        
        if nonce is None:
            nonce = os.urandom(self.block_size)
        
        nonce_int = int.from_bytes(nonce, 'big')
        ciphertext = b''
        
        for i, block in enumerate(blocks):
            counter = (nonce_int + i) % (2 ** (self.block_size * 8))
            counter_bytes = counter.to_bytes(self.block_size, 'big')
            keystream = aes_encrypt_block(counter_bytes, key)
            ciphertext += xor_bytes(block, keystream)
        
        return nonce, ciphertext
    
    def decrypt(self, key, nonce, ciphertext):
        """CTR decryption."""
        blocks = [ciphertext[i:i+self.block_size] for i in range(0, len(ciphertext), self.block_size)]
        
        nonce_int = int.from_bytes(nonce, 'big')
        plaintext = b''
        
        for i, block in enumerate(blocks):
            counter = (nonce_int + i) % (2 ** (self.block_size * 8))
            counter_bytes = counter.to_bytes(self.block_size, 'big')
            keystream = aes_encrypt_block(counter_bytes, key)
            plaintext += xor_bytes(block, keystream)
        
        return unpad_message(plaintext)


# ============================================================
# Unified Mode Selector Interface
# ============================================================

def Encrypt(mode, key, plaintext, iv_or_nonce=None):
    """
    Unified encryption interface.
    mode: 'CBC', 'OFB', or 'CTR'
    """
    if mode == 'CBC':
        iv = iv_or_nonce if iv_or_nonce else os.urandom(16)
        cbc = CBC()
        ct = cbc.encrypt(key, iv, plaintext)
        return {'mode': 'CBC', 'iv': iv, 'ciphertext': ct}
    elif mode == 'OFB':
        iv = iv_or_nonce if iv_or_nonce else os.urandom(16)
        ofb = OFB()
        ct = ofb.encrypt(key, iv, plaintext)
        return {'mode': 'OFB', 'iv': iv, 'ciphertext': ct}
    elif mode == 'CTR':
        ctr = CTR()
        nonce, ct = ctr.encrypt(key, plaintext, nonce=iv_or_nonce)
        return {'mode': 'CTR', 'nonce': nonce, 'ciphertext': ct}
    else:
        raise ValueError(f"Unknown mode: {mode}")


def Decrypt(mode, key, ciphertext_data):
    """
    Unified decryption interface.
    """
    if mode == 'CBC':
        cbc = CBC()
        return cbc.decrypt(key, ciphertext_data['iv'], ciphertext_data['ciphertext'])
    elif mode == 'OFB':
        ofb = OFB()
        return ofb.decrypt(key, ciphertext_data['iv'], ciphertext_data['ciphertext'])
    elif mode == 'CTR':
        ctr = CTR()
        return ctr.decrypt(key, ciphertext_data['nonce'], ciphertext_data['ciphertext'])
    else:
        raise ValueError(f"Unknown mode: {mode}")


# ============================================================
# Attack Demos
# ============================================================

def cbc_iv_reuse_attack(key):
    """
    CBC IV-reuse attack: encrypt two different messages with the same IV.
    If M_i = M'_i, then C_i = C'_i (for the first differing block).
    """
    iv = os.urandom(16)
    cbc = CBC()
    
    m1 = b"Same first block!" + b"Different second!"
    m2 = b"Same first block!" + b"Another 2nd blck!"
    
    c1 = cbc.encrypt(key, iv, m1)
    c2 = cbc.encrypt(key, iv, m2)
    
    # Check first blocks
    first_block_same = c1[:16] == c2[:16]
    
    return {
        'vulnerability': 'CBC IV reuse reveals when plaintext blocks match',
        'first_block_match': first_block_same,
        'c1_block1': c1[:16].hex(),
        'c2_block1': c2[:16].hex(),
        'c1_block2': c1[16:32].hex(),
        'c2_block2': c2[16:32].hex(),
    }


def ofb_keystream_reuse_attack(key):
    """
    OFB keystream reuse: encrypt two messages with same IV.
    XOR ciphertexts to get XOR of plaintexts.
    """
    iv = os.urandom(16)
    ofb = OFB()
    
    m1 = b"Secret message!!"
    m2 = b"Another message!"
    
    c1 = ofb.encrypt(key, iv, m1)
    c2 = ofb.encrypt(key, iv, m2)
    
    # XOR ciphertexts to get XOR of plaintexts
    xored = xor_bytes(c1[:16], c2[:16])
    expected_xor = xor_bytes(pad_message(m1)[:16], pad_message(m2)[:16])
    
    return {
        'vulnerability': 'OFB IV reuse: C1 XOR C2 = M1 XOR M2',
        'c1_xor_c2': xored.hex(),
        'm1_xor_m2': expected_xor.hex(),
        'match': xored == expected_xor
    }


def bit_flip_demo(key, mode='CBC'):
    """
    Demonstrate error propagation for each mode.
    Flip a bit in ciphertext and see which plaintext blocks are affected.
    """
    m = b"Block 1 here!!!!" + b"Block 2 here!!!!" + b"Block 3 here!!!!"
    
    enc_result = Encrypt(mode, key, m)
    ct = bytearray(enc_result['ciphertext'])
    
    # Flip bit in second ciphertext block
    ct[16] ^= 0x01
    enc_result_modified = dict(enc_result)
    enc_result_modified['ciphertext'] = bytes(ct)
    
    try:
        original = Decrypt(mode, key, enc_result)
        modified = Decrypt(mode, key, enc_result_modified)
        
        # Find which blocks differ
        affected = []
        for i in range(min(len(original), len(modified)) // 16 + 1):
            start = i * 16
            end = min(start + 16, min(len(original), len(modified)))
            if start < end and original[start:end] != modified[start:end]:
                affected.append(i + 1)
        
        return {
            'mode': mode,
            'bit_flipped_in_block': 2,
            'affected_plaintext_blocks': affected,
        }
    except Exception as e:
        return {
            'mode': mode,
            'bit_flipped_in_block': 2,
            'error': str(e)
        }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #4 — Modes of Operation")
    print("=" * 60)
    
    key = os.urandom(16)
    
    # Test all modes
    for mode in ['CBC', 'OFB', 'CTR']:
        print(f"\n--- {mode} Mode ---")
        messages = [b"Short", b"Exactly 16 bytes", b"Longer message that spans multiple blocks for testing"]
        for m in messages:
            enc_data = Encrypt(mode, key, m)
            dec = Decrypt(mode, key, enc_data)
            print(f"  '{m.decode()}' -> ct_len={len(enc_data['ciphertext'])} -> Match: {m == dec}")
    
    # Attack demos
    print("\n--- CBC IV Reuse Attack ---")
    attack = cbc_iv_reuse_attack(key)
    print(f"  First block match: {attack['first_block_match']}")
    
    print("\n--- OFB Keystream Reuse Attack ---")
    attack = ofb_keystream_reuse_attack(key)
    print(f"  C1 XOR C2 == M1 XOR M2: {attack['match']}")
    
    print("\n--- Bit Flip Error Propagation ---")
    for mode in ['CBC', 'OFB', 'CTR']:
        result = bit_flip_demo(key, mode)
        print(f"  {mode}: affected blocks = {result.get('affected_plaintext_blocks', 'error')}")
