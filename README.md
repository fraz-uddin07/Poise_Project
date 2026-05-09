# 🔐 POIS Cryptography — Minicrypt Clique Explorer

> **CS8.401: Principles of Information Security**
> A from-scratch implementation of 20 cryptographic primitives spanning the full stack — from one-way functions to secure multi-party computation — with an interactive React-based web explorer.

---

## Table of Contents

- [Overview](#overview)
- [What This Project Implements](#what-this-project-implements)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [How to Run](#how-to-run)
  - [Running the Test Suite](#1-running-the-test-suite)
  - [Running the Backend API Server](#2-running-the-backend-api-server)
  - [Running the Web Frontend](#3-running-the-web-frontend)
- [Programming Assignments](#programming-assignments)
- [Tech Stack](#tech-stack)

---

## Overview

This project is a complete, self-contained cryptographic library built **entirely from scratch** — no external crypto libraries (e.g., PyCryptodome, cryptography) are used. Every primitive is implemented using only Python's standard library and basic math.

The project is paired with a **Minicrypt Clique Explorer**, an interactive React web application that lets you visualize, run, and experiment with each cryptographic primitive through animated demos, security games, and live input/output.

---

## What This Project Implements

The project covers **20 Programming Assignments (PA#1–PA#20)** organized across four major areas of cryptography:

### Private-Key (Symmetric) Cryptography
| PA | Topic | Description |
|----|-------|-------------|
| 1 | One-Way Functions & PRG | DLP-based OWF and Blum–Micali-style pseudorandom generator |
| 2 | PRF via GGM Tree & AES | AES-128 from scratch + GGM tree construction for PRFs |
| 3 | CPA-Secure Encryption | IND-CPA encryption using PRFs |
| 4 | Modes of Operation | CBC, OFB, and CTR block cipher modes with padding |
| 5 | Message Authentication Codes | CBC-MAC and PRF-MAC with sign/verify |
| 6 | CCA-Secure Encryption | Encrypt-then-MAC construction |

### Hash Functions & MACs
| PA | Topic | Description |
|----|-------|-------------|
| 7 | Merkle–Damgård Construction | Toy hash function using iterated compression |
| 8 | DLP Hash Function | Collision-resistant hash based on discrete log hardness |
| 9 | Birthday Attack | Collision finding via birthday paradox + Floyd's cycle detection |
| 10 | HMAC | Hash-based MAC using DLP hash as the underlying hash function |

### Public-Key Cryptography
| PA | Topic | Description |
|----|-------|-------------|
| 11 | Diffie–Hellman Key Exchange | Full key exchange with MITM attack demonstration |
| 12 | RSA | Textbook RSA + PKCS#1 v1.5 padding, determinism demo |
| 13 | Miller–Rabin Primality Testing | Probabilistic primality test, Carmichael number demo |
| 14 | Chinese Remainder Theorem | CRT solver, CRT-accelerated RSA decryption, Håstad's broadcast attack |
| 15 | Digital Signatures | RSA hash-then-sign, EUF-CMA game, multiplicative forgery attack |
| 16 | ElGamal Encryption | Full ElGamal with IND-CPA game and malleability attack |
| 17 | CCA-Secure PKC | Signcryption (ElGamal + RSA Signatures), IND-CCA2 game |

### Secure Computation
| PA | Topic | Description |
|----|-------|-------------|
| 18 | Oblivious Transfer | 1-out-of-2 OT protocol built on Diffie–Hellman |
| 19 | Secure AND/XOR/NOT | Two-party secure Boolean gates via OT |
| 20 | Secure Multi-Party Computation | Boolean circuit evaluator with comparator, equality, and adder circuits (Yao's Garbled Circuits style) |

---

## Project Structure

```
pois_project_4/
├── crypto/                     # Python cryptographic library (all 20 PAs)
│   ├── __init__.py
│   ├── pa1_owf_prg.py          # PA#1:  OWF + PRG
│   ├── pa2_prf_ggm.py          # PA#2:  PRF (GGM + AES)
│   ├── pa3_cpa_encryption.py   # PA#3:  CPA-Secure Encryption
│   ├── pa4_modes.py            # PA#4:  Modes of Operation
│   ├── pa5_mac.py              # PA#5:  MACs
│   ├── pa6_cca_encryption.py   # PA#6:  CCA-Secure Encryption
│   ├── pa7_merkle_damgard.py   # PA#7:  Merkle–Damgård
│   ├── pa8_dlp_hash.py         # PA#8:  DLP Hash
│   ├── pa9_birthday.py         # PA#9:  Birthday Attack
│   ├── pa10_hmac.py            # PA#10: HMAC
│   ├── pa11_diffie_hellman.py  # PA#11: Diffie–Hellman
│   ├── pa12_rsa.py             # PA#12: RSA
│   ├── pa13_miller_rabin.py    # PA#13: Miller–Rabin
│   ├── pa14_crt.py             # PA#14: CRT & Håstad
│   ├── pa15_signatures.py      # PA#15: Digital Signatures
│   ├── pa16_elgamal.py         # PA#16: ElGamal
│   ├── pa17_cca_pkc.py         # PA#17: CCA-Secure PKC
│   ├── pa18_oblivious_transfer.py  # PA#18: Oblivious Transfer
│   ├── pa19_secure_and.py      # PA#19: Secure AND
│   └── pa20_mpc.py             # PA#20: MPC
│
├── pa0_web/                    # React web frontend (Minicrypt Clique Explorer)
│   ├── src/
│   │   ├── App.jsx             # Main application with tab-based navigation
│   │   ├── components/         # 28 interactive demo components
│   │   ├── data/               # Static data for primitives, proofs, reductions
│   │   └── services/           # API service layer
│   ├── package.json
│   └── vite.config.js
│
├── server.py                   # Python HTTP API server (bridges frontend ↔ crypto modules)
├── custom_runner.py            # Custom input handler for each PA module
├── run_tests.py                # Master test suite for all 20 PAs
├── generate_pa_report.py       # PDF report generator (PA#13–#16 explanation)
└── README.md
```

---

## Prerequisites

- **Python 3.8+** — for the crypto library, test suite, and API server
- **Node.js 18+** and **npm** — for the React web frontend

No external Python crypto libraries are required. The only Python dependency for the report generator is `fpdf2` (optional).

---

## How to Run

### 1. Running the Test Suite

Run all 20 programming assignment tests from the project root:

```bash
python run_tests.py
```

This executes correctness tests for every cryptographic primitive and reports pass/fail results with timing.

You can also run any individual PA module directly to see its self-contained demo output:

```bash
python -m crypto.pa13_miller_rabin
python -m crypto.pa12_rsa
python -m crypto.pa20_mpc
# etc.
```

### 2. Running the Backend API Server

The API server exposes each PA module over HTTP so the web frontend can invoke them:

```bash
python server.py
```

This starts an HTTP server on **port 8000** with:
- `GET /api/run/<PA_ID>` — runs a PA module's default demo (e.g., `/api/run/PA%2313`)
- `POST /api/run/<PA_ID>` — runs a PA module with custom user input (JSON body: `{"input": "..."}`)

### 3. Running the Web Frontend

In a **separate terminal**, navigate to the web app directory, install dependencies, and start the dev server:

```bash
cd pa0_web
npm install
npm run dev
```

This starts the Vite development server (typically on **http://localhost:5173**).

> **Note:** Make sure the Python API server (step 2) is running simultaneously for the frontend to communicate with the crypto backend.

### Quick Start (Both Together)

```bash
# Terminal 1 — Backend
python server.py

# Terminal 2 — Frontend
cd pa0_web && npm install && npm run dev
```

Then open **http://localhost:5173** in your browser.

---

## Programming Assignments

Each PA module in the `crypto/` directory is fully self-contained with:
- **Implementation** of the cryptographic primitive from scratch
- **`__main__` block** with a standalone demo that prints results
- **Security demonstrations** (attacks, games, benchmarks where applicable)

The web frontend provides interactive visualizations for each PA, including:

| Demo | Description |
|------|-------------|
| Build & Reduce Primitives | Visualize the Minicrypt reductions (OWF → PRG → PRF → CPA → CCA) |
| GGM Tree Visualizer | Animated GGM tree PRF expansion |
| Cipher Modes Animator | Step-by-step CBC / OFB / CTR animation |
| IND-CPA Game | Play the CPA indistinguishability game |
| MAC Forge Game | Attempt to forge MACs |
| Malleability Attack | Live CCA malleability demo |
| IND-CCA2 Game | Play the CCA2 indistinguishability game |
| Merkle–Damgård Viewer | Block-by-block hash construction |
| DLP Hash Live | Real-time DLP hash computation |
| Birthday Attack Simulator | Visual collision search |
| HMAC Visualizer | Inner/outer hash pipeline animation |
| Diffie–Hellman Exchange | Interactive key exchange with MITM demo |
| RSA Determinism Demo | Ciphertext leak visualization |
| Miller–Rabin Demo | Step-through primality witness rounds |
| Håstad Attack Demo | Broadcast attack on textbook RSA |
| Digital Signature Demo | Sign, verify, and attempt forgery |
| EUF-CMA Game | Existential unforgeability challenge |
| ElGamal Demo | Encrypt/decrypt with malleability test |
| OT Receiver Game | 1-out-of-2 oblivious transfer |
| Secure AND Game | Two-party secure Boolean gate |
| MPC Game | Millionaire's problem & secure addition |
| Module Runner | Raw terminal-style runner for any PA |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Crypto Library | Python 3 (standard library only) |
| Backend API | Python `http.server` + `subprocess` |
| Frontend | React 18, Vite 5, Framer Motion |
| Styling | Tailwind CSS 3 |

---

<p align="center">
  <em>Built for CS8.401 — Principles of Information Security</em>
</p>
