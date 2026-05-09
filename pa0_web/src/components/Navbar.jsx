import { motion } from 'framer-motion';

const foundations = [
  { id: 'AES', label: 'AES-128 (PRP)', color: '#00d4ff' },
  { id: 'DLP', label: 'DLP (g^x mod p)', color: '#a855f7' },
];

export default function Navbar({ foundation, setFoundation, direction, setDirection, activeTab, setActiveTab }) {
  const tabs = [
    { id: 'reductions', label: '⚡ Reductions' },
    { id: 'ggm', label: '🌳 GGM Tree' },
    { id: 'modes', label: '🔐 Cipher Modes' },
    { id: 'indcpa', label: '🎮 IND-CPA Game' },
    { id: 'macforge', label: '🔏 MAC Forge' },
    { id: 'malleability', label: '🔓 Malleability' },
    { id: 'indcca2', label: '🛡️ IND-CCA2 Game' },
    { id: 'merkle', label: '🔗 Merkle-Damgård' },
    { id: 'dlphash', label: '🔢 DLP Hash' },
    { id: 'birthday', label: '🎂 Birthday Attack' },
    { id: 'hmac', label: '🛡️ HMAC' },
    { id: 'dhexchange', label: '🤝 DH Exchange' },
    { id: 'rsadeterminism', label: '🔐 RSA Determinism' },
    { id: 'millerrabin', label: '🧪 Primality' },
    { id: 'hastad', label: '📡 Håstad Attack' },
    { id: 'signatures', label: '✍️ Signatures' },
    { id: 'eufcma', label: '🕵️ EUF-CMA Game' },
    { id: 'elgamal', label: '🔑 ElGamal' },
    { id: 'oblivious', label: '🎭 OT Protocol' },
    { id: 'secureand', label: '🤝 Secure AND' },
    { id: 'mpc', label: '💰 MPC (Millionaire)' },
    { id: 'runner', label: '💻 Terminal Runner' },
  ];

  return (
    <motion.nav
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="navbar"
    >
      <div className="navbar-inner">
        <div className="navbar-brand">
          <motion.div
            className="navbar-logo"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="12" stroke="url(#navGrad)" strokeWidth="2" />
              <circle cx="14" cy="14" r="6" stroke="#00d4ff" strokeWidth="1.5" opacity="0.6" />
              <circle cx="14" cy="6" r="2" fill="#00d4ff" />
              <circle cx="14" cy="22" r="2" fill="#a855f7" />
              <circle cx="6" cy="14" r="2" fill="#06ffd0" />
              <circle cx="22" cy="14" r="2" fill="#ff2d95" />
              <defs>
                <linearGradient id="navGrad" x1="0" y1="0" x2="28" y2="28">
                  <stop stopColor="#00d4ff" />
                  <stop offset="1" stopColor="#a855f7" />
                </linearGradient>
              </defs>
            </svg>
          </motion.div>
          <h1 className="navbar-title">Minicrypt Clique Explorer</h1>
        </div>

        <div className="navbar-controls">
          {/* Foundation selector */}
          <div className="toggle-group">
            <span className="toggle-label">Foundation</span>
            <div className="toggle-buttons">
              {foundations.map(f => (
                <motion.button
                  key={f.id}
                  className={`toggle-btn ${foundation === f.id ? 'active' : ''}`}
                  onClick={() => setFoundation(f.id)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  style={foundation === f.id ? {
                    borderColor: f.color,
                    boxShadow: `0 0 15px ${f.color}33, inset 0 0 10px ${f.color}11`,
                    color: f.color,
                  } : {}}
                >
                  {f.label}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Direction toggle */}
          <div className="toggle-group">
            <span className="toggle-label">Direction</span>
            <div className="toggle-buttons">
              <motion.button
                className={`toggle-btn ${direction === 'forward' ? 'active' : ''}`}
                onClick={() => setDirection('forward')}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                style={direction === 'forward' ? { borderColor: '#06ffd0', color: '#06ffd0', boxShadow: '0 0 15px #06ffd033' } : {}}
              >
                Forward →
              </motion.button>
              <motion.button
                className={`toggle-btn ${direction === 'backward' ? 'active' : ''}`}
                onClick={() => setDirection('backward')}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                style={direction === 'backward' ? { borderColor: '#ff2d95', color: '#ff2d95', boxShadow: '0 0 15px #ff2d9533' } : {}}
              >
                ← Backward
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="navbar-tabs">
        {tabs.map(t => (
          <motion.button
            key={t.id}
            className={`nav-tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            layout
          >
            {t.label}
            {activeTab === t.id && (
              <motion.div className="tab-indicator" layoutId="tabIndicator" />
            )}
          </motion.button>
        ))}
      </div>
    </motion.nav>
  );
}
