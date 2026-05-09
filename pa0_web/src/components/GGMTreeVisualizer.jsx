import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { mockGGMTree, toHex32, hashStr } from '../services/cryptoEngine';
import TerminalOutput from './TerminalOutput';

function TreeNode({ node, x, y, isActive, isLeaf, delay }) {
  const r = isLeaf ? 22 : 18;
  return (
    <motion.g
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.4, type: 'spring', stiffness: 200 }}
    >
      {/* Glow ring for active nodes */}
      {isActive && (
        <motion.circle
          cx={x} cy={y} r={r + 8}
          fill="none"
          stroke="#00d4ff"
          strokeWidth={1.5}
          opacity={0.3}
          animate={{ r: [r + 6, r + 14, r + 6], opacity: [0.15, 0.4, 0.15] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}
      <motion.circle
        cx={x} cy={y} r={r}
        fill={isActive ? 'rgba(0,212,255,0.18)' : 'rgba(255,255,255,0.03)'}
        stroke={isActive ? '#00d4ff' : 'rgba(255,255,255,0.1)'}
        strokeWidth={isActive ? 2 : 1}
        animate={isActive ? { scale: [1, 1.08, 1] } : {}}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <text
        x={x} y={y - 4}
        textAnchor="middle"
        fill={isActive ? '#f0f4ff' : '#5a6480'}
        fontSize="7"
        fontFamily="var(--font-mono)"
        fontWeight={isActive ? 700 : 400}
      >
        {node.label}
      </text>
      <text
        x={x} y={y + 7}
        textAnchor="middle"
        fill={isActive ? '#06ffd0' : '#3a4460'}
        fontSize="5.5"
        fontFamily="var(--font-mono)"
      >
        {node.seed?.slice(0, 8) || ''}
      </text>
    </motion.g>
  );
}

function TreeEdge({ x1, y1, x2, y2, isActive, delay }) {
  return (
    <motion.line
      x1={x1} y1={y1} x2={x2} y2={y2}
      stroke={isActive ? '#00d4ff' : 'rgba(255,255,255,0.06)'}
      strokeWidth={isActive ? 2 : 1}
      strokeDasharray={isActive ? '0' : '4 4'}
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{
        pathLength: 1,
        opacity: isActive ? [0.5, 1, 0.5] : 0.3,
      }}
      transition={{
        pathLength: { delay, duration: 0.5 },
        opacity: isActive ? { duration: 2, repeat: Infinity } : { duration: 0.3 },
      }}
    />
  );
}

