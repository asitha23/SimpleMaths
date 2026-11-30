import * as THREE from 'three';
import { MathQuestion, VisualThemeId } from '../types/math';

export interface AnimatedItem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  edgeLines?: THREE.LineSegments;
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
  labelCache: Map<string, THREE.CanvasTexture>;
  dispose: () => void;
}

const PALETTES: Record<
  VisualThemeId,
  { a: number; b: number; removed: number; result: number; rows: number[] }
> = {
  glass_crystals: {
    a: 0xd10024, // deep pigeon-blood ruby red
    b: 0x0048e8, // deep royal sapphire blue
    removed: 0x64748b,
    result: 0xf59e0b, // golden citrine
    rows: [0xd10024, 0x0048e8, 0x009e5c, 0xf59e0b, 0x7c22e8, 0xe11d74],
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
  highlighted = false,
  gemColorHex?: number
): THREE.CanvasTexture {
  // 256x256 is 4x faster to rasterize and uses 4x less GPU RAM on phones
  // while remaining razor-sharp inside mobile gem sprites
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Detect if the gem itself is yellow/gold so the bold number color always contrasts sharply
  const isWarmGoldGem =
    gemColorHex === 0xf59e0b ||
    gemColorHex === 0xeab308 ||
    gemColorHex === 0xfbbf24;

  // Subtle radial pop only when highlighted (keeps the crystal glass ultra-clear!)
  if (highlighted) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      9,
      size / 2,
      size / 2,
      92
    );
    grad.addColorStop(
      0,
      isWarmGoldGem ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 215, 0, 0.58)'
    );
    grad.addColorStop(
      0.55,
      isWarmGoldGem ? 'rgba(14, 165, 233, 0.22)' : 'rgba(249, 115, 22, 0.22)'
    );
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 95, 0, Math.PI * 2);
    ctx.fill();
  }

  const fontSize =
    text.length >= 4
      ? 84
      : text.length === 3
        ? 103
        : text.length === 2
          ? 127
          : 152;
  ctx.font = `900 ${fontSize}px "Nunito", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Deep shadow for crisp 3D depth floating inside the clear crystal
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 4;

  // Extra-bold obsidian outline so the colored number pops cleanly through transparent glass
  ctx.lineWidth = highlighted ? 22 : 20;
  ctx.strokeStyle = '#030712';
  ctx.strokeText(text, size / 2, size / 2 + 4);

  // Secondary crisp inner rim for extra boldness
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 5;
  ctx.strokeStyle = highlighted
    ? isWarmGoldGem
      ? '#0369a1'
      : '#b45309'
    : isWarmGoldGem
      ? '#1e1b4b'
      : '#7c2d12';
  ctx.strokeText(text, size / 2, size / 2 + 4);

  // Bold, rich saturated vertical gradient fill
  const fillGrad = ctx.createLinearGradient(0, size * 0.22, 0, size * 0.78);
  if (isWarmGoldGem) {
    if (highlighted) {
      fillGrad.addColorStop(0, '#e0f2fe');
      fillGrad.addColorStop(0.45, '#38bdf8');
      fillGrad.addColorStop(1, '#0284c7');
    } else {
      fillGrad.addColorStop(0, '#a5f3fc');
      fillGrad.addColorStop(0.5, '#06b6d4');
      fillGrad.addColorStop(1, '#0369a1');
    }
  } else {
    if (highlighted) {
      fillGrad.addColorStop(0, '#fffbeb');
      fillGrad.addColorStop(0.42, '#fde047');
      fillGrad.addColorStop(1, '#f97316');
    } else {
      fillGrad.addColorStop(0, '#fef08a');
      fillGrad.addColorStop(0.5, '#facc15');
      fillGrad.addColorStop(1, '#ea580c');
    }
  }
  ctx.fillStyle = fillGrad;
  ctx.fillText(text, size / 2, size / 2 + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function getCachedLabelTexture(
  cache: Map<string, THREE.CanvasTexture>,
  text: string,
  highlighted = false,
  gemColorHex?: number
): THREE.CanvasTexture {
  const key = `${text}|${highlighted ? 1 : 0}|${gemColorHex ?? 0}`;
  let tex = cache.get(key);
  if (!tex) {
    tex = createLabelTexture(text, highlighted, gemColorHex);
    cache.set(key, tex);
  }
  return tex;
}

export function updateSpriteLabel(
  sprite: THREE.Sprite,
  text: string,
  highlighted = false,
  gemColorHex?: number,
  labelCache?: Map<string, THREE.CanvasTexture>
): void {
  const mat = sprite.material as THREE.SpriteMaterial;
  if (labelCache) {
    mat.map = getCachedLabelTexture(labelCache, text, highlighted, gemColorHex);
  } else {
    if (mat.map) mat.map.dispose();
    mat.map = createLabelTexture(text, highlighted, gemColorHex);
  }
  mat.needsUpdate = true;
}

function createGlowTexture(colorHex: number, inner = false): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const c = new THREE.Color(colorHex);
  const bright = c.clone().lerp(new THREE.Color(0xffffff), inner ? 0.35 : 0.14);
  const deep = c.clone().multiplyScalar(0.75);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const br = Math.round(bright.r * 255);
  const bg = Math.round(bright.g * 255);
  const bb = Math.round(bright.b * 255);
  const dr = Math.round(deep.r * 255);
  const dg = Math.round(deep.g * 255);
  const db = Math.round(deep.b * 255);

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size / 2);

  if (inner) {
    // Faceted ruby-heart internal fire glow
    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.82)`);
    grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, 0.48)`);
    grad.addColorStop(0.75, `rgba(${dr}, ${dg}, ${db}, 0.12)`);
    grad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle internal facet rays (mimics pavilion light return)
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const rayGrad = ctx.createLinearGradient(0, 0, size * 0.42, 0);
      rayGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.24)`);
      rayGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size * 0.42, -10);
      ctx.lineTo(size * 0.42, 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Wide ruby/sapphire/emerald caustic pool cast onto the dark slate rock
    grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.68)`);
    grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.38)`);
    grad.addColorStop(0.68, `rgba(${dr}, ${dg}, ${db}, 0.12)`);
    grad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle faceted caustic streaks around the pool
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      const cGrad = ctx.createLinearGradient(12, 0, size * 0.46, 0);
      cGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.16)`);
      cGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.08)`);
      cGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.moveTo(12, -3);
      ctx.lineTo(size * 0.46, -14);
      ctx.lineTo(size * 0.46, 14);
      ctx.lineTo(12, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom BufferGeometry for an authentic oval brilliant-cut gemstone
 * (flat oval table, interlocking triangular star & kite bezel crown facets,
 * thin girdle, and faceted pavilion tapering to a culet).
 * Converted to non-indexed with per-facet flat normals so studio lights
 * flash razor-sharp white crown highlights and fiery deep internal reflections.
 */
function createOvalBrilliantGemGeometry(radius: number): THREE.BufferGeometry {
  const segments = 16;
  const rx = radius * 1.24; // Classic ~1.35:1 oval gemstone aspect ratio
  const ry = radius * 0.91;
  const depth = radius * 0.96;

  const positions: number[] = [];
  const indices: number[] = [];

  const pushVertex = (x: number, y: number, z: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };

  const addRing = (
    scaleX: number,
    scaleY: number,
    z: number,
    phaseOffset: number
  ): number[] => {
    const ring: number[] = [];
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments) * Math.PI * 2 + phaseOffset;
      ring.push(
        pushVertex(
          Math.cos(theta) * rx * scaleX,
          Math.sin(theta) * ry * scaleY,
          z
        )
      );
    }
    return ring;
  };

  const halfStep = Math.PI / segments;

  // Front (+Z) to Back (-Z) rings
  const tableCenter = pushVertex(0, 0, depth * 0.42);
  const tableRing = addRing(0.56, 0.54, depth * 0.42, 0);
  const starRing = addRing(0.83, 0.82, depth * 0.25, halfStep);
  const girdleFront = addRing(1.0, 1.0, depth * 0.045, 0);
  const girdleBack = addRing(1.0, 1.0, -depth * 0.045, 0);
  const pavilionRing = addRing(0.58, 0.56, -depth * 0.36, halfStep);
  const culet = pushVertex(0, 0, -depth * 0.74);

  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;

    // 1. Flat oval table (+Z outward normal)
    indices.push(tableCenter, tableRing[i], tableRing[next]);

    // 2. Crown star & upper bezel facets (interlocking triangles)
    indices.push(tableRing[i], starRing[i], tableRing[next]);
    indices.push(tableRing[next], starRing[i], starRing[next]);

    // 3. Lower crown bezel & upper girdle facets
    indices.push(starRing[i], girdleFront[i], girdleFront[next]);
    indices.push(starRing[i], girdleFront[next], starRing[next]);

    // 4. Thin crisp girdle edge band
    indices.push(girdleFront[i], girdleBack[i], girdleBack[next]);
    indices.push(girdleFront[i], girdleBack[next], girdleFront[next]);

    // 5. Upper pavilion facets (gives deep internal geometric refraction)
    indices.push(girdleBack[i], pavilionRing[i], girdleBack[next]);
    indices.push(girdleBack[next], pavilionRing[i], pavilionRing[next]);

    // 6. Lower pavilion facets tapering to culet
    indices.push(pavilionRing[i], culet, pavilionRing[next]);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  indexed.setIndex(indices);

  // Convert to non-indexed so every single facet gets crisp, independent flat normals
  const faceted = indexed.toNonIndexed();
  indexed.dispose();
  faceted.computeVertexNormals();
  faceted.computeBoundingBox();
  faceted.computeBoundingSphere();

  return faceted;
}

