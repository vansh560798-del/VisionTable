import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';

interface LandingSceneCanvasProps {
  isDark: boolean;
  scrollProgressRef: MutableRefObject<number>;
  focusIndexRef: MutableRefObject<number | null>;
}

const CHAPTER_CAMERA_STOPS: ReadonlyArray<{
  pos: [number, number, number];
  look: [number, number, number];
}> = [
  { pos: [6.4, 3.8, 10.6], look: [0.4, 1.35, 0.2] },
  { pos: [4.2, 2.55, 7.2], look: [0.0, 1.25, -0.4] },
  { pos: [-5.1, 2.3, 6.4], look: [0.2, 1.15, -1.2] },
  { pos: [-2.8, 3.4, 9.2], look: [0.0, 1.1, 0.0] },
  { pos: [2.2, 4.4, 12.2], look: [0.0, 1.5, -1.0] },
];

const FOCUS_OFFSETS: ReadonlyArray<{ x: number; y: number; z: number; lx: number; ly: number }> = [
  { x: 0.9, y: -0.25, z: -0.8, lx: 0.55, ly: 0.2 },
  { x: -1.1, y: -0.1, z: -0.6, lx: -0.7, ly: 0.15 },
  { x: 0.4, y: 0.35, z: -1.1, lx: 0.1, ly: 0.35 },
  { x: -0.6, y: 0.55, z: 0.5, lx: -0.35, ly: 0.05 },
];

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

function createTravertineTextures(maxAniso: number) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#E8E3D7';
    ctx.fillRect(0, 0, size, size);

    const tile = 64;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const tone = 224 + ((x * 7 + y * 13) % 18);
        ctx.fillStyle = `rgb(${tone}, ${tone - 4}, ${tone - 12})`;
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }

    for (let i = 0; i < 420; i++) {
      const px = (i * 79) % size;
      const py = (i * 151) % size;
      const w = 1 + (i % 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(38, 49, 44, 0.045)' : 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(px, py, w, 1);
    }

    ctx.strokeStyle = 'rgba(82, 100, 90, 0.22)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g <= size; g += tile) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAniso;

  return map;
}

