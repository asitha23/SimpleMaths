import * as THREE from 'three';
import { MathQuestion, VisualThemeId } from '../types/math';

export interface AnimatedItem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  startPos: THREE.Vector3;
  midPos: THREE.Vector3;
  endPos: THREE.Vector3;
  initialLabel: string;
  finalLabel: string;
  role: 'groupA' | 'groupB' | 'removed' | 'result' | 'tray';
  stepIndex: number; // 1-based counting step (0 = not counted)
  baseScale: number;
  spinSpeed: number;
  counted: boolean;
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
    a: 0xff3b5c, // ruby red
    b: 0x2563eb, // sapphire blue
    removed: 0x94a3b8,
    result: 0xf59e0b,
    rows: [0xff3b5c, 0x3b82f6, 0x10b981, 0xa855f7, 0xf59e0b, 0xec4899],
  },
  jelly_cubes: {
    a: 0xf43f5e,
    b: 0x06b6d4,
    removed: 0xa1a1aa,
    result: 0x8b5cf6,
    rows: [0xf43f5e, 0x06b6d4, 0x84cc16, 0xf97316, 0xa855f7, 0xeab308],
  },
  candy_orbs: {
    a: 0xec4899,
    b: 0x38bdf8,
    removed: 0x9ca3af,
    result: 0x22c55e,
    rows: [0xec4899, 0x38bdf8, 0xfbbf24, 0x34d399, 0xc084fc, 0xfb7185],
  },
  starry_gems: {
    a: 0xf97316,
    b: 0x6366f1,
    removed: 0x94a3b8,
    result: 0x14b8a6,
    rows: [0xf97316, 0x6366f1, 0x14b8a6, 0xf43f5e, 0xeab308, 0x8b5cf6],
  },
  pastel_balloons: {
    a: 0xfb7185,
    b: 0x60a5fa,
    removed: 0xcbd5e1,
    result: 0x4ade80,
    rows: [0xfb7185, 0x60a5fa, 0x4ade80, 0xfacc15, 0xc084fc, 0x2dd4bf],
  },
};

/**
 * Renders a crisp high-DPI circular number badge texture for 3D sprites.
 */
