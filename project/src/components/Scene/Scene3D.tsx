import React from 'react';
import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { Neuron } from './Neuron';
import { Synapses } from './Synapses';
import { Backdrop } from './Backdrop';
import { CameraRig } from './CameraRig';
import { Agents } from './Agents';
import { network, RENDER_DPR } from './networkLayout';
import { projects, matchesSearch } from '../../data/projects';
import { useAppStore } from '../../store/useAppStore';

interface Scene3DProps {
  onLoaded?: () => void;
}

// Bloom costs a full-screen pass or two; keep it to larger screens
const BLOOM = window.matchMedia('(min-width: 768px)').matches;
// How long to keep drawing after something changes while motion is paused, so eased values settle
const SETTLE_MS = 1500;

// While motion is paused the canvas renders on demand. Any change in app state (hover, selection,
// search) or a view reset keeps frames coming briefly so lerped highlights and the camera settle.
function DemandRenderer() {
  const invalidate = useThree((s) => s.invalidate);
  const until = useRef(0);

  useEffect(() => {
    const wake = () => {
      until.current = performance.now() + SETTLE_MS;
      invalidate();
    };
    wake();
    const unsubscribe = useAppStore.subscribe(wake);
    document.addEventListener('reset-view', wake);
    return () => {
      unsubscribe();
      document.removeEventListener('reset-view', wake);
    };
  }, [invalidate]);

  useFrame(() => {
    if (performance.now() < until.current) invalidate();
  });
  return null;
}

function SceneContent() {
  const searchTerm = useAppStore((state) => state.searchTerm);
  const searching = searchTerm.length > 1;
  const motionPaused = useAppStore((s) => s.motionPaused);

  return (
    <>
      {motionPaused && <DemandRenderer />}
      <CameraRig />
      <Backdrop />
      <Synapses />
      <Agents />

      {projects.filter((p) => network.nodes.has(p.id)).map((project) => (
        <Neuron
          key={project.id}
          project={project}
          searching={searching}
          matched={searching && matchesSearch(project, searchTerm)}
        />
      ))}

      {BLOOM && (
        // The composer antialiases its own target; 4x MSAA is plenty and half the cost of the default 8x
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.45} luminanceSmoothing={0.3} />
        </EffectComposer>
      )}
    </>
  );
}

// Fine film grain to keep the dark gradients from banding. Drawn once into a small tile with
// normal alpha blending: no per-frame SVG filter or blend-mode compositing under the WebGL canvas.
let grainUrl: string | null = null;
function grainTile() {
  if (grainUrl) return grainUrl;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return (grainUrl = '');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * 255;
  }
  ctx.putImageData(img, 0, 0);
  return (grainUrl = `url(${canvas.toDataURL('image/png')})`);
}

export function Scene3D({ onLoaded }: Scene3DProps) {
  const down = useRef({ x: 0, y: 0 });
  const motionPaused = useAppStore((s) => s.motionPaused);

  useEffect(() => {
    if (onLoaded) {
      // Simulate loading delay or call after assets are loaded
      const timeout = setTimeout(() => {
        onLoaded();
      }, 500); // Adjust delay as needed or remove if not needed
      return () => clearTimeout(timeout);
    }
  }, [onLoaded]);

  return (
    <div className="absolute inset-0 bg-[#040507]">
      {/* Static layers behind the canvas: vignette, a dot grid that fades toward the edges, fine grain */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,#0f141b_0%,#080a0e_55%,#030405_100%)]" />
      <div
        className="absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black_20%,transparent_85%)]"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1.2px) 0 0 / 28px 28px' }}
      />
      <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: grainTile() }} />
      <Canvas
        dpr={RENDER_DPR}
        // Always animating while motion plays; once paused, frames are drawn only when something changes
        frameloop={motionPaused ? 'demand' : 'always'}
        // With bloom on, the composer does the antialiasing, so the default framebuffer doesn't need MSAA
        gl={{ antialias: !BLOOM, powerPreference: 'high-performance' }}
        camera={{
          position: [-8, 9, 62],
          fov: 55,
          near: 0.1,
          far: 1000,
        }}
        onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
        // Clicking empty space closes the detail panel; finishing a drag does not
        onPointerMissed={(e) => {
          if (Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) < 5) {
            useAppStore.getState().setSelectedProject(null);
          }
        }}
      >
        <Suspense fallback={null}>
          <SceneContent />
        </Suspense>
      </Canvas>
    </div>
  );
}
