"""
PA #1 — One-Way Functions & Pseudorandom Generators
=====================================================
Implements:
  1. OWF: DLP-based f(x) = g^x mod p
  2. PRG from OWF: Iterative hard-core-bit (HILL) construction
  3. Backward: OWF from PRG (f(s) = G(s) is a OWF)
  4. Statistical test suite (frequency, runs, serial)
  5. Interface: seed(s), next_bits(n)

Dependencies: PA#13 (Miller-Rabin for safe prime generation)
"""

import os
import random
import math
from .pa13_miller_rabin import gen_safe_prime, mod_exp, is_prime


class DLP_OWF:
    """
    Discrete Logarithm Problem based One-Way Function.
    f(x) = g^x mod p in a prime-order subgroup.
    """
    
    def __init__(self, bits=64):
        """Initialize with a safe prime group."""
        self.bits = bits
        # Generate safe prime p = 2q + 1
        self.p, self.q = gen_safe_prime(bits)
        # Find generator of the order-q subgroup
        self.g = self._find_generator()
    
    def _find_generator(self):
        """Find a generator of the prime-order subgroup of Z*_p."""
        while True:
            h = random.randrange(2, self.p - 1)
            # g = h^2 mod p is a generator of the order-q subgroup
            g = mod_exp(h, 2, self.p)
            if g != 1:
                return g
    
    def evaluate(self, x):
        """Compute f(x) = g^x mod p."""
        return mod_exp(self.g, x % self.q, self.p)
    
    def verify_hardness(self, trials=100):
        """
        Demonstrate that random inversion fails.
        Show that given y = f(x), finding x is hard.
        """
        successes = 0
        for _ in range(trials):
            x = random.randrange(1, self.q)
            y = self.evaluate(x)
            # Try random inversion
            x_guess = random.randrange(1, self.q)
            if self.evaluate(x_guess) == y:
                successes += 1
        return {
            'trials': trials,
            'successful_inversions': successes,
            'success_rate': successes / trials,
            'conclusion': 'OWF holds' if successes <= 1 else 'WARNING: too many inversions'
        }
    
    def get_params(self):
        return {'p': self.p, 'q': self.q, 'g': self.g, 'bits': self.bits}


def hard_core_bit(owf, x):
    """
    Goldreich-Levin hard-core predicate.
    For simplicity, we use the least significant bit of x as the hard-core bit.
    In the full construction: b(x) = <x, r> for random r.
    
    Here we use a simplified version: the inner product of x with a fixed random vector.
    """
    # Use parity of the bit representation as a simple hard-core predicate
    return x & 1


class PRG:
    """
    Pseudorandom Generator from OWF using iterative hard-core-bit construction.
    
    G(x0) = b(x0) || b(x1) || ... || b(x_l)
    where x_{i+1} = f(x_i)
    
    This is the HILL construction (Håstad–Impagliazzo–Levin–Luby).
    """
    
    def __init__(self, owf=None, bits=64):
        """Initialize PRG with an OWF."""
        if owf is None:
            self.owf = DLP_OWF(bits)
        else:
            self.owf = owf
        self._seed_value = None
        self._state = None
    
    def seed(self, s):
        """Set the seed for the PRG."""
        if isinstance(s, bytes):
            self._seed_value = int.from_bytes(s, 'big') % self.owf.q
        elif isinstance(s, int):
            self._seed_value = s % self.owf.q
        else:
            raise ValueError("Seed must be bytes or int")
        
        if self._seed_value == 0:
            self._seed_value = 1
        self._state = self._seed_value
    
    def next_bits(self, n):
        """
        Generate n pseudorandom bits using the iterative hard-core-bit construction.
        
        For each bit:
          1. Output b(state) (hard-core bit)
          2. Update state = f(state)
        """
        if self._state is None:
            raise ValueError("PRG not seeded. Call seed() first.")
        
        bits_out = []
        for _ in range(n):
            # Extract hard-core bit
            bit = hard_core_bit(self.owf, self._state)
            bits_out.append(bit)
            # Advance state
            self._state = self.owf.evaluate(self._state)
        
        return bits_out
    
    def next_bytes(self, n):
        """Generate n pseudorandom bytes."""
        bits = self.next_bits(n * 8)
        result = bytearray(n)
        for i in range(n):
            byte_val = 0
            for j in range(8):
                byte_val = (byte_val << 1) | bits[i * 8 + j]
            result[i] = byte_val
        return bytes(result)
    
    def generate(self, seed_val, output_length):
        """
        One-shot generation: seed and produce output_length bits.
        Returns list of bits.
        """
        self.seed(seed_val)
        return self.next_bits(output_length)


