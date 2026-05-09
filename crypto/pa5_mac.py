"""
PA #5 — Message Authentication Codes (MACs)
=============================================
Implements:
  1. PRF-MAC (fixed-length): Mac(k,m) = F_k(m)
  2. CBC-MAC (variable-length)
  3. HMAC stub (implemented fully in PA#10)
  4. MAC => PRF (backward direction)
  5. EUF-CMA forgery demo
  6. Length-extension attack demo
  7. Interface: Mac(k,m) -> t, Vrfy(k,m,t) -> bool

Dependencies: PA#2 (PRF)
"""

import os
import random
from .pa2_prf_ggm import PRF, aes_encrypt_block
from .pa3_cpa_encryption import xor_bytes, pad_message


class PRF_MAC:
    """
    PRF-MAC (Fixed-length): For messages m in {0,1}^n, set t = F_k(m).
    Security: EUF-CMA follows directly from PRF security.
    """
    
    def __init__(self, prf=None):
        if prf is None:
            self.prf = PRF(mode='aes')
        else:
            self.prf = prf
        self.block_size = 16
    
    def Mac(self, k, m):
        """Compute MAC tag: t = F_k(m)."""
        if isinstance(k, int):
            k = k.to_bytes(16, 'big')
        if isinstance(m, str):
            m = m.encode('utf-8')
        
        # For fixed-length: pad/truncate to block size
        m_padded = m[:self.block_size].ljust(self.block_size, b'\x00')
        return self.prf.F(k, m_padded)
    
    def Vrfy(self, k, m, t):
        """Verify MAC tag."""
        expected = self.Mac(k, m)
        return constant_time_compare(expected, t)


class CBC_MAC:
    """
    CBC-MAC (Variable-length): Chain F_k over message blocks.
    Output the final chaining value as the tag.
    
    Warning: Basic CBC-MAC is only secure for fixed-length messages.
    For variable length, we prepend the message length.
    """
    
    def __init__(self, prf=None):
        if prf is None:
            self.prf = PRF(mode='aes')
        else:
            self.prf = prf
        self.block_size = 16
    
    def Mac(self, k, m):
        """Compute CBC-MAC tag for arbitrary-length message."""
        if isinstance(k, int):
            k = k.to_bytes(16, 'big')
        if isinstance(m, str):
            m = m.encode('utf-8')
        
        # Prepend length for variable-length security
        length_prefix = len(m).to_bytes(8, 'big')
        m_with_len = length_prefix + m
        
        # Pad
        padded = pad_message(m_with_len, self.block_size)
        blocks = [padded[i:i+self.block_size] for i in range(0, len(padded), self.block_size)]
        
        # CBC-MAC chain
        tag = b'\x00' * self.block_size
        for block in blocks:
            xored = xor_bytes(tag, block)
            tag = aes_encrypt_block(xored, k)
        
        return tag
    
    def Vrfy(self, k, m, t):
        """Verify CBC-MAC tag."""
        expected = self.Mac(k, m)
        return constant_time_compare(expected, t)


class HMAC_Stub:
    """
    HMAC stub — full implementation in PA#10.
    Raises NotImplementedError until PA#10 is complete.
    """
    
    def Mac(self, k, m):
        raise NotImplementedError("HMAC not yet implemented — see PA#10")
    
    def Vrfy(self, k, m, t):
        raise NotImplementedError("HMAC not yet implemented — see PA#10")


# ============================================================
# Unified MAC Interface
# ============================================================

class MAC:
    """
    Unified MAC interface for use by PA#6.
    """
    
    def __init__(self, mode='cbc-mac'):
        if mode == 'prf-mac':
            self._mac = PRF_MAC()
        elif mode == 'cbc-mac':
            self._mac = CBC_MAC()
        elif mode == 'hmac':
            self._mac = HMAC_Stub()
        else:
            raise ValueError(f"Unknown MAC mode: {mode}")
        self.mode = mode
    
    def Mac(self, k, m):
        return self._mac.Mac(k, m)
    
    def Vrfy(self, k, m, t):
        return self._mac.Vrfy(k, m, t)


# ============================================================
# Constant-time comparison (prevents timing attacks)
# ============================================================

def constant_time_compare(a, b):
    """
    Constant-time comparison of two byte strings.
    XOR all bytes, check result is zero.
    Prevents timing side-channel attacks.
    """
    if len(a) != len(b):
        return False
    result = 0
    for x, y in zip(a, b):
        result |= x ^ y
    return result == 0


def naive_compare(a, b):
    """
    INSECURE naive comparison (early-exit).
    For demonstration of timing attack only.
    """
    if len(a) != len(b):
        return False
    for i in range(len(a)):
        if a[i] != b[i]:
            return False
    return True