function createGeometryForTheme(
  theme: VisualThemeId,
  radius: number
): THREE.BufferGeometry {
  switch (theme) {
    case 'glass_crystals':
      // Authentic oval brilliant-cut ruby/sapphire/emerald gemstone
      return createOvalBrilliantGemGeometry(radius);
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
      return createOvalBrilliantGemGeometry(radius * 1.04);
    case 'pastel_balloons':
      return new THREE.SphereGeometry(radius * 1.04, 44, 44);
  }
}

function createMaterialForTheme(
  theme: VisualThemeId,
  colorHex: number
): THREE.MeshPhysicalMaterial {
  const tint = new THREE.Color(colorHex);
  // Keep surface albedo very light so physical transmission + optical attenuation
  // create crystal-clear see-through ruby/sapphire/emerald glass without cloudiness!
  const clearSurfaceTint = tint.clone().lerp(new THREE.Color(0xffffff), 0.64);

  switch (theme) {
    case 'glass_crystals':
      return new THREE.MeshPhysicalMaterial({
        color: clearSurfaceTint,
        attenuationColor: tint,
        attenuationDistance: 1.55,
        transmission: 0.985,
        thickness: 1.35,
        ior: 1.77, // Real ruby/sapphire corundum refractive index
        roughness: 0.008,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.006,
        reflectivity: 1.0,
        envMapIntensity: 3.2,
        specularIntensity: 1.0,
        specularColor: new THREE.Color(0xffffff),
        flatShading: true,
        emissive: tint,
        emissiveIntensity: 0.07, // Low surface emissive keeps glass crystal-clear!
        transparent: true,
        opacity: 1.0,
      });

    case 'jelly_cubes':
      return new THREE.MeshPhysicalMaterial({
        color: clearSurfaceTint,
        attenuationColor: tint,
        attenuationDistance: 1.9,
        transmission: 0.97,
        thickness: 1.1,
        ior: 1.5,
        roughness: 0.015,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.01,
        emissive: tint,
        emissiveIntensity: 0.07,
        envMapIntensity: 2.6,
        transparent: true,
        opacity: 1.0,
      });

    case 'candy_orbs':
      return new THREE.MeshPhysicalMaterial({
        color: clearSurfaceTint,
        attenuationColor: tint,
        attenuationDistance: 1.75,
        transmission: 0.975,
        thickness: 1.25,
        ior: 1.62,
        roughness: 0.01,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.008,
        emissive: tint,
        emissiveIntensity: 0.07,
        iridescence: 0.3,
        iridescenceIOR: 1.38,
        envMapIntensity: 2.9,
        transparent: true,
        opacity: 1.0,
      });

    case 'starry_gems':
      return new THREE.MeshPhysicalMaterial({
        color: clearSurfaceTint,
        attenuationColor: tint,
        attenuationDistance: 1.5,
        transmission: 0.985,
        thickness: 1.35,
        ior: 1.8,
        roughness: 0.008,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.006,
        flatShading: true,
        emissive: tint,
        emissiveIntensity: 0.08,
        envMapIntensity: 3.3,
        transparent: true,
        opacity: 1.0,
      });

    case 'pastel_balloons':
      return new THREE.MeshPhysicalMaterial({
        color: tint.clone().lerp(new THREE.Color(0xffffff), 0.72),
        attenuationColor: tint,
        attenuationDistance: 2.4,
        transmission: 0.98,
        thickness: 0.75,
        ior: 1.38,
        roughness: 0.01,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.008,
        emissive: tint,
        emissiveIntensity: 0.06,
        iridescence: 0.7,
        iridescenceIOR: 1.33,
        envMapIntensity: 2.6,
        transparent: true,
        opacity: 1.0,
      });
  }
}

