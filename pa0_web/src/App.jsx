import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import './index.css';
import AnimatedBackground from './components/AnimatedBackground';
import Navbar from './components/Navbar';
import BuildPrimitive from './components/BuildPrimitive';
import ReducePrimitive from './components/ReducePrimitive';
import GGMTreeVisualizer from './components/GGMTreeVisualizer';
import CipherModesAnimator from './components/CipherModesAnimator';
import INDCPAGame from './components/INDCPAGame';
import MACForgeGame from './components/MACForgeGame';
import MalleabilityAttack from './components/MalleabilityAttack';
import INDCCA2Game from './components/INDCCA2Game';
import MerkleDamgardViewer from './components/MerkleDamgardViewer';
import DLPHashLive from './components/DLPHashLive';
import BirthdayAttackSimulator from './components/BirthdayAttackSimulator';
import HMACVisualizer from './components/HMACVisualizer';
import DHExchangeDemo from './components/DHExchangeDemo';
import RSADeterminismDemo from './components/RSADeterminismDemo';
import MillerRabinDemo from './components/MillerRabinDemo';
import HastadAttackDemo from './components/HastadAttackDemo';
import DigitalSignatureDemo from './components/DigitalSignatureDemo';
import ElGamalDemo from './components/ElGamalDemo';
import ReductionProofSummary from './components/ReductionProofSummary';
import ModuleRunner from './components/ModuleRunner';
import OTReceiverGame from './components/OTReceiverGame';
import SecureAndGame from './components/SecureAndGame';
import MPCGame from './components/MPCGame';
import EUFCMAGame from './components/EUFCMAGame';

const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

function App() {
  const [foundation, setFoundation] = useState('AES');
  const [direction, setDirection] = useState('forward');
  const [activeTab, setActiveTab] = useState('reductions');
  const [seedHex, setSeedHex] = useState('deadbeef');

  return (
    <div style={{ position: 'relative', minHeight: '100vh' }}>
      <AnimatedBackground />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <Navbar
          foundation={foundation}
          setFoundation={setFoundation}
          direction={direction}
          setDirection={setDirection}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        <main style={{ maxWidth: 1400, margin: '0 auto', padding: '24px 20px 60px' }}>
          <AnimatePresence mode="wait">
            {activeTab === 'reductions' && (
              <motion.div key="reductions" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <div className="two-col-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
                  <BuildPrimitive foundation={foundation} seedHex={seedHex} setSeedHex={setSeedHex} />
                  <ReducePrimitive foundation={foundation} direction={direction} />
                </div>
                <ReductionProofSummary />
              </motion.div>
            )}

            {activeTab === 'ggm' && (
              <motion.div key="ggm" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <GGMTreeVisualizer seedHex={seedHex} />
              </motion.div>
            )}

            {activeTab === 'modes' && (
              <motion.div key="modes" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <CipherModesAnimator seedHex={seedHex} />
              </motion.div>
            )}

            {activeTab === 'indcpa' && (
              <motion.div key="indcpa" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <INDCPAGame seedHex={seedHex} />
              </motion.div>
            )}

            {activeTab === 'macforge' && (
              <motion.div key="macforge" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <MACForgeGame />
              </motion.div>
            )}

            {activeTab === 'malleability' && (
              <motion.div key="malleability" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <MalleabilityAttack />
              </motion.div>
            )}

            {activeTab === 'indcca2' && (
              <motion.div key="indcca2" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <INDCCA2Game />
              </motion.div>
            )}

            {activeTab === 'merkle' && (
              <motion.div key="merkle" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <MerkleDamgardViewer seedHex={seedHex} />
              </motion.div>
            )}

            {activeTab === 'dlphash' && (
              <motion.div key="dlphash" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <DLPHashLive />
              </motion.div>
            )}

            {activeTab === 'birthday' && (
              <motion.div key="birthday" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <BirthdayAttackSimulator />
              </motion.div>
            )}

            {activeTab === 'hmac' && (
              <motion.div key="hmac" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <HMACVisualizer seedHex={seedHex} />
              </motion.div>
            )}

            {activeTab === 'dhexchange' && (
              <motion.div key="dhexchange" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <DHExchangeDemo />
              </motion.div>
            )}

            {activeTab === 'rsadeterminism' && (
              <motion.div key="rsadeterminism" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <RSADeterminismDemo />
              </motion.div>
            )}

            {activeTab === 'millerrabin' && (
              <motion.div key="millerrabin" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <MillerRabinDemo />
              </motion.div>
            )}

            {activeTab === 'hastad' && (
              <motion.div key="hastad" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <HastadAttackDemo />
              </motion.div>
            )}

            {activeTab === 'signatures' && (
              <motion.div key="signatures" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <DigitalSignatureDemo />
              </motion.div>
            )}

            {activeTab === 'eufcma' && (
              <motion.div key="eufcma" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <EUFCMAGame />
              </motion.div>
            )}

            {activeTab === 'elgamal' && (
              <motion.div key="elgamal" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <ElGamalDemo />
              </motion.div>
            )}

            {activeTab === 'oblivious' && (
              <motion.div key="oblivious" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <OTReceiverGame />
              </motion.div>
            )}

            {activeTab === 'secureand' && (
              <motion.div key="secureand" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <SecureAndGame />
              </motion.div>
            )}

            {activeTab === 'mpc' && (
              <motion.div key="mpc" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <MPCGame />
              </motion.div>
            )}

            {activeTab === 'runner' && (
              <motion.div key="runner" variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.4 }}>
                <ModuleRunner />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer style={{ textAlign: 'center', padding: '20px 0 40px', color: '#5a6480', fontSize: '0.75rem' }}>
          <p>Minicrypt Clique Explorer — Built for CS8.401 Principles of Information Security</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
