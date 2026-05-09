import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { PRIMITIVES } from '../data/primitives';
import { REDUCTIONS, findReductionPath } from '../data/reductions';
import { toHex32, hashStr } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

export default function ReducePrimitive({ foundation, direction }) {
  const [sourcePrim, setSourcePrim] = useState('PRF');
  const [targetPrim, setTargetPrim] = useState('MAC');
  const [queryInput, setQueryInput] = useState('Hello World');

  const reductionPath = useMemo(
    () => findReductionPath(sourcePrim, targetPrim, REDUCTIONS),
    [sourcePrim, targetPrim]
  );

  const terminalLines = useMemo(() => {
    const lines = [];
    lines.push(`# ═══════════════════════════════════════`);
    lines.push(`# Reduction: ${sourcePrim} → ${targetPrim}`);
    lines.push(`# Direction: ${direction}`);
    lines.push(`# Foundation: ${foundation}`);
    lines.push(`# ═══════════════════════════════════════`);
    lines.push(``);

    if (reductionPath && reductionPath.length > 0) {
      reductionPath.forEach((edge, i) => {
        lines.push(`→ Step ${i + 1}: ${edge.theorem}`);
        lines.push(`  ${edge.description}`);
        const inputHex = toHex32(hashStr(queryInput + edge.from + i));
        const outputHex = toHex32(hashStr(queryInput + edge.to + i));
        lines.push(`  Input:  0x${inputHex}`);
        lines.push(`  Output: 0x${outputHex}`);
        lines.push(`✓ Security: ${edge.security}`);
        lines.push(``);
      });
      lines.push(`⚡ Reduction complete: ${sourcePrim} → ${targetPrim}`);
      lines.push(`✓ Total steps: ${reductionPath.length}`);
    } else if (sourcePrim === targetPrim) {
      lines.push(`⚡ Identity reduction: ${sourcePrim} = ${targetPrim}`);
      lines.push(`✓ No reduction needed`);
    } else {
      lines.push(`✗ No direct reduction path found: ${sourcePrim} → ${targetPrim}`);
      lines.push(`# Try a different source/target combination`);
    }
    return lines;
  }, [sourcePrim, targetPrim, queryInput, foundation, direction, reductionPath]);

  // Build graph node positions for visualization
  const graphNodes = useMemo(() => {
    const nodes = PRIMITIVES.map((p, i) => {
      const angle = (i / PRIMITIVES.length) * Math.PI * 2 - Math.PI / 2;
      const rx = 130, ry = 100;
      return { ...p, x: 170 + rx * Math.cos(angle), y: 120 + ry * Math.sin(angle) };
    });
    return nodes;
  }, []);

  const pathNodeIds = useMemo(() => {
    if (!reductionPath) return new Set();
    const ids = new Set([sourcePrim]);
    reductionPath.forEach(e => { ids.add(e.from); ids.add(e.to); });
    return ids;
  }, [reductionPath, sourcePrim]);

  return (
    <motion.div
      className="glass"
      style={{ padding: 24, borderRadius: 16, height: '100%' }}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#a855f7', boxShadow: '0 0 10px #a855f7' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Reduce Primitive</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Visualize Primitive A → Primitive B reductions
      </p>

      <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4 }}>SOURCE</label>
          <select className="select-neon" value={sourcePrim} onChange={e => setSourcePrim(e.target.value)}>
            {PRIMITIVES.map(p => <option key={p.id} value={p.id}>{p.abbr}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }}>
          <motion.span animate={{ x: [0, 6, 0] }} transition={{ duration: 1.5, repeat: Infinity }} style={{ color: '#00d4ff', fontSize: '1.2rem' }}>→</motion.span>
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4 }}>TARGET</label>
          <select className="select-neon" value={targetPrim} onChange={e => setTargetPrim(e.target.value)}>
            {PRIMITIVES.map(p => <option key={p.id} value={p.id}>{p.abbr}</option>)}
          </select>
        </div>
      </div>

      <input
        className="input-neon"
        placeholder="Enter query/message..."
        value={queryInput}
        onChange={e => setQueryInput(e.target.value)}
        style={{ marginBottom: 16 }}
      />

      {/* Mini reduction graph */}
      <div style={{
        background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 8,
        marginBottom: 16, border: '1px solid rgba(0,212,255,0.08)',
      }}>
        <svg width="340" height="240" viewBox="0 0 340 240" style={{ width: '100%', height: 'auto' }}>
          {/* Draw edges */}
          {REDUCTIONS.map((r, i) => {
            const from = graphNodes.find(n => n.id === r.from);
            const to = graphNodes.find(n => n.id === r.to);
            if (!from || !to) return null;
            const isOnPath = reductionPath?.some(e => e.from === r.from && e.to === r.to);
            return (
              <motion.line
                key={i}
                x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                stroke={isOnPath ? '#00d4ff' : 'rgba(255,255,255,0.08)'}
                strokeWidth={isOnPath ? 2 : 1}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1, opacity: isOnPath ? [0.5, 1, 0.5] : 0.3 }}
                transition={isOnPath ? { opacity: { duration: 2, repeat: Infinity } } : { duration: 0.5 }}
              />
            );
          })}
          {/* Draw nodes */}
          {graphNodes.map(n => {
            const isOnPath = pathNodeIds.has(n.id);
            const isSource = n.id === sourcePrim;
            const isTarget = n.id === targetPrim;
            return (
              <g key={n.id}>
                <motion.circle
                  cx={n.x} cy={n.y} r={isOnPath ? 20 : 16}
                  fill={isOnPath ? 'rgba(0,212,255,0.15)' : 'rgba(255,255,255,0.04)'}
                  stroke={isSource ? '#06ffd0' : isTarget ? '#ff2d95' : isOnPath ? '#00d4ff' : 'rgba(255,255,255,0.1)'}
                  strokeWidth={isOnPath ? 2 : 1}
                  animate={isOnPath ? { scale: [1, 1.1, 1], opacity: [0.8, 1, 0.8] } : {}}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <text
                  x={n.x} y={n.y + 1}
                  textAnchor="middle" dominantBaseline="middle"
                  fill={isOnPath ? '#f0f4ff' : '#5a6480'}
                  fontSize="8" fontFamily="var(--font-mono)" fontWeight={isOnPath ? 700 : 400}
                >
                  {n.abbr}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Reduction path summary */}
      {reductionPath && reductionPath.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
          <span style={{ fontSize: '0.7rem', color: '#5a6480', fontFamily: 'var(--font-mono)' }}>PATH:</span>
          {reductionPath.map((e, i) => (
            <React.Fragment key={i}>
              {i === 0 && (
                <span style={{ fontSize: '0.72rem', color: '#06ffd0', fontFamily: 'var(--font-mono)', background: 'rgba(6,255,208,0.1)', padding: '2px 6px', borderRadius: 4 }}>
                  {e.from}
                </span>
              )}
              <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }} style={{ color: '#00d4ff' }}>→</motion.span>
              <span style={{ fontSize: '0.72rem', color: i === reductionPath.length - 1 ? '#ff2d95' : '#00d4ff', fontFamily: 'var(--font-mono)', background: i === reductionPath.length - 1 ? 'rgba(255,45,149,0.1)' : 'rgba(0,212,255,0.1)', padding: '2px 6px', borderRadius: 4 }}>
                {e.to}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      <TerminalOutput lines={terminalLines} title={`reduce_${sourcePrim}_to_${targetPrim}.js`} />
    </motion.div>
  );
}
