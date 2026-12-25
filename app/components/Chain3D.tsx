"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface ChainAnchor {
  t: number;
  x: number;
  y: number;
}

export interface CharmHoverState {
  id: string | null;
  x: number;
  y: number;
}

export interface Charm3DConfig {
  id: string;
  modelUrl: string;
  t: number;
  miniLinkCount: number;
  sizeRatio: number;
  minSize: number;
  maxSize: number;
  offsetX: number;
  tiltX: number;
  restRotY: number;
  restAngleZ: number;
  snapMode?: "raycast" | "box";
}

const DEFAULT_CHARMS: Charm3DConfig[] = [
  {
    id: "soda-can",
    modelUrl: "/models/soda_can.glb",
    t: 0.21,
    miniLinkCount: 5,
    sizeRatio: 0.36,
    minSize: 1.2,
    maxSize: 2.05,
    offsetX: 0,
    tiltX: 0.14,
    restRotY: -0.25,
    restAngleZ: -0.06,
    snapMode: "box",
  },
  {
    id: "flip-phone",
    modelUrl: "/models/flip_phone.glb",
    t: 0.4,
    miniLinkCount: 8,
    sizeRatio: 0.4,
    minSize: 1.35,
    maxSize: 2.35,
    offsetX: 0,
    tiltX: 0.14,
    restRotY: -0.15,
    restAngleZ: -0.03,
    snapMode: "box",
  },
  {
    id: "keycap",
    modelUrl: "/models/keycap/scene.gltf",
    t: 0.59,
    miniLinkCount: 7,
    sizeRatio: 0.58,
    minSize: 2.0,
    maxSize: 3.4,
    offsetX: 0,
    tiltX: 0.16,
    restRotY: 0.18,
    restAngleZ: 0.03,
  },
  {
    id: "soviet-phone",
    modelUrl: "/models/old_soviet_telephone.glb",
    t: 0.74,
    miniLinkCount: 6,
    sizeRatio: 0.72,
    minSize: 2.5,
    maxSize: 4.3,
    offsetX: -0.22,
    tiltX: 0.18,
    restRotY: 0.25,
    restAngleZ: 0.05,
  },
];

interface CharmInstance {
  config: Charm3DConfig;
  pivot: THREE.Group;
  holder: THREE.Group;
  model: THREE.Object3D | null;
  localBox: THREE.Box3;
  baseScale: number;
  bottomRingY: number;
  physics: {
    angleZ: number;
    velZ: number;
    rotX: number;
    targetRotX: number;
    rotY: number;
    targetRotY: number;
    scale: number;
    targetScale: number;
    hovered: boolean;
  };
}

interface Chain3DProps {
  /** Normalized positions (0..1) along the chain where charms hang */
  anchorTs?: number[];
  /** Called whenever projected 2D pixel anchor coordinates update */
  onAnchorsChange?: (anchors: ChainAnchor[]) => void;
  /** Called when hovering over a 3D keychain charm */
  onCharmHover?: (state: CharmHoverState) => void;
  /** Called when clicking a 3D keychain charm */
  onCharmClick?: (id: string) => void;
}

export default function Chain3D({
  anchorTs = [],
  onAnchorsChange,
  onCharmHover,
  onCharmClick,
}: Chain3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const anchorTsRef = useRef(anchorTs);
  const onAnchorsChangeRef = useRef(onAnchorsChange);
  const onCharmHoverRef = useRef(onCharmHover);
  const onCharmClickRef = useRef(onCharmClick);

  useEffect(() => {
    anchorTsRef.current = anchorTs;
    onAnchorsChangeRef.current = onAnchorsChange;
    onCharmHoverRef.current = onCharmHover;
    onCharmClickRef.current = onCharmClick;
  }, [anchorTs, onAnchorsChange, onCharmHover, onCharmClick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    let disposed = false;
    let rafId = 0;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(3, 6, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4d4d8, 1.5);
    rimLight.position.set(-5, -3, 5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.9);
    fillLight.position.set(0, -4, 7);
    scene.add(fillLight);

    const chainGroup = new THREE.Group();
    scene.add(chainGroup);

    const miniChainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#e4e4e7"),
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.5,
    });

    const topRingGeom = new THREE.TorusGeometry(0.24, 0.038, 16, 36);
    const miniLinkGeom = new THREE.TorusGeometry(0.11, 0.028, 14, 32);
    const bottomRingGeom = new THREE.TorusGeometry(0.09, 0.024, 14, 32);

    // Procedural PBT plastic micro-grain texture for the keycap charm
    const pbtCanvas = document.createElement("canvas");
    pbtCanvas.width = 256;
    pbtCanvas.height = 256;
    const pbtCtx = pbtCanvas.getContext("2d");
    if (pbtCtx) {
      const imgData = pbtCtx.createImageData(256, 256);
      for (let i = 0; i < imgData.data.length; i += 4) {
        const v = 118 + Math.floor(Math.random() * 38);
        imgData.data[i] = v;
        imgData.data[i + 1] = v;
        imgData.data[i + 2] = v;
        imgData.data[i + 3] = 255;
      }
      pbtCtx.putImageData(imgData, 0, 0);
    }
    const pbtBumpTex = new THREE.CanvasTexture(pbtCanvas);
    pbtBumpTex.wrapS = THREE.RepeatWrapping;
    pbtBumpTex.wrapT = THREE.RepeatWrapping;
    pbtBumpTex.repeat.set(6, 6);

    const keycapPbtMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.06,
      bumpMap: pbtBumpTex,
      bumpScale: 0.018,
      envMapIntensity: 0.9,
    });

    const styleKeycapModel = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (obj.name.startsWith("Polygon")) {
          obj.material = miniChainMat;
          return;
        }
        if (obj.name.startsWith("Connect")) {
          const geom = obj.geometry as THREE.BufferGeometry;
          const posAttr = geom.attributes.position;
          if (!posAttr) return;

          const colors = new Float32Array(posAttr.count * 3);
          const colBaseDark = new THREE.Color("#1a1a1f");
          const colBaseEdge = new THREE.Color("#2b2b33");
          const colCapLeft = new THREE.Color("#efeae0");
          const colCapMid = new THREE.Color("#2563eb");
          const colCapRight = new THREE.Color("#ef4444");
          const tmp = new THREE.Color();

          for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const y = posAttr.getY(i);

            if (y < 14.15) {
              const t = Math.max(0, Math.min(1, (y - 5.1) / 9.05));
              tmp.copy(colBaseDark).lerp(colBaseEdge, t);
            } else {
              if (x < 10.8) {
                tmp.copy(colCapLeft);
              } else if (x < 32.4) {
                tmp.copy(colCapMid);
              } else {
                tmp.copy(colCapRight);
              }
              // Subtle ambient darkening near keycap base seam
              const seam = Math.max(0, Math.min(1, (y - 14.15) / 2.2));
              tmp.multiplyScalar(0.76 + 0.24 * seam);
            }

            colors[i * 3] = tmp.r;
            colors[i * 3 + 1] = tmp.g;
            colors[i * 3 + 2] = tmp.b;
          }

          geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          obj.material = keycapPbtMat;
        }
      });
    };

    const charms: CharmInstance[] = DEFAULT_CHARMS.map((config) => {
      const pivot = new THREE.Group();
      const holder = new THREE.Group();
      pivot.add(holder);
      scene.add(pivot);

      const topRingMesh = new THREE.Mesh(topRingGeom, miniChainMat);
      topRingMesh.position.set(0, -0.26, 0);
      topRingMesh.rotation.y = 0.35;
      pivot.add(topRingMesh);

      const miniLinkStartY = -0.52;
      const miniLinkStepY = 0.155;

      for (let i = 0; i < config.miniLinkCount; i++) {
        const miniLink = new THREE.Mesh(miniLinkGeom, miniChainMat);
        miniLink.scale.set(0.65, 1.18, 0.65);
        miniLink.position.set(0, miniLinkStartY - i * miniLinkStepY, 0);
        miniLink.rotation.y = i % 2 === 0 ? Math.PI / 2 : 0;
        pivot.add(miniLink);
      }

      const bottomRingY = miniLinkStartY - config.miniLinkCount * miniLinkStepY + 0.02;
      const bottomRingMesh = new THREE.Mesh(bottomRingGeom, miniChainMat);
      bottomRingMesh.position.set(0, bottomRingY, 0);
      bottomRingMesh.rotation.y = 0.25;
      pivot.add(bottomRingMesh);

      return {
        config,
        pivot,
        holder,
        model: null,
        localBox: new THREE.Box3(),
        baseScale: 1,
        bottomRingY,
        physics: {
          angleZ: config.restAngleZ,
          velZ: 0,
          rotX: 0,
          targetRotX: 0,
          rotY: config.restRotY,
          targetRotY: config.restRotY,
          scale: 1,
          targetScale: 1,
          hovered: false,
        },
      };
    });

    let linkTemplate: THREE.Mesh | null = null;
    let linkGeometry: THREE.BufferGeometry | null = null;
    let linkMaterial: THREE.Material | null = null;
    let linkMeshes: THREE.Mesh[] = [];
    let alignAxis = new THREE.Vector3(1, 0, 0);

    let layout = {
      width: 1200,
      height: 520,
      visibleWidth: 16,
      visibleHeight: 6,
      halfSpan: 9,
      topY: 2,
      sag: 1.2,
    };

    const pointer = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      ndcX: 0,
      ndcY: 0,
      inside: false,
      needsRaycast: false,
    };

    const raycaster = new THREE.Raycaster();
    const ndcVec = new THREE.Vector2();
    let lastAnchors: ChainAnchor[] = [];
    const quatAlign = new THREE.Quaternion();
    const quatTwist = new THREE.Quaternion();
    const scratchCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3()
    );
    const scratchPos = new THREE.Vector3();
    const scratchTangent = new THREE.Vector3();
    const scratchBox = new THREE.Box3();
    let cachedRect = canvas.getBoundingClientRect();

    const updateChainPose = (now: number) => {
      if (linkMeshes.length === 0) return;

      const { width, height, visibleWidth, halfSpan, topY, sag } = layout;

      const pullX = pointer.x * visibleWidth * 0.09;
      const pullY = pointer.y * 0.65;
      const pullZ = pointer.y * 0.35 - Math.abs(pointer.x) * 0.25;

      scratchCurve.v0.set(-halfSpan, topY + pointer.y * 0.12, 0);
      scratchCurve.v1.set(pullX, topY - sag * 2 + pullY, pullZ);
      scratchCurve.v2.set(halfSpan, topY + pointer.y * 0.12, 0);

      const count = linkMeshes.length;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        scratchCurve.getPoint(t, scratchPos);
        scratchCurve.getTangent(t, scratchTangent).normalize();
        const mesh = linkMeshes[i];

        mesh.position.copy(scratchPos);
        quatAlign.setFromUnitVectors(alignAxis, scratchTangent);
        const rollAngle =
          (i % 2 === 0 ? 0 : Math.PI / 2) + 0.25 + pointer.x * 0.35;
        quatTwist.setFromAxisAngle(scratchTangent, rollAngle);
        mesh.quaternion.copy(quatTwist).multiply(quatAlign);
      }

      // Position and animate every 3D charm along the chain
      for (const charm of charms) {
        scratchCurve.getPoint(charm.config.t, charm.pivot.position);

        const ambient = Math.sin(now * 0.0014 + charm.config.t * 8) * 0.032;
        charm.pivot.rotation.z =
          charm.physics.angleZ + ambient - pointer.vx * 0.035;
        charm.holder.rotation.x = charm.physics.rotX;
        charm.holder.rotation.y = charm.physics.rotY;
        charm.holder.scale.setScalar(charm.physics.scale);
      }

      if (onAnchorsChangeRef.current && anchorTsRef.current.length > 0) {
        const nextAnchors: ChainAnchor[] = anchorTsRef.current.map((t) => {
          const pt = scratchCurve.getPoint(t, scratchPos).clone().project(camera);
          return {
            t,
            x: (pt.x * 0.5 + 0.5) * width,
            y: (-pt.y * 0.5 + 0.5) * height,
          };
        });

        const moved =
          lastAnchors.length !== nextAnchors.length ||
          nextAnchors.some(
            (a, idx) =>
              Math.abs(a.x - lastAnchors[idx].x) > 0.15 ||
              Math.abs(a.y - lastAnchors[idx].y) > 0.15
          );

        if (moved) {
          lastAnchors = nextAnchors;
          onAnchorsChangeRef.current(nextAnchors);
        }
      }
    };

    const alignCharmModel = (
      charm: CharmInstance,
      visibleHeight: number,
      widthScale: number
    ) => {
      if (!charm.model) return;
      const { sizeRatio, minSize, maxSize, offsetX } = charm.config;
      const pivotScale = Math.max(0.55, widthScale);
      charm.pivot.scale.setScalar(pivotScale);

      const baseTarget = Math.min(maxSize, Math.max(minSize, visibleHeight * sizeRatio));
      const targetSize = (baseTarget * widthScale) / pivotScale;
      charm.model.scale.setScalar(charm.baseScale * targetSize);
      charm.model.position.set(offsetX, 0, 0);

      const prevRotZ = charm.pivot.rotation.z;
      const prevRotY = charm.holder.rotation.y;
      const prevScale = charm.holder.scale.x;
      charm.pivot.rotation.z = 0;
      charm.holder.rotation.y = 0;
      charm.holder.scale.setScalar(1);
      charm.pivot.updateMatrixWorld(true);

      const worldPivot = new THREE.Vector3();
      charm.pivot.getWorldPosition(worldPivot);

      let topLocalY: number;
      if (charm.config.snapMode === "box") {
        const box = new THREE.Box3().setFromObject(charm.model);
        topLocalY = (box.max.y - worldPivot.y) / pivotScale;
      } else {
        // Raycast straight down from above the bottom ring to find the exact top surface
        const downRay = new THREE.Raycaster(
          new THREE.Vector3(worldPivot.x, worldPivot.y + 5, worldPivot.z),
          new THREE.Vector3(0, -1, 0)
        );
        const hits = downRay.intersectObject(charm.model, true);
        if (hits.length > 0) {
          topLocalY = (hits[0].point.y - worldPivot.y) / pivotScale;
        } else {
          const box = new THREE.Box3().setFromObject(charm.model);
          topLocalY = (box.max.y - worldPivot.y) / pivotScale;
        }
      }

      charm.model.position.y += charm.bottomRingY - topLocalY + 0.025;

      // Cache holder-local bounding box once for O(1) hover raycasting
      charm.holder.updateMatrixWorld(true);
      const invHolder = charm.holder.matrixWorld.clone().invert();
      charm.localBox
        .setFromObject(charm.model)
        .applyMatrix4(invHolder);

      charm.pivot.rotation.z = prevRotZ;
      charm.holder.rotation.y = prevRotY;
      charm.holder.scale.setScalar(prevScale);
    };

    const rebuildChain = (width: number, height: number) => {
      if (!linkGeometry || !linkMaterial) return;

      while (chainGroup.children.length > 0) {
        chainGroup.remove(chainGroup.children[0]);
      }
      linkMeshes = [];

      const isCompact = width < 640;
      camera.position.z = isCompact ? 15 : 12;
      camera.updateProjectionMatrix();

      const aspect = width / Math.max(1, height);
      const vFovRad = (camera.fov * Math.PI) / 180;
      const visibleHeight = 2 * Math.tan(vFovRad / 2) * camera.position.z;
      const visibleWidth = visibleHeight * aspect;

      const halfSpan = visibleWidth * (isCompact ? 0.62 : 0.64);
      const topY = visibleHeight * (isCompact ? 0.34 : 0.4);
      const sag = Math.min(1.9, Math.max(isCompact ? 0.6 : 1.0, visibleHeight * (isCompact ? 0.11 : 0.18)));

      layout = { width, height, visibleWidth, visibleHeight, halfSpan, topY, sag };

      const baseCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-halfSpan, topY, 0),
        new THREE.Vector3(0, topY - sag * 2, 0),
        new THREE.Vector3(halfSpan, topY, 0)
      );

      const bbox = new THREE.Box3().setFromBufferAttribute(
        linkGeometry.attributes.position as THREE.BufferAttribute
      );
      const rawSize = new THREE.Vector3();
      bbox.getSize(rawSize);
      const majorAxis = Math.max(rawSize.x, rawSize.y, rawSize.z) || 2;

      const targetLinkLength = Math.min(
        1.65,
        Math.max(isCompact ? 0.6 : 0.95, visibleWidth / (isCompact ? 10 : 12))
      );
      const scale = targetLinkLength / majorAxis;
      const curveLength = baseCurve.getLength();
      const linkCount = Math.max(12, Math.round(curveLength / (targetLinkLength * 0.65)));

      alignAxis =
        rawSize.x >= rawSize.y && rawSize.x >= rawSize.z
          ? new THREE.Vector3(1, 0, 0)
          : rawSize.y >= rawSize.z
          ? new THREE.Vector3(0, 1, 0)
          : new THREE.Vector3(0, 0, 1);

      for (let i = 0; i < linkCount; i++) {
        const mesh = new THREE.Mesh(linkGeometry, linkMaterial);
        mesh.scale.setScalar(scale);
        chainGroup.add(mesh);
        linkMeshes.push(mesh);
      }

      const widthScale = Math.min(1, visibleWidth / (isCompact ? 11.5 : 10.5));
      for (const charm of charms) {
        alignCharmModel(charm, visibleHeight, widthScale);
      }

      lastAnchors = [];
      updateChainPose(performance.now());
    };

    const refreshRect = () => {
      cachedRect = canvas.getBoundingClientRect();
    };

    const handleResize = () => {
      const rect = parent.getBoundingClientRect();
      const w = Math.max(320, rect.width);
      const h = Math.max(220, rect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      refreshRect();
      rebuildChain(w, h);
    };

    const handleMouseMove = (e: MouseEvent) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;

      const inside =
        e.clientX >= cachedRect.left &&
        e.clientX <= cachedRect.right &&
        e.clientY >= cachedRect.top &&
        e.clientY <= cachedRect.bottom;
      pointer.inside = inside;
      pointer.needsRaycast = true;

      if (inside) {
        pointer.ndcX = ((e.clientX - cachedRect.left) / cachedRect.width) * 2 - 1;
        pointer.ndcY = -((e.clientY - cachedRect.top) / cachedRect.height) * 2 + 1;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const touch = e.touches[0];
      pointer.targetX = (touch.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(touch.clientY / window.innerHeight) * 2 + 1;
    };

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      ndcVec.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndcVec, camera);

      for (const charm of charms) {
        if (!charm.model) continue;
        const hits = raycaster.intersectObject(charm.holder, true);
        if (hits.length > 0) {
          charm.physics.velZ += 2.2;
          onCharmClickRef.current?.(charm.config.id);
          break;
        }
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", refreshRect, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    canvas.addEventListener("click", handleClick);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    // Load main chain links
    loader.load(
      "/models/low_poly_chain.glb",
      (gltf) => {
        if (disposed) return;

        gltf.scene.traverse((obj) => {
          if (!linkTemplate && obj instanceof THREE.Mesh && obj.geometry) {
            linkTemplate = obj;
          }
        });

        if (linkTemplate) {
          linkGeometry = (linkTemplate as THREE.Mesh).geometry.clone();
          linkGeometry.center();
          linkGeometry.computeVertexNormals();

          linkMaterial = new THREE.MeshStandardMaterial({
            color: new THREE.Color("#e4e4e7"),
            metalness: 0.96,
            roughness: 0.14,
            envMapIntensity: 1.5,
          });

          handleResize();
        }
      },
      undefined,
      (err) => {
        console.error("Failed to load chain model:", err);
      }
    );

    // Load all 3D charm models
    for (const charm of charms) {
      loader.load(
        charm.config.modelUrl,
        (gltf) => {
          if (disposed) return;

          const root = gltf.scene;
          if (charm.config.id === "keycap") {
            styleKeycapModel(root);
          }
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          root.position.sub(center);

          const wrapper = new THREE.Group();
          wrapper.add(root);

          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          charm.baseScale = 1 / maxDim;
          wrapper.rotation.x = charm.config.tiltX;

          charm.model = wrapper;
          charm.holder.add(wrapper);
          handleResize();
        },
        undefined,
        (err) => {
          console.error(`Failed to load charm ${charm.config.id}:`, err);
        }
      );
    }

    let isVisible = true;
    let isTabVisible = !document.hidden;
    let hoveredCharm: CharmInstance | null = null;
    let lastHoveredId: string | null = null;
    let lastHoverX = -1;
    let lastHoverY = -1;
    let lastTime = performance.now();

    const syncLoopState = () => {
      if (disposed) return;
      if (isVisible && isTabVisible) {
        if (!rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(animate);
        }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) refreshRect();
        syncLoopState();
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      syncLoopState();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    function animate(now: number) {
      if (disposed || !isVisible || !isTabVisible) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const stiffness = 28;
      const damping = 6.8;

      const ax = (pointer.targetX - pointer.x) * stiffness - pointer.vx * damping;
      const ay = (pointer.targetY - pointer.y) * stiffness - pointer.vy * damping;

      pointer.vx += ax * dt;
      pointer.vy += ay * dt;
      pointer.x += pointer.vx * dt;
      pointer.y += pointer.vy * dt;

      // Only raycast when the pointer has moved, using cached O(1) localBox pre-filtering
      if (pointer.needsRaycast) {
        pointer.needsRaycast = false;
        hoveredCharm = null;
        if (pointer.inside) {
          ndcVec.set(pointer.ndcX, pointer.ndcY);
          raycaster.setFromCamera(ndcVec, camera);

          for (const charm of charms) {
            if (!charm.model || charm.localBox.isEmpty()) continue;
            scratchBox.copy(charm.localBox).applyMatrix4(charm.holder.matrixWorld);
            if (!raycaster.ray.intersectsBox(scratchBox)) continue;
            const hits = raycaster.intersectObject(charm.holder, true);
            if (hits.length > 0) {
              hoveredCharm = charm;
              break;
            }
          }
        }
      }

      const nextHoveredId = hoveredCharm ? hoveredCharm.config.id : null;
      const hoverX = Math.round((pointer.ndcX * 0.5 + 0.5) * cachedRect.width);
      const hoverY = Math.round((-pointer.ndcY * 0.5 + 0.5) * cachedRect.height);

      if (
        nextHoveredId !== lastHoveredId ||
        (nextHoveredId !== null && (hoverX !== lastHoverX || hoverY !== lastHoverY))
      ) {
        lastHoveredId = nextHoveredId;
        lastHoverX = hoverX;
        lastHoverY = hoverY;
        onCharmHoverRef.current?.({
          id: nextHoveredId,
          x: hoverX,
          y: hoverY,
        });
      }

      for (const charm of charms) {
        const isHovered = hoveredCharm === charm;
        if (isHovered && !charm.physics.hovered) {
          const dir =
            Math.abs(pointer.vx) > 0.05
              ? Math.sign(pointer.vx)
              : pointer.ndcX > 0
              ? -1
              : 1;
          charm.physics.velZ += dir * 2.1;
        }
        charm.physics.hovered = isHovered;

        if (isHovered) {
          const charmCenter = charm.pivot.position.clone().project(camera);
          const relX = THREE.MathUtils.clamp(pointer.ndcX - charmCenter.x, -0.4, 0.4);
          const relY = THREE.MathUtils.clamp(pointer.ndcY - charmCenter.y, -0.4, 0.4);
          charm.physics.targetRotY = charm.config.restRotY + relX * 1.35;
          charm.physics.targetRotX = -relY * 0.45;
          charm.physics.targetScale = 1.14;
        } else {
          charm.physics.targetRotY = charm.config.restRotY + pointer.x * 0.12;
          charm.physics.targetRotX = 0;
          charm.physics.targetScale = hoveredCharm ? 0.95 : 1;
        }

        const charmAccelZ =
          -24 * (charm.physics.angleZ - charm.config.restAngleZ) -
          3.4 * charm.physics.velZ;
        charm.physics.velZ += charmAccelZ * dt;
        charm.physics.angleZ += charm.physics.velZ * dt;

        // Frame-rate independent exponential smoothing
        const rotAlpha = 1 - Math.exp(-9 * dt);
        const scaleAlpha = 1 - Math.exp(-11 * dt);
        charm.physics.rotX +=
          (charm.physics.targetRotX - charm.physics.rotX) * rotAlpha;
        charm.physics.rotY +=
          (charm.physics.targetRotY - charm.physics.rotY) * rotAlpha;
        charm.physics.scale +=
          (charm.physics.targetScale - charm.physics.scale) * scaleAlpha;
      }

      keyLight.position.x = 3 + pointer.x * 5;
      keyLight.position.y = 6 + pointer.y * 4;

      updateChainPose(now);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", refreshRect);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("click", handleClick);
      topRingGeom.dispose();
      miniLinkGeom.dispose();
      bottomRingGeom.dispose();
      miniChainMat.dispose();
      pbtBumpTex.dispose();
      keycapPbtMat.dispose();
      linkGeometry?.dispose();
      linkMaterial?.dispose();
      envTexture.dispose();
      pmremGenerator.dispose();
      dracoLoader.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive 3D chrome chain with hanging keychains"
      className="pointer-events-auto absolute inset-0 h-full w-full touch-pan-y [@media(pointer:fine)]:cursor-none"
    />
  );
}
