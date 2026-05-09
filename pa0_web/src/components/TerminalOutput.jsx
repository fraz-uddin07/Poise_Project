import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

export default function TerminalOutput({ lines = [], title = 'crypto_engine.js', isComputing = false }) {
  const bodyRef = useRef(null);
  const [displayedLines, setDisplayedLines] = useState([]);
  const [cursor, setCursor] = useState(true);

  useEffect(() => {
    if (!lines.length) { setDisplayedLines([]); return; }
    setDisplayedLines([]);
    let i = 0;
    const interval = setInterval(() => {
      if (i < lines.length) {
        setDisplayedLines(prev => [...prev, lines[i]]);
        i++;
      } else {
        clearInterval(interval);
      }
    }, 60);
    return () => clearInterval(interval);
  }, [lines]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [displayedLines]);

  useEffect(() => {
    const id = setInterval(() => setCursor(c => !c), 530);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      className="terminal-window"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{
        boxShadow: '0 0 30px rgba(0,212,255,0.08), inset 0 0 30px rgba(0,0,0,0.3)',
      }}
    >
      <div className="terminal-header">
        <span className="terminal-dot" style={{ background: '#ff5f57' }} />
        <span className="terminal-dot" style={{ background: '#febc2e' }} />
        <span className="terminal-dot" style={{ background: '#28c840' }} />
        <span style={{ marginLeft: 12, fontSize: '0.75rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>
          {title}
        </span>
      </div>
      <div className="terminal-body" ref={bodyRef} style={{ minHeight: 120 }}>
        {isComputing && displayedLines.length === 0 && (
          <motion.div
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            style={{ color: '#ffd700' }}
          >
            ⟳ Computing cryptographic operation...
          </motion.div>
        )}
        {displayedLines.map((line, i) => {
          const strLine = String(line || '');
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.15 }}
              style={{
                color: strLine.startsWith('✓') ? '#00ff88' :
                       strLine.startsWith('✗') ? '#ff4757' :
                       strLine.startsWith('→') ? '#00d4ff' :
                       strLine.startsWith('⚡') ? '#ffd700' :
                       strLine.startsWith('#') ? '#5a6480' :
                       '#a8e6cf',
              }}
            >
              {strLine}
            </motion.div>
          );
        })}
        {(isComputing || displayedLines.length > 0) && (
          <span style={{ color: '#00d4ff', opacity: cursor ? 1 : 0 }}>█</span>
        )}
      </div>
    </motion.div>
  );
}