export function createLabelTexture(
  text: string,
  accentHex = '#ffffff',
  highlighted = false
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle glowing pill backdrop for legibility inside/over crystals
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, highlighted ? 96 : 84, 0, Math.PI * 2);
  ctx.fillStyle = highlighted
    ? 'rgba(255, 255, 255, 0.94)'
    : 'rgba(15, 23, 42, 0.42)';
  ctx.fill();

  if (highlighted) {
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
  }

  const fontSize =
    text.length >= 4 ? 72 : text.length === 3 ? 88 : text.length === 2 ? 106 : 124;
  ctx.font = `900 ${fontSize}px "Nunito", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 12;
  ctx.strokeStyle = highlighted ? '#1e293b' : 'rgba(15, 23, 42, 0.85)';
  ctx.strokeText(text, size / 2, size / 2 + 4);

  ctx.fillStyle = highlighted ? '#0f172a' : accentHex;
  ctx.fillText(text, size / 2, size / 2 + 4);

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
  mat.map = createLabelTexture(text, '#ffffff', highlighted);
  mat.needsUpdate = true;
}

function createGeometryForTheme(theme: VisualThemeId, radius: number): THREE.BufferGeometry {
  switch (theme) {
    case 'glass_crystals':
      return new THREE.IcosahedronGeometry(radius, 2);
    case 'jelly_cubes':
      return new THREE.BoxGeometry(radius * 1.65, radius * 1.65, radius * 1.65, 2, 2, 2);
    case 'candy_orbs':
      return new THREE.SphereGeometry(radius, 28, 28);
    case 'starry_gems':
      return new THREE.OctahedronGeometry(radius * 1.12, 0);
    case 'pastel_balloons':
      return new THREE.SphereGeometry(radius * 1.04, 24, 24);
  }
}

function createMaterialForTheme(
  theme: VisualThemeId,
  colorHex: number
): THREE.MeshPhysicalMaterial {
  switch (theme) {
    case 'glass_crystals':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.58,
        thickness: 1.2,
        ior: 1.48,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: colorHex,
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.94,
      });
    case 'jelly_cubes':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.14,
        metalness: 0.0,
        transmission: 0.4,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        emissive: colorHex,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.92,
      });
    case 'candy_orbs':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.12,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        emissive: colorHex,
        emissiveIntensity: 0.16,
      });
    case 'starry_gems':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.06,
        metalness: 0.25,
        clearcoat: 1.0,
        flatShading: true,
        emissive: colorHex,
        emissiveIntensity: 0.24,
      });
    case 'pastel_balloons':
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.22,
        metalness: 0.02,
        clearcoat: 0.75,
        emissive: colorHex,
        emissiveIntensity: 0.15,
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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Inner glowing sparkle core for glass_crystals & starry_gems
  if (theme === 'glass_crystals' || theme === 'starry_gems') {
    const coreGeom = new THREE.SphereGeometry(radius * 0.42, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
    });
    const core = new THREE.Mesh(coreGeom, coreMat);
    group.add(core);
  }

  const labelMat = new THREE.SpriteMaterial({
    map: createLabelTexture(initialLabel, '#ffffff', false),
    transparent: true,
    depthTest: false,
  });
  const labelSprite = new THREE.Sprite(labelMat);
  const spriteSize = radius * 1.55;
  labelSprite.scale.set(spriteSize, spriteSize, 1);
  labelSprite.position.set(0, 0, radius * 0.65);
  labelSprite.renderOrder = 10;
  group.add(labelSprite);

  group.position.copy(startPos);

  return {
    group,
    mesh,
    labelSprite,
    startPos,
    midPos,
    endPos,
    initialLabel,
    finalLabel,
    role,
    stepIndex,
    baseScale: 1,
    spinSpeed: 0.35 + Math.random() * 0.45,
    counted: false,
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
 * Uses individual numbered 3D objects for small numbers, and value-labeled
 * 3D objects (showing 100, 10, etc. inside the object) for large numbers.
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
      const radius = answer <= 10 ? 0.56 : 0.44;
      const spacing = answer <= 10 ? 1.32 : 1.06;
      const maxCols = answer <= 10 ? 5 : 6;
      const groupOffset = answer <= 10 ? 2.6 : 2.9;

      for (let i = 0; i < a; i++) {
        const leftPos = gridPosition(i, a, Math.min(a, 4), spacing * 0.92, spacing * 0.92, -groupOffset, 0);
        const endPos = gridPosition(i, answer, maxCols, spacing, spacing);
        items.push(
          makeAnimatedItem(
            theme,
            pal.a,
            radius,
            String(i + 1),
            String(i + 1),
            leftPos.clone().add(new THREE.Vector3(0, 2.5, 0)),
            leftPos,
            endPos,
            'groupA',
            i + 1
          )
        );
      }

      for (let j = 0; j < b; j++) {
        const rightPos = gridPosition(j, b, Math.min(b, 4), spacing * 0.92, spacing * 0.92, groupOffset, 0);
        const endPos = gridPosition(a + j, answer, maxCols, spacing, spacing);
        items.push(
          makeAnimatedItem(
            theme,
            pal.b,
            radius,
            String(j + 1),
            String(a + j + 1),
            rightPos.clone().add(new THREE.Vector3(0, 2.5, 0)),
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
        cameraZ: answer <= 10 ? 9.5 : 11.2,
      };
    }

    // Large Addition: value-labeled 3D objects showing the number inside!
    const left = new THREE.Vector3(-2.4, 0, 0);
    const right = new THREE.Vector3(2.4, 0, 0);
    const center = new THREE.Vector3(0, 0, 0);

    items.push(
      makeAnimatedItem(
        theme,
        pal.a,
        1.15,
        String(a),
        String(a),
        left.clone().add(new THREE.Vector3(0, 2.5, 0)),
        left,
        new THREE.Vector3(-1.55, 0.9, 0),
        'groupA',
        1
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.b,
        1.15,
        String(b),
        String(b),
        right.clone().add(new THREE.Vector3(0, 2.5, 0)),
        right,
        new THREE.Vector3(1.55, 0.9, 0),
        'groupB',
        2
      )
    );
    items.push(
      makeAnimatedItem(
        theme,
        pal.result,
        1.45,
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
      const radius = a <= 10 ? 0.54 : 0.44;
      const spacing = a <= 10 ? 1.3 : 1.05;
      const maxCols = a <= 10 ? 5 : 6;

      for (let i = 0; i < a; i++) {
        const isRemoved = i >= answer;
        const midPos = gridPosition(i, a, maxCols, spacing, spacing);
        const endPos = isRemoved
          ? midPos.clone().add(new THREE.Vector3(0, 4.2, -2.5))
          : gridPosition(i, Math.max(1, answer), maxCols, spacing, spacing);

        items.push(
          makeAnimatedItem(
            theme,
            isRemoved ? pal.removed : pal.a,
            radius,
            String(i + 1),
            isRemoved ? '−' : String(i + 1),
            midPos.clone().add(new THREE.Vector3(0, 2.5, 0)),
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
        cameraZ: a <= 10 ? 9.5 : 11.2,
      };
    }

    // Large Subtraction: value-labeled objects
    items.push(
      makeAnimatedItem(
        theme,
        pal.a,
        1.25,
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
        0.95,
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
        1.45,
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
      const radius = answer <= 12 ? 0.48 : 0.38;
      const spacingX = answer <= 12 ? 1.18 : 0.96;
      const spacingY = answer <= 12 ? 1.18 : 0.96;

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
              new THREE.Vector3(x, y + 3.2, 0),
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

    // Large Multiplication: show `a` orbs each labeled `b` inside, combining into `answer`
    const countOrbs = Math.min(a, 12);
    const radius = countOrbs <= 6 ? 0.72 : 0.56;
    const spacing = countOrbs <= 6 ? 1.65 : 1.35;
    for (let i = 0; i < countOrbs; i++) {
      const pos = gridPosition(i, countOrbs, 6, spacing, spacing, 0, 1.05);
      items.push(
        makeAnimatedItem(
          theme,
          pal.rows[i % pal.rows.length],
          radius,
          String(b),
          String(b),
          pos.clone().add(new THREE.Vector3(0, 2.8, 0)),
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
        1.35,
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
    const traySpacing = trayCount <= 4 ? 2.4 : 1.9;
    const trayRadius = trayCount <= 4 ? 0.95 : 0.76;

    // Create glowing circular trays
    for (let t = 0; t < trayCount; t++) {
      const tx = (t - (trayCount - 1) / 2) * traySpacing;
      const ringGeom = new THREE.TorusGeometry(trayRadius, 0.09, 16, 48);
      const ringMat = new THREE.MeshStandardMaterial({
        color: pal.rows[t % pal.rows.length],
        emissive: pal.rows[t % pal.rows.length],
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = Math.PI / 2.2;
      ring.position.set(tx, -1.35, 0);
      trays.push(ring);
    }

    const radius = a <= 12 ? 0.42 : 0.34;
    for (let i = 0; i < a; i++) {
      const trayIdx = i % trayCount;
      const slotInTray = Math.floor(i / trayCount);
      const tx = (trayIdx - (trayCount - 1) / 2) * traySpacing;

      // Arrange nicely inside each tray
      const localPos = gridPosition(
        slotInTray,
        answer,
        Math.min(answer, 3),
        radius * 2.15,
        radius * 2.15,
        tx,
        -0.75
      );
      const topPos = gridPosition(i, a, Math.min(a, 8), radius * 2.3, radius * 2.3, 0, 1.85);

      items.push(
        makeAnimatedItem(
          theme,
          pal.rows[trayIdx % pal.rows.length],
          radius,
          String(i + 1),
          String(slotInTray + 1),
          topPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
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

  // Large Division: big `[a]` orb splits into `b` glowing orbs each showing `[answer]`
  items.push(
    makeAnimatedItem(
      theme,
      pal.a,
      1.2,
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
  const gRadius = countGroups <= 6 ? 0.7 : 0.54;
  const gSpacing = countGroups <= 6 ? 1.65 : 1.3;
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