interface SceneResourcePool {
  geomCache: Map<string, THREE.BufferGeometry>;
  edgesCache: Map<string, THREE.EdgesGeometry>;
  haloCache: Map<string, THREE.RingGeometry>;
  glowCache: Map<string, THREE.CanvasTexture>;
  labelCache: Map<string, THREE.CanvasTexture>;
  extraGeoms: THREE.BufferGeometry[];
}

function createSceneResourcePool(): SceneResourcePool {
  return {
    geomCache: new Map(),
    edgesCache: new Map(),
    haloCache: new Map(),
    glowCache: new Map(),
    labelCache: new Map(),
    extraGeoms: [],
  };
}

function getPooledGeometry(
  pool: SceneResourcePool,
  theme: VisualThemeId,
  radius: number
): THREE.BufferGeometry {
  const key = `${theme}|${radius.toFixed(3)}`;
  let geom = pool.geomCache.get(key);
  if (!geom) {
    geom = createGeometryForTheme(theme, radius);
    pool.geomCache.set(key, geom);
  }
  return geom;
}

function getPooledEdgesGeometry(
  pool: SceneResourcePool,
  theme: VisualThemeId,
  radius: number,
  baseGeom: THREE.BufferGeometry
): THREE.EdgesGeometry {
  const key = `${theme}|${radius.toFixed(3)}`;
  let edges = pool.edgesCache.get(key);
  if (!edges) {
    edges = new THREE.EdgesGeometry(baseGeom, 14);
    pool.edgesCache.set(key, edges);
  }
  return edges;
}