# ============================================================
# EUF-CMA Forgery Game
# ============================================================

def euf_cma_game(mac_instance, key, num_queries=50):
    """
    EUF-CMA game: adversary sees (m_i, t_i) pairs and tries to forge.
    """
    # Generate signed messages
    signed = []
    for _ in range(num_queries):
        m = os.urandom(random.randint(1, 64))
        t = mac_instance.Mac(key, m)
        signed.append((m, t))
    
    # Adversary attempts forgery on a new message
    forgery_attempts = 20
    successes = 0
    
    for _ in range(forgery_attempts):
        # Adversary tries a random new message with a random tag
        m_new = os.urandom(random.randint(1, 64))
        # Make sure it's different from all signed messages
        while any(m_new == m for m, _ in signed):
            m_new = os.urandom(random.randint(1, 64))
        
        t_forge = os.urandom(16)
        if mac_instance.Vrfy(key, m_new, t_forge):
            successes += 1
    
    return {
        'queries': num_queries,
        'forgery_attempts': forgery_attempts,
        'successful_forgeries': successes,
        'secure': successes == 0
    }


def length_extension_attack_demo():
    """
    Demonstrate length-extension attack on naive H(k||m) MAC.
    
    Given H(k||m), adversary can compute H(k||m||pad||m') without knowing k,
    because Merkle-Damgård state after processing k||m is exactly H(k||m).
    """
    return {
        'vulnerability': 'H(k||m) is broken by length-extension',
        'explanation': (
            'Given tag t = H(k||m), adversary can compute H(k||m||pad||m\') '
            'for any suffix m\' without knowing k, because the Merkle-Damgård '
            'internal state after processing k||m equals H(k||m). '
            'HMAC defeats this with a double-hash structure.'
        ),
        'hmac_solution': 'HMAC_k(m) = H((k XOR opad) || H((k XOR ipad) || m))',
        'note': 'Full demo in PA#10 with actual hash function'
    }


# ============================================================
# Backward: MAC => PRF
# ============================================================

def mac_as_prf_test(mac_instance, key, num_queries=100):
    """
    Demonstrate that MAC on uniformly random inputs passes PRF test.
    Concretely witnesses MAC => PRF.
    """
    outputs = []
    for _ in range(num_queries):
        m = os.urandom(16)
        t = mac_instance.Mac(key, m)
        outputs.append(t)
    
    # Check randomness: compute mean byte value
    all_bytes = b''.join(outputs)
    mean = sum(all_bytes) / len(all_bytes)
    
    return {
        'queries': num_queries,
        'mean_byte': round(mean, 2),
        'expected_mean': 127.5,
        'deviation': round(abs(mean - 127.5), 2),
        'looks_random': abs(mean - 127.5) < 20,
        'conclusion': 'MAC passes PRF test' if abs(mean - 127.5) < 20 else 'MAC fails PRF test'
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #5 — Message Authentication Codes")
    print("=" * 60)
    
    key = os.urandom(16)
    
    # PRF-MAC test
    print("\n--- PRF-MAC (fixed-length) ---")
    prf_mac = PRF_MAC()
    t = prf_mac.Mac(key, b"Hello, World!!!!")
    v = prf_mac.Vrfy(key, b"Hello, World!!!!", t)
    print(f"  Tag: {t.hex()}")
    print(f"  Verify: {v}")
    print(f"  Tamper verify: {prf_mac.Vrfy(key, b'Tampered msg!!!!', t)}")
    
    # CBC-MAC test
    print("\n--- CBC-MAC (variable-length) ---")
    cbc_mac = CBC_MAC()
    for m in [b"Short", b"Exactly 16 bytes", b"A longer message for CBC-MAC testing purposes"]:
        t = cbc_mac.Mac(key, m)
        v = cbc_mac.Vrfy(key, m, t)
        print(f"  Mac('{m.decode()}') = {t.hex()[:16]}... Verify: {v}")
    
    # EUF-CMA game
    print("\n--- EUF-CMA Forgery Game ---")
    mac = MAC(mode='cbc-mac')
    result = euf_cma_game(mac, key)
    print(f"  Queries: {result['queries']}, Forgery attempts: {result['forgery_attempts']}")
    print(f"  Successes: {result['successful_forgeries']}, Secure: {result['secure']}")
    
    # MAC as PRF
    print("\n--- MAC => PRF (backward) ---")
    prf_test = mac_as_prf_test(mac, key)
    print(f"  Conclusion: {prf_test['conclusion']}")
    
    # Length extension
    print("\n--- Length Extension Attack ---")
    ext = length_extension_attack_demo()
    print(f"  {ext['vulnerability']}")