export default function GGMTreeVisualizer({ seedHex }) {
  const [inputBits, setInputBits] = useState('0110');
  const seed = seedHex || 'deadbeef';

  const { path, output } = useMemo(() => mockGGMTree(seed, inputBits), [seed, inputBits]);

  // Build a full binary tree layout
  const depth = inputBits.length;
  const svgWidth = 700;
  const svgHeight = Math.max(280, (depth + 1) * 70 + 40);
  const levelHeight = svgHeight / (depth + 1.5);

  // Generate all tree nodes at each level
  const treeData = useMemo(() => {
    const nodes = [];
    const edges = [];

    for (let level = 0; level <= depth; level++) {
      const count = Math.pow(2, level);
      const gap = svgWidth / (count + 1);
      for (let idx = 0; idx < count; idx++) {
        const x = gap * (idx + 1);
        const y = 30 + level * levelHeight;
        const nodeId = `${level}-${idx}`;

        // Determine if this node is on the active path
        let isOnPath = false;
        if (level === 0) {
          isOnPath = true;
        } else {
          let pathIdx = 0;
          for (let l = 0; l < level; l++) {
            pathIdx = pathIdx * 2 + (inputBits[l] === '1' ? 1 : 0);
          }
          isOnPath = pathIdx === idx;
        }

        nodes.push({
          id: nodeId, x, y, level, idx, isOnPath,
          isLeaf: level === depth,
          data: isOnPath && path[level] ? path[level] : {
            label: `L${level}:${idx}`,
            seed: toHex32(hashStr(`ghost_${level}_${idx}_${seed}`)),
          },
        });

        // Add edge to parent
        if (level > 0) {
          const parentIdx = Math.floor(idx / 2);
          const parentCount = Math.pow(2, level - 1);
          const parentGap = svgWidth / (parentCount + 1);
          const parentX = parentGap * (parentIdx + 1);
          const parentY = 30 + (level - 1) * levelHeight;
          const edgeOnPath = nodes.find(n => n.id === `${level}-${idx}`)?.isOnPath &&
            nodes.some(n => n.id === `${level - 1}-${parentIdx}` && n.isOnPath);
          edges.push({ x1: parentX, y1: parentY + 18, x2: x, y2: y - 18, isOnPath: edgeOnPath });
        }
      }
    }
    return { nodes, edges };
  }, [depth, inputBits, path, seed, svgWidth, levelHeight]);

  const terminalLines = useMemo(() => {
    const lines = [];
    lines.push('# ═══════════════════════════════════════');
    lines.push('# GGM Tree PRF Evaluation');
    lines.push(`# Seed: ${seed}`);
    lines.push(`# Input: ${inputBits} (${inputBits.length} bits)`);
    lines.push('# ═══════════════════════════════════════');
    lines.push('');
    path.forEach((node, i) => {
      if (i === 0) {
        lines.push(`→ Root seed: 0x${node.seed}`);
      } else {
        lines.push(`→ Level ${i}: bit=${inputBits[i - 1]} → go ${node.direction}`);
        lines.push(`  G(${path[i - 1].seed.slice(0, 8)}) = L:${node.expanded.left.slice(0, 8)} | R:${node.expanded.right.slice(0, 8)}`);
        lines.push(`  Selected: 0x${node.seed}`);
      }
    });
    lines.push('');
    lines.push(`⚡ PRF Output: F(k, ${inputBits}) = 0x${output}`);
    lines.push(`✓ GGM tree depth: ${depth} levels`);
    lines.push(`✓ Security: Adv_PRF ≤ ${depth} · Adv_PRG`);
    return lines;
  }, [path, output, inputBits, seed, depth]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#06ffd0', boxShadow: '0 0 10px #06ffd0' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>GGM Tree Visualizer</h2>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#8892b0', marginBottom: 16 }}>
        Binary tree PRF construction — walk the tree using input bits to produce pseudorandom output.
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>INPUT BITS</label>
          <input
            className="input-neon"
            value={inputBits}
            onChange={e => setInputBits(e.target.value.replace(/[^01]/g, '').slice(0, 8))}
            placeholder="e.g. 0110"
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '0.7rem', color: '#5a6480', display: 'block', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>OUTPUT</label>
          <div style={{
            padding: '10px 16px', background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(6,255,208,0.3)',
            borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#06ffd0',
            wordBreak: 'break-all',
          }}>
            0x{output}
          </div>
        </div>
      </div>

      {/* Bit buttons */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {[...'01010110'].map((b, i) => (
          <motion.button
            key={i}
            className="btn-neon"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setInputBits(prev => (prev + b).slice(0, 8))}
            style={{ padding: '6px 14px', fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}
          >
            {b}
          </motion.button>
        ))}
        <motion.button
          className="btn-neon-pink"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setInputBits('')}
          style={{ padding: '6px 14px', fontSize: '0.8rem' }}
        >
          Clear
        </motion.button>
      </div>

      {/* SVG Tree */}
      <div className="glass" style={{
        padding: 16, borderRadius: 12, marginBottom: 16,
        background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(0,212,255,0.1)',
        overflow: 'auto',
      }}>
        <svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: '100%', height: 'auto' }}>
          {/* Edges */}
          {treeData.edges.map((e, i) => (
            <TreeEdge key={i} {...e} delay={i * 0.05} />
          ))}
          {/* Nodes */}
          {treeData.nodes.map(n => (
            <TreeNode
              key={n.id}
              node={n.data}
              x={n.x}
              y={n.y}
              isActive={n.isOnPath}
              isLeaf={n.isLeaf}
              delay={n.level * 0.1}
            />
          ))}
          {/* Path direction labels */}
          {inputBits.split('').map((bit, i) => {
            const activeNode = treeData.nodes.find(n => n.level === i + 1 && n.isOnPath);
            if (!activeNode) return null;
            return (
              <motion.text
                key={`dir-${i}`}
                x={activeNode.x + (bit === '0' ? -28 : 28)}
                y={activeNode.y - 24}
                fill={bit === '0' ? '#00d4ff' : '#a855f7'}
                fontSize="8"
                fontFamily="var(--font-mono)"
                fontWeight="700"
                textAnchor="middle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.15 }}
              >
                {bit === '0' ? 'L' : 'R'}
              </motion.text>
            );
          })}
        </svg>
      </div>

      <TerminalOutput lines={terminalLines} title="ggm_tree_prf.js" />
    </motion.div>
  );
}
