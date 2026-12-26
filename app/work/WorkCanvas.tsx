"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, ChromaticAberration } from "@react-three/postprocessing";
import { BlendFunction, ChromaticAberrationEffect } from "postprocessing";
import * as THREE from "three";
import { PROJECTS, type ProjectEntry } from "@/data/projects";
import { WORK_CONFIG } from "./workConfig";
import {
  cardFragmentShader,
  cardVertexShader,
  dustFragmentShader,
  dustVertexShader,
} from "./shaders";

export interface FocusedCardInfo {
  project: ProjectEntry;
  index: number;
  screenRect: { x: number; y: number; w: number; h: number } | null;
  isHovered: boolean;
  hoverAmount: number;
}

export type CardRectMap = Record<
  string,
  { x: number; y: number; w: number; h: number }
>;

interface WorkCanvasProps {
  reducedMotion: boolean;
  paused?: boolean;
  jumpTargetIndex: number | null;
  onJumpComplete: () => void;
  onFocusChange: (info: FocusedCardInfo) => void;
  onSelectProject: (slug: string) => void;
  visibleRectsRef?: React.MutableRefObject<CardRectMap>;
}

interface SlotState {
  key: string;
  col: number;
  row: number;
  wx: number;
  wy: number;
  projectIndex: number;
  focusValue: number;
  hoverValue: number;
  hoverUvX: number;
  hoverUvY: number;
  rippleTime: number;
  entrySplit: number;
  wasHovered: boolean;
}

interface HitResult {
  index: number;
  uvX: number;
  uvY: number;
}

function getProjectIndex(col: number, row: number): number {
  const n = PROJECTS.length;
  return (((col * 3 + row * 5) % n) + n) % n;
}

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const hitRaycaster = new THREE.Raycaster();
const hitNdc = new THREE.Vector2();
const hitSphereCenter = new THREE.Vector3();
const hitSpherePoint = new THREE.Vector3();
const hitPlanePoint = new THREE.Vector3();
const hitFlatPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hitSphere = new THREE.Sphere(hitSphereCenter, 1);

function hitTestBentGrid(
  camera: THREE.Camera,
  states: SlotState[],
  ndcX: number,
  ndcY: number,
  radius: number,
  curveMix: number,
  cardW: number,
  cardH: number
): HitResult {
  hitNdc.set(ndcX, ndcY);
  hitRaycaster.setFromCamera(hitNdc, camera);

  let targetX = 0;
  let targetY = 0;

  const hasPlaneHit =
    hitRaycaster.ray.intersectPlane(hitFlatPlane, hitPlanePoint) !== null;

  if (curveMix > 0.001) {
    hitSphereCenter.set(0, 0, -radius);
    hitSphere.radius = radius;
    const hit = hitRaycaster.ray.intersectSphere(hitSphere, hitSpherePoint);
    if (hit) {
      const phi = Math.asin(THREE.MathUtils.clamp(hit.y / radius, -1, 1));
      const theta = Math.atan2(hit.x, hit.z + radius);
      const sx = radius * theta;
      const sy = radius * phi;
      if (hasPlaneHit) {
        targetX = THREE.MathUtils.lerp(hitPlanePoint.x, sx, curveMix);
        targetY = THREE.MathUtils.lerp(hitPlanePoint.y, sy, curveMix);
      } else {
        targetX = sx;
        targetY = sy;
      }
    } else if (hasPlaneHit) {
      targetX = hitPlanePoint.x;
      targetY = hitPlanePoint.y;
    } else {
      return { index: -1, uvX: 0.5, uvY: 0.5 };
    }
  } else if (hasPlaneHit) {
    targetX = hitPlanePoint.x;
    targetY = hitPlanePoint.y;
  } else {
    return { index: -1, uvX: 0.5, uvY: 0.5 };
  }

  for (let i = 0; i < states.length; i++) {
    const st = states[i];
    const halfW = cardW * 0.5;
    const halfH = cardH * 0.5;
    const dx = targetX - st.wx;
    const dy = targetY - st.wy;
    if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) {
      return {
        index: i,
        uvX: THREE.MathUtils.clamp((dx + halfW) / cardW, 0, 1),
        uvY: THREE.MathUtils.clamp((dy + halfH) / cardH, 0, 1),
      };
    }
  }
  return { index: -1, uvX: 0.5, uvY: 0.5 };
}

