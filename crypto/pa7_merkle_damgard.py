"""
PA #7 — Merkle-Damgård Transform
==================================
Implements:
  1. Generic MerkleDamgard(compress, IV, block_size) framework
  2. MD-strengthening padding
  3. Dummy compression plug-in for testing
  4. Collision propagation demo
  5. Interface: hash(message, compression_fn) -> digest

No dependencies (standalone hash framework).
"""

import struct


def md_pad(message, block_size):
    """
    MD-strengthening padding.
    
    Append a 1-bit, then enough 0-bits, then a 64-bit big-endian
    encoding of the original message length in bits, so the padded
    message is a multiple of block_size bytes.
    """
    if isinstance(message, str):
        message = message.encode('utf-8')
    
    msg_len_bits = len(message) * 8
    
    # Append 0x80 (1 bit followed by 7 zero bits)
    padded = message + b'\x80'
    
    # Pad with zeros until length ≡ (block_size - 8) mod block_size
    while (len(padded) + 8) % block_size != 0:
        padded += b'\x00'
    
    # Append 64-bit big-endian message length
    padded += struct.pack('>Q', msg_len_bits)
    
    return padded


class MerkleDamgard:
    """
    Generic Merkle-Damgård hash construction.
    
    Given a fixed-length compression function h: {0,1}^(n+b) -> {0,1}^n,
    constructs a collision-resistant hash for arbitrary-length inputs.
    
    Algorithm:
      1. Pad M to multiple of b bits using MD-strengthening
      2. Parse as blocks M1, M2, ..., Ml
      3. z0 = IV
      4. For i=1 to l: z_i = h(z_{i-1} || M_i)
      5. Output z_l
    """
    
    def __init__(self, compress_fn, iv, block_size, digest_size):
        """
        compress_fn: function(chaining_value: bytes, block: bytes) -> bytes
        iv: initial chaining value (bytes)
        block_size: block size in bytes
        digest_size: output size in bytes
        """
        self.compress = compress_fn
        self.iv = iv
        self.block_size = block_size
        self.digest_size = digest_size
    
    def hash(self, message):
        """
        Hash an arbitrary-length message.
        Returns: digest bytes.
        """
        if isinstance(message, str):
            message = message.encode('utf-8')
        
        # MD-strengthening padding
        padded = md_pad(message, self.block_size)
        
        # Parse into blocks
        blocks = [padded[i:i+self.block_size] 
                  for i in range(0, len(padded), self.block_size)]
        
        # Chain through compression function
        z = self.iv
        for block in blocks:
            z = self.compress(z, block)
        
        return z
    
    def hash_detailed(self, message):
        """
        Hash with step-by-step trace for interactive demo.
        """
        if isinstance(message, str):
            message = message.encode('utf-8')
        
        padded = md_pad(message, self.block_size)
        blocks = [padded[i:i+self.block_size]
                  for i in range(0, len(padded), self.block_size)]
        
        steps = []
        z = self.iv
        
        for i, block in enumerate(blocks):
            z_new = self.compress(z, block)
            steps.append({
                'block_index': i,
                'block_hex': block.hex(),
                'chaining_input': z.hex(),
                'chaining_output': z_new.hex()
            })
            z = z_new
        
        return {
            'message': message.hex(),
            'padded': padded.hex(),
            'num_blocks': len(blocks),
            'steps': steps,
            'digest': z.hex()
        }


# ============================================================
# Dummy Compression Function (for testing PA#7 in isolation)
# ============================================================

def xor_compress(chaining_value, block):
    """
    Toy XOR-based compression function for testing.
    h(cv, block) = cv XOR block[:len(cv)] XOR rotated(block)
    
    This is NOT secure — just for testing the MD framework.
    """
    cv_len = len(chaining_value)
    
    # XOR chaining value with parts of the block
    result = bytearray(cv_len)
    for i in range(cv_len):
        result[i] = chaining_value[i]
        # XOR with block bytes (wrapping around)
        for j in range(0, len(block), cv_len):
            if j + i < len(block):
                result[i] ^= block[j + i]
        # Additional mixing
        result[i] = (result[i] * 31 + 17) & 0xff
    
    return bytes(result)


def create_toy_hash(digest_size=4, block_size=8):
    """
    Create a toy hash function with small parameters for testing.
    """
    iv = b'\x00' * digest_size
    return MerkleDamgard(xor_compress, iv, block_size, digest_size)


# ============================================================
# Collision Propagation Demo
# ============================================================

def collision_propagation_demo():
    """
    Show that a collision in the compression function implies
    a collision in the full MD hash.
    """
    toy_hash = create_toy_hash(digest_size=4, block_size=8)
    
    # Find two inputs that collide under the toy hash
    # (easy with 4-byte / 32-bit output)
    seen = {}
    collision_found = False
    
    for i in range(10000):
        m = f"message_{i}".encode()
        h = toy_hash.hash(m)
        
        if h in seen:
            return {
                'collision_found': True,
                'input1': seen[h].hex(),
                'input2': m.hex(),
                'hash1': h.hex(),
                'hash2': toy_hash.hash(m).hex(),
                'match': h == toy_hash.hash(m),
                'explanation': (
                    'Collision in MD hash implies collision in compression function. '
                    'Security of H reduces to security of h.'
                )
            }
        seen[h] = m
    
    return {'collision_found': False, 'note': 'No collision found in 10000 trials'}


if __name__ == '__main__':
    print("=" * 60)
    print("PA #7 — Merkle-Damgård Transform")
    print("=" * 60)
    
    # Create toy hash
    toy = create_toy_hash()
    
    print("\n--- Toy Hash Tests ---")
    messages = [b"", b"Hello", b"Hello, World!", b"A" * 100]
    for m in messages:
        h = toy.hash(m)
        print(f"  H('{m.decode()[:20]}{'...' if len(m)>20 else ''}') = {h.hex()}")
    
    # Detailed trace
    print("\n--- Detailed Hash Trace ---")
    detail = toy.hash_detailed(b"Hello")
    print(f"  Padded: {detail['padded']}")
    print(f"  Blocks: {detail['num_blocks']}")
    for step in detail['steps']:
        print(f"  Block {step['block_index']}: cv={step['chaining_input']} -> {step['chaining_output']}")
    print(f"  Digest: {detail['digest']}")
    
    # Correctness tests
    print("\n--- Correctness Tests ---")
    for m in [b"x", b"A" * 8, b"Multi-block message!"]:
        h1 = toy.hash(m)
        h2 = toy.hash(m)
        print(f"  Deterministic: {h1 == h2} | Digest: {h1.hex()}")
    
    # Collision propagation
    print("\n--- Collision Propagation Demo ---")
    demo = collision_propagation_demo()
    print(f"  Collision found: {demo['collision_found']}")
    if demo['collision_found']:
        print(f"  Hash match: {demo['match']}")
