import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import TerminalOutput from './TerminalOutput';

const ALL_MODULES = [
  { id: 'PA#1', name: 'PA1: OWF & PRG' },
  { id: 'PA#2', name: 'PA2: PRF & GGM Tree' },
  { id: 'PA#3', name: 'PA3: IND-CPA Encryption' },
  { id: 'PA#4', name: 'PA4: Cipher Modes' },
  { id: 'PA#5', name: 'PA5: MAC' },
  { id: 'PA#6', name: 'PA6: IND-CCA Encryption' },
  { id: 'PA#7', name: 'PA7: Merkle-Damgård' },
  { id: 'PA#8', name: 'PA8: DLP Hash' },
  { id: 'PA#9', name: 'PA9: Birthday Attack' },
  { id: 'PA#10', name: 'PA10: HMAC' },
  { id: 'PA#11', name: 'PA11: Diffie-Hellman Key Exchange' },
  { id: 'PA#12', name: 'PA12: RSA' },
  { id: 'PA#13', name: 'PA13: Miller-Rabin Primality' },
  { id: 'PA#14', name: 'PA14: Chinese Remainder Theorem' },
  { id: 'PA#15', name: 'PA15: Digital Signatures' },
  { id: 'PA#16', name: 'PA16: ElGamal Encryption' },
  { id: 'PA#17', name: 'PA17: CCA-Secure PKC' },
  { id: 'PA#18', name: 'PA18: Oblivious Transfer' },
  { id: 'PA#19', name: 'PA19: Secure AND Protocol' },
  { id: 'PA#20', name: 'PA20: Multi-Party Computation' },
];

const PA_HINTS = {
  'PA#1': 'Enter an integer seed (e.g., 12345)',
  'PA#2': 'Enter an integer input (e.g., 42)',
  'PA#3': 'Enter a text message to encrypt (e.g., Hello World)',
  'PA#4': 'Enter a text message to encrypt (e.g., Hello World)',
  'PA#5': 'Enter a text message to authenticate (e.g., Auth me)',
  'PA#6': 'Enter a text message to encrypt (e.g., Secret msg)',
  'PA#7': 'Enter a text message to hash (e.g., Hash this)',
  'PA#8': 'Enter a text message to hash (e.g., Hash this)',
  'PA#9': 'Enter target bit size for collision (e.g., 16)',
  'PA#10': 'Enter a text message to hash (e.g., Hash this)',
  'PA#11': 'Enter bit length for primes (e.g., 32)',
  'PA#12': 'Enter an integer message to encrypt (e.g., 42)',
  'PA#13': 'Enter an integer to test primality (e.g., 17)',
  'PA#14': 'Enter comma-separated moduli (e.g., 3, 5, 7)',
  'PA#15': 'Enter a text message to sign (e.g., Sign this)',
  'PA#16': 'Enter an integer message to encrypt (e.g., 123)',
  'PA#17': 'Enter an integer message to encrypt (e.g., 456)',
  'PA#18': 'Enter m0, m1, b (e.g., 42, 99, 0)',
  'PA#19': 'Enter a, b bits (e.g., 1, 0)',
  'PA#20': 'Enter x, y integers to compare/add (e.g., 7, 12)',
};

export default function ModuleRunner() {
  const [selectedPA, setSelectedPA] = useState('PA#11');
  const [inputData, setInputData] = useState('');
  const [isComputing, setIsComputing] = useState(false);
  const [outputLines, setOutputLines] = useState([]);

  const handleRun = async () => {
    setIsComputing(true);
    setOutputLines([]);
    
    try {
      const url = `http://localhost:8000/api/run/${encodeURIComponent(selectedPA)}`;
      const options = {
        method: inputData.trim() ? 'POST' : 'GET',
        headers: inputData.trim() ? { 'Content-Type': 'application/json' } : {},
        body: inputData.trim() ? JSON.stringify({ input: inputData }) : undefined,
      };

      const res = await fetch(url, options);
      if (!res.ok) {
        throw new Error('Network response was not ok: ' + res.status);
      }
      const data = await res.json();
      
      const formattedOutput = data.output.split('\n').filter(line => line.trim() !== '');
      if (formattedOutput.length === 0) {
        formattedOutput.push('✓ Module executed successfully with no output.');
      }
      
      setOutputLines([`# ═══ Execution of ${selectedPA} ═══`, '', ...formattedOutput]);
    } catch (error) {
      setOutputLines([
        `# ═══ Execution of ${selectedPA} ═══`,
        '',
        `✗ ERROR: Failed to connect to Python backend.`,
        `  Make sure 'python3 server.py' is running in the terminal.`,
        `  Details: ${error.message}`
      ]);
    } finally {
      setIsComputing(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff2d95', boxShadow: '0 0 10px #ff2d95' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Python Backend Module Runner</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Execute any of the 20 Python cryptographic assignments directly from the browser. 
        Requires the backend server (`python3 server.py`) to be running.
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>SELECT MODULE</label>
          <select 
            className="select-neon" 
            value={selectedPA} 
            onChange={(e) => setSelectedPA(e.target.value)}
            style={{ width: '100%', marginBottom: 12 }}
          >
            {ALL_MODULES.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 4 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>
            CUSTOM INPUT (Optional - triggers POST instead of GET)
          </label>
          <span style={{ fontSize: '0.65rem', color: '#ff2d95', fontFamily: 'var(--font-mono)', background: 'rgba(255,45,149,0.1)', padding: '2px 8px', borderRadius: 4 }}>
            Hint: {PA_HINTS[selectedPA] || 'Enter text/numbers'}
          </span>
        </div>
        <textarea
          className="input-neon"
          value={inputData}
          onChange={(e) => setInputData(e.target.value)}
          placeholder={`Leave blank to run default test, or provide custom input...\nExample: ${PA_HINTS[selectedPA]?.split('e.g., ')[1]?.replace(')', '') || 'input'}`}
          style={{ width: '100%', height: '80px', resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}
        />
      </div>

      <div style={{ marginBottom: 24 }}>
        <motion.button 
          className="btn-neon-pink" 
          whileHover={{ scale: 1.05 }} 
          whileTap={{ scale: 0.95 }} 
          onClick={handleRun}
          disabled={isComputing}
          style={{ padding: '10px 24px', opacity: isComputing ? 0.7 : 1 }}
        >
          {isComputing ? '⟳ Executing...' : '▶ Run Module'}
        </motion.button>
      </div>

      <TerminalOutput lines={outputLines} title={`backend_${selectedPA.toLowerCase().replace('#', '')}.py`} isComputing={isComputing} />
    </motion.div>
  );
}
