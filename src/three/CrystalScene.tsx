import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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

    // Scene & bright playful magic-studio backdrop
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    const plan = buildVisualPlan(question, themeId);
    camera.position.set(0, 0.4, plan.cameraZ);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Rich studio lighting so glass crystals & gems sparkle
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xbae6fd, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
    keyLight.position.set(6, 10, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 0.85);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x38bdf8, 0.9, 30);
    fillLight.position.set(0, -4, 6);
    scene.add(fillLight);

    // Subtle floating sparkle particles in background
    const sparkleCount = 36;
    const sparklePositions = new Float32Array(sparkleCount * 3);
    for (let i = 0; i < sparkleCount; i++) {
      sparklePositions[i * 3] = (Math.random() - 0.5) * 14;
      sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      sparklePositions[i * 3 + 2] = -2 - Math.random() * 5;
    }
    const sparkleGeom = new THREE.BufferGeometry();
    sparkleGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(sparklePositions, 3)
    );
    const sparkleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
    });
    const sparkles = new THREE.Points(sparkleGeom, sparkleMat);
    scene.add(sparkles);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    plan.trays.forEach((tray) => rootGroup.add(tray));
    plan.items.forEach((item) => rootGroup.add(item.group));

    // Gentle touch/mouse drag to tilt the 3D showcase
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

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 280;
      camera.aspect = w / h;
      // Zoom out slightly on narrow portrait screens so all objects fit nicely
      const aspectBoost = w < h ? Math.min(1.38, h / w * 0.85) : 1;
      camera.position.z = plan.cameraZ * aspectBoost;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation timeline (seconds)
    const phase1End = 1.05; // Pop in
    const phase2End = 2.15; // Merge / separate / deal
    const stepInterval = Math.max(0.18, Math.min(0.42, 2.2 / Math.max(1, plan.totalSteps)));
    const phase3End = phase2End + plan.totalSteps * stepInterval + 0.45;

    let startTime = performance.now();
    let lastPhase = 0;
    let completedFired = false;
    let rafId = 0;

    setCaption(plan.captionSteps.phase1);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const elapsed = (now - startTime) / 1000;

      // Update caption per phase
      if (elapsed >= phase2End && lastPhase < 3) {
        lastPhase = 3;
        setCaption(plan.captionSteps.phase3);
      } else if (elapsed >= phase1End && lastPhase < 2) {
        lastPhase = 2;
        setCaption(plan.captionSteps.phase2);
      }

      // Gentle ambient motion + user tilt
      const idleY = Math.sin(elapsed * 0.8) * 0.1;
      rootGroup.rotation.y += (idleY + dragRotY - rootGroup.rotation.y) * 0.08;
      rootGroup.rotation.x += (dragRotX - rootGroup.rotation.x) * 0.08;
      sparkles.rotation.y = elapsed * 0.08;

      // Animate each 3D object
      plan.items.forEach((item, idx) => {
        // Phase 1: pop into midPos
        if (elapsed < phase1End) {
          const stagger = (idx / Math.max(1, plan.items.length)) * 0.35;
          const t = Math.max(0, Math.min(1, (elapsed - stagger) / 0.55));
          const eased = easeOutBack(t);
          item.group.position.lerpVectors(item.startPos, item.midPos, Math.min(1, eased));
          const s = Math.max(0.001, eased);
          item.group.scale.setScalar(s);
          // Hide result orb until phase 2/3
          if (item.role === 'result') {
            item.group.scale.setScalar(0.001);
          }
        }
        // Phase 2: transition midPos -> endPos
        else if (elapsed < phase2End) {
          const t = Math.max(0, Math.min(1, (elapsed - phase1End) / (phase2End - phase1End)));
          const eased = easeInOutCubic(t);
          item.group.position.lerpVectors(item.midPos, item.endPos, eased);

          if (item.role === 'removed') {
            const mat = item.mesh.material as THREE.MeshPhysicalMaterial;
            mat.opacity = Math.max(0.15, 1 - eased * 0.85);
            item.group.scale.setScalar(Math.max(0.25, 1 - eased * 0.65));
          } else if (item.role === 'result') {
            const s = Math.max(0.001, easeOutBack(t));
            item.group.scale.setScalar(s);
          } else {
            item.group.scale.setScalar(1);
          }
        }
        // Phase 3: sequential counting bounce + highlight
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
              updateSpriteLabel(item.labelSprite, item.finalLabel, true);
              onStepCount?.(item.stepIndex, plan.totalSteps);
            }
            if (item.counted) {
              const dt = elapsed - stepStart;
              const pop = dt < 0.32 ? 1 + Math.sin((dt / 0.32) * Math.PI) * 0.28 : 1;
              item.group.scale.setScalar(pop);
            }
          }

          // Gentle floating bob once settled
          item.group.position.y += Math.sin(elapsed * 2.2 + idx * 0.6) * 0.05;
        }

        // Subtle crystal spin
        item.mesh.rotation.y = elapsed * item.spinSpeed;
        item.mesh.rotation.x = Math.sin(elapsed * 0.7 + idx) * 0.15;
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

      // Dispose geometries, materials, textures cleanly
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
