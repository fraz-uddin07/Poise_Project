from fpdf import FPDF
from fpdf.enums import XPos, YPos

class PDF(FPDF):
    def header(self):
        self.set_font("Helvetica", "B", 9)
        self.set_text_color(80, 80, 80)
        self.cell(0, 8, "Principles of Information Security - PA #13 to #16 Detailed Explanation", align="C",
                  new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_draw_color(200, 200, 200)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(3)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(150, 150, 150)
        self.cell(0, 10, f"Page {self.page_no()}", align="C")

    def pa_title(self, title, subtitle):
        self.set_fill_color(25, 25, 70)
        self.set_text_color(255, 255, 255)
        self.set_font("Helvetica", "B", 14)
        self.cell(0, 11, title, fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="L")
        self.set_fill_color(55, 55, 110)
        self.set_font("Helvetica", "I", 10)
        self.cell(0, 7, "  " + subtitle, fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="L")
        self.set_text_color(0, 0, 0)
        self.ln(5)

    def section(self, title):
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(25, 25, 110)
        self.cell(0, 7, title, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_draw_color(100, 100, 200)
        self.line(10, self.get_y(), 200, self.get_y())
        self.set_text_color(0, 0, 0)
        self.ln(3)

    def body(self, text):
        self.set_font("Helvetica", "", 10)
        self.set_text_color(30, 30, 30)
        self.multi_cell(0, 6, text)
        self.ln(2)

    def bullet(self, items):
        self.set_font("Helvetica", "", 10)
        self.set_text_color(30, 30, 30)
        for item in items:
            self.set_x(14)
            self.cell(5, 6, "-")
            self.multi_cell(0, 6, item)
        self.ln(2)

    def code_block(self, code):
        self.set_fill_color(240, 242, 250)
        self.set_draw_color(180, 180, 220)
        self.set_font("Courier", "", 8.5)
        self.set_text_color(20, 20, 80)
        lines = code.strip().split("\n")
        h = len(lines) * 5 + 6
        y0 = self.get_y()
        self.rect(10, y0, 190, h, style="FD")
        self.set_xy(13, y0 + 3)
        for line in lines:
            self.cell(0, 5, line, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            self.set_x(13)
        self.set_text_color(0, 0, 0)
        self.ln(4)

    def summary_table(self, headers, rows):
        col_widths = [15, 38, 42, 52, 43]
        self.set_font("Helvetica", "B", 9)
        self.set_fill_color(25, 25, 80)
        self.set_text_color(255, 255, 255)
        for i, h in enumerate(headers):
            self.cell(col_widths[i], 8, h, border=1, fill=True, align="C")
        self.ln()
        fill = False
        for row in rows:
            self.set_fill_color(235, 235, 250) if fill else self.set_fill_color(255, 255, 255)
            self.set_text_color(20, 20, 20)
            self.set_font("Helvetica", "", 8.5)
            for i, cell in enumerate(row):
                self.cell(col_widths[i], 7, cell, border=1, fill=True, align="C")
            self.ln()
            fill = not fill
        self.set_text_color(0, 0, 0)
        self.ln(5)


pdf = PDF()
pdf.set_auto_page_break(auto=True, margin=20)
pdf.add_page()

# ── COVER ──────────────────────────────────────────────────────────
pdf.set_font("Helvetica", "B", 20)
pdf.set_text_color(20, 20, 80)
pdf.ln(5)
pdf.cell(0, 12, "POIS Cryptography - PA #13 to #16", align="C", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
pdf.set_font("Helvetica", "", 11)
pdf.set_text_color(80, 80, 80)
pdf.cell(0, 8, "Detailed Explanation: Miller-Rabin, CRT, Digital Signatures & ElGamal",
         align="C", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
pdf.ln(6)
pdf.set_draw_color(25, 25, 120)
pdf.set_line_width(0.8)
pdf.line(10, pdf.get_y(), 200, pdf.get_y())
pdf.set_line_width(0.2)
pdf.ln(7)

# ── PA #13 ─────────────────────────────────────────────────────────
pdf.pa_title("PA #13 - Miller-Rabin Primality Testing",
             "Core Question: Is a given large number prime?")

pdf.section("The Problem with Naive Testing")
pdf.body(
    "Dividing by every number up to sqrt(n) is far too slow for large cryptographic primes. "
    "Fermat's Little Theorem offers a shortcut: if n is prime, then a^(n-1) = 1 (mod n) for any a. "
    "However, Carmichael numbers (e.g. 561 = 3 x 11 x 17) are composite but pass Fermat's test "
    "every single time, completely fooling naive primality checks."
)

pdf.section("Miller-Rabin Algorithm - Step by Step")
pdf.body("Step 1: Factor out all powers of 2 from n-1")
pdf.code_block(
    "Write  n-1 = 2^s x d   (d must be odd)\n"
    "Example: n=13  ->  n-1=12 = 2^2 x 3   ->  s=2, d=3"
)
pdf.body("Step 2: Pick a random witness  a  in [2, n-2]")
pdf.body("Step 3: Compute  x = a^d mod n")
pdf.bullet([
    "If x == 1  OR  x == n-1   ->  PASS this round (inconclusive, could be prime)",
    "Otherwise  ->  enter the squaring loop"
])
pdf.body("Step 4: Squaring loop (repeat up to s-1 times)")
pdf.code_block(
    "x = x^2 mod n\n"
    "If x == n-1 at any step  ->  PASS (probably prime, no conclusion yet)\n"
    "If never reaches n-1     ->  COMPOSITE (definite, not probabilistic)"
)
pdf.body(
    "Step 5: Repeat for k=40 rounds. If ALL rounds pass, the number is PROBABLY PRIME. "
    "Error probability is at most 4^(-40) which is astronomically small (~10^(-24))."
)

pdf.section("Carmichael Number Demo (n=561)")
pdf.code_block(
    "n = 561 = 3 x 11 x 17    (composite!)\n"
    "Fermat pass rate:          ~100%   <- completely fooled!\n"
    "Miller-Rabin (1 round):    varies\n"
    "Miller-Rabin (40 rounds):  COMPOSITE  <- always correct"
)

pdf.section("Key Functions in Code")
pdf.bullet([
    "mod_exp(base, exp, mod)   - Square-and-multiply fast exponentiation (no built-in pow)",
    "miller_rabin(n, k=40)     - Core test, runs k witness rounds",
    "gen_prime(bits)           - Samples random odd numbers until MR passes 40 + 100 rounds",
    "gen_safe_prime(bits)      - Finds p = 2q+1 where both p and q are prime (for DH/ElGamal)",
    "fermat_test(n)            - Weak version, shown to fail on Carmichael numbers",
    "carmichael_demo()         - Proves n=561 fools Fermat but not Miller-Rabin",
    "miller_rabin_detailed()   - Returns witness values per round (used by the web frontend)"
])

# ── PA #14 ─────────────────────────────────────────────────────────
pdf.add_page()
pdf.pa_title("PA #14 - Chinese Remainder Theorem & Hastad's Attack",
             "Core Question: Can CRT speed up RSA? Can it also break it?")

pdf.section("Part 1: CRT Solver")
pdf.body(
    "The Chinese Remainder Theorem: given  x = a1 (mod n1),  x = a2 (mod n2),  ...  "
    "there is a unique solution  x mod (n1 x n2 x ... x nk),  provided all ni are pairwise coprime."
)
pdf.code_block(
    "N = n1 x n2 x ... x nk\n"
    "For each i:\n"
    "  Mi     = N / ni\n"
    "  Mi_inv = Mi^(-1) mod ni     (modular inverse)\n"
    "x = Sum( ai x Mi x Mi_inv ) mod N\n\n"
    "Example:  x = 2(mod 3),  x = 3(mod 5),  x = 1(mod 7)   ->  x = 23"
)

pdf.section("Part 2: CRT-Based RSA Decryption (Garner's Algorithm)")
pdf.body(
    "Standard RSA decryption: m = c^d mod N (one huge exponentiation). "
    "CRT splits the work across the two prime factors p and q of N, giving ~3-4x speedup."
)
pdf.code_block(
    "dp  = d mod (p-1)\n"
    "dq  = d mod (q-1)\n\n"
    "mp  = c^dp mod p    <- smaller modulus, much faster!\n"
    "mq  = c^dq mod q    <- smaller modulus, much faster!\n\n"
    "h   = q_inv x (mp - mq) mod p\n"
    "m   = mq + h x q"
)
pdf.body(
    "The code benchmarks this: 1024-bit keys, 100 trials. "
    "Correctness is verified on the first 10 decryptions to ensure both methods agree."
)

pdf.section("Part 3: Hastad's Broadcast Attack")
pdf.body(
    "Scenario: Alice sends the same message m to 3 recipients, all using RSA with public exponent "
    "e=3 but different key pairs (N1, N2, N3). An eavesdropper sees all three ciphertexts."
)
pdf.code_block(
    "Attacker intercepts:\n"
    "  c1 = m^3 mod N1\n"
    "  c2 = m^3 mod N2\n"
    "  c3 = m^3 mod N3\n\n"
    "Apply CRT  ->  recover  m^3 mod (N1 x N2 x N3)\n\n"
    "Since m < each Ni  ->  m^3 < N1 x N2 x N3\n"
    "So CRT gives m^3 exactly as a plain integer  (no modular reduction!)\n\n"
    "Take integer cube root using Newton's method  ->  recover m  [OK]"
)
pdf.body(
    "Why it works: m is small enough that m^3 never wraps around any modulus. "
    "CRT reconstructs the exact integer m^3, and Newton's method finds the cube root precisely."
)

pdf.section("Defense: Padding Defeats the Attack")
pdf.body(
    "With PKCS#1 v1.5 padding, each encryption adds random bytes, so each recipient receives "
    "a DIFFERENT padded message. CRT no longer recovers m^3 - it recovers garbage. "
    "The integer cube root is not exact, so the attack fails completely."
)

# ── PA #15 ─────────────────────────────────────────────────────────
pdf.add_page()
pdf.pa_title("PA #15 - Digital Signatures",
             "Core Question: How do we prove authenticity and integrity of a message?")

pdf.section("RSA Signature Scheme")
pdf.code_block(
    "Sign:    sigma = H(m)^d mod N     (sign the HASH, not m directly)\n"
    "Verify:  sigma^e mod N == H(m)    (anyone with public key can verify)"
)
pdf.body(
    "The message is hashed first using the DLP hash function from PA#8. "
    "Signing without hashing is cryptographically insecure (see multiplicative forgery below)."
)

pdf.section("Sign(m) - Step by Step")
pdf.bullet([
    "Hash the message:    h = H(m)   using DLP_HashFunction from PA#8",
    "Apply private key:   sigma = h^d mod N",
    "Return sigma"
])

pdf.section("Verify(m, sigma) - Step by Step")
pdf.bullet([
    "Hash the message:    h = H(m)",
    "Apply public key:    recovered = sigma^e mod N",
    "Check:               recovered == h   (True = valid,  False = tampered or forged)"
])

pdf.section("Attack 1: EUF-CMA Game (Existential Unforgeability)")
pdf.body(
    "EUF-CMA = Existential Unforgeability under Chosen Message Attack. "
    "This is the gold standard security definition for digital signature schemes."
)
pdf.code_block(
    "Game:\n"
    "  1. Adversary queries signing oracle with 50 messages of their choice\n"
    "  2. Adversary must then forge a valid signature on a NEW message (never queried)\n\n"
    "Result with hash-then-sign:\n"
    "  Successful forgeries: 0 / 20  ->  SECURE"
)

pdf.section("Attack 2: Multiplicative Forgery on Raw RSA (No Hashing)")
pdf.body("This is the critical reason you MUST hash before signing:")
pdf.code_block(
    "sigma1 = m1^d mod N    (valid signature on m1 = 42)\n"
    "sigma2 = m2^d mod N    (valid signature on m2 = 17)\n\n"
    "sigma_forged = sigma1 x sigma2 mod N\n"
    "             = (m1 x m2)^d mod N\n"
    "             = valid signature on (m1 x m2) = 714  !!!\n\n"
    "This works because RSA is multiplicatively homomorphic.\n\n"
    "Code result:\n"
    "  Raw RSA forgery works:        True   <- BROKEN!\n"
    "  Hash-then-sign forgery works: False  <- SECURE"
)
pdf.body(
    "Hash-then-sign defeats this because H(m1 x m2) != H(m1) x H(m2). "
    "The hash function breaks the multiplicative homomorphic structure of RSA."
)

# ── PA #16 ─────────────────────────────────────────────────────────
pdf.add_page()
pdf.pa_title("PA #16 - ElGamal Public-Key Cryptosystem",
             "Core Question: How to encrypt using discrete log hardness (not factoring like RSA)?")

pdf.section("Mathematical Setup - Cyclic Group")
pdf.body(
    "ElGamal operates in a cyclic group of prime order. The code uses a safe prime "
    "p = 2q + 1 (both p and q are prime), generated by gen_safe_prime() from PA#13. "
    "A generator g of the order-q subgroup is found by trying random elements r: g = r^2 mod p."
)

pdf.section("Key Generation")
pdf.code_block(
    "sk = x   (secret, random in [2, q))    <- private key\n"
    "h  = g^x mod p                         <- computed from secret key\n"
    "pk = (p, g, q, h)                      <- public key\n\n"
    "Security: recovering x from h = g^x requires solving the Discrete Log Problem\n"
    "          This is computationally infeasible for large p."
)

pdf.section("Encryption - Enc(pk, m)")
pdf.code_block(
    "r  = random in [2, q)           <- fresh randomness EVERY single encryption\n"
    "c1 = g^r mod p\n"
    "c2 = m x h^r mod p              <- h^r = g^(xr) acts as a one-time pad for m\n"
    "Return (c1, c2)"
)
pdf.body(
    "Because r is chosen fresh each time, the SAME message m encrypted twice "
    "produces DIFFERENT ciphertexts. This randomization is essential for CPA security."
)

pdf.section("Decryption - Dec(sk, c1, c2)")
pdf.code_block(
    "s     = c1^x mod p               <- s = g^(rx) = h^r   (same value as in encryption)\n"
    "s_inv = s^(-1) mod p             <- modular inverse of s\n"
    "m     = c2 x s_inv mod p\n"
    "      = m x g^(xr) x g^(-rx)\n"
    "      = m                         [OK]"
)

pdf.section("Attack: Malleability (ElGamal is NOT CCA-Secure)")
pdf.body(
    "Given (c1, c2) encrypting an UNKNOWN message m, an attacker can construct a "
    "new valid ciphertext that decrypts to 2m - without knowing m or the secret key."
)
pdf.code_block(
    "Original:  (c1,   c2)          decrypts to  m\n"
    "Modified:  (c1, 2*c2 mod p)    decrypts to  2m   !!!\n\n"
    "This works because ElGamal is multiplicatively homomorphic:\n"
    "  Dec(c1, k x c2) = k x Dec(c1, c2)\n\n"
    "Code result:  attack_works = True   (every single time)"
)
pdf.body(
    "This malleability makes ElGamal CPA-secure but NOT CCA-secure. "
    "An attacker can modify ciphertexts in predictable ways without ever decrypting them."
)

pdf.section("IND-CPA Security Game")
pdf.code_block(
    "Game (50 rounds):\n"
    "  1. Adversary picks two messages m0 and m1\n"
    "  2. Challenger flips a coin, encrypts mb  (either m0 or m1)\n"
    "  3. Adversary tries to guess b (which message was encrypted)\n\n"
    "Result:\n"
    "  Adversary wins ~50% of the time = no advantage over random guessing\n"
    "  Advantage < 0.2  ->  ElGamal is CPA-SECURE under the DDH assumption"
)

# ── SUMMARY TABLE ──────────────────────────────────────────────────
pdf.add_page()
pdf.set_font("Helvetica", "B", 14)
pdf.set_text_color(25, 25, 80)
pdf.cell(0, 10, "Summary Comparison - PA #13 to #16", new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="C")
pdf.ln(4)

pdf.summary_table(
    headers=["PA", "Algorithm", "Security Basis", "Key Property", "Vulnerability"],
    rows=[
        ["#13", "Miller-Rabin", "Probabilistic witness", "Defeats Carmichael nums", "Err <= 4^(-k)"],
        ["#14", "CRT + Hastad", "Math identity (CRT)", "3-4x faster RSA decrypt", "Small e, no padding"],
        ["#15", "RSA Signatures", "Factoring hardness", "Hash-then-sign=EUF-CMA", "Raw RSA = forgery"],
        ["#16", "ElGamal PKC", "Discrete Log (DDH)", "Randomized = CPA-secure", "Malleable,not CCA"],
    ]
)

pdf.section("Dependency Chain")
pdf.body(
    "PA#13 (Miller-Rabin) is the foundation - it provides prime generation used by all later PAs.\n"
    "PA#14 (CRT & Hastad) builds on PA#12 (RSA) and PA#13 for prime generation.\n"
    "PA#15 (Signatures)   builds on PA#12 (RSA) and PA#8 (DLP Hash function).\n"
    "PA#16 (ElGamal)      builds on PA#13 (gen_safe_prime) and PA#12 (mod_inverse)."
)

pdf.section("Quick Reference: Security Definitions Used")
pdf.bullet([
    "CPA-secure (IND-CPA): Adversary cannot distinguish encryptions of m0 vs m1 under chosen plaintexts",
    "CCA-secure (IND-CCA): CPA-security + adversary cannot exploit decryption oracle (ElGamal FAILS this)",
    "EUF-CMA:              Adversary cannot forge signatures even after seeing signatures on chosen messages",
    "DDH assumption:       Given (g, g^a, g^b, g^c), it's hard to tell if c = ab or c is random",
    "DLP hardness:         Given g^x mod p, it's computationally infeasible to recover x for large p"
])

# Save
out = "/Users/vatsalgupta/Desktop/pois_project_4/PA_13_to_16_Explanation.pdf"
pdf.output(out)
print(f"PDF saved to: {out}")
