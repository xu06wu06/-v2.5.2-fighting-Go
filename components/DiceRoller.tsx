import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Icosahedron, Float, Stars, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface DiceRollerProps {
  reason?: string;
  onComplete: (result: number) => void;
}

const D20: React.FC<{ rolling: boolean; charge: number }> = ({ rolling, charge }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null);

  useFrame((state, delta) => {
    if (meshRef.current) {
      if (rolling) {
        // Fast chaotic spin
        meshRef.current.rotation.x += delta * 15;
        meshRef.current.rotation.y += delta * 20;
        meshRef.current.rotation.z += delta * 10;
      } else {
        // Slow float rotation
        meshRef.current.rotation.x += delta * 0.2;
        meshRef.current.rotation.y += delta * 0.3;
      }
    }
    
    // Pulse effect based on charge
    if (materialRef.current && !rolling) {
      const pulse = 1 + (charge / 100) * 0.5;
      materialRef.current.emissiveIntensity = 0.5 + (charge / 100) * 2;
    }
  });

  return (
    <Float speed={rolling ? 0 : 2} rotationIntensity={rolling ? 0 : 1} floatIntensity={rolling ? 0 : 1}>
      <Icosahedron args={[1.5, 0]} ref={meshRef}>
        <meshPhysicalMaterial
          ref={materialRef}
          color="#06b6d4" // Cyan-500
          emissive="#083344"
          roughness={0.2}
          metalness={0.8}
          clearcoat={1}
          clearcoatRoughness={0.1}
          flatShading={true}
        />
        {/* Wireframe overlay for tech look */}
        <lineSegments>
          <edgesGeometry args={[new THREE.IcosahedronGeometry(1.5, 0)]} />
          <lineBasicMaterial color="#22d3ee" transparent opacity={0.5} />
        </lineSegments>
      </Icosahedron>
    </Float>
  );
};

const Scene: React.FC<{ rolling: boolean; charge: number }> = ({ rolling, charge }) => {
  return (
    <>
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1.5} color="#22d3ee" />
      <pointLight position={[-10, -10, -10]} intensity={0.5} color="#a855f7" />
      
      <D20 rolling={rolling} charge={charge} />
      
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      <Sparkles count={50} scale={5} size={2} speed={0.4} opacity={0.5} color="#22d3ee" />
    </>
  );
};

export const DiceRoller: React.FC<DiceRollerProps> = ({ reason, onComplete }) => {
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [charge, setCharge] = useState(0);
  const requestRef = useRef<number>(0);

  // Charge up effect
  const startCharge = () => {
    if (rolling || result) return;
    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      setCharge(Math.min(100, (elapsed / 1000) * 100)); // Charge to 100% in 1s
      requestRef.current = requestAnimationFrame(animate);
    };
    requestRef.current = requestAnimationFrame(animate);
  };

  const stopCharge = () => {
    cancelAnimationFrame(requestRef.current);
    if (rolling || result) return;
    handleRoll();
  };

  const handleRoll = () => {
    setRolling(true);
    const rollResult = Math.floor(Math.random() * 20) + 1;
    
    // Spin duration
    setTimeout(() => {
      setResult(rollResult);
      setRolling(false);
      setShowResult(true);
      
      // Auto close after showing result
      setTimeout(() => {
        onComplete(rollResult);
      }, 2500);
    }, 1500); 
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-md"
    >
      <div className="absolute inset-0">
        <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
          <Scene rolling={rolling} charge={charge} />
        </Canvas>
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center gap-12 pointer-events-none">
        
        {/* Header / Reason */}
        <motion.div 
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-center space-y-2"
        >
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-purple-300 tracking-widest uppercase font-serif drop-shadow-lg">
            {reason || "命運判定"}
          </h2>
          <p className="text-cyan-500/80 text-sm font-mono tracking-[0.2em]">FATE CHECK</p>
        </motion.div>

        {/* Interaction Area (Invisible but clickable) */}
        <div 
          className="w-64 h-64 rounded-full cursor-pointer pointer-events-auto flex items-center justify-center"
          onMouseDown={startCharge}
          onMouseUp={stopCharge}
          onTouchStart={startCharge}
          onTouchEnd={stopCharge}
        >
             <AnimatePresence mode="wait">
            {!showResult && !rolling && (
               <motion.div
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="absolute top-[60%] mt-8 text-center whitespace-nowrap"
             >
               <span className="text-cyan-400 text-xs font-bold tracking-widest uppercase animate-pulse bg-black/50 px-3 py-1 rounded-full border border-cyan-500/30">
                 {charge > 0 ? "釋放以擲骰" : "按住以充能"}
               </span>
             </motion.div>
            )}
            </AnimatePresence>
        </div>

        {/* Result Display */}
        <AnimatePresence>
          {showResult && (
            <motion.div
              key="result"
              initial={{ scale: 0, rotate: 180 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", damping: 12, stiffness: 200 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              {/* Impact Shockwave */}
              <motion.div 
                initial={{ scale: 0.5, opacity: 1 }}
                animate={{ scale: 2, opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute w-64 h-64 bg-cyan-400/30 rounded-full blur-xl"
              />
              
              {/* Result Number Container */}
              <div className={`
                w-40 h-40 flex items-center justify-center 
                bg-gradient-to-br from-slate-900/90 to-slate-950/90 backdrop-blur-xl
                border-4 ${result === 20 ? 'border-yellow-400 shadow-[0_0_50px_rgba(250,204,21,0.5)]' : result === 1 ? 'border-red-500 shadow-[0_0_50px_rgba(239,68,68,0.5)]' : 'border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.5)]'}
                rounded-3xl transform rotate-3
              `}>
                <span className={`
                  text-7xl font-black font-mono
                  ${result === 20 ? 'text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]' : result === 1 ? 'text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]' : 'text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]'}
                `}>
                  {result}
                </span>
                
                {/* Critical Text */}
                {result === 20 && (
                  <motion.div 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 50, opacity: 1 }}
                    className="absolute text-yellow-400 font-bold text-xl tracking-[0.5em] uppercase w-full text-center bottom-[-40px]"
                  >
                    Critical!
                  </motion.div>
                )}
                {result === 1 && (
                  <motion.div 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 50, opacity: 1 }}
                    className="absolute text-red-500 font-bold text-xl tracking-[0.5em] uppercase w-full text-center bottom-[-40px]"
                  >
                    Fumble!
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </motion.div>
  );
};

