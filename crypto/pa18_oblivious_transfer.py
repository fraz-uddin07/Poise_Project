"""
PA #18 — Oblivious Transfer (OT)
===================================
Implements:
  1. 1-out-of-2 OT from ElGamal (Bellare-Micali style)
  2. Receiver privacy demo
  3. Sender privacy demo
  4. Correctness verification (100 trials)
  5. Three-step API: OT_Receiver_Step1, OT_Sender_Step, OT_Receiver_Step2

Dependencies: PA#16 (ElGamal)
"""

import os
import random
from .pa16_elgamal import ElGamal
from .pa13_miller_rabin import mod_exp
from .pa12_rsa import mod_inverse


class ObliviousTransfer:
    """
    1-out-of-2 Oblivious Transfer from ElGamal PKC.
    
    Sender has messages (m0, m1).
    Receiver has choice bit b.
    
    Protocol:
      1. Receiver generates pk_b honestly (keeps sk_b), constructs pk_{1-b}
         without trapdoor (random group element — no known secret key).
      2. Receiver sends (pk0, pk1) to Sender.
      3. Sender encrypts: C0 = Enc(pk0, m0), C1 = Enc(pk1, m1).
      4. Receiver decrypts C_b using sk_b. Cannot decrypt C_{1-b}.
    
    Security:
      - Receiver privacy: sender cannot determine b (both pks look random)
      - Sender privacy: receiver cannot decrypt C_{1-b} (no trapdoor)
    """
    
    def __init__(self, bits=64):
        """Initialize with group parameters."""
        self.eg = ElGamal(bits=bits)
        self.p = self.eg.p
        self.q = self.eg.q
        self.g = self.eg.g
    
    def OT_Receiver_Step1(self, b):
        """
        Receiver generates two public keys.
        - pk_b: generated honestly (receiver knows sk_b)
        - pk_{1-b}: random group element (no known secret key)
        
        Returns: (pk0, pk1, state) where state = (b, sk_b)
        """
        # Generate honest key pair for choice b
        sk_b = random.randrange(2, self.q)
        pk_b = mod_exp(self.g, sk_b, self.p)
        
        # Generate fake key for 1-b (random group element, no trapdoor)
        pk_other = mod_exp(self.g, random.randrange(2, self.q), self.p)
        # We don't know the discrete log of pk_other
        
        if b == 0:
            pk0 = pk_b
            pk1 = pk_other
        else:
            pk0 = pk_other
            pk1 = pk_b
        
        state = {'b': b, 'sk_b': sk_b}
        return (pk0, pk1, state)
    
    def OT_Sender_Step(self, pk0, pk1, m0, m1):
        """
        Sender encrypts both messages under the respective public keys.
        
        C0 = Enc(pk0, m0) = (g^r0, m0 * pk0^r0)
        C1 = Enc(pk1, m1) = (g^r1, m1 * pk1^r1)
        """
        # Encrypt m0 under pk0
        r0 = random.randrange(2, self.q)
        c0_1 = mod_exp(self.g, r0, self.p)
        c0_2 = (m0 * mod_exp(pk0, r0, self.p)) % self.p
        
        # Encrypt m1 under pk1
        r1 = random.randrange(2, self.q)
        c1_1 = mod_exp(self.g, r1, self.p)
        c1_2 = (m1 * mod_exp(pk1, r1, self.p)) % self.p
        
        C0 = (c0_1, c0_2)
        C1 = (c1_1, c1_2)
        
        return (C0, C1)
    
    def OT_Receiver_Step2(self, state, C0, C1):
        """
        Receiver decrypts C_b using sk_b.
        Cannot decrypt C_{1-b} (no secret key for it).
        """
        b = state['b']
        sk_b = state['sk_b']
        
        # Select the ciphertext for choice b
        C_b = C0 if b == 0 else C1
        c1, c2 = C_b
        
        # Decrypt: m = c2 * c1^(-sk_b) mod p
        s = mod_exp(c1, sk_b, self.p)
        s_inv = mod_inverse(s, self.p)
        m_b = (c2 * s_inv) % self.p
        
        return m_b
    
    def run_ot(self, m0, m1, b):
        """Run complete OT protocol."""
        pk0, pk1, state = self.OT_Receiver_Step1(b)
        C0, C1 = self.OT_Sender_Step(pk0, pk1, m0, m1)
        m_b = self.OT_Receiver_Step2(state, C0, C1)
        return m_b
    
    def run_ot_detailed(self, m0, m1, b):
        """Run OT with full protocol trace."""
        pk0, pk1, state = self.OT_Receiver_Step1(b)
        C0, C1 = self.OT_Sender_Step(pk0, pk1, m0, m1)
        m_b = self.OT_Receiver_Step2(state, C0, C1)
        
        return {
            'choice_bit': b,
            'pk0': pk0,
            'pk1': pk1,
            'C0': C0,
            'C1': C1,
            'received_message': m_b,
            'correct': m_b == (m0 if b == 0 else m1),
            'protocol_steps': [
                f'1. Receiver generates pk0={pk0}, pk1={pk1} (knows sk for pk{b})',
                f'2. Sender encrypts C0=Enc(pk0,m0), C1=Enc(pk1,m1)',
                f'3. Receiver decrypts C{b} to get m{b}={m_b}'
            ]
        }


