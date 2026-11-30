import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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

/**
 * Generates a rich dark charcoal-slate jewel backdrop (inspired by velvet/slate
 * gemstone photography) so brilliant-cut rubies, sapphires, emeralds, and gold
 * citrines show fiery internal reflections and crisp white facet flashes!
 */
function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 230, 30, 256, 256, 390);
  grad.addColorStop(0, '#1e2230');
  grad.addColorStop(0.55, '#12151f');
  grad.addColorStop(1, '#090b11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal brushed slate grain
  for (let y = 0; y < 512; y += 3) {
    const alpha = 0.015 + Math.random() * 0.025;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fillRect(0, y, 512, 1.5);
  }

  // Soft warm ambient glow pools behind the gems
  const blobs = [
    { x: 140, y: 180, r: 150, color: 'rgba(220, 10, 45, 0.14)' },
    { x: 380, y: 200, r: 150, color: 'rgba(10, 88, 255, 0.14)' },
    { x: 256, y: 360, r: 160, color: 'rgba(245, 158, 11, 0.10)' },
  ];
  blobs.forEach((b) => {
    const rg = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
    rg.addColorStop(0, b.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CrystalScene: React.FC<CrystalSceneProps> = ({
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Physical studio environment map — gives glass real Fresnel reflections!
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    // Dark charcoal-slate backdrop using MeshStandardMaterial so real colored
    // PointLights from the red/blue/green/yellow glass balls cast glowing pools!
    const backdropTex = createStudioBackdropTexture();
    const backdropGeom = new THREE.PlaneGeometry(36, 24);
    const backdropMat = new THREE.MeshStandardMaterial({
      map: backdropTex,
      roughness: 0.78,
      metalness: 0.12,
    });
    const backdropMesh = new THREE.Mesh(backdropGeom, backdropMat);
    backdropMesh.position.set(0, 0, -2.6);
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

    // Smooth animation timeline (seconds)
    const phase1End = 1.1; // Springy pop-in
    const phase2End = 2.25; // Graceful curved arc merge/separate/deal
    const stepInterval = Math.max(
      0.2,
      Math.min(0.44, 2.3 / Math.max(1, plan.totalSteps))
    );
    const phase3End = phase2End + plan.totalSteps * stepInterval + 0.5;

    const startTime = performance.now();
    let lastPhase = 0;
    let completedFired = false;
    let rafId = 0;

    setCaption(plan.captionSteps.phase1);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const elapsed = (now - startTime) / 1000;

      if (elapsed >= phase2End && lastPhase < 3) {
        lastPhase = 3;
        setCaption(plan.captionSteps.phase3);
      } else if (elapsed >= phase1End && lastPhase < 2) {
        lastPhase = 2;
        setCaption(plan.captionSteps.phase2);
      }

      // Gentle ambient sway so Fresnel reflections continuously shimmer across glass
      const idleY = Math.sin(elapsed * 0.85) * 0.14;
      const idleX = Math.cos(elapsed * 0.6) * 0.04;
      rootGroup.rotation.y += (idleY + dragRotY - rootGroup.rotation.y) * 0.08;
      rootGroup.rotation.x += (idleX + dragRotX - rootGroup.rotation.x) * 0.08;
      sparkles.rotation.y = elapsed * 0.07;

      // Drift bokeh orbs softly behind the glass
      bokehOrbs.forEach((b) => {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * b.speed + b.phase) * 0.45;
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
          item.group.position.y += Math.sin(eased * Math.PI) * item.arcHeight * 0.45;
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
              updateSpriteLabel(item.labelSprite, item.finalLabel, true);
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

              // Expanding golden ring ripple
              const haloMat = item.haloMesh.material as THREE.MeshBasicMaterial;
              if (dt < 0.65) {
                const ht = dt / 0.65;
                item.haloMesh.scale.setScalar(1 + ht * 0.9);
                haloMat.opacity = (1 - ht) * 0.75;
              } else {
                haloMat.opacity = 0;
              }
            }
          }

          // Gentle zero-gravity floating bob
          item.group.position.y += Math.sin(elapsed * 2.1 + idx * 0.65) * 0.055;
        }

        // Gentle crystal spin + vibrant self-colored ruby/sapphire/emerald/yellow glow
        const tiltY = Math.sin(elapsed * 0.95 + idx * 0.8) * 0.34;
        const tiltX = Math.cos(elapsed * 0.72 + idx * 0.6) * 0.22;
        const spinZ = elapsed * item.spinSpeed * 0.45;
        item.mesh.rotation.set(tiltX, tiltY, spinZ);

        const mat = item.mesh.material as THREE.MeshPhysicalMaterial;
        const glowPulse = 0.5 + 0.5 * Math.sin(elapsed * 2.3 + idx * 0.9);
        const boost = item.counted ? 0.28 : 0;
        mat.emissiveIntensity =
          item.role === 'removed' ? 0.08 : 0.36 + glowPulse * 0.22 + boost;

        const innerMat = item.innerGlowSprite.material as THREE.SpriteMaterial;
        innerMat.opacity =
          item.role === 'removed'
            ? 0.05
            : 0.38 + glowPulse * 0.22 + (item.counted ? 0.22 : 0);

        const glowMat = item.glowSprite.material as THREE.SpriteMaterial;
        glowMat.opacity =
          item.role === 'removed'
            ? 0.06
            : 0.48 + glowPulse * 0.24 + (item.counted ? 0.22 : 0);
      });

      // Move each colored PointLight to follow the centroid of its matching glass balls!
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
          light.position.set(sx / count, sy / count, sz / count + 0.65);
          light.intensity = 7.5 + Math.sin(elapsed * 2.2 + cIdx) * 1.8;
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
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          const mat = obj.material as THREE.SpriteMaterial;
          if (mat.map) mat.map.dispose();
          mat.dispose();
        }
      });
      backdropTex.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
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
};