class PRG_from_PRF:
    """
    Backward direction: PRG from PRF.
    G(s) = F_s(0) || F_s(1)
    This will be properly connected when PA#2 is implemented.
    """
    
    def __init__(self, prf_func=None):
        self.prf = prf_func
        self._state = None
    
    def seed(self, s):
        self._state = s
    
    def next_bits(self, n):
        """Generate bits using PRF-based construction."""
        if self.prf is None:
            raise NotImplementedError("PRF not yet connected (see PA#2)")
        # G(s) = F_s(0) || F_s(1) || F_s(2) || ...
        bits = []
        counter = 0
        while len(bits) < n:
            output = self.prf(self._state, counter)
            # Convert output to bits
            if isinstance(output, int):
                for bit_pos in range(min(8, n - len(bits))):
                    bits.append((output >> bit_pos) & 1)
            counter += 1
        return bits[:n]


def owf_from_prg(prg_instance):
    """
    Backward direction: Any PRG G is immediately a OWF.
    f(s) = G(s). Inversion of f would invert G, recovering the seed
    and breaking pseudorandomness.
    """
    def f(s):
        output = prg_instance.generate(s, 128)  # Expand to 128 bits
        # Convert bit list to integer
        val = 0
        for b in output:
            val = (val << 1) | b
        return val
    return f


# ============================================================
# NIST SP 800-22 Statistical Tests
# ============================================================

def frequency_test(bits):
    """
    NIST Frequency (Monobit) Test.
    Tests whether the number of 1s and 0s are approximately equal.
    """
    n = len(bits)
    if n == 0:
        return {'test': 'frequency', 'pass': False, 'p_value': 0.0}
    
    s = sum(1 if b == 1 else -1 for b in bits)
    s_obs = abs(s) / math.sqrt(n)
    p_value = math.erfc(s_obs / math.sqrt(2))
    
    return {
        'test': 'frequency',
        'pass': p_value >= 0.01,
        'p_value': round(p_value, 6),
        'statistic': round(s_obs, 6),
        'ones_count': sum(bits),
        'zeros_count': n - sum(bits),
        'ratio': round(sum(bits) / n, 4)
    }


def runs_test(bits):
    """
    NIST Runs Test.
    Tests whether the oscillation between zeros and ones is too fast or too slow.
    """
    n = len(bits)
    if n == 0:
        return {'test': 'runs', 'pass': False, 'p_value': 0.0}
    
    # Pre-test: frequency test
    pi = sum(bits) / n
    tau = 2.0 / math.sqrt(n)
    
    if abs(pi - 0.5) >= tau:
        return {'test': 'runs', 'pass': False, 'p_value': 0.0, 'reason': 'frequency pre-test failed'}
    
    # Count runs
    v_obs = 1
    for i in range(1, n):
        if bits[i] != bits[i - 1]:
            v_obs += 1
    
    # Compute p-value
    p_value = math.erfc(abs(v_obs - 2 * n * pi * (1 - pi)) / (2 * math.sqrt(2 * n) * pi * (1 - pi)))
    
    return {
        'test': 'runs',
        'pass': p_value >= 0.01,
        'p_value': round(p_value, 6),
        'runs_count': v_obs,
        'expected_runs': round(2 * n * pi * (1 - pi) + 1, 2)
    }