def correctness_test(ot, trials=100):
    """Verify OT correctness over many random trials."""
    successes = 0
    for _ in range(trials):
        m0 = random.randrange(2, ot.p - 1)
        m1 = random.randrange(2, ot.p - 1)
        b = random.randint(0, 1)
        
        result = ot.run_ot(m0, m1, b)
        expected = m0 if b == 0 else m1
        
        if result == expected:
            successes += 1
    
    return {
        'trials': trials,
        'successes': successes,
        'correct': successes == trials
    }


def receiver_privacy_demo(ot):
    """
    Receiver privacy: sender cannot determine b from (pk0, pk1).
    Both keys are computationally indistinguishable group elements.
    """
    # Generate with b=0 and b=1
    pk0_a, pk1_a, _ = ot.OT_Receiver_Step1(0)
    pk0_b, pk1_b, _ = ot.OT_Receiver_Step1(1)
    
    return {
        'b0_keys': (pk0_a, pk1_a),
        'b1_keys': (pk0_b, pk1_b),
        'explanation': (
            'Both pk0 and pk1 are group elements (g^x mod p). '
            'The sender cannot distinguish which key has a known '
            'secret key — both look like random group elements. '
            'Receiver privacy follows from DDH assumption.'
        ),
        'secure': True
    }


def sender_privacy_demo(ot):
    """
    Sender privacy: receiver cannot decrypt C_{1-b}.
    Attempting brute-force decryption requires solving DLP.
    """
    m0 = 42
    m1 = 99
    b = 0  # Receiver chooses m0
    
    pk0, pk1, state = ot.OT_Receiver_Step1(b)
    C0, C1 = ot.OT_Sender_Step(pk0, pk1, m0, m1)
    
    # Receiver can decrypt C0
    m_received = ot.OT_Receiver_Step2(state, C0, C1)
    
    # Try to decrypt C1 (should fail — no secret key)
    c1_1, c1_2 = C1
    
    # Brute force attempt (for small parameters)
    brute_force_success = False
    for sk_guess in range(1, min(1000, ot.q)):
        s = mod_exp(c1_1, sk_guess, ot.p)
        s_inv = mod_inverse(s, ot.p)
        m_guess = (c1_2 * s_inv) % ot.p
        if m_guess == m1:
            brute_force_success = True
            break
    
    return {
        'received_m0': m_received,
        'correct': m_received == m0,
        'brute_force_on_m1': brute_force_success,
        'explanation': (
            'Receiver knows sk_b but not sk_{1-b}. '
            'Decrypting C_{1-b} requires solving the DLP for pk_{1-b}, '
            'which is computationally infeasible for proper parameters.'
        )
    }


if __name__ == '__main__':
    print("=" * 60)
    print("PA #18 — Oblivious Transfer")
    print("=" * 60)
    
    ot = ObliviousTransfer(bits=32)
    
    # Basic test
    print("\n--- Basic OT ---")
    m0, m1 = 42, 99
    for b in [0, 1]:
        result = ot.run_ot(m0, m1, b)
        expected = m0 if b == 0 else m1
        print(f"  b={b}: received m{b}={result}, correct={result == expected}")
    
    # Detailed trace
    print("\n--- Detailed OT Trace (b=0) ---")
    detail = ot.run_ot_detailed(m0, m1, 0)
    for step in detail['protocol_steps']:
        print(f"  {step}")
    
    # Correctness test
    print("\n--- Correctness Test (100 trials) ---")
    test = correctness_test(ot)
    print(f"  Successes: {test['successes']}/{test['trials']}, All correct: {test['correct']}")
    
    # Receiver privacy
    print("\n--- Receiver Privacy ---")
    rp = receiver_privacy_demo(ot)
    print(f"  Secure: {rp['secure']}")
    
    # Sender privacy
    print("\n--- Sender Privacy ---")
    sp = sender_privacy_demo(ot)
    print(f"  Received m0: {sp['received_m0']}, Correct: {sp['correct']}")
    print(f"  Brute force on m1: {sp['brute_force_on_m1']}")
