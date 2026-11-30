import * as THREE from 'three';
import { MathQuestion, VisualThemeId } from '../types/math';

export interface AnimatedItem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  colorHex: number;
  innerGlowSprite: THREE.Sprite;
  glowSprite: THREE.Sprite;
  haloMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  startPos: THREE.Vector3;
  midPos: THREE.Vector3;
  endPos: THREE.Vector3;
  arcHeight: number;
  initialLabel: string;
  finalLabel: string;
  role: 'groupA' | 'groupB' | 'removed' | 'result' | 'tray';
  stepIndex: number; // 1-based counting step (0 = not counted)
  baseScale: number;
  spinSpeed: number;
  counted: boolean;
  countedAt: number;
}

export interface ScenePlan {
  items: AnimatedItem[];
  trays: THREE.Mesh[];
  totalSteps: number;
  mode: 'individual' | 'value_labeled';
  captionSteps: { phase1: string; phase2: string; phase3: string };
  cameraZ: number;
}

const PALETTES: Record<
  VisualThemeId,
  { a: number; b: number; removed: number; result: number; rows: number[] }
> = {
  glass_crystals: {
    a: 0xdc0a2d, // deep fiery ruby red
    b: 0x0a58ff, // deep royal sapphire blue
    removed: 0x64748b,
    result: 0xf59e0b, // golden citrine
    rows: [0xdc0a2d, 0x0a58ff, 0x059669, 0xf59e0b, 0x7c3aed, 0xe11d74],
  },
  jelly_cubes: {
    a: 0xe11d48,
    b: 0x0284c7,
    removed: 0x64748b,
    result: 0x10b981,
    rows: [0xe11d48, 0x0284c7, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899],
  },
  candy_orbs: {
    a: 0xe11d48,
    b: 0x2563eb,
    removed: 0x64748b,
    result: 0x10b981,
    rows: [0xe11d48, 0x2563eb, 0x10b981, 0xeab308, 0x9333ea, 0xf43f5e],
  },
  starry_gems: {
    a: 0xdc0a2d,
    b: 0x059669, // emerald green
    removed: 0x64748b,
    result: 0xf59e0b,
    rows: [0xdc0a2d, 0x059669, 0x0a58ff, 0xf59e0b, 0x7c3aed, 0xec4899],
  },
  pastel_balloons: {
    a: 0xf43f5e,
    b: 0x38bdf8,
    removed: 0x94a3b8,
    result: 0x34d399,
    rows: [0xf43f5e, 0x38bdf8, 0x34d399, 0xfbbf24, 0xc084fc, 0x2dd4bf],
  },
};

/**
 * Renders a razor-sharp, high-contrast floating number texture designed to sit
 * INSIDE crystal-clear transparent glass balls so kids can read it effortlessly.
 */
