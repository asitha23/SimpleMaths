import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { MathQuestion, VISUAL_THEMES, VisualThemeId } from '../types/math';
import { buildVisualPlan, updateSpriteLabel } from './visualBuilder';

interface CrystalSceneProps {
  question: MathQuestion;
  themeId: VisualThemeId;
  replayKey: number;
  onStepCount?: (step: number, total: number) => void;
  onAnimationComplete?: () => void;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface SlateTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

// Cache the procedural slate offscreen canvases once per session so Replay &
// Switch Style never re-rasterize hundreds of strata curves on the main thread
let cachedSlateCanvases: {
  color: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  rough: HTMLCanvasElement;
} | null = null;

function getOrCreateSlateCanvases() {
  if (cachedSlateCanvases) return cachedSlateCanvases;
  const size = 384;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base dark obsidian-slate tones
  cCtx.fillStyle = '#0d1015';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const drawStrata = (
    ctx: CanvasRenderingContext2D,
    count: number,
    styleFn: (v: number) => string,
    minWidth: number,
    maxWidth: number
  ) => {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const yStart = rand() * size;
      const slope = 32 + rand() * 44;
      const h = minWidth + rand() * (maxWidth - minWidth);
      const v = rand();

      ctx.strokeStyle = styleFn(v);
      ctx.lineWidth = h;
      ctx.beginPath();
      ctx.moveTo(-30, yStart);
      const midX = size * (0.3 + rand() * 0.4);
      const midY = yStart + slope * 0.5 + (rand() - 0.5) * 20;
      ctx.quadraticCurveTo(midX, midY, size + 30, yStart + slope);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawStrata(
    cCtx,
    52,
    (v) => {
      const lum = Math.round(14 + v * 20);
      return `rgba(${lum}, ${lum + 2}, ${lum + 6}, 0.55)`;
    },
    8,
    26
  );
  drawStrata(
    bCtx,
    52,
    (v) => {
      const lum = Math.round(45 + v * 165);
      return `rgba(${lum}, ${lum}, ${lum}, 0.52)`;
    },
    6,
    22
  );
  drawStrata(
    rCtx,
    52,
    (v) => {
      const lum = Math.round(96 + v * 130);
      return `rgba(${lum}, ${lum}, ${lum}, 0.5)`;
    },
    6,
    20
  );

  drawStrata(
    cCtx,
    105,
    (v) => {
      const lum = v > 0.72 ? 42 : 8;
      return `rgba(${lum}, ${lum + 2}, ${lum + 5}, 0.42)`;
    },
    1.2,
    4.2
  );
  drawStrata(
    bCtx,
    105,
    (v) => {
      const lum = v > 0.55 ? 235 : 22;
      return `rgba(${lum}, ${lum}, ${lum}, 0.48)`;
    },
    1.2,
    3.6
  );
  drawStrata(
    rCtx,
    85,
    (v) => {
      const lum = v > 0.65 ? 85 : 230;
      return `rgba(${lum}, ${lum}, ${lum}, 0.45)`;
    },
    1.2,
    4
  );

  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3;
    const h = 1 + rand() * 1.8;
    const bright = rand() > 0.82;
    cCtx.fillStyle = bright
      ? `rgba(75, 82, 96, ${0.14 + rand() * 0.18})`
      : `rgba(4, 5, 8, ${0.2 + rand() * 0.25})`;
    cCtx.fillRect(x, y, w, h);

    bCtx.fillStyle = bright
      ? `rgba(220, 220, 220, ${0.22 + rand() * 0.25})`
      : `rgba(20, 20, 20, ${0.22 + rand() * 0.25})`;
    bCtx.fillRect(x, y, w, h);

    if (bright) {
      rCtx.fillStyle = `rgba(70, 70, 70, 0.35)`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  cachedSlateCanvases = {
    color: colorCanvas,
    bump: bumpCanvas,
    rough: roughCanvas,
  };
  return cachedSlateCanvases;
}

/**
 * Wraps the cached procedural black slate rock canvases into Three.js PBR
 * textures (albedo, bump, roughness) for the current WebGLRenderer context.
 */
function createSlateTextureSet(maxAnisotropy: number): SlateTextureSet {
  const { color, bump, rough } = getOrCreateSlateCanvases();
  const anisotropy = Math.min(4, maxAnisotropy || 1);

  const configureTex = (
    canvas: HTMLCanvasElement,
    isColor: boolean
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.4, 1.7);
    tex.anisotropy = anisotropy;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  return {
    colorMap: configureTex(color, true),
    bumpMap: configureTex(bump, false),
    roughnessMap: configureTex(rough, false),
  };
}

/**
 * Builds a high-contrast dark jewelry-studio lightbox environment map via
 * PMREMGenerator so faceted rubies, sapphires, emeralds, and citrines show
 * crisp pure-white crown softbox reflections and deep dramatic internal contrast.
 */
function createJewelStudioEnvironment(
  renderer: THREE.WebGLRenderer
): THREE.WebGLRenderTarget {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050608);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    color: THREE.Color
  ) => {
    const geom = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    geometries.push(geom);
    materials.push(mat);
  };

  // Primary overhead-front bright white softbox (creates crisp white upper-crown flashes!)
  addPanel(9, 4.2, [0, 7.5, 5.5], [0, 0, 0], new THREE.Color(7.2, 7.2, 7.4));
  // Secondary left-top key strip
  addPanel(4.5, 2.2, [-7.5, 4.5, 4.0], [0, 0, 0], new THREE.Color(4.8, 4.9, 5.2));
  // Crisp right rim strip
  addPanel(4.0, 2.0, [7.8, 3.2, 3.5], [0, 0, 0], new THREE.Color(4.4, 4.6, 5.0));
  // Subtle lower warm bounce so pavilion facets glow from within
  addPanel(6.5, 2.2, [0, -6.5, 3.5], [0, 0, 0], new THREE.Color(1.9, 1.7, 1.75));
  // Small rear pinpoint highlight for internal table sparkle
  addPanel(2.4, 2.4, [2.2, 3.5, -7.5], [0, 0, 0], new THREE.Color(3.6, 3.6, 3.8));

  const envRT = pmremGenerator.fromScene(envScene, 0.02);

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  pmremGenerator.dispose();

  return envRT;
}

export const CrystalScene: React.FC<CrystalSceneProps> = React.memo(({
  question,
  themeId,
  replayKey,
  onStepCount,
  onAnimationComplete,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [caption, setCaption] = useState('');
  const themeName =
    VISUAL_THEMES.find((t) => t.id === themeId)?.name ?? 'Glass Crystals';

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 280;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const plan = buildVisualPlan(question, themeId);
    camera.position.set(0, 0.35, plan.cameraZ);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    // Adaptive DPR cap: 1.5 on phones cuts GPU transmission fillrate by ~45% while staying crisp
    const maxDpr = width < 640 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // High-contrast jewelry studio environment map — creates razor-sharp white
    // crown facet reflections and rich internal ruby/sapphire/emerald depth!
    const envRT = createJewelStudioEnvironment(renderer);
    scene.environment = envRT.texture;

    // Rugged black slate rock backdrop with coordinated PBR color, bump & roughness
    // maps so studio lights & colored gem PointLights glint off the cleaved rock ridges!
    const slateTextures = createSlateTextureSet(
      renderer.capabilities.getMaxAnisotropy()
    );
    const backdropGeom = new THREE.PlaneGeometry(36, 24);
    const backdropMat = new THREE.MeshStandardMaterial({
      map: slateTextures.colorMap,
      bumpMap: slateTextures.bumpMap,
      bumpScale: 0.16,
      roughnessMap: slateTextures.roughnessMap,
      roughness: 0.92,
      metalness: 0.18,
    });
    const backdropMesh = new THREE.Mesh(backdropGeom, backdropMat);
    backdropMesh.position.set(0, 0, -2.1);
    scene.add(backdropMesh);

    // Floating luminous bokeh orbs behind the crystals
    const bokehGroup = new THREE.Group();
    const bokehColors = [0xdc0a2d, 0x0a58ff, 0x059669, 0xf59e0b, 0x7c3aed];
    const bokehOrbs: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const bGeom = new THREE.SphereGeometry(0.4 + Math.random() * 0.55, 16, 16);
      const bMat = new THREE.MeshBasicMaterial({
        color: bokehColors[i % bokehColors.length],
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bMesh = new THREE.Mesh(bGeom, bMat);
      const baseY = (Math.random() - 0.5) * 5.5;
      bMesh.position.set(
        (Math.random() - 0.5) * 11,
        baseY,
        -2.2 - Math.random() * 0.3
      );
      bokehGroup.add(bMesh);
      bokehOrbs.push({
        mesh: bMesh,
        baseY,
        speed: 0.4 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }
    scene.add(bokehGroup);

    // Studio Lighting (per threejs-lighting): RectAreaLight softboxes + key/rim + per-color PointLights
    RectAreaLightUniformsLib.init();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.55);
    scene.add(hemiLight);

    const keySoftbox = new THREE.RectAreaLight(0xffffff, 4.2, 6, 3);
    keySoftbox.position.set(-4.5, 5.5, 6);
    keySoftbox.lookAt(0, 0, 0);
    scene.add(keySoftbox);

    const rimSoftbox = new THREE.RectAreaLight(0xe0f2fe, 3.0, 5, 2.5);
    rimSoftbox.position.set(5.5, 4.0, 5);
    rimSoftbox.lookAt(0, 0, 0);
    scene.add(rimSoftbox);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(5, 8, 9);
    scene.add(keyLight);

    // Create 1 real colored PointLight per unique active gem color (up to 4 for mobile perf)
    // so red, blue, green, yellow glass balls literally emit their own colored light!
    const uniqueColors: number[] = [];
    plan.items.forEach((it) => {
      if (it.role !== 'removed' && !uniqueColors.includes(it.colorHex)) {
        uniqueColors.push(it.colorHex);
      }
    });
    const colorLights = uniqueColors.slice(0, 4).map((hex) => {
      const pl = new THREE.PointLight(hex, 8.5, 11, 2);
      pl.position.set(0, 0, 0.8);
      scene.add(pl);
      return { colorHex: hex, light: pl };
    });

    // Floating twinkling sparkle dust
    const sparkleCount = 48;
    const sparklePositions = new Float32Array(sparkleCount * 3);
    for (let i = 0; i < sparkleCount; i++) {
      sparklePositions[i * 3] = (Math.random() - 0.5) * 14;
      sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      sparklePositions[i * 3 + 2] = -1.5 - Math.random() * 4;
    }
    const sparkleGeom = new THREE.BufferGeometry();
    sparkleGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(sparklePositions, 3)
    );
    const sparkleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const sparkles = new THREE.Points(sparkleGeom, sparkleMat);
    scene.add(sparkles);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    plan.trays.forEach((tray) => rootGroup.add(tray));
    plan.items.forEach((item) => rootGroup.add(item.group));

    // Gentle touch/mouse drag to tilt & see glass reflections shimmer
    let dragRotY = 0;
    let dragRotX = 0;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragRotY = Math.max(-0.55, Math.min(0.55, dragRotY + dx * 0.006));
      dragRotX = Math.max(-0.35, Math.min(0.35, dragRotX + dy * 0.006));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 280;
      camera.aspect = w / h;
      const aspectBoost = w < h ? Math.min(1.36, (h / w) * 0.84) : 1;
      camera.position.z = plan.cameraZ * aspectBoost;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Smooth animation timeline (seconds) using THREE.Clock with delta capping
    // and page visibility handling (per threejs-animation)
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const motionScale = prefersReducedMotion ? 0.25 : 1;

    const phase1End = 1.1; // Springy pop-in
    const phase2End = 2.25; // Graceful curved arc merge/separate/deal
    const stepInterval = Math.max(
      0.2,
      Math.min(0.44, 2.3 / Math.max(1, plan.totalSteps))
    );
    const phase3End = phase2End + plan.totalSteps * stepInterval + 0.5;

    const clock = new THREE.Clock();
    let elapsed = 0;
    let lastPhase = 0;
    let completedFired = false;
    let rafId = 0;
    const isFacetedTheme =
      themeId === 'glass_crystals' || themeId === 'starry_gems';

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        clock.getDelta();
        if (!rafId) {
          rafId = requestAnimationFrame(animate);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    setCaption(plan.captionSteps.phase1);

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;

      if (elapsed >= phase2End && lastPhase < 3) {
        lastPhase = 3;
        setCaption(plan.captionSteps.phase3);
      } else if (elapsed >= phase1End && lastPhase < 2) {
        lastPhase = 2;
        setCaption(plan.captionSteps.phase2);
      }

      // Gentle ambient sway so crown facets continuously catch white studio softbox glints
      const idleY = Math.sin(elapsed * 0.85) * 0.14 * motionScale;
      const idleX = Math.cos(elapsed * 0.6) * 0.04 * motionScale;
      rootGroup.rotation.y += (idleY + dragRotY - rootGroup.rotation.y) * 0.08;
      rootGroup.rotation.x += (idleX + dragRotX - rootGroup.rotation.x) * 0.08;
      sparkles.rotation.y = elapsed * 0.07 * motionScale;

      // Drift bokeh orbs softly behind the gems
      bokehOrbs.forEach((b) => {
        b.mesh.position.y =
          b.baseY + Math.sin(elapsed * b.speed + b.phase) * 0.45 * motionScale;
      });

      plan.items.forEach((item, idx) => {
        // Phase 1: elastic pop-in
        if (elapsed < phase1End) {
          const stagger = (idx / Math.max(1, plan.items.length)) * 0.36;
          const t = Math.max(0, Math.min(1, (elapsed - stagger) / 0.58));
          const eased = easeOutBack(t);
          item.group.position.lerpVectors(
            item.startPos,
            item.midPos,
            Math.min(1, eased)
          );
          const s = Math.max(0.001, eased);
          item.group.scale.setScalar(s);
          if (item.role === 'result') {
            item.group.scale.setScalar(0.001);
          }
        }
        // Phase 2: curved arc glide midPos -> endPos
        else if (elapsed < phase2End) {
          const t = Math.max(
            0,
            Math.min(1, (elapsed - phase1End) / (phase2End - phase1End))
          );
          const eased = easeInOutCubic(t);
          item.group.position.lerpVectors(item.midPos, item.endPos, eased);
          // Graceful arc lift
          item.group.position.y +=
            Math.sin(eased * Math.PI) * item.arcHeight * 0.45;
          item.group.position.z += Math.sin(eased * Math.PI) * 0.35;

          if (item.role === 'removed') {
            const mat = item.mesh.material as THREE.MeshPhysicalMaterial;
            mat.opacity = Math.max(0.12, 1 - eased * 0.88);
            item.group.scale.setScalar(Math.max(0.22, 1 - eased * 0.72));
          } else if (item.role === 'result') {
            const s = Math.max(0.001, easeOutBack(t));
            item.group.scale.setScalar(s);
          } else {
            item.group.scale.setScalar(1);
          }
        }
        // Phase 3: sequential counting bounce + golden halo ripple
        else {
          item.group.position.copy(item.endPos);

          if (item.role === 'removed') {
            item.group.visible = false;
            return;
          }

          if (item.stepIndex > 0) {
            const stepStart = phase2End + (item.stepIndex - 1) * stepInterval;
            if (elapsed >= stepStart && !item.counted) {
              item.counted = true;
              item.countedAt = elapsed;
              updateSpriteLabel(
                item.labelSprite,
                item.finalLabel,
                true,
                item.colorHex,
                plan.labelCache
              );
              onStepCount?.(item.stepIndex, plan.totalSteps);
            }
            if (item.counted) {
              const dt = elapsed - item.countedAt;
              // Squash & stretch elastic pop
              if (dt < 0.38) {
                const wave = Math.sin((dt / 0.38) * Math.PI);
                item.group.scale.set(
                  1 + wave * 0.24,
                  1 + wave * 0.28,
                  1 + wave * 0.24
                );
              } else {
                item.group.scale.setScalar(1);
              }

              // Expanding golden ring ripple (oval for faceted gems)
              const haloMat = item.haloMesh.material as THREE.MeshBasicMaterial;
              if (dt < 0.65) {
                const ht = dt / 0.65;
                const scaleMult = 1 + ht * 0.9;
                if (isFacetedTheme) {
                  item.haloMesh.scale.set(
                    1.22 * scaleMult,
                    0.92 * scaleMult,
                    1
                  );
                } else {
                  item.haloMesh.scale.setScalar(scaleMult);
                }
                haloMat.opacity = (1 - ht) * 0.75;
              } else {
                haloMat.opacity = 0;
              }
            }
          }

          // Gentle zero-gravity floating bob
          item.group.position.y +=
            Math.sin(elapsed * 2.1 + idx * 0.65) * 0.05 * motionScale;
        }

        // Jeweler's-loupe glint tilt: keep oval gemstones oriented horizontally
        // like the photo while tilting smoothly so crown facets flash crisp white light!
        if (isFacetedTheme) {
          const glintYaw =
            Math.sin(elapsed * 0.95 + idx * 0.85) * 0.36 * motionScale;
          const glintPitch =
            -0.12 + Math.cos(elapsed * 0.75 + idx * 0.6) * 0.22 * motionScale;
          const glintRoll =
            Math.sin(elapsed * 0.55 + idx * 0.7) * 0.06 * motionScale;
          item.mesh.rotation.set(glintPitch, glintYaw, glintRoll);
        } else {
          const tiltY = Math.sin(elapsed * 0.95 + idx * 0.8) * 0.34 * motionScale;
          const tiltX = Math.cos(elapsed * 0.72 + idx * 0.6) * 0.22 * motionScale;
          const spinZ = elapsed * item.spinSpeed * 0.45 * motionScale;
          item.mesh.rotation.set(tiltX, tiltY, spinZ);
        }

        const mat = item.mesh.material as THREE.MeshPhysicalMaterial;
        const glowPulse = 0.5 + 0.5 * Math.sin(elapsed * 2.3 + idx * 0.9);
        const boost = item.counted ? 0.08 : 0;
        // Keep surface emissive subtle so physical transmission stays crystal-clear!
        mat.emissiveIntensity =
          item.role === 'removed' ? 0.03 : 0.06 + glowPulse * 0.06 + boost;

        if (item.edgeLines) {
          const edgeMat = item.edgeLines.material as THREE.LineBasicMaterial;
          edgeMat.opacity =
            item.role === 'removed'
              ? 0.03
              : 0.16 + glowPulse * 0.1 + (item.counted ? 0.12 : 0);
        }

        const innerMat = item.innerGlowSprite.material as THREE.SpriteMaterial;
        innerMat.opacity =
          item.role === 'removed'
            ? 0.03
            : 0.14 + glowPulse * 0.1 + (item.counted ? 0.12 : 0);

        const glowMat = item.glowSprite.material as THREE.SpriteMaterial;
        glowMat.opacity =
          item.role === 'removed'
            ? 0.05
            : 0.44 + glowPulse * 0.22 + (item.counted ? 0.22 : 0);
      });

      // Move each colored PointLight to follow the centroid of its matching gemstones!
      colorLights.forEach(({ colorHex, light }, cIdx) => {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        plan.items.forEach((it) => {
          if (it.colorHex === colorHex && it.group.visible && it.role !== 'removed') {
            sx += it.group.position.x;
            sy += it.group.position.y;
            sz += it.group.position.z;
            count++;
          }
        });
        if (count > 0) {
          light.position.set(sx / count, sy / count, sz / count + 0.55);
          light.intensity = 8.2 + Math.sin(elapsed * 2.2 + cIdx) * 1.8;
        } else {
          light.intensity = 0;
        }
      });

      if (elapsed >= phase3End && !completedFired) {
        completedFired = true;
        onAnimationComplete?.();
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      // Cleanly dispose pooled plan geometries, textures, and per-item materials
      plan.dispose();

      // Dispose stage-owned geometries, materials, and textures
      backdropGeom.dispose();
      backdropMat.dispose();
      bokehOrbs.forEach((b) => {
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
      });
      slateTextures.colorMap.dispose();
      slateTextures.bumpMap.dispose();
      slateTextures.roughnessMap.dispose();
      envRT.dispose();
      sparkleGeom.dispose();
      sparkleMat.dispose();
      renderer.dispose();
    };
  }, [question, themeId, replayKey]);

  return (
    <div className="crystal-stage-wrap">
      <div className="crystal-theme-pill">✨ {themeName}</div>
      <div ref={mountRef} className="crystal-canvas" />
      <div className="crystal-caption" aria-live="polite">
        {caption}
      </div>
    </div>
  );
});

export default CrystalScene;