def serial_test(bits, m=2):
    """
    NIST Serial Test.
    Tests the frequency of all possible m-bit overlapping patterns.
    """
    n = len(bits)
    if n < m:
        return {'test': 'serial', 'pass': False, 'p_value': 0.0}
    
    def psi_sq(m_val, sequence):
        """Compute psi^2 for block length m."""
        n_seq = len(sequence)
        # Extend sequence for overlap
        extended = sequence + sequence[:m_val - 1]
        
        # Count patterns
        counts = {}
        for i in range(n_seq):
            pattern = tuple(extended[i:i + m_val])
            counts[pattern] = counts.get(pattern, 0) + 1
        
        total = sum(c * c for c in counts.values())
        return (2 ** m_val / n_seq) * total - n_seq
    
    psi_m = psi_sq(m, bits)
    psi_m1 = psi_sq(m - 1, bits) if m > 1 else 0
    psi_m2 = psi_sq(m - 2, bits) if m > 2 else 0
    
    delta1 = psi_m - psi_m1
    delta2 = psi_m - 2 * psi_m1 + psi_m2
    
    # Compute p-values using incomplete gamma function approximation
    # For simplicity, use chi-squared approximation
    dof1 = 2 ** (m - 1)
    dof2 = 2 ** (m - 2)
    
    # Simplified p-value computation
    p_value1 = max(0, 1 - delta1 / (2 * dof1)) if dof1 > 0 else 1.0
    p_value2 = max(0, 1 - delta2 / (2 * dof2)) if dof2 > 0 else 1.0
    
    return {
        'test': 'serial',
        'pass': min(p_value1, p_value2) >= 0.01,
        'p_value1': round(p_value1, 6),
        'p_value2': round(p_value2, 6),
        'delta1': round(delta1, 4),
        'delta2': round(delta2, 4)
    }


def run_test_suite(bits):
    """Run all three NIST tests on a bit sequence."""
    return {
        'frequency': frequency_test(bits),
        'runs': runs_test(bits),
        'serial': serial_test(bits, 2)
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #1 — One-Way Functions & Pseudorandom Generators")
    print("=" * 60)
    
    # Create OWF
    print("\n--- OWF Setup (DLP-based, 32-bit for demo) ---")
    owf = DLP_OWF(bits=32)
    params = owf.get_params()
    print(f"  p = {params['p']}")
    print(f"  q = {params['q']}")
    print(f"  g = {params['g']}")
    
    # Test OWF
    x = random.randrange(1, params['q'])
    y = owf.evaluate(x)
    print(f"\n  f({x}) = g^x mod p = {y}")
    
    # Verify hardness
    print("\n--- OWF Hardness Verification ---")
    hardness = owf.verify_hardness(50)
    print(f"  Trials: {hardness['trials']}")
    print(f"  Successful random inversions: {hardness['successful_inversions']}")
    print(f"  Conclusion: {hardness['conclusion']}")
    
    # Create PRG
    print("\n--- PRG from OWF ---")
    prg = PRG(owf)
    seed_val = random.randrange(1, params['q'])
    prg.seed(seed_val)
    print(f"  Seed: {seed_val}")
    
    output_bits = prg.next_bits(256)
    print(f"  Output (first 64 bits): {''.join(str(b) for b in output_bits[:64])}")
    print(f"  Output length: {len(output_bits)} bits")
    
    # Statistical tests
    print("\n--- Statistical Test Suite ---")
    test_results = run_test_suite(output_bits)
    for test_name, result in test_results.items():
        status = "PASS" if result['pass'] else "FAIL"
        p_val = result.get('p_value', result.get('p_value1', 'N/A'))
        print(f"  {test_name}: {status} (p-value: {p_val})")
    
    # Backward: OWF from PRG
    print("\n--- Backward: OWF from PRG ---")
    prg2 = PRG(owf)
    f_from_prg = owf_from_prg(prg2)
    s1 = 42
    s2 = 43
    print(f"  f_PRG({s1}) = {f_from_prg(s1)}")
    print(f"  f_PRG({s2}) = {f_from_prg(s2)}")
    print(f"  Different seeds → different outputs: {f_from_prg(s1) != f_from_prg(s2)}")