export function createLabelTexture(
  text: string,
  highlighted = false
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle bright glow only when highlighted (keeps glass crystal-clear!)
  if (highlighted) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      20,
      size / 2,
      size / 2,
      195
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.45)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 200, 0, Math.PI * 2);
    ctx.fill();
  }

  const fontSize =
    text.length >= 4 ? 156 : text.length === 3 ? 192 : text.length === 2 ? 236 : 284;
  ctx.font = `900 ${fontSize}px "Nunito", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Soft outer drop shadow for depth inside the glass
  ctx.shadowColor = highlighted
    ? 'rgba(180, 83, 9, 0.65)'
    : 'rgba(15, 23, 42, 0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;

  // Thick high-contrast outline so numbers pop cleanly against any glass color
  ctx.lineWidth = highlighted ? 34 : 30;
  ctx.strokeStyle = highlighted ? '#1e1b4b' : '#0f172a';
  ctx.strokeText(text, size / 2, size / 2 + 8);

  // Crisp luminous inner fill
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = highlighted ? '#fef08a' : '#ffffff';
  ctx.fillText(text, size / 2, size / 2 + 8);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function updateSpriteLabel(
  sprite: THREE.Sprite,
  text: string,
  highlighted = false
): void {
  const mat = sprite.material as THREE.SpriteMaterial;
  if (mat.map) mat.map.dispose();
  mat.map = createLabelTexture(text, highlighted);
  mat.needsUpdate = true;
}

function createGlowTexture(colorHex: number, inner = false): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const c = new THREE.Color(colorHex);
  const bright = c.clone().lerp(new THREE.Color(0xffffff), inner ? 0.32 : 0.1);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const br = Math.round(bright.r * 255);
  const bg = Math.round(bright.g * 255);
  const bb = Math.round(bright.b * 255);

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2
  );
  if (inner) {
    // Rich ruby-like inner backlit heart glow
    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.85)`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.45)`);
    grad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, 0.1)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  } else {
    // Wide atmospheric colored bloom halo around the glass ball
    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.72)`);
    grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, 0.42)`);
    grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.14)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGeometryForTheme(
  theme: VisualThemeId,
  radius: number
): THREE.BufferGeometry {
  switch (theme) {
    case 'glass_crystals':
      // Smooth crystal glass ball with deep ruby/sapphire/emerald/yellow transparency
      return new THREE.SphereGeometry(radius, 48, 48);
    case 'jelly_cubes':
      return new THREE.BoxGeometry(
        radius * 1.56,
        radius * 1.56,
        radius * 1.56,
        4,
        4,
        4
      );
    case 'candy_orbs':
      return new THREE.SphereGeometry(radius, 44, 44);
    case 'starry_gems':
      return new THREE.OctahedronGeometry(radius * 1.14, 0);
    case 'pastel_balloons':
      return new THREE.SphereGeometry(radius * 1.04, 44, 44);
  }
}

function createMaterialForTheme(
  theme: VisualThemeId,
  colorHex: number
): THREE.MeshPhysicalMaterial {
  const tint = new THREE.Color(colorHex);
  const crystalTint = tint.clone().lerp(new THREE.Color(0xffffff), 0.22);

  switch (theme) {
    case 'glass_crystals':
      return new THREE.MeshPhysicalMaterial({
        color: crystalTint,
        attenuationColor: tint,
        attenuationDistance: 1.65,
        transmission: 0.94,
        thickness: 1.55,
        ior: 1.65,
        roughness: 0.015,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        reflectivity: 1.0,
        envMapIntensity: 3.1,
        specularIntensity: 1.0,
        specularColor: new THREE.Color(0xffffff),
        emissive: tint,
        emissiveIntensity: 0.16, // Soft dim inner jewel glow
        transparent: true,
        opacity: 1.0,
      });

    case 'jelly_cubes':
      return new THREE.MeshPhysicalMaterial({
        color: crystalTint,
        attenuationColor: tint,
        attenuationDistance: 1.85,
        transmission: 0.93,
        thickness: 1.25,
        ior: 1.5,
        roughness: 0.03,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        emissive: tint,
        emissiveIntensity: 0.16,
        envMapIntensity: 2.6,
        transparent: true,
        opacity: 1.0,
      });

    case 'candy_orbs':
      return new THREE.MeshPhysicalMaterial({
        color: crystalTint,
        attenuationColor: tint,
        attenuationDistance: 1.7,
        transmission: 0.93,
        thickness: 1.45,
        ior: 1.62,
        roughness: 0.015,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        emissive: tint,
        emissiveIntensity: 0.16,
        iridescence: 0.35,
        iridescenceIOR: 1.38,
        envMapIntensity: 2.9,
        transparent: true,
        opacity: 1.0,
      });

    case 'starry_gems':
      return new THREE.MeshPhysicalMaterial({
        color: crystalTint,
        attenuationColor: tint,
        attenuationDistance: 1.65,
        transmission: 0.92,
        thickness: 1.4,
        ior: 1.72,
        roughness: 0.02,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        flatShading: true,
        emissive: tint,
        emissiveIntensity: 0.18,
        envMapIntensity: 3.0,
        transparent: true,
        opacity: 1.0,
      });

    case 'pastel_balloons':
      return new THREE.MeshPhysicalMaterial({
        color: tint.clone().lerp(new THREE.Color(0xffffff), 0.35),
        attenuationColor: tint,
        attenuationDistance: 2.6,
        transmission: 0.95,
        thickness: 0.85,
        ior: 1.38,
        roughness: 0.015,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        emissive: tint,
        emissiveIntensity: 0.14,
        iridescence: 0.8,
        iridescenceIOR: 1.33,
        envMapIntensity: 2.5,
        transparent: true,
        opacity: 1.0,
      });
  }
}

function makeAnimatedItem(
  theme: VisualThemeId,
  colorHex: number,
  radius: number,
  initialLabel: string,
  finalLabel: string,
  startPos: THREE.Vector3,
  midPos: THREE.Vector3,
  endPos: THREE.Vector3,
  role: AnimatedItem['role'],
  stepIndex: number
): AnimatedItem {
  const group = new THREE.Group();
  const geom = createGeometryForTheme(theme, radius);
  const mat = createMaterialForTheme(theme, colorHex);
  const mesh = new THREE.Mesh(geom, mat);
  group.add(mesh);

  // Backlit inner colored ruby-heart glow inside the transparent glass ball
  const innerGlowMat = new THREE.SpriteMaterial({
    map: createGlowTexture(colorHex, true),
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerGlowSprite = new THREE.Sprite(innerGlowMat);
  const innerSize = radius * 1.72;
  innerGlowSprite.scale.set(innerSize, innerSize, 1);
  innerGlowSprite.position.set(0, 0, -radius * 0.08);
  innerGlowSprite.renderOrder = 5;
  group.add(innerGlowSprite);

  // Wide outer colored ruby/sapphire/emerald/yellow bloom aura
  const glowMat = new THREE.SpriteMaterial({
    map: createGlowTexture(colorHex, false),
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  const glowSize = radius * 3.45;
  glowSprite.scale.set(glowSize, glowSize, 1);
  glowSprite.position.set(0, 0, -radius * 0.45);
  glowSprite.renderOrder = 2;
  group.add(glowSprite);

  // Expanding golden sparkle ring halo that pulses when this object is counted!
  const haloGeom = new THREE.RingGeometry(radius * 1.05, radius * 1.22, 40);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(haloGeom, haloMat);
  group.add(haloMesh);

  // Crisp 512x512 floating number centered INSIDE the transparent glass ball
  const labelMat = new THREE.SpriteMaterial({
    map: createLabelTexture(initialLabel, false),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const labelSprite = new THREE.Sprite(labelMat);
  const spriteSize = radius * 1.58;
  labelSprite.scale.set(spriteSize, spriteSize, 1);
  labelSprite.position.set(0, 0, radius * 0.22);
  labelSprite.renderOrder = 50;
  group.add(labelSprite);

  group.position.copy(startPos);

  return {
    group,
    mesh,
    colorHex,
    innerGlowSprite,
    glowSprite,
    haloMesh,
    labelSprite,
    startPos,
    midPos,
    endPos,
    arcHeight: (role === 'groupA' ? 0.55 : role === 'groupB' ? -0.55 : 0.35) * (0.7 + Math.random() * 0.5),
    initialLabel,
    finalLabel,
    role,
    stepIndex,
    baseScale: 1,
    spinSpeed: 0.32 + Math.random() * 0.38,
    counted: false,
    countedAt: -1,
  };
}

/**
 * Helper to arrange N items in a clean centered grid.
 */
function gridPosition(
  index: number,
  total: number,
  maxCols: number,
  spacingX: number,
  spacingY: number,
  offsetX = 0,
  offsetY = 0
): THREE.Vector3 {
  const cols = Math.min(total, maxCols);
  const rows = Math.ceil(total / cols);
  const row = Math.floor(index / cols);
  const itemsInThisRow = row === rows - 1 ? total - row * cols : cols;
  const col = index % cols;
  const x = (col - (itemsInThisRow - 1) / 2) * spacingX + offsetX;
  const y = ((rows - 1) / 2 - row) * spacingY + offsetY;
  return new THREE.Vector3(x, y, 0);
}

/**
 * Builds the full 3D visual explanation plan for any +, −, ×, or ÷ question.
 */
export function buildVisualPlan(
  question: MathQuestion,
  theme: VisualThemeId
): ScenePlan {
  const { a, b, operation, answer } = question;
  const pal = PALETTES[theme];
  const items: AnimatedItem[] = [];
  const trays: THREE.Mesh[] = [];

  // ---------------------------------------------------------
  // 1. ADDITION
  // ---------------------------------------------------------
  if (operation === 'add') {
    if (answer <= 20) {
      const radius = answer <= 10 ? 0.58 : 0.46;
      const spacing = answer <= 10 ? 1.38 : 1.1;
      const maxCols = answer <= 10 ? 5 : 6;
      const groupOffset = answer <= 10 ? 2.65 : 2.95;

      for (let i = 0; i < a; i++) {
        const leftPos = gridPosition(
          i,
          a,
          Math.min(a, 4),
          spacing * 0.94,
          spacing * 0.94,
          -groupOffset,
          0
        );
        const endPos = gridPosition(i, answer, maxCols, spacing, spacing);
        items.push(
          makeAnimatedItem(
            theme,
            pal.a,
            radius,
            String(i + 1),
            String(i + 1),
            leftPos.clone().add(new THREE.Vector3(-0.6, 2.8, -1.2)),
            leftPos,
            endPos,
            'groupA',
            i + 1
          )
        );
      }

      for (let j = 0; j < b; j++) {
        const rightPos = gridPosition(
          j,
          b,
          Math.min(b, 4),
          spacing * 0.94,
          spacing * 0.94,
          groupOffset,
          0
        );
        const endPos = gridPosition(a + j, answer, maxCols, spacing, spacing);
        items.push(
          makeAnimatedItem(
            theme,
            pal.b,
            radius,
            String(j + 1),
            String(a + j + 1),
            rightPos.clone().add(new THREE.Vector3(0.6, 2.8, -1.2)),
            rightPos,
            endPos,
            'groupB',
            a + j + 1
          )
        );
      }

      return {
        items,
        trays,
        totalSteps: answer,
        mode: 'individual',
        captionSteps: {
          phase1: `${a} red + ${b} blue`,
          phase2: `Bring them together!`,
          phase3: `${a} + ${b} = ${answer}`,
        },
        cameraZ: answer <= 10 ? 9.4 : 11.2,
      };
    }

    // Large Addition: value-labeled glass orbs
    const left = new THREE.Vector3(-2.4, 0.2, 0);
    const right = new THREE.Vector3(2.4, 0.2, 0);
    const center = new THREE.Vector3(0, 0, 0);

    items.push(
      makeAnimatedItem(
        theme,
        pal.a,
        1.18,
        String(a),
        String(a),
        left.clone().add(new THREE.Vector3(0, 2.6, 0)),
        left,
        new THREE.Vector3(-1.55, 0.95, 0),
        'groupA',
        1
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.b,
        1.18,
        String(b),
        String(b),
        right.clone().add(new THREE.Vector3(0, 2.6, 0)),
        right,
        new THREE.Vector3(1.55, 0.95, 0),
        'groupB',
        2
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.result,
        1.48,
        String(answer),
        String(answer),
        center.clone().add(new THREE.Vector3(0, -3.5, 0)),
        center.clone().add(new THREE.Vector3(0, -3.5, 0)),
        new THREE.Vector3(0, -1.25, 0.4),
        'result',
        3
      )
    );

    return {
      items,
      trays,
      totalSteps: 3,
      mode: 'value_labeled',
      captionSteps: {
        phase1: `Start with ${a} and ${b}`,
        phase2: `Combine ${a} + ${b}`,
        phase3: `${a} + ${b} = ${answer}`,
      },
      cameraZ: 9.5,
    };
  }

  // ---------------------------------------------------------
  // 2. SUBTRACTION
  // ---------------------------------------------------------
  if (operation === 'sub') {
    if (a <= 20) {
      const radius = a <= 10 ? 0.56 : 0.45;
      const spacing = a <= 10 ? 1.34 : 1.08;
      const maxCols = a <= 10 ? 5 : 6;

      for (let i = 0; i < a; i++) {
        const isRemoved = i >= answer;
        const midPos = gridPosition(i, a, maxCols, spacing, spacing);
        const endPos = isRemoved
          ? midPos.clone().add(new THREE.Vector3(0.4, 4.4, -2.5))
          : gridPosition(i, Math.max(1, answer), maxCols, spacing, spacing);

        items.push(
          makeAnimatedItem(
            theme,
            isRemoved ? pal.removed : pal.a,
            radius,
            String(i + 1),
            isRemoved ? '−' : String(i + 1),
            midPos.clone().add(new THREE.Vector3(0, 2.6, -1)),
            midPos,
            endPos,
            isRemoved ? 'removed' : 'groupA',
            isRemoved ? 0 : i + 1
          )
        );
      }

      return {
        items,
        trays,
        totalSteps: answer,
        mode: 'individual',
        captionSteps: {
          phase1: `Start with ${a}`,
          phase2: `Take away ${b}!`,
          phase3: `${a} − ${b} = ${answer} left`,
        },
        cameraZ: a <= 10 ? 9.4 : 11.2,
      };
    }

    // Large Subtraction
    items.push(
      makeAnimatedItem(
        theme,
        pal.a,
        1.28,
        String(a),
        String(a),
        new THREE.Vector3(0, 2.8, 0),
        new THREE.Vector3(0, 0.7, 0),
        new THREE.Vector3(-2.0, 0.9, 0),
        'groupA',
        1
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.removed,
        0.96,
        `-${b}`,
        `-${b}`,
        new THREE.Vector3(0, 0.7, 0),
        new THREE.Vector3(2.2, 0.9, 0),
        new THREE.Vector3(3.4, 3.8, -2),
        'removed',
        0
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.result,
        1.48,
        String(answer),
        String(answer),
        new THREE.Vector3(0, -3.5, 0),
        new THREE.Vector3(0, -3.5, 0),
        new THREE.Vector3(0, -1.0, 0.4),
        'result',
        2
      )
    );

    return {
      items,
      trays,
      totalSteps: 2,
      mode: 'value_labeled',
      captionSteps: {
        phase1: `Start with ${a}`,
        phase2: `Take away ${b}`,
        phase3: `${a} − ${b} = ${answer}`,
      },
      cameraZ: 9.5,
    };
  }

  // ---------------------------------------------------------
  // 3. MULTIPLICATION
  // ---------------------------------------------------------
  if (operation === 'mul') {
    if (answer <= 24) {
      const radius = answer <= 12 ? 0.5 : 0.4;
      const spacingX = answer <= 12 ? 1.22 : 1.0;
      const spacingY = answer <= 12 ? 1.22 : 1.0;

      let count = 0;
      for (let r = 0; r < a; r++) {
        const rowColor = pal.rows[r % pal.rows.length];
        for (let c = 0; c < b; c++) {
          count++;
          const x = (c - (b - 1) / 2) * spacingX;
          const y = ((a - 1) / 2 - r) * spacingY;
          const endPos = new THREE.Vector3(x, y, 0);
          const midPos = new THREE.Vector3(x * 1.18, y * 1.25, 0);
          items.push(
            makeAnimatedItem(
              theme,
              rowColor,
              radius,
              String(c + 1),
              String(count),
              new THREE.Vector3(x, y + 3.2, -1),
              midPos,
              endPos,
              'groupA',
              count
            )
          );
        }
      }

      return {
        items,
        trays,
        totalSteps: answer,
        mode: 'individual',
        captionSteps: {
          phase1: `${a} groups of ${b}`,
          phase2: `Line up the ${a} × ${b} grid!`,
          phase3: `${a} × ${b} = ${answer}`,
        },
        cameraZ: answer <= 12 ? 10 : 12,
      };
    }

    // Large Multiplication
    const countOrbs = Math.min(a, 12);
    const radius = countOrbs <= 6 ? 0.74 : 0.58;
    const spacing = countOrbs <= 6 ? 1.68 : 1.38;
    for (let i = 0; i < countOrbs; i++) {
      const pos = gridPosition(i, countOrbs, 6, spacing, spacing, 0, 1.05);
      items.push(
        makeAnimatedItem(
          theme,
          pal.rows[i % pal.rows.length],
          radius,
          String(b),
          String(b),
          pos.clone().add(new THREE.Vector3(0, 2.8, -1)),
          pos,
          pos,
          'groupA',
          i + 1
        )
      );
    }
    items.push(
      makeAnimatedItem(
        theme,
        pal.result,
        1.38,
        String(answer),
        String(answer),
        new THREE.Vector3(0, -3.5, 0),
        new THREE.Vector3(0, -3.5, 0),
        new THREE.Vector3(0, -1.65, 0.4),
        'result',
        countOrbs + 1
      )
    );

    return {
      items,
      trays,
      totalSteps: countOrbs + 1,
      mode: 'value_labeled',
      captionSteps: {
        phase1: `${a} groups of ${b}`,
        phase2: `Add ${b} together ${a} times!`,
        phase3: `${a} × ${b} = ${answer}`,
      },
      cameraZ: 11.2,
    };
  }

  // ---------------------------------------------------------
  // 4. DIVISION
  // ---------------------------------------------------------
  if (a <= 24) {
    const trayCount = b;
    const traySpacing = trayCount <= 4 ? 2.45 : 1.92;
    const trayRadius = trayCount <= 4 ? 0.96 : 0.78;

    for (let t = 0; t < trayCount; t++) {
      const tx = (t - (trayCount - 1) / 2) * traySpacing;
      const ringColor = new THREE.Color(pal.rows[t % pal.rows.length]);
      const ringGeom = new THREE.TorusGeometry(trayRadius, 0.1, 20, 56);
      const ringMat = new THREE.MeshPhysicalMaterial({
        color: ringColor.clone().lerp(new THREE.Color(0xffffff), 0.25),
        attenuationColor: ringColor,
        transmission: 0.82,
        thickness: 0.8,
        ior: 1.5,
        roughness: 0.06,
        clearcoat: 1.0,
        envMapIntensity: 2.0,
        transparent: true,
        opacity: 1.0,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = Math.PI / 2.2;
      ring.position.set(tx, -1.35, 0);
      trays.push(ring);
    }

    const radius = a <= 12 ? 0.44 : 0.36;
    for (let i = 0; i < a; i++) {
      const trayIdx = i % trayCount;
      const slotInTray = Math.floor(i / trayCount);
      const tx = (trayIdx - (trayCount - 1) / 2) * traySpacing;

      const localPos = gridPosition(
        slotInTray,
        answer,
        Math.min(answer, 3),
        radius * 2.2,
        radius * 2.2,
        tx,
        -0.75
      );
      const topPos = gridPosition(
        i,
        a,
        Math.min(a, 8),
        radius * 2.35,
        radius * 2.35,
        0,
        1.85
      );

      items.push(
        makeAnimatedItem(
          theme,
          pal.rows[trayIdx % pal.rows.length],
          radius,
          String(i + 1),
          String(slotInTray + 1),
          topPos.clone().add(new THREE.Vector3(0, 2.2, -1)),
          topPos,
          localPos,
          trayIdx === 0 ? 'groupA' : 'groupB',
          trayIdx === 0 ? slotInTray + 1 : 0
        )
      );
    }

    return {
      items,
      trays,
      totalSteps: answer,
      mode: 'individual',
      captionSteps: {
        phase1: `Share ${a} equally into ${b} groups`,
        phase2: `Deal 1 by 1 into each ring!`,
        phase3: `${a} ÷ ${b} = ${answer} in each group`,
      },
      cameraZ: trayCount <= 4 ? 10.5 : 12.2,
    };
  }

  // Large Division
  items.push(
    makeAnimatedItem(
      theme,
      pal.a,
      1.22,
      String(a),
      String(a),
      new THREE.Vector3(0, 3.0, 0),
      new THREE.Vector3(0, 1.55, 0),
      new THREE.Vector3(0, 1.65, 0),
      'groupA',
      1
    )
  );

  const countGroups = Math.min(b, 12);
  const gRadius = countGroups <= 6 ? 0.72 : 0.56;
  const gSpacing = countGroups <= 6 ? 1.68 : 1.34;
  for (let i = 0; i < countGroups; i++) {
    const pos = gridPosition(i, countGroups, 6, gSpacing, gSpacing, 0, -1.1);
    items.push(
      makeAnimatedItem(
        theme,
        pal.rows[i % pal.rows.length],
        gRadius,
        String(answer),
        String(answer),
        new THREE.Vector3(0, 1.55, 0),
        new THREE.Vector3(0, 1.55, 0),
        pos,
        'result',
        i + 2
      )
    );
  }

  return {
    items,
    trays,
    totalSteps: countGroups + 1,
    mode: 'value_labeled',
    captionSteps: {
      phase1: `Split ${a} into ${b} equal groups`,
      phase2: `Each group gets ${answer}!`,
      phase3: `${a} ÷ ${b} = ${answer}`,
    },
    cameraZ: 11.2,
  };
}