function createNfcCardFaceTexture(maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#142B24';
    ctx.fillRect(0, 0, 512, 320);

    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, 'rgba(182, 201, 155, 0.14)');
    grad.addColorStop(0.5, 'rgba(36, 70, 56, 0.0)');
    grad.addColorStop(1, 'rgba(244, 240, 230, 0.09)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    ctx.strokeStyle = 'rgba(182, 201, 155, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 284);

    ctx.strokeStyle = '#B6C99B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(48, 52);
    ctx.lineTo(70, 96);
    ctx.lineTo(92, 52);
    ctx.stroke();

    ctx.strokeStyle = '#F4F0E6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(62, 52);
    ctx.lineTo(74, 76);
    ctx.lineTo(86, 52);
    ctx.stroke();

    for (let r = 1; r <= 3; r++) {
      ctx.strokeStyle = `rgba(182, 201, 155, ${0.7 - r * 0.16})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(432, 82, 10 + r * 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#F4F0E6';
    ctx.font = '600 22px Manrope, sans-serif';
    ctx.fillText('visionstack', 48, 232);

    ctx.fillStyle = '#B6C99B';
    ctx.font = '500 13px monospace';
    ctx.fillText('TAP NFC · TABLE HUB', 48, 260);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  return texture;
}

function createMenuMonolithTexture(maxAniso: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#F4F0E6';
    ctx.fillRect(0, 0, 256, 512);

    ctx.fillStyle = '#142B24';
    ctx.fillRect(20, 24, 216, 86);

    ctx.fillStyle = '#B6C99B';
    ctx.font = '600 13px monospace';
    ctx.fillText('LIVE MENU', 36, 56);

    ctx.fillStyle = '#F4F0E6';
    ctx.font = '700 20px Manrope, sans-serif';
    ctx.fillText('The Grand Cafe', 36, 86);

    const rows = [138, 224, 310, 396];
    rows.forEach((y, idx) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(20, y, 216, 68);
      ctx.strokeStyle = '#E6E1D5';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, y, 216, 68);

      ctx.fillStyle = idx % 2 === 0 ? '#244638' : '#B6C99B';
      ctx.fillRect(34, y + 16, 36, 36);

      ctx.fillStyle = '#26312C';
      ctx.fillRect(84, y + 20, 94, 8);
      ctx.fillStyle = '#52645A';
      ctx.fillRect(84, y + 38, 62, 6);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  return texture;
}

export function LandingSceneCanvas({
  isDark,
  scrollProgressRef,
  focusIndexRef,
}: LandingSceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDarkRef = useRef(isDark);
  const activeBoostUntilRef = useRef<number>(0);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    isDarkRef.current = isDark;
    activeBoostUntilRef.current = performance.now() + 900;
  }, [isDark]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setWebglUnavailable(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: window.innerWidth >= 768,
        powerPreference: 'high-performance',
        alpha: false,
      });

      const gl = renderer.getContext();
      const isSoftwareGl = detectSoftwareWebGL(gl);
      const isCompactViewport = window.innerWidth < 768;
      const enableShadows = !isSoftwareGl && !isCompactViewport;

      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = enableShadows;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

      const scene = new THREE.Scene();
      const initialBg = isDarkRef.current ? new THREE.Color('#10231D') : new THREE.Color('#EDE7DA');
      scene.background = initialBg.clone();
      const fog = new THREE.FogExp2(initialBg.getHex(), 0.036);
      scene.fog = fog;

      const camera = new THREE.PerspectiveCamera(
        40,
        (container.clientWidth || window.innerWidth) /
          Math.max(container.clientHeight || window.innerHeight, 1),
        0.1,
        100,
      );
      camera.position.set(...CHAPTER_CAMERA_STOPS[0].pos);

      const disposables: Array<{ dispose: () => void }> = [];

      // Balanced 4-light architectural setup (zero runtime PMREM/RoomEnvironment stall)
      const hemiLight = new THREE.HemisphereLight(
        isDarkRef.current ? '#9EB6A4' : '#FAF7EF',
        isDarkRef.current ? '#142B24' : '#B7AF9C',
        isDarkRef.current ? 0.95 : 1.35,
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(
        isDarkRef.current ? '#DCE7D2' : '#FFF7E8',
        isDarkRef.current ? 1.65 : 2.2,
      );
      keyLight.position.set(8.5, 13, 9.5);
      if (enableShadows) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(512, 512);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 36;
        const d = 9.5;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0006;
        keyLight.shadow.normalBias = 0.025;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#B6C99B', isDarkRef.current ? 1.15 : 0.72);
      rimLight.position.set(-7.5, 5.5, -8.0);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#F4F0E6', isDarkRef.current ? 0.35 : 0.55);
      fillLight.position.set(0, -3, 7);
      scene.add(fillLight);

      const pedestalGlow = new THREE.PointLight('#B6C99B', isDarkRef.current ? 2.4 : 0.95, 9, 1.8);
      pedestalGlow.position.set(0.3, 2.0, 0.4);
      scene.add(pedestalGlow);

      // Procedural Textures (lightweight crisp canvases)
      const travertineMap = createTravertineTextures(maxAniso);
      const cardFaceTex = createNfcCardFaceTexture(maxAniso);
      const monolithTex = createMenuMonolithTexture(maxAniso);
      disposables.push(travertineMap, cardFaceTex, monolithTex);

      // Materials (MeshStandardMaterial only for peak mobile/desktop FPS)
      const floorMat = new THREE.MeshStandardMaterial({
        map: travertineMap,
        color: isDarkRef.current ? '#2B4239' : '#F4F0E6',
        roughness: 0.85,
        metalness: 0.04,
      });
      const forestArchMat = new THREE.MeshStandardMaterial({
        color: '#142B24',
        roughness: 0.46,
        metalness: 0.14,
      });
      const mossMat = new THREE.MeshStandardMaterial({
        color: '#244638',
        roughness: 0.52,
        metalness: 0.08,
      });
      const stoneTrimMat = new THREE.MeshStandardMaterial({
        color: isDarkRef.current ? '#365347' : '#E6E1D5',
        roughness: 0.72,
        metalness: 0.05,
      });
      const sageMetalMat = new THREE.MeshStandardMaterial({
        color: '#B6C99B',
        roughness: 0.28,
        metalness: 0.76,
      });
      const waterMat = new THREE.MeshStandardMaterial({
        color: isDarkRef.current ? '#16332A' : '#315347',
        roughness: 0.14,
        metalness: 0.28,
        transparent: true,
        opacity: 0.86,
      });
      const cardFaceMat = new THREE.MeshStandardMaterial({
        map: cardFaceTex,
        roughness: 0.34,
        metalness: 0.2,
      });
      const monolithScreenMat = new THREE.MeshStandardMaterial({
        map: monolithTex,
        emissive: '#F4F0E6',
        emissiveMap: monolithTex,
        emissiveIntensity: isDarkRef.current ? 0.55 : 0.22,
        roughness: 0.25,
        metalness: 0.05,
      });
      const rippleMat = new THREE.MeshBasicMaterial({
        color: '#B6C99B',
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      });
      const moteMat = new THREE.MeshStandardMaterial({
        color: '#B6C99B',
        emissive: '#B6C99B',
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
      disposables.push(
        floorMat,
        forestArchMat,
        mossMat,
        stoneTrimMat,
        sageMetalMat,
        waterMat,
        cardFaceMat,
        monolithScreenMat,
        rippleMat,
        moteMat,
      );

      // Ground Courtyard Plane
      const groundGeo = new THREE.PlaneGeometry(72, 72);
      disposables.push(groundGeo);
      const groundMesh = new THREE.Mesh(groundGeo, floorMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.receiveShadow = enableShadows;
      scene.add(groundMesh);

      // 1. Architectural Courtyard Pavilion Group
      const pavilionGroup = new THREE.Group();
      const plinthGeo = new THREE.BoxGeometry(9.6, 0.24, 7.6);
      const stepGeo = new THREE.BoxGeometry(10.6, 0.12, 8.6);
      const poolBorderGeo = new THREE.BoxGeometry(5.6, 0.16, 4.0);
      const poolWaterGeo = new THREE.PlaneGeometry(5.1, 3.5);
      const columnGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.2, 16);
      const beamMainGeo = new THREE.BoxGeometry(9.8, 0.24, 0.36);
      const slatGeo = new THREE.BoxGeometry(0.14, 0.12, 6.8);
      const backdropWallGeo = new THREE.BoxGeometry(6.8, 3.6, 0.28);
      const archWindowGeo = new THREE.BoxGeometry(2.4, 2.3, 0.08);
      disposables.push(
        plinthGeo,
        stepGeo,
        poolBorderGeo,
        poolWaterGeo,
        columnGeo,
        beamMainGeo,
        slatGeo,
        backdropWallGeo,
        archWindowGeo,
      );

      const stepMesh = new THREE.Mesh(stepGeo, stoneTrimMat);
      stepMesh.position.set(0, 0.06, -1.2);
      stepMesh.receiveShadow = enableShadows;
      pavilionGroup.add(stepMesh);

      const plinthMesh = new THREE.Mesh(plinthGeo, stoneTrimMat);
      plinthMesh.position.set(0, 0.24, -1.2);
      plinthMesh.receiveShadow = enableShadows;
      pavilionGroup.add(plinthMesh);

      const poolFrame = new THREE.Mesh(poolBorderGeo, forestArchMat);
      poolFrame.position.set(-0.6, 0.36, -0.9);
      poolFrame.receiveShadow = enableShadows;
      pavilionGroup.add(poolFrame);

      const poolWater = new THREE.Mesh(poolWaterGeo, waterMat);
      poolWater.rotation.x = -Math.PI / 2;
      poolWater.position.set(-0.6, 0.45, -0.9);
      pavilionGroup.add(poolWater);

      const colPositions: Array<[number, number]> = [
        [-4.2, -4.4],
        [4.2, -4.4],
        [-4.2, 2.0],
        [4.2, 2.0],
      ];
      colPositions.forEach(([cx, cz]) => {
        const col = new THREE.Mesh(columnGeo, forestArchMat);
        col.position.set(cx, 2.46, cz);
        col.castShadow = enableShadows;
        col.receiveShadow = enableShadows;
        pavilionGroup.add(col);
      });

      [-4.4, 2.0].forEach((bz) => {
        const beam = new THREE.Mesh(beamMainGeo, forestArchMat);
        beam.position.set(0, 4.62, bz);
        beam.castShadow = enableShadows;
        pavilionGroup.add(beam);
      });

      // Instanced Pergola Slats (1 draw call instead of 17)
      const slatCount = 17;
      const slatInstanced = new THREE.InstancedMesh(slatGeo, mossMat, slatCount);
      slatInstanced.castShadow = enableShadows;
      const slatMatrix = new THREE.Matrix4();
      for (let idx = 0; idx < slatCount; idx++) {
        const i = idx - 8;
        slatMatrix.makeTranslation(i * 0.52, 4.78, -1.2);
        slatInstanced.setMatrixAt(idx, slatMatrix);
      }
      slatInstanced.instanceMatrix.needsUpdate = true;
      pavilionGroup.add(slatInstanced);

      const rearWall = new THREE.Mesh(backdropWallGeo, mossMat);
      rearWall.position.set(0.4, 2.16, -4.45);
      rearWall.receiveShadow = enableShadows;
      pavilionGroup.add(rearWall);

      const screenInset = new THREE.Mesh(archWindowGeo, monolithScreenMat);
      screenInset.position.set(0.4, 2.15, -4.27);
      pavilionGroup.add(screenInset);

      scene.add(pavilionGroup);

      // 2. Hero NFC Tabletop Pedestal + Hovering Card + Menu Monolith
      const heroPedestalGroup = new THREE.Group();
      heroPedestalGroup.position.set(2.1, 0.36, 1.0);

      const baseCylGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.88, 24);
      const collarRingGeo = new THREE.TorusGeometry(0.64, 0.03, 12, 32);
      const standSlateGeo = new THREE.BoxGeometry(0.95, 0.14, 0.72);
      const monolithBodyGeo = new THREE.BoxGeometry(0.62, 1.18, 0.07);
      const monolithFaceGeo = new THREE.PlaneGeometry(0.54, 1.08);
      const cardGeo = new THREE.BoxGeometry(0.94, 0.58, 0.032);
      const rippleGeo = new THREE.RingGeometry(0.42, 0.46, 32);
      disposables.push(
        baseCylGeo,
        collarRingGeo,
        standSlateGeo,
        monolithBodyGeo,
        monolithFaceGeo,
        cardGeo,
        rippleGeo,
      );

      const pedBase = new THREE.Mesh(baseCylGeo, stoneTrimMat);
      pedBase.position.set(0, 0.44, 0);
      pedBase.castShadow = enableShadows;
      pedBase.receiveShadow = enableShadows;
      heroPedestalGroup.add(pedBase);

      const pedCollar = new THREE.Mesh(collarRingGeo, sageMetalMat);
      pedCollar.rotation.x = Math.PI / 2;
      pedCollar.position.set(0, 0.88, 0);
      heroPedestalGroup.add(pedCollar);

      const slateTray = new THREE.Mesh(standSlateGeo, forestArchMat);
      slateTray.position.set(0, 0.96, 0);
      slateTray.castShadow = enableShadows;
      heroPedestalGroup.add(slateTray);

      const monolith = new THREE.Mesh(monolithBodyGeo, forestArchMat);
      monolith.position.set(-0.22, 1.56, -0.18);
      monolith.rotation.y = 0.28;
      monolith.castShadow = enableShadows;
      heroPedestalGroup.add(monolith);

      const monolithFace = new THREE.Mesh(monolithFaceGeo, monolithScreenMat);
      monolithFace.position.set(-0.208, 1.56, -0.142);
      monolithFace.rotation.y = 0.28;
      heroPedestalGroup.add(monolithFace);

      const floatingCardPivot = new THREE.Group();
      floatingCardPivot.position.set(0.32, 1.52, 0.22);

      const cardMesh = new THREE.Mesh(cardGeo, [
        sageMetalMat,
        sageMetalMat,
        sageMetalMat,
        sageMetalMat,
        cardFaceMat,
        forestArchMat,
      ]);
      cardMesh.castShadow = enableShadows;
      cardMesh.rotation.x = -0.22;
      cardMesh.rotation.y = -0.35;
      floatingCardPivot.add(cardMesh);
      heroPedestalGroup.add(floatingCardPivot);

      const tapRippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
      tapRippleMesh.rotation.x = -Math.PI / 2;
      tapRippleMesh.position.set(0.32, 1.045, 0.22);
      heroPedestalGroup.add(tapRippleMesh);

      scene.add(heroPedestalGroup);

      // 3. Minimalist Bistro Tables along the Courtyard
      const tableTopGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.06, 20);
      const tableStemGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.82, 12);
      const tableFootGeo = new THREE.CylinderGeometry(0.34, 0.38, 0.05, 16);
      const tentGeo = new THREE.ConeGeometry(0.11, 0.22, 4);
      const cupGeo = new THREE.CylinderGeometry(0.055, 0.042, 0.08, 12);
      disposables.push(tableTopGeo, tableStemGeo, tableFootGeo, tentGeo, cupGeo);

      const tableCoords: Array<[number, number, number]> = [
        [-2.8, 0.36, 1.8],
        [-3.2, 0.36, -1.6],
        [3.1, 0.36, -2.1],
      ];

      tableCoords.forEach(([tx, ty, tz], idx) => {
        const station = new THREE.Group();
        station.position.set(tx, ty, tz);

        const foot = new THREE.Mesh(tableFootGeo, forestArchMat);
        foot.position.y = 0.025;
        station.add(foot);

        const stem = new THREE.Mesh(tableStemGeo, forestArchMat);
        stem.position.y = 0.44;
        stem.castShadow = enableShadows;
        station.add(stem);

        const top = new THREE.Mesh(tableTopGeo, stoneTrimMat);
        top.position.y = 0.86;
        top.castShadow = enableShadows;
        top.receiveShadow = enableShadows;
        station.add(top);

        const nfcTent = new THREE.Mesh(tentGeo, idx === 1 ? sageMetalMat : mossMat);
        nfcTent.position.set(0.14, 0.98, 0.05);
        nfcTent.rotation.y = Math.PI / 4;
        station.add(nfcTent);

        const cup = new THREE.Mesh(cupGeo, stoneTrimMat);
        cup.position.set(-0.2, 0.93, 0.16);
        station.add(cup);

        scene.add(station);
      });

      // 4. Lightweight Instanced Ambient Floating Motes
      const moteCount = isSoftwareGl || isCompactViewport ? 16 : 32;
      const moteGeo = new THREE.OctahedronGeometry(0.032, 0);
      disposables.push(moteGeo);
      const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
      const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
        x: ((i * 73) % 100) / 100 * 14 - 7,
        y: 0.8 + ((i * 41) % 100) / 100 * 3.8,
        z: ((i * 97) % 100) / 100 * 11 - 5.5,
        speed: 0.35 + ((i * 29) % 100) / 160,
        phase: (i * 1.37) % (Math.PI * 2),
      }));
      scene.add(motes);

      // Camera Catmull-Rom Trajectory
      const camCurve = new THREE.CatmullRomCurve3(
        CHAPTER_CAMERA_STOPS.map((s) => new THREE.Vector3(...s.pos)),
      );
      const lookCurve = new THREE.CatmullRomCurve3(
        CHAPTER_CAMERA_STOPS.map((s) => new THREE.Vector3(...s.look)),
      );

      // Reusable Pre-Allocated Math Objects
      const tmpCamPos = new THREE.Vector3();
      const tmpLookTarget = new THREE.Vector3();
      const currentCamPos = new THREE.Vector3(...CHAPTER_CAMERA_STOPS[0].pos);
      const currentLookTarget = new THREE.Vector3(...CHAPTER_CAMERA_STOPS[0].look);
      const dummy = new THREE.Object3D();

      const targetBgLight = new THREE.Color('#EDE7DA');
      const targetBgDark = new THREE.Color('#10231D');
      const targetFloorLight = new THREE.Color('#F4F0E6');
      const targetFloorDark = new THREE.Color('#243D33');
      const targetStoneLight = new THREE.Color('#E6E1D5');
      const targetStoneDark = new THREE.Color('#365347');
      const targetKeyLight = new THREE.Color('#FFF7E8');
      const targetKeyDark = new THREE.Color('#DCE7D2');
      const targetHemiSkyLight = new THREE.Color('#FAF7EF');
      const targetHemiSkyDark = new THREE.Color('#9EB6A4');

      // Pointer parallax + interaction boost tracking
      const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
      let lastScrollYSeen = scrollProgressRef.current;
      let lastFocusSeen = focusIndexRef.current;
      activeBoostUntilRef.current = performance.now() + 900;

      const handlePointerMove = (e: PointerEvent) => {
        pointer.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
        pointer.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
        activeBoostUntilRef.current = performance.now() + 700;
      };
      window.addEventListener('pointermove', handlePointerMove, { passive: true });

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
        activeBoostUntilRef.current = performance.now() + 500;
      };
      window.addEventListener('resize', handleResize);

      let contextLost = false;
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const handleContextRestored = () => {
        contextLost = false;
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Tab visibility pause (zero background GPU waste)
      let tabHidden = typeof document !== 'undefined' ? document.hidden : false;
      let rafId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let lastRenderTime = 0;
      let elapsed = 0;
      let smoothedScroll = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);

      const updateMotes = (time: number) => {
        for (let i = 0; i < moteCount; i++) {
          const s = moteSeeds[i];
          dummy.position.set(
            s.x + Math.sin(time * s.speed + s.phase) * 0.28,
            s.y + Math.cos(time * s.speed * 0.8 + s.phase) * 0.22,
            s.z + Math.sin(time * s.speed * 0.6 + s.phase) * 0.2,
          );
          dummy.rotation.set(time * 0.4 + s.phase, time * 0.5, 0);
          const sc = 0.7 + Math.sin(time * 1.2 + s.phase) * 0.3;
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          motes.setMatrixAt(i, dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      };

      // Initial warm render before loop
      updateMotes(0);
      camera.lookAt(currentLookTarget);
      renderer.render(scene, camera);
      setSceneReady(true);

      const tick = (now: number) => {
        if (disposed || tabHidden) return;
        rafId = requestAnimationFrame(tick);

        // Detect scroll / focus activity
        const targetU = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);
        if (Math.abs(targetU - lastScrollYSeen) > 0.0004 || focusIndexRef.current !== lastFocusSeen) {
          lastScrollYSeen = targetU;
          lastFocusSeen = focusIndexRef.current;
          activeBoostUntilRef.current = now + 800;
        }

        const isActiveInteraction =
          now < activeBoostUntilRef.current || Math.abs(smoothedScroll - targetU) > 0.002;
        const minFrameInterval = isSoftwareGl
          ? isActiveInteraction
            ? 33
            : 85
          : isActiveInteraction
          ? 15
          : 40; // ~60fps active scroll/hover/theme, ~25fps calm idle ambient

        if (now - lastRenderTime < minFrameInterval) {
          return;
        }
        lastRenderTime = now;

        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        elapsed += dt;

        if (!contextLost) {
          const dark = isDarkRef.current;
          const lerpFactor = 1 - Math.exp(-5.4 * dt);

          (scene.background as THREE.Color).lerp(dark ? targetBgDark : targetBgLight, lerpFactor);
          fog.color.copy(scene.background as THREE.Color);
          floorMat.color.lerp(dark ? targetFloorDark : targetFloorLight, lerpFactor);
          stoneTrimMat.color.lerp(dark ? targetStoneDark : targetStoneLight, lerpFactor);
          keyLight.color.lerp(dark ? targetKeyDark : targetKeyLight, lerpFactor);
          hemiLight.color.lerp(dark ? targetHemiSkyDark : targetHemiSkyLight, lerpFactor);

          keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, dark ? 1.65 : 2.2, lerpFactor);
          hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, dark ? 0.95 : 1.35, lerpFactor);
          rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, dark ? 1.15 : 0.72, lerpFactor);
          pedestalGlow.intensity = THREE.MathUtils.lerp(pedestalGlow.intensity, dark ? 2.4 : 0.95, lerpFactor);
          monolithScreenMat.emissiveIntensity = THREE.MathUtils.lerp(
            monolithScreenMat.emissiveIntensity,
            dark ? 0.55 : 0.22,
            lerpFactor,
          );

          smoothedScroll = THREE.MathUtils.damp(smoothedScroll, targetU, 5.5, dt);
          camCurve.getPointAt(smoothedScroll, tmpCamPos);
          lookCurve.getPointAt(smoothedScroll, tmpLookTarget);

          const focusIdx = focusIndexRef.current;
          if (focusIdx !== null && FOCUS_OFFSETS[focusIdx]) {
            const fo = FOCUS_OFFSETS[focusIdx];
            tmpCamPos.x += fo.x;
            tmpCamPos.y += fo.y;
            tmpCamPos.z += fo.z;
            tmpLookTarget.x += fo.lx;
            tmpLookTarget.y += fo.ly;
          }

          pointer.sx = THREE.MathUtils.damp(pointer.sx, pointer.x, 4, dt);
          pointer.sy = THREE.MathUtils.damp(pointer.sy, pointer.y, 4, dt);

          tmpCamPos.x += pointer.sx * 0.42;
          tmpCamPos.y -= pointer.sy * 0.24;

          currentCamPos.x = THREE.MathUtils.damp(currentCamPos.x, tmpCamPos.x, 4.4, dt);
          currentCamPos.y = THREE.MathUtils.damp(currentCamPos.y, tmpCamPos.y, 4.4, dt);
          currentCamPos.z = THREE.MathUtils.damp(currentCamPos.z, tmpCamPos.z, 4.4, dt);

          currentLookTarget.x = THREE.MathUtils.damp(currentLookTarget.x, tmpLookTarget.x, 4.6, dt);
          currentLookTarget.y = THREE.MathUtils.damp(currentLookTarget.y, tmpLookTarget.y, 4.6, dt);
          currentLookTarget.z = THREE.MathUtils.damp(currentLookTarget.z, tmpLookTarget.z, 4.6, dt);

          camera.position.copy(currentCamPos);
          camera.lookAt(currentLookTarget);

          floatingCardPivot.position.y = 1.52 + Math.sin(elapsed * 1.45) * 0.055;
          floatingCardPivot.rotation.y = Math.sin(elapsed * 0.6) * 0.16;

          const ripplePhase = (elapsed * 0.55) % 1;
          const rippleScale = 0.72 + ripplePhase * 0.85;
          tapRippleMesh.scale.set(rippleScale, rippleScale, 1);
          rippleMat.opacity = (1 - ripplePhase) * 0.42;

          updateMotes(elapsed);
          renderer.render(scene, camera);
        }
      };

      const handleVisibilityChange = () => {
        tabHidden = document.hidden;
        if (!tabHidden && !disposed) {
          lastTime = performance.now();
          lastRenderTime = 0;
          activeBoostUntilRef.current = lastTime + 500;
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(tick);
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      if (!tabHidden) {
        rafId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        disposables.forEach((d) => {
          try {
            d.dispose();
          } catch {
            // ignore disposal race
          }
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglUnavailable(true);
    }
  }, [focusIndexRef, scrollProgressRef]);

  return (
    <div
      aria-hidden="true"
      className={`webgl-backdrop-layer fixed inset-0 z-0 pointer-events-none transition-colors duration-400 ${
        isDark
          ? 'bg-gradient-to-br from-forest via-moss/60 to-forest'
          : 'bg-gradient-to-br from-cream via-stone/60 to-cream'
      }`}
    >
      <div
        ref={containerRef}
        className={`w-full h-full transition-opacity duration-500 ${
          !webglUnavailable && sceneReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

export default LandingSceneCanvas;
