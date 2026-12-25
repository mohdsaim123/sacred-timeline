import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ThreePresetId } from '../core/types';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function buildPresetGroup(preset: ThreePresetId, accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const accent = new THREE.Color(accentHex || '#e5a93c');

  const brassMat = new THREE.MeshStandardMaterial({
    color: accent,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x222026,
    metalness: 0.72,
    roughness: 0.36,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xded9cf,
    metalness: 0.08,
    roughness: 0.76,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: accent,
    emissiveIntensity: 0.85,
    metalness: 0.1,
    roughness: 0.2,
  });

  if (preset === 'brass-compass') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.1, 14, 32), brassMat);
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.16, 28), darkMetalMat);
    group.add(dial);

    const needleGeo = new THREE.ConeGeometry(0.16, 0.72, 4);
    const north = new THREE.Mesh(needleGeo, brassMat);
    north.rotation.x = -Math.PI / 2;
    north.position.set(0, 0.14, -0.32);
    group.add(north);

    const south = new THREE.Mesh(needleGeo, stoneMat);
    south.rotation.x = Math.PI / 2;
    south.position.set(0, 0.14, 0.32);
    group.add(south);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16), glowMat);
    cap.position.y = 0.14;
    group.add(cap);
    group.rotation.x = 0.72;
  } else if (preset === 'vintage-camera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 0.62), darkMetalMat);
    group.add(body);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 0.63), brassMat);
    topPlate.position.y = 0.54;
    group.add(topPlate);

    const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.52, 24), darkMetalMat);
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.set(-0.08, -0.02, 0.46);
    group.add(lensBarrel);

    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 10, 24), brassMat);
    lensRing.position.set(-0.08, -0.02, 0.7);
    group.add(lensRing);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.29, 20), glowMat);
    glass.position.set(-0.08, -0.02, 0.71);
    group.add(glass);

    const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 16), stoneMat);
    shutter.position.set(0.46, 0.7, 0.05);
    group.add(shutter);

    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16), brassMat);
    dial.position.set(-0.46, 0.68, 0);
    group.add(dial);
  } else if (preset === 'monolith-prism') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.18, 6), darkMetalMat);
    base.position.y = -0.78;
    group.add(base);

    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 0), brassMat);
    prism.scale.set(0.72, 1.38, 0.72);
    prism.position.y = 0.06;
    group.add(prism);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat);
    core.position.y = 0.06;
    group.add(core);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.045, 10, 32), stoneMat);
    halo.rotation.set(Math.PI / 2.3, 0.28, 0);
    group.add(halo);
  } else if (preset === 'traveler-totem') {
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.15, 20), darkMetalMat);
    cloak.position.y = -0.35;
    group.add(cloak);

    const mantle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 20), brassMat);
    mantle.rotation.x = Math.PI / 2;
    mantle.position.y = 0.16;
    group.add(mantle);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), stoneMat);
    head.position.y = 0.56;
    group.add(head);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 24), glowMat);
    crown.rotation.x = Math.PI / 2.4;
    crown.position.y = 0.72;
    group.add(crown);
  } else {
    // orbital-core
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), glowMat);
    group.add(core);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.055, 10, 32), brassMat);
    ring1.rotation.set(0.5, 0.2, 0);
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 10, 32), stoneMat);
    ring2.rotation.set(-0.65, 0.55, 0.4);
    group.add(ring2);

    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), brassMat);
    sat.position.set(0.78, 0.36, 0.1);
    group.add(sat);
  }

  return group;
}

interface ThreeModelBadgeProps {
  presetId?: ThreePresetId;
  glbUrl?: string | null;
  accentColor?: string;
  size: number;
  className?: string;
  animate?: boolean;
}

export const ThreeModelBadge: React.FC<ThreeModelBadgeProps> = ({
  presetId = 'orbital-core',
  glbUrl,
  accentColor = '#e5a93c',
  size,
  className = '',
  animate = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    setFallback(false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 0.35, 3.3);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdce4f5, 0x2a241e, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffebd0, 2.2);
    keyLight.position.set(3, 4, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe5a93c, 1.4);
    rimLight.position.set(-3, 2, -2);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);

    let activeModel = buildPresetGroup(presetId, accentColor);
    root.add(activeModel);

    let cancelled = false;
    if (glbUrl) {
      const loader = new GLTFLoader();
      loader.load(
        glbUrl,
        (gltf) => {
          if (cancelled) return;
          root.remove(activeModel);
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          const boxSize = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z) || 1;
          model.position.sub(center);
          model.scale.setScalar(1.65 / maxDim);
          activeModel = model;
          root.add(activeModel);
          renderer.render(scene, camera);
        },
        undefined,
        () => {
          // Keep stylized preset if custom GLB fails to decode
        }
      );
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Draw initial crisp frame immediately
    root.rotation.y = 0.45;
    renderer.render(scene, camera);

    let frameId = 0;
    let lastTime = performance.now();

    // Only continuously rotate on real hardware GPU to keep software WebGL fast & responsive
    if (animate && !isSoftwareGl) {
      const tick = (now: number) => {
        if (cancelled) return;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        root.rotation.y += dt * 0.55;
        root.position.y = Math.sin(now * 0.0018) * 0.06;
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      if (frameId) cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      envTex.dispose();
      renderer.dispose();
    };
  }, [presetId, glbUrl, accentColor, size, animate]);

  if (fallback) {
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-[#1a181d] text-[#e5a93c] ${className}`}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 24 24" className="w-1/2 h-1/2" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="7" />
          <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-24 12 12)" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`overflow-hidden rounded-full pointer-events-none select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
};
