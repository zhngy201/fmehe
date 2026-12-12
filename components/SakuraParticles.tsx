'use client';
import { useEffect, useState } from 'react';
import Particles, { initParticlesEngine } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
export default function SakuraParticles() {
  const [ready, setReady] = useState(false);
  useEffect(() => { initParticlesEngine(async (engine) => { await loadSlim(engine); }).then(() => setReady(true)); }, []);
  if (!ready) return null;
  return (
    <Particles id="sakura" options={{ fullScreen: { enable: true, zIndex: 0 }, fpsLimit: 60, particles: { number: { value: 40, density: { enable: true } }, color: { value: ['#ffb7c5', '#ffd4dd', '#b8a9ff'] }, shape: { type: 'circle' }, opacity: { value: { min: 0.2, max: 0.6 } }, size: { value: { min: 2, max: 5 } }, move: { enable: true, speed: 1.2, direction: 'bottom-right', random: true, straight: false, outModes: { default: 'out' } } }, interactivity: { events: { onHover: { enable: true, mode: 'repulse' } }, modes: { repulse: { distance: 100, duration: 0.4 } } }, detectRetina: true }} />
  );
}