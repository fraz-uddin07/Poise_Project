"""
PA #8 — DLP-Based Collision-Resistant Hash Function
=====================================================
Implements:
  1. Group setup (safe prime subgroup)
  2. DLP compression function: h(x,y) = g^x * h^y mod p
  3. Full CRHF via Merkle-Damgård (PA#7)
  4. Collision resistance demo
  5. Interface: DLP_Hash(message) -> bytes

Dependencies: PA#7 (Merkle-Damgård), PA#13 (Miller-Rabin)
"""

import os
import random
from .pa13_miller_rabin import gen_safe_prime, mod_exp
from .pa7_merkle_damgard import MerkleDamgard, md_pad


class DLP_HashFunction:
    """
    DLP-based Collision-Resistant Hash Function.
    
    Setup:
      - G = <g> cyclic group of prime order q (safe prime subgroup of Z*_p)
      - g, h ∈ G where h = g^α for unknown α (α is discarded)
    
    Compression function:
      h(x, y) = g^x * ĥ^y mod p
    
    Security:
      Finding collision (x,y) != (x',y') with h(x,y) = h(x',y')
      would require computing log_g(ĥ) = α, solving DLP.
    """
    
    def __init__(self, bits=64, output_bits=None):
        """
        Initialize DLP hash with group parameters.
        bits: security parameter for the prime
        output_bits: optional truncation for birthday attack demos
        """
        self.bits = bits
        self.output_bits = output_bits
        
        # Generate safe prime p = 2q + 1
        self.p, self.q = gen_safe_prime(bits)
        
        # Find generator g of the order-q subgroup
        self.g = self._find_generator()
        
        # Generate h = g^α for random α (α is discarded)
        alpha = random.randrange(2, self.q)
        self.h_val = mod_exp(self.g, alpha, self.p)
        # α is now discarded — nobody knows it
        
        # Setup Merkle-Damgård with this compression function
        # Digest size = size of a group element
        self.digest_size = (self.p.bit_length() + 7) // 8
        self.block_size = self.digest_size * 2  # Two Zq elements per block
        
        iv = (1).to_bytes(self.digest_size, 'big')  # IV = identity element
        self.md = MerkleDamgard(
            self._compress_wrapper,
            iv,
            self.block_size,
            self.digest_size
        )
    
    def _find_generator(self):
        """Find generator of order-q subgroup."""
        while True:
            r = random.randrange(2, self.p - 1)
            g = mod_exp(r, 2, self.p)
            if g != 1:
                return g
    
    def compress(self, x, y):
        """
        DLP compression function: h(x, y) = g^x * ĥ^y mod p.
        x, y: integers in Zq
        """
        gx = mod_exp(self.g, x % self.q, self.p)
        hy = mod_exp(self.h_val, y % self.q, self.p)
        return (gx * hy) % self.p
    
    def _compress_wrapper(self, chaining_value, block):
        """
        Wrapper to make compression function compatible with Merkle-Damgård.
        Converts bytes to integers and back.
        """
        # Parse chaining value as integer (x)
        x = int.from_bytes(chaining_value, 'big') % self.q
        
        # Parse block as integer (y)
        y = int.from_bytes(block, 'big') % self.q
        
        # Compute compression
        result = self.compress(x, y)
        
        # Convert back to bytes
        result_bytes = result.to_bytes(self.digest_size, 'big')
        
        return result_bytes
    
    def hash(self, message):
        """
        Full CRHF: hash arbitrary-length message using Merkle-Damgård + DLP compression.
        """
        if isinstance(message, str):
            message = message.encode('utf-8')
        
        digest = self.md.hash(message)
        
        # Optional truncation for birthday attack demos
        if self.output_bits:
            nbytes = (self.output_bits + 7) // 8
            digest = digest[:nbytes]
            # Mask to exact bit count
            if self.output_bits % 8 != 0:
                mask = (1 << (self.output_bits % 8)) - 1
                digest = bytes([digest[0] & mask]) + digest[1:]
        
        return digest
    
    def hash_int(self, message):
        """Hash and return as integer."""
        return int.from_bytes(self.hash(message), 'big')
    
    def collision_resistance_demo(self, tiny_q_bits=16):
        """
        Demonstrate collision resistance:
        (a) Random pairs don't collide (for proper parameters)
        (b) Brute-force collision finder needs O(sqrt(q)) work
        """
        # Create tiny instance for demo
        tiny = DLP_HashFunction(bits=tiny_q_bits, output_bits=tiny_q_bits)
        
        # Brute-force collision finder
        seen = {}
        evaluations = 0
        
        limit = min(2 ** (tiny_q_bits // 2 + 2), 10000)
        
        for i in range(limit):
            x = random.randrange(1, tiny.q)
            y = random.randrange(1, tiny.q)
            h_val = tiny.compress(x, y)
            evaluations += 1
            
            if h_val in seen:
                ox, oy = seen[h_val]
                if (x, y) != (ox, oy):
                    return {
                        'collision_found': True,
                        'evaluations': evaluations,
                        'expected_birthday': 2 ** (tiny_q_bits // 2),
                        'input1': (ox, oy),
                        'input2': (x, y),
                        'hash_value': h_val,
                        'ratio': round(evaluations / (2 ** (tiny_q_bits // 2)), 2)
                    }
            seen[h_val] = (x, y)
        
        return {
            'collision_found': False,
            'evaluations': evaluations,
            'note': f'No collision in {evaluations} evaluations'
        }


def DLP_Hash(message, hash_fn=None, bits=32):
    """
    Convenience function: hash a message using DLP-based CRHF.
    """
    if hash_fn is None:
        hash_fn = DLP_HashFunction(bits=bits)
    return hash_fn.hash(message)


if __name__ == '__main__':
    print("=" * 60)
    print("PA #8 — DLP-Based Collision-Resistant Hash Function")
    print("=" * 60)
    
    # Create hash function with small parameters for demo
    print("\n--- Setup (32-bit for demo) ---")
    dlp_hash = DLP_HashFunction(bits=32)
    print(f"  p = {dlp_hash.p}")
    print(f"  q = {dlp_hash.q}")
    print(f"  g = {dlp_hash.g}")
    print(f"  h = {dlp_hash.h_val}")
    
    # Hash various messages
    print("\n--- Hash Tests ---")
    messages = [b"Hello", b"Hello!", b"Hello, World!", b"", b"A" * 100]
    for m in messages:
        h = dlp_hash.hash(m)
        print(f"  H('{m.decode()[:20]}') = {h.hex()}")
    
    # Distinct outputs
    print("\n--- Distinct Output Test ---")
    hashes = set()
    for i in range(5):
        m = f"message_{i}".encode()
        h = dlp_hash.hash(m)
        hashes.add(h.hex())
    print(f"  5 messages -> {len(hashes)} distinct hashes: {'PASS' if len(hashes) == 5 else 'FAIL'}")
    
    # Collision resistance demo
    print("\n--- Collision Resistance Demo (tiny parameters) ---")
    demo = dlp_hash.collision_resistance_demo(tiny_q_bits=16)
    if demo['collision_found']:
        print(f"  Collision found after {demo['evaluations']} evaluations")
        print(f"  Expected (birthday bound): ~{demo['expected_birthday']}")
        print(f"  Ratio: {demo['ratio']}x the birthday bound")
    else:
        print(f"  No collision in {demo['evaluations']} evaluations")