/** Map a flat world point (px, py, pz) onto the sphere of radius R (matching cardVertexShader) */
function mapWorldToSphere(
  px: number,
  py: number,
  pz: number,
  R: number,
  curveMix: number,
  out: THREE.Vector3
) {
  if (curveMix <= 0.001) {
    out.set(px, py, pz);
    return out;
  }
  const theta = px / R;
  const phi = THREE.MathUtils.clamp(py / R, -1.45, 1.45);
  const sx = R * Math.sin(theta) * Math.cos(phi);
  const sy = R * Math.sin(phi);
  const sz = R * Math.cos(theta) * Math.cos(phi) - R + pz;

  out.set(
    THREE.MathUtils.lerp(px, sx, curveMix),
    THREE.MathUtils.lerp(py, sy, curveMix),
    THREE.MathUtils.lerp(pz, sz, curveMix)
  );
  return out;
}

function DustParticles({
  reducedMotion,
  isMobile,
}: {
  reducedMotion: boolean;
  isMobile: boolean;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const { geometry, uniforms } = useMemo(() => {
    const count = isMobile
      ? WORK_CONFIG.particles.mobileCount
      : WORK_CONFIG.particles.count;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (seededNoise(i * 5 + 1) - 0.5) * 18;
      positions[i * 3 + 1] = (seededNoise(i * 5 + 2) - 0.5) * 11;
      positions[i * 3 + 2] = -0.5 + seededNoise(i * 5 + 3) * 2.5;
      sizes[i] = 1.6 + seededNoise(i * 5 + 4) * 4.2;
      alphas[i] = 0.08 + seededNoise(i * 5 + 5) * 0.22;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));

    const maxDpr = isMobile
      ? WORK_CONFIG.rendering.mobileMaxDpr
      : WORK_CONFIG.rendering.maxDpr;

    return {
      geometry: geom,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: {
          value: Math.min(window.devicePixelRatio || 1, maxDpr),
        },
      },
    };
  }, [isMobile]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(({ clock }) => {
    if (matRef.current && !reducedMotion) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  if (reducedMotion) return null;

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        vertexShader={dustVertexShader}
        fragmentShader={dustFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function createCardUniforms(reducedMotion: boolean) {
  return {
    uTexture: { value: null as THREE.Texture | null },
    uHasTexture: { value: 0 },
    uFocus: { value: 0 },
    uHover: { value: 0 },
    uHoverUv: { value: new THREE.Vector2(0.5, 0.5) },
    uRippleTime: { value: 0 },
    uEntrySplit: { value: 0 },
    uAccent: { value: new THREE.Color("#ffffff") },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uViewportWidth: { value: 10 },
    uRadius: { value: 8 },
    uCurve: { value: WORK_CONFIG.curve.uCurve },
    uBendStrength: { value: WORK_CONFIG.velocity.bendStrength },
    uWaveFreq: { value: WORK_CONFIG.velocity.waveFreq },
    uDepthDarken: { value: WORK_CONFIG.curve.depthDarken },
    uLiftZ: { value: WORK_CONFIG.hover.liftZ },
    uHoverScale: { value: WORK_CONFIG.hover.scale },
    uTiltMax: { value: (WORK_CONFIG.hover.tiltDeg * Math.PI) / 180 },
    uRippleVertexAmp: { value: WORK_CONFIG.hover.rippleVertexAmp },
    uRippleUvAmp: { value: WORK_CONFIG.hover.rippleUvAmp },
    uRippleFreq: { value: WORK_CONFIG.hover.rippleFreq },
    uImageZoom: { value: WORK_CONFIG.hover.imageZoom },
    uSpotlightRadius: { value: WORK_CONFIG.hover.spotlightRadius },
    uSpotlightIntensity: { value: WORK_CONFIG.hover.spotlightIntensity },
    uDimBrightness: { value: WORK_CONFIG.hover.dimBrightness },
    uDimDesaturate: { value: WORK_CONFIG.hover.dimDesaturate },
    uCardAspect: { value: WORK_CONFIG.aspectRatio },
    uTexAspect: { value: WORK_CONFIG.aspectRatio },
    uRippleEnabled: { value: 1 },
    uTime: { value: 0 },
    uReducedMotion: { value: reducedMotion ? 1 : 0 },
  };
}

function InfiniteGridScene({
  reducedMotion,
  jumpTargetIndex,
  onJumpComplete,
  onFocusChange,
  onSelectProject,
  visibleRectsRef,
}: WorkCanvasProps) {
  const { camera, size, gl } = useThree();
  const aberrationRef = useRef<ChromaticAberrationEffect>(null);

  const isMobileViewport = size.width < 640;

  // 24x18 segments on mobile, 48x32 on tablet/desktop
  const sharedGeometry = useMemo(
    () =>
      new THREE.PlaneGeometry(
        1,
        1,
        isMobileViewport
          ? WORK_CONFIG.rendering.mobileSubdivisionsX
          : WORK_CONFIG.rendering.subdivisionsX,
        isMobileViewport
          ? WORK_CONFIG.rendering.mobileSubdivisionsY
          : WORK_CONFIG.rendering.subdivisionsY
      ),
    [isMobileViewport]
  );

  useEffect(() => {
    return () => sharedGeometry.dispose();
  }, [sharedGeometry]);

  const gridMetrics = useMemo(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const vFovRad = (persp.fov * Math.PI) / 180;
    const visibleHeight = 2 * Math.tan(vFovRad / 2) * WORK_CONFIG.rendering.cameraZ;
    const visibleWidth = visibleHeight * (size.width / Math.max(1, size.height));

    const isMobile = size.width < 640;
    const isLandscapePhone = size.width >= 640 && size.height < 500;
    const isTablet = size.width >= 640 && size.width < 1024;
    const fullCols = isMobile
      ? WORK_CONFIG.columns.mobile
      : isTablet
      ? WORK_CONFIG.columns.tablet
      : WORK_CONFIG.columns.desktop;

    const gap = isMobile ? WORK_CONFIG.mobileGap : WORK_CONFIG.gap;
    const cardAspect = isMobile
      ? WORK_CONFIG.mobileAspectRatio
      : WORK_CONFIG.aspectRatio;
    const cardWidth = isMobile
      ? visibleWidth * WORK_CONFIG.mobileWidthFraction
      : isLandscapePhone
      ? Math.min(
          (visibleWidth * 0.92) / fullCols - gap * 0.5,
          visibleHeight * 0.54 * cardAspect
        )
      : (visibleWidth * 0.98) / fullCols - gap * 0.55;
    const cardHeight = cardWidth / cardAspect;
    const cellW = cardWidth + gap;
    const cellH = cardHeight + gap;
    const centerOffsetY = isMobile ? WORK_CONFIG.mobileOffsetY : 0;

    const pool = isMobile
      ? WORK_CONFIG.pool.mobile
      : isTablet
      ? WORK_CONFIG.pool.tablet
      : WORK_CONFIG.pool.desktop;

    return {
      isMobile,
      visibleWidth,
      visibleHeight,
      cardWidth,
      cardHeight,
      cardAspect,
      cellW,
      cellH,
      centerOffsetY,
      poolCols: pool.cols,
      poolRows: pool.rows,
    };
  }, [camera, size.width, size.height]);

  const textureCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const loadingSetRef = useRef<Set<string>>(new Set());
  const loaderRef = useRef<THREE.TextureLoader | null>(null);

  useEffect(() => {
    loaderRef.current = new THREE.TextureLoader();
    const cache = textureCacheRef.current;
    return () => {
      cache.forEach((tex) => tex.dispose());
      cache.clear();
    };
  }, []);

  const ensureTexture = (url: string, material: THREE.ShaderMaterial) => {
    const cached = textureCacheRef.current.get(url);
    if (cached) {
      if (material.uniforms.uTexture.value !== cached) {
        material.uniforms.uTexture.value = cached;
        material.uniforms.uHasTexture.value = 1;
      }
      return;
    }
    if (loadingSetRef.current.has(url) || !loaderRef.current) return;
    loadingSetRef.current.add(url);
    loaderRef.current.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = gridMetrics.isMobile
        ? 1
        : Math.min(4, gl.capabilities.getMaxAnisotropy());
      textureCacheRef.current.set(url, tex);
      loadingSetRef.current.delete(url);
    });
  };

  const slotCount = gridMetrics.poolRows * gridMetrics.poolCols;
  const slotIndices = useMemo(
    () => Array.from({ length: slotCount }, (_, i) => i),
    [slotCount]
  );

  const slotStatesRef = useRef<SlotState[]>([]);
  const slotMeshesRef = useRef<Array<THREE.Mesh | null>>([]);

  useEffect(() => {
    const nextStates: SlotState[] = [];
    for (let r = 0; r < gridMetrics.poolRows; r++) {
      for (let c = 0; c < gridMetrics.poolCols; c++) {
        nextStates.push({
          key: `${r}-${c}`,
          col: c - Math.floor(gridMetrics.poolCols / 2),
          row: r - Math.floor(gridMetrics.poolRows / 2),
          wx: 0,
          wy: 0,
          projectIndex: 0,
          focusValue: 0,
          hoverValue: 0,
          hoverUvX: 0.5,
          hoverUvY: 0.5,
          rippleTime: 0,
          entrySplit: 0,
          wasHovered: false,
        });
      }
    }
    slotStatesRef.current = nextStates;
  }, [gridMetrics.poolCols, gridMetrics.poolRows]);

  const scrollRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    smoothVx: 0,
    smoothVy: 0,
    dragging: false,
    dragDistance: 0,
    lastX: 0,
    lastY: 0,
    ndcX: 0,
    ndcY: 0,
    pointerInside: false,
    isTouch: false,
    camYaw: 0,
    camPitch: 0,
    scrollTighten: 0,
    currentRadius: 8,
  });

  useEffect(() => {
    scrollRef.current.isTouch = window.matchMedia("(pointer: coarse)").matches;
  }, []);

  useEffect(() => {
    if (jumpTargetIndex === null) return;
    const { cellW, cellH } = gridMetrics;
    const currentCol = Math.round(-scrollRef.current.x / cellW);
    const currentRow = Math.round(-scrollRef.current.y / cellH);

    let bestCol = currentCol;
    let bestRow = currentRow;
    let bestDist = Infinity;

    for (let dr = -4; dr <= 4; dr++) {
      for (let dc = -4; dc <= 4; dc++) {
        const c = currentCol + dc;
        const r = currentRow + dr;
        if (getProjectIndex(c, r) === jumpTargetIndex) {
          const d = dc * dc + dr * dr;
          if (d < bestDist) {
            bestDist = d;
            bestCol = c;
            bestRow = r;
          }
        }
      }
    }

    const targetX = -bestCol * cellW;
    const targetY = -bestRow * cellH;
    scrollRef.current.vx = (targetX - scrollRef.current.x) * 0.14;
    scrollRef.current.vy = (targetY - scrollRef.current.y) * 0.14;
    onJumpComplete();
  }, [jumpTargetIndex, gridMetrics, onJumpComplete]);

  useEffect(() => {
    const dom = gl.domElement;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;
      scrollRef.current.pointerInside = inside;
      if (inside && rect.width > 0 && rect.height > 0) {
        scrollRef.current.ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
        scrollRef.current.ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = scrollRef.current;
      const maxV = WORK_CONFIG.velocity.maxSpeed;
      s.vx = THREE.MathUtils.clamp(
        s.vx - e.deltaX * WORK_CONFIG.inertia.wheelSpeed,
        -maxV,
        maxV
      );
      s.vy = THREE.MathUtils.clamp(
        s.vy + e.deltaY * WORK_CONFIG.inertia.wheelSpeed,
        -maxV,
        maxV
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      scrollRef.current.isTouch = e.pointerType === "touch";
      updateNdc(e.clientX, e.clientY);
      const s = scrollRef.current;
      s.dragging = true;
      s.dragDistance = 0;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        scrollRef.current.isTouch = false;
      }
      updateNdc(e.clientX, e.clientY);
      const s = scrollRef.current;
      if (!s.dragging) return;
      const dx = e.clientX - s.lastX;
      const dy = e.clientY - s.lastY;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      s.dragDistance += Math.hypot(dx, dy);
      const maxV = WORK_CONFIG.velocity.maxSpeed;
      const instVx = THREE.MathUtils.clamp(
        dx * WORK_CONFIG.inertia.dragSpeed,
        -maxV,
        maxV
      );
      const instVy = THREE.MathUtils.clamp(
        -dy * WORK_CONFIG.inertia.dragSpeed,
        -maxV,
        maxV
      );
      s.vx += (instVx - s.vx) * 0.45;
      s.vy += (instVy - s.vy) * 0.45;
      s.x += dx * 0.0052;
      s.y -= dy * 0.0052;
    };

    const onPointerUp = (e: PointerEvent) => {
      const s = scrollRef.current;
      const wasClick = s.dragging && s.dragDistance <= 8;
      s.dragging = false;

      if (wasClick) {
        updateNdc(e.clientX, e.clientY);
        const curveMix = reducedMotion
          ? 0
          : gridMetrics.isMobile
          ? WORK_CONFIG.curve.mobileUCurve
          : WORK_CONFIG.curve.uCurve;
        const hit = hitTestBentGrid(
          camera,
          slotStatesRef.current,
          s.ndcX,
          s.ndcY,
          s.currentRadius,
          curveMix,
          gridMetrics.cardWidth,
          gridMetrics.cardHeight
        );
        if (hit.index !== -1) {
          const slot = slotStatesRef.current[hit.index];
          if (slot) {
            onSelectProject(PROJECTS[slot.projectIndex].slug);
          }
        }
      }
    };

    const onPointerLeave = () => {
      scrollRef.current.pointerInside = false;
    };

    dom.addEventListener("wheel", onWheel, { passive: false });
    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      dom.removeEventListener("wheel", onWheel);
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [
    camera,
    gl,
    gridMetrics.cardWidth,
    gridMetrics.cardHeight,
    gridMetrics.isMobile,
    onSelectProject,
    reducedMotion,
  ]);

  const scratchCorner = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const s = scrollRef.current;
    const {
      visibleWidth,
      cellW,
      cellH,
      centerOffsetY,
      cardWidth,
      cardHeight,
      poolCols,
      poolRows,
    } = gridMetrics;

    if (!s.dragging) {
      s.x += s.vx * (dt * 60);
      s.y += s.vy * (dt * 60);
      const friction = Math.pow(WORK_CONFIG.inertia.friction, dt * 60);
      s.vx *= friction;
      s.vy *= friction;

      const speed = Math.hypot(s.vx, s.vy);
      if (speed < WORK_CONFIG.inertia.snapThreshold * 8) {
        const snapX = Math.round(s.x / cellW) * cellW;
        const snapY = Math.round(s.y / cellH) * cellH;
        const alpha = 1 - Math.exp(-WORK_CONFIG.inertia.snapStrength * 60 * dt);
        s.x += (snapX - s.x) * alpha;
        s.y += (snapY - s.y) * alpha;
      }
    }

    const clampedVx = THREE.MathUtils.clamp(
      s.vx,
      -WORK_CONFIG.velocity.maxSpeed,
      WORK_CONFIG.velocity.maxSpeed
    );
    const clampedVy = THREE.MathUtils.clamp(
      s.vy,
      -WORK_CONFIG.velocity.maxSpeed,
      WORK_CONFIG.velocity.maxSpeed
    );
    const smoothAlpha = 1 - Math.exp(-10 * dt);
    s.smoothVx += (clampedVx - s.smoothVx) * smoothAlpha;
    s.smoothVy += (clampedVy - s.smoothVy) * smoothAlpha;
    const scrollSpeed = Math.hypot(s.smoothVx, s.smoothVy);

    const speedRatio = Math.min(1, scrollSpeed / WORK_CONFIG.velocity.maxSpeed);
    const targetTighten = reducedMotion
      ? 0
      : speedRatio * WORK_CONFIG.curve.scrollTighten;
    s.scrollTighten +=
      (targetTighten - s.scrollTighten) * (1 - Math.exp(-8 * dt));

    const baseRadius =
      visibleWidth *
      (gridMetrics.isMobile
        ? WORK_CONFIG.curve.mobileRadiusFactor
        : WORK_CONFIG.curve.radiusFactor);
    const currentRadius = baseRadius * (1 - s.scrollTighten);
    s.currentRadius = currentRadius;

    // Camera parallax (disabled on touch/mobile)
    const camAlpha = 1 - Math.exp(-5.5 * dt);
    const targetYaw =
      reducedMotion || !s.pointerInside || s.isTouch || gridMetrics.isMobile
        ? 0
        : s.ndcX * WORK_CONFIG.rendering.parallaxAngle;
    const targetPitch =
      reducedMotion || !s.pointerInside || s.isTouch || gridMetrics.isMobile
        ? 0
        : s.ndcY * WORK_CONFIG.rendering.parallaxAngle * 0.7;
    s.camYaw += (targetYaw - s.camYaw) * camAlpha;
    s.camPitch += (targetPitch - s.camPitch) * camAlpha;

    const camDist = WORK_CONFIG.rendering.cameraZ;
    camera.position.set(
      Math.sin(s.camYaw) * Math.cos(s.camPitch) * camDist,
      Math.sin(s.camPitch) * camDist,
      Math.cos(s.camYaw) * Math.cos(s.camPitch) * camDist
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const totalSpanW = poolCols * cellW;
    const totalSpanH = poolRows * cellH;
    const elapsed = clock.getElapsedTime();
    const effectiveCurve = reducedMotion
      ? 0
      : gridMetrics.isMobile
      ? WORK_CONFIG.curve.mobileUCurve
      : WORK_CONFIG.curve.uCurve;

    let centerIdx = -1;
    let minDist = Infinity;

    const states = slotStatesRef.current;
    for (let idx = 0; idx < states.length; idx++) {
      const slot = states[idx];
      const mesh = slotMeshesRef.current[idx];
      if (!mesh) continue;
      const material = mesh.material as THREE.ShaderMaterial;

      // Wrap positions infinitely in X and Y
      let wx = slot.col * cellW + s.x;
      let wy = slot.row * cellH + s.y + centerOffsetY;

      while (wx < -totalSpanW / 2) {
        slot.col += poolCols;
        wx += totalSpanW;
      }
      while (wx > totalSpanW / 2) {
        slot.col -= poolCols;
        wx -= totalSpanW;
      }
      while (wy < -totalSpanH / 2 + centerOffsetY) {
        slot.row += poolRows;
        wy += totalSpanH;
      }
      while (wy > totalSpanH / 2 + centerOffsetY) {
        slot.row -= poolRows;
        wy -= totalSpanH;
      }

      slot.wx = wx;
      slot.wy = wy;
      mesh.position.set(wx, wy, 0);
      mesh.scale.set(cardWidth, cardHeight, 1);

      const pIdx = getProjectIndex(slot.col, slot.row);
      slot.projectIndex = pIdx;
      const project = PROJECTS[pIdx];

      ensureTexture(project.image, material);
      material.uniforms.uAccent.value.set(project.accent);
      material.uniforms.uVelocity.value.set(s.smoothVx, s.smoothVy);
      material.uniforms.uViewportWidth.value = visibleWidth;
      material.uniforms.uRadius.value = currentRadius;
      material.uniforms.uCurve.value = effectiveCurve;
      material.uniforms.uDepthDarken.value = WORK_CONFIG.curve.depthDarken;
      material.uniforms.uCardAspect.value = gridMetrics.cardAspect;
      material.uniforms.uTexAspect.value = WORK_CONFIG.aspectRatio;
      material.uniforms.uRippleEnabled.value =
        gridMetrics.isMobile || s.isTouch ? 0 : 1;
      material.uniforms.uTiltMax.value =
        gridMetrics.isMobile || s.isTouch
          ? 0
          : (WORK_CONFIG.hover.tiltDeg * Math.PI) / 180;
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;

      const dist = Math.hypot(wx, wy - centerOffsetY);
      if (dist < minDist) {
        minDist = dist;
        centerIdx = idx;
      }
    }

    // Disable hover while dragging; on touch devices, lift & glow the centered card
    const hit: HitResult =
      !s.dragging && !s.isTouch && s.pointerInside
        ? hitTestBentGrid(
            camera,
            states,
            s.ndcX,
            s.ndcY,
            currentRadius,
            effectiveCurve,
            cardWidth,
            cardHeight
          )
        : { index: -1, uvX: 0.5, uvY: 0.5 };

    const activeIdx = hit.index !== -1 ? hit.index : centerIdx;
    const hoverTargetIdx =
      s.dragging || reducedMotion
        ? -1
        : s.isTouch
        ? centerIdx
        : hit.index;

    const focusAlpha = 1 - Math.exp(-WORK_CONFIG.hover.easeSpeed * dt);
    const hoverAlpha = 1 - Math.exp(-WORK_CONFIG.hover.easeSpeed * dt);
    const uvAlpha = 1 - Math.exp(-14 * dt);
    const splitDecay = Math.exp(-9 * dt);

    for (let idx = 0; idx < states.length; idx++) {
      const slot = states[idx];
      const mesh = slotMeshesRef.current[idx];
      if (!mesh) continue;
      const material = mesh.material as THREE.ShaderMaterial;

      const isFocused = idx === activeIdx;
      const isHoveredNow = idx === hoverTargetIdx;

      if (isHoveredNow && !slot.wasHovered) {
        slot.rippleTime = 0;
        slot.entrySplit = WORK_CONFIG.hover.entryAberration;
        slot.hoverUvX = s.isTouch ? 0.5 : hit.uvX;
        slot.hoverUvY = s.isTouch ? 0.5 : hit.uvY;
      }
      slot.wasHovered = isHoveredNow;

      if (isHoveredNow) {
        const targetUvX = s.isTouch ? 0.5 : hit.uvX;
        const targetUvY = s.isTouch ? 0.5 : hit.uvY;
        slot.hoverUvX += (targetUvX - slot.hoverUvX) * uvAlpha;
        slot.hoverUvY += (targetUvY - slot.hoverUvY) * uvAlpha;
      }

      slot.rippleTime += dt;
      slot.entrySplit *= splitDecay;

      const targetFocus = isFocused ? 1 : 0;
      const targetHover = isHoveredNow ? 1 : 0;
      slot.focusValue += (targetFocus - slot.focusValue) * focusAlpha;
      slot.hoverValue += (targetHover - slot.hoverValue) * hoverAlpha;

      material.uniforms.uFocus.value = slot.focusValue;
      material.uniforms.uHover.value = slot.hoverValue;
      material.uniforms.uHoverUv.value.set(slot.hoverUvX, slot.hoverUvY);
      material.uniforms.uRippleTime.value = slot.rippleTime;
      material.uniforms.uEntrySplit.value = slot.entrySplit;
    }

    if (aberrationRef.current) {
      if (reducedMotion) {
        aberrationRef.current.offset.set(0, 0);
      } else {
        const amount =
          WORK_CONFIG.aberration.rest +
          scrollSpeed * WORK_CONFIG.aberration.velocityBoost;
        aberrationRef.current.offset.set(amount, amount * 0.65);
      }
    }

    // Project visible cards to screen rects for smooth SPHERE -> INDEX morph
    if (visibleRectsRef) {
      const nextMap: CardRectMap = {};
      const halfW = cardWidth / 2;
      const halfH = cardHeight / 2;
      for (let idx = 0; idx < states.length; idx++) {
        const st = states[idx];
        const proj = PROJECTS[st.projectIndex];
        if (!proj) continue;
        mapWorldToSphere(
          st.wx - halfW,
          st.wy + halfH,
          0,
          currentRadius,
          effectiveCurve,
          scratchCorner
        ).project(camera);
        const lx = (scratchCorner.x * 0.5 + 0.5) * size.width;
        const ty = (-scratchCorner.y * 0.5 + 0.5) * size.height;

        mapWorldToSphere(
          st.wx + halfW,
          st.wy - halfH,
          0,
          currentRadius,
          effectiveCurve,
          scratchCorner
        ).project(camera);
        const rx = (scratchCorner.x * 0.5 + 0.5) * size.width;
        const by = (-scratchCorner.y * 0.5 + 0.5) * size.height;

        if (rx > 0 && lx < size.width && by > 0 && ty < size.height) {
          nextMap[proj.slug] = {
            x: lx,
            y: ty,
            w: Math.max(0, rx - lx),
            h: Math.max(0, by - ty),
          };
        }
      }
      visibleRectsRef.current = nextMap;
    }

    // Project bent corners (including hover scale & lift) onto screen space for corner brackets
    if (activeIdx !== -1) {
      const activeSlot = states[activeIdx];
      if (activeSlot) {
        const hoverAmt = reducedMotion ? 0 : activeSlot.hoverValue;
        const cardScale = THREE.MathUtils.lerp(1, WORK_CONFIG.hover.scale, hoverAmt);
        const liftZ = WORK_CONFIG.hover.liftZ * hoverAmt;

        const wx = activeSlot.wx;
        const wy = activeSlot.wy;
        const halfW = (cardWidth * cardScale) / 2;
        const halfH = (cardHeight * cardScale) / 2;

        const corners: Array<[number, number]> = [
          [wx - halfW, wy + halfH],
          [wx + halfW, wy + halfH],
          [wx - halfW, wy - halfH],
          [wx + halfW, wy - halfH],
        ];

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        for (const [cx, cy] of corners) {
          mapWorldToSphere(
            cx,
            cy,
            liftZ,
            currentRadius,
            effectiveCurve,
            scratchCorner
          ).project(camera);
          const sx = (scratchCorner.x * 0.5 + 0.5) * size.width;
          const sy = (-scratchCorner.y * 0.5 + 0.5) * size.height;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }

        onFocusChange({
          project: PROJECTS[activeSlot.projectIndex],
          index: activeSlot.projectIndex,
          isHovered: hit.index !== -1 && !s.dragging,
          hoverAmount: activeSlot.hoverValue,
          screenRect: {
            x: minX,
            y: minY,
            w: Math.max(0, maxX - minX),
            h: Math.max(0, maxY - minY),
          },
        });
      }
    }
  });

  return (
    <>
      <color attach="background" args={["#030303"]} />
      <DustParticles
        reducedMotion={reducedMotion}
        isMobile={gridMetrics.isMobile}
      />

      <group>
        {slotIndices.map((idx) => {
          const r = Math.floor(idx / gridMetrics.poolCols);
          const c = idx % gridMetrics.poolCols;
          const slotKey = `${r}-${c}`;
          return (
            <mesh
              key={slotKey}
              ref={(el) => {
                slotMeshesRef.current[idx] = el;
              }}
              geometry={sharedGeometry}
              frustumCulled={false}
            >
              <shaderMaterial
                vertexShader={cardVertexShader}
                fragmentShader={cardFragmentShader}
                uniforms={createCardUniforms(reducedMotion)}
              />
            </mesh>
          );
        })}
      </group>

      {!gridMetrics.isMobile && (
        <EffectComposer multisampling={0}>
          <ChromaticAberration
            ref={aberrationRef}
            blendFunction={BlendFunction.NORMAL}
            offset={new THREE.Vector2(0, 0)}
            radialModulation={true}
            modulationOffset={0.35}
          />
        </EffectComposer>
      )}
    </>
  );
}

export default function WorkCanvas(props: WorkCanvasProps) {
  const [hidden, setHidden] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    const onResize = () => setIsMobile(window.innerWidth < 640);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  const maxDpr = isMobile
    ? WORK_CONFIG.rendering.mobileMaxDpr
    : WORK_CONFIG.rendering.maxDpr;

  return (
    <Canvas
      dpr={[1, maxDpr]}
      frameloop={hidden || props.paused ? "never" : "always"}
      camera={{
        fov: WORK_CONFIG.rendering.fov,
        position: [0, 0, WORK_CONFIG.rendering.cameraZ],
        near: 0.1,
        far: 50,
      }}
      gl={{
        antialias: !isMobile,
        powerPreference: "high-performance",
      }}
      className="h-full w-full touch-none"
    >
      <InfiniteGridScene {...props} />
    </Canvas>
  );
}