function getPooledHaloGeometry(
  pool: SceneResourcePool,
  radius: number
): THREE.RingGeometry {
  const key = radius.toFixed(3);
  let halo = pool.haloCache.get(key);
  if (!halo) {
    halo = new THREE.RingGeometry(radius * 1.08, radius * 1.24, 32);
    pool.haloCache.set(key, halo);
  }
  return halo;
}

function getPooledGlowTexture(
  pool: SceneResourcePool,
  colorHex: number,
  inner: boolean
): THREE.CanvasTexture {
  const key = `${colorHex}|${inner ? 1 : 0}`;
  let tex = pool.glowCache.get(key);
  if (!tex) {
    tex = createGlowTexture(colorHex, inner);
    pool.glowCache.set(key, tex);
  }
  return tex;
}

function makeAnimatedItem(
  pool: SceneResourcePool,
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
  const geom = getPooledGeometry(pool, theme, radius);
  const mat = createMaterialForTheme(theme, colorHex);
  const mesh = new THREE.Mesh(geom, mat);
  group.add(mesh);

  // Subtle crisp facet-edge highlights on oval brilliant-cut gemstones (shared EdgesGeometry)
  const isFacetedGem = theme === 'glass_crystals' || theme === 'starry_gems';
  let edgeLines: THREE.LineSegments | undefined;
  if (isFacetedGem) {
    const edgesGeom = getPooledEdgesGeometry(pool, theme, radius, geom);
    const edgeColor = new THREE.Color(colorHex).lerp(
      new THREE.Color(0xffffff),
      0.55
    );
    const edgesMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    edgeLines = new THREE.LineSegments(edgesGeom, edgesMat);
    mesh.add(edgeLines);
  }

  // Backlit inner colored ruby-heart glow (pooled per color)
  const innerGlowMat = new THREE.SpriteMaterial({
    map: getPooledGlowTexture(pool, colorHex, true),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerGlowSprite = new THREE.Sprite(innerGlowMat);
  const innerScaleX = isFacetedGem ? radius * 2.05 : radius * 1.72;
  const innerScaleY = isFacetedGem ? radius * 1.55 : radius * 1.72;
  innerGlowSprite.scale.set(innerScaleX, innerScaleY, 1);
  innerGlowSprite.position.set(0, 0, -radius * 0.12);
  innerGlowSprite.renderOrder = 5;
  group.add(innerGlowSprite);

  // Wide outer colored ruby/sapphire/emerald/yellow caustic bloom (pooled per color)
  const glowMat = new THREE.SpriteMaterial({
    map: getPooledGlowTexture(pool, colorHex, false),
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  const glowScaleX = isFacetedGem ? radius * 3.85 : radius * 3.45;
  const glowScaleY = isFacetedGem ? radius * 3.05 : radius * 3.45;
  glowSprite.scale.set(glowScaleX, glowScaleY, 1);
  glowSprite.position.set(0, -radius * 0.18, -radius * 0.55);
  glowSprite.renderOrder = 2;
  group.add(glowSprite);

  // Expanding golden sparkle ring halo (shared RingGeometry)
  const haloGeom = getPooledHaloGeometry(pool, radius);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(haloGeom, haloMat);
  if (isFacetedGem) {
    haloMesh.scale.set(1.22, 0.92, 1);
  }
  group.add(haloMesh);

  // Crisp 256x256 bold colored floating number (pooled per text/color)
  const labelMat = new THREE.SpriteMaterial({
    map: getCachedLabelTexture(pool.labelCache, initialLabel, false, colorHex),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const labelSprite = new THREE.Sprite(labelMat);
  const spriteSize = radius * 1.54;
  labelSprite.scale.set(spriteSize, spriteSize, 1);
  labelSprite.position.set(0, 0, radius * 0.44);
  labelSprite.renderOrder = 50;
  group.add(labelSprite);

  group.position.copy(startPos);

  return {
    group,
    mesh,
    edgeLines,
    colorHex,
    innerGlowSprite,
    glowSprite,
    haloMesh,
    labelSprite,
    startPos,
    midPos,
    endPos,
    arcHeight:
      (role === 'groupA' ? 0.55 : role === 'groupB' ? -0.55 : 0.35) *
      (0.7 + Math.random() * 0.5),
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
  const pool = createSceneResourcePool();
  const items: AnimatedItem[] = [];
  const trays: THREE.Mesh[] = [];

  const addItem = (
    colorHex: number,
    radius: number,
    initialLabel: string,
    finalLabel: string,
    startPos: THREE.Vector3,
    midPos: THREE.Vector3,
    endPos: THREE.Vector3,
    role: AnimatedItem['role'],
    stepIndex: number
  ) => {
    items.push(
      makeAnimatedItem(
        pool,
        theme,
        colorHex,
        radius,
        initialLabel,
        finalLabel,
        startPos,
        midPos,
        endPos,
        role,
        stepIndex
      )
    );
  };

  const makePlan = (
    totalSteps: number,
    mode: ScenePlan['mode'],
    captionSteps: ScenePlan['captionSteps'],
    cameraZ: number
  ): ScenePlan => ({
    items,
    trays,
    totalSteps,
    mode,
    captionSteps,
    cameraZ,
    labelCache: pool.labelCache,
    dispose: () => {
      // Dispose per-item materials cleanly (shared geometries & textures disposed once below)
      items.forEach((it) => {
        (it.mesh.material as THREE.Material).dispose();
        if (it.edgeLines) {
          (it.edgeLines.material as THREE.Material).dispose();
        }
        (it.innerGlowSprite.material as THREE.Material).dispose();
        (it.glowSprite.material as THREE.Material).dispose();
        (it.haloMesh.material as THREE.Material).dispose();
        (it.labelSprite.material as THREE.Material).dispose();
      });
      trays.forEach((tray) => {
        (tray.material as THREE.Material).dispose();
      });
      pool.geomCache.forEach((g) => g.dispose());
      pool.edgesCache.forEach((g) => g.dispose());
      pool.haloCache.forEach((g) => g.dispose());
      pool.extraGeoms.forEach((g) => g.dispose());
      pool.glowCache.forEach((t) => t.dispose());
      pool.labelCache.forEach((t) => t.dispose());
    },
  });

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
        addItem(
          pal.a,
          radius,
          String(i + 1),
          String(i + 1),
          leftPos.clone().add(new THREE.Vector3(-0.6, 2.8, -1.2)),
          leftPos,
          endPos,
          'groupA',
          i + 1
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
        addItem(
          pal.b,
          radius,
          String(j + 1),
          String(a + j + 1),
          rightPos.clone().add(new THREE.Vector3(0.6, 2.8, -1.2)),
          rightPos,
          endPos,
          'groupB',
          a + j + 1
        );
      }

      return makePlan(
        answer,
        'individual',
        {
          phase1: `${a} red + ${b} blue`,
          phase2: `Bring them together!`,
          phase3: `${a} + ${b} = ${answer}`,
        },
        answer <= 10 ? 9.4 : 11.2
      );
    }

    // Large Addition: value-labeled glass orbs
    const left = new THREE.Vector3(-2.4, 0.2, 0);
    const right = new THREE.Vector3(2.4, 0.2, 0);
    const center = new THREE.Vector3(0, 0, 0);

    addItem(
      pal.a,
      1.18,
      String(a),
      String(a),
      left.clone().add(new THREE.Vector3(0, 2.6, 0)),
      left,
      new THREE.Vector3(-1.55, 0.95, 0),
      'groupA',
      1
    );
    addItem(
      pal.b,
      1.18,
      String(b),
      String(b),
      right.clone().add(new THREE.Vector3(0, 2.6, 0)),
      right,
      new THREE.Vector3(1.55, 0.95, 0),
      'groupB',
      2
    );
    addItem(
      pal.result,
      1.48,
      String(answer),
      String(answer),
      center.clone().add(new THREE.Vector3(0, -3.5, 0)),
      center.clone().add(new THREE.Vector3(0, -3.5, 0)),
      new THREE.Vector3(0, -1.25, 0.4),
      'result',
      3
    );

    return makePlan(
      3,
      'value_labeled',
      {
        phase1: `Start with ${a} and ${b}`,
        phase2: `Combine ${a} + ${b}`,
        phase3: `${a} + ${b} = ${answer}`,
      },
      9.5
    );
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

        addItem(
          isRemoved ? pal.removed : pal.a,
          radius,
          String(i + 1),
          isRemoved ? '−' : String(i + 1),
          midPos.clone().add(new THREE.Vector3(0, 2.6, -1)),
          midPos,
          endPos,
          isRemoved ? 'removed' : 'groupA',
          isRemoved ? 0 : i + 1
        );
      }

      return makePlan(
        answer,
        'individual',
        {
          phase1: `Start with ${a}`,
          phase2: `Take away ${b}!`,
          phase3: `${a} − ${b} = ${answer} left`,
        },
        a <= 10 ? 9.4 : 11.2
      );
    }

    // Large Subtraction
    addItem(
      pal.a,
      1.28,
      String(a),
      String(a),
      new THREE.Vector3(0, 2.8, 0),
      new THREE.Vector3(0, 0.7, 0),
      new THREE.Vector3(-2.0, 0.9, 0),
      'groupA',
      1
    );
    addItem(
      pal.removed,
      0.96,
      `-${b}`,
      `-${b}`,
      new THREE.Vector3(0, 0.7, 0),
      new THREE.Vector3(2.2, 0.9, 0),
      new THREE.Vector3(3.4, 3.8, -2),
      'removed',
      0
    );
    addItem(
      pal.result,
      1.48,
      String(answer),
      String(answer),
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, -1.0, 0.4),
      'result',
      2
    );

    return makePlan(
      2,
      'value_labeled',
      {
        phase1: `Start with ${a}`,
        phase2: `Take away ${b}`,
        phase3: `${a} − ${b} = ${answer}`,
      },
      9.5
    );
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
          addItem(
            rowColor,
            radius,
            String(c + 1),
            String(count),
            new THREE.Vector3(x, y + 3.2, -1),
            midPos,
            endPos,
            'groupA',
            count
          );
        }
      }

      return makePlan(
        answer,
        'individual',
        {
          phase1: `${a} groups of ${b}`,
          phase2: `Line up the ${a} × ${b} grid!`,
          phase3: `${a} × ${b} = ${answer}`,
        },
        answer <= 12 ? 10 : 12
      );
    }

    // Large Multiplication
    const countOrbs = Math.min(a, 12);
    const radius = countOrbs <= 6 ? 0.74 : 0.58;
    const spacing = countOrbs <= 6 ? 1.68 : 1.38;
    for (let i = 0; i < countOrbs; i++) {
      const pos = gridPosition(i, countOrbs, 6, spacing, spacing, 0, 1.05);
      addItem(
        pal.rows[i % pal.rows.length],
        radius,
        String(b),
        String(b),
        pos.clone().add(new THREE.Vector3(0, 2.8, -1)),
        pos,
        pos,
        'groupA',
        i + 1
      );
    }
    addItem(
      pal.result,
      1.38,
      String(answer),
      String(answer),
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, -3.5, 0),
      new THREE.Vector3(0, -1.65, 0.4),
      'result',
      countOrbs + 1
    );

    return makePlan(
      countOrbs + 1,
      'value_labeled',
      {
        phase1: `${a} groups of ${b}`,
        phase2: `Add ${b} together ${a} times!`,
        phase3: `${a} × ${b} = ${answer}`,
      },
      11.2
    );
  }

  // ---------------------------------------------------------
  // 4. DIVISION
  // ---------------------------------------------------------
  if (a <= 24) {
    const trayCount = b;
    const traySpacing = trayCount <= 4 ? 2.45 : 1.92;
    const trayRadius = trayCount <= 4 ? 0.96 : 0.78;
    // Share a single TorusGeometry across all division trays
    const sharedRingGeom = new THREE.TorusGeometry(trayRadius, 0.1, 16, 44);
    pool.extraGeoms.push(sharedRingGeom);

    for (let t = 0; t < trayCount; t++) {
      const tx = (t - (trayCount - 1) / 2) * traySpacing;
      const ringColor = new THREE.Color(pal.rows[t % pal.rows.length]);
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
      const ring = new THREE.Mesh(sharedRingGeom, ringMat);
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

      addItem(
        pal.rows[trayIdx % pal.rows.length],
        radius,
        String(i + 1),
        String(slotInTray + 1),
        topPos.clone().add(new THREE.Vector3(0, 2.2, -1)),
        topPos,
        localPos,
        trayIdx === 0 ? 'groupA' : 'groupB',
        trayIdx === 0 ? slotInTray + 1 : 0
      );
    }

    return makePlan(
      answer,
      'individual',
      {
        phase1: `Share ${a} equally into ${b} groups`,
        phase2: `Deal 1 by 1 into each ring!`,
        phase3: `${a} ÷ ${b} = ${answer} in each group`,
      },
      trayCount <= 4 ? 10.5 : 12.2
    );
  }

  // Large Division
  addItem(
    pal.a,
    1.22,
    String(a),
    String(a),
    new THREE.Vector3(0, 3.0, 0),
    new THREE.Vector3(0, 1.55, 0),
    new THREE.Vector3(0, 1.65, 0),
    'groupA',
    1
  );

  const countGroups = Math.min(b, 12);
  const gRadius = countGroups <= 6 ? 0.72 : 0.56;
  const gSpacing = countGroups <= 6 ? 1.68 : 1.34;
  for (let i = 0; i < countGroups; i++) {
    const pos = gridPosition(i, countGroups, 6, gSpacing, gSpacing, 0, -1.1);
    addItem(
      pal.rows[i % pal.rows.length],
      gRadius,
      String(answer),
      String(answer),
      new THREE.Vector3(0, 1.55, 0),
      new THREE.Vector3(0, 1.55, 0),
      pos,
      'result',
      i + 2
    );
  }

  return makePlan(
    countGroups + 1,
    'value_labeled',
    {
      phase1: `Split ${a} into ${b} equal groups`,
      phase2: `Each group gets ${answer}!`,
      phase3: `${a} ÷ ${b} = ${answer}`,
    },
    11.2
  );
}
