import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FLAVOURS, STEP_DEG } from '../data/flavours';
import {
  buildGelatoBowlGroup,
  buildMarbleLazySusan,
  buildTableProps,
  DECK_TOP_Y,
  RING_RADIUS,
  type BowlRig,
} from '../three/gelatoModels';
import { createStudioTextures } from '../three/proceduralTextures';

interface GelatoStudio3DProps {
  activeIdx: number;
  onSelectFlavour: (idx: number) => void;
  onInspectIngredients: (idx: number) => void;
  onBackToCarousel: () => void;
}

type CameraPreset = 'studio' | 'top' | 'macro';

const _targetCam = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _targetBg = new THREE.Color();
const _currentBg = new THREE.Color(FLAVOURS[0].bg);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function GelatoStudio3D({
  activeIdx,
  onSelectFlavour,
  onInspectIngredients,
  onBackToCarousel,
}: GelatoStudio3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeIdxRef = useRef(activeIdx);
  const presetRef = useRef<CameraPreset>('studio');
  const presetActiveRef = useRef(false);
  const explodeTargetRef = useRef(0);
  const autoTurnRef = useRef(false);
  const onSelectRef = useRef(onSelectFlavour);

  const [preset, setPreset] = useState<CameraPreset>('studio');
  const [explode, setExplode] = useState(0);
  const [autoTurn, setAutoTurn] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);

  useEffect(() => {
    activeIdxRef.current = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    onSelectRef.current = onSelectFlavour;
  }, [onSelectFlavour]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          setDockHidden((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    _currentBg.set(FLAVOURS[activeIdxRef.current].bg);
    scene.background = _currentBg.clone();
    scene.fog = new THREE.FogExp2(_currentBg.getHex(), 0.03);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      60,
    );
    camera.position.set(0, 4.4, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.55, 0.9);
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 2.6;
    controls.maxDistance = 12.5;
    controls.update();

    const onControlStart = () => {
      presetActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Warm/Cool 3-point Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xe5eeff, 0x5c4666, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
    keyLight.position.set(4.5, 8.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffdfc2, 0.85);
    rimLight.position.set(-5.0, 4.5, -5.5);
    scene.add(rimLight);

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createStudioTextures(maxAniso);

    // Studio table surface (y=0)
    const floorGeo = new THREE.CircleGeometry(28, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(FLAVOURS[activeIdxRef.current].bg).lerp(new THREE.Color(0xffffff), 0.16),
      roughnessMap: textures.tableRoughness,
      roughness: 0.86,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Turntable contact shadow
    const tableShadow = new THREE.Mesh(
      new THREE.CircleGeometry(3.25, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    tableShadow.position.y = 0.015;
    scene.add(tableShadow);

    // Rotating Lazy-Susan Assembly
    const turntableGroup = new THREE.Group();
    const marbleRing = buildMarbleLazySusan(textures);
    turntableGroup.add(marbleRing);

    const bowlRigs: BowlRig[] = [];
    for (let i = 0; i < FLAVOURS.length; i++) {
      const rig = buildGelatoBowlGroup(FLAVOURS[i], i, textures, isSoftwareGl);
      const angleRad = ((90 - i * STEP_DEG) * Math.PI) / 180;
      rig.root.position.set(
        Math.cos(angleRad) * RING_RADIUS,
        DECK_TOP_Y,
        Math.sin(angleRad) * RING_RADIUS,
      );
      turntableGroup.add(rig.root);
      bowlRigs.push(rig);
    }

    scene.add(turntableGroup);

    // Static Table Props
    const propsGroup = buildTableProps(textures);
    scene.add(propsGroup);

    // Raycasting for clicking any 3D bowl to select that flavour
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        bowlRigs.map((r) => r.root),
        true,
      );
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.name.startsWith('bowl-')) {
          obj = obj.parent;
        }
        if (obj) {
          const foundIdx = FLAVOURS.findIndex((f) => `bowl-${f.id}` === obj?.name);
          if (foundIdx >= 0) {
            onSelectRef.current(foundIdx);
          }
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation state
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let currentRotY = -(activeIdxRef.current * STEP_DEG * Math.PI) / 180;
    let currentExplode = 0;
    let autoTurnTimer = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      if (autoTurnRef.current) {
        autoTurnTimer += dt;
        if (autoTurnTimer >= 2.2) {
          autoTurnTimer = 0;
          onSelectRef.current((activeIdxRef.current + 1) % FLAVOURS.length);
        }
      } else {
        autoTurnTimer = 0;
      }

      // Smoothly damp turntable rotation toward active flavour
      const targetRot = -(activeIdxRef.current * STEP_DEG * Math.PI) / 180;
      // Shortest angular path
      let diff = targetRot - currentRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentRotY += diff * (1 - Math.exp(-6.5 * dt));
      turntableGroup.rotation.y = currentRotY;

      // Exploded layer separation
      currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 7, dt);
      for (const rig of bowlRigs) {
        const isFront = rig.flavourIndex === activeIdxRef.current;
        const factor = isFront ? currentExplode : currentExplode * 0.35;
        rig.scoopsGroup.position.y = factor * 0.65;
        rig.toppingsGroup.position.y = factor * 1.28;
        const activeScale = isFront ? 1.12 : 0.92;
        const curScale = THREE.MathUtils.damp(rig.root.scale.x, activeScale, 6, dt);
        rig.root.scale.setScalar(curScale);
      }

      // Background & Fog crossfade
      const targetFlavour = FLAVOURS[activeIdxRef.current];
      _targetBg.set(targetFlavour.bg);
      const colorAlpha = 1 - Math.exp(-5.0 * dt);
      _currentBg.lerp(_targetBg, colorAlpha);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(_currentBg);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_currentBg);
      }
      floorMat.color.copy(_currentBg).lerp(new THREE.Color(0xffffff), 0.14);

      // Camera preset damping
      if (presetActiveRef.current) {
        if (presetRef.current === 'studio') {
          _targetCam.set(0, 4.4, 7.6);
          _targetLook.set(0, 0.55, 0.9);
        } else if (presetRef.current === 'top') {
          _targetCam.set(0, 8.8, 0.6);
          _targetLook.set(0, 0.4, 0.4);
        } else {
          _targetCam.set(0.25, 2.35, 4.35);
          _targetLook.set(0, 0.85, RING_RADIUS);
        }
        const camAlpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_targetCam, camAlpha);
        controls.target.lerp(_targetLook, camAlpha);
        if (camera.position.distanceTo(_targetCam) < 0.02) {
          presetActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      textures.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  const currentFlavour = FLAVOURS[activeIdx];

  const handlePreset = (next: CameraPreset) => {
    presetRef.current = next;
    presetActiveRef.current = true;
    setPreset(next);
  };

  const handleExplodeChange = (val: number) => {
    explodeTargetRef.current = val;
    setExplode(val);
  };

  const toggleAutoTurn = () => {
    autoTurnRef.current = !autoTurn;
    setAutoTurn(!autoTurn);
  };

  return (
    <section
      className="studio-3d-shell"
      aria-label="Gelato Lab 3D Studio"
      style={{ '--ink': currentFlavour.ink, '--bg': currentFlavour.bg } as React.CSSProperties}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="studio-3d-canvas" data-testid="three-canvas-mount" />

      {/* Minimal Top-Left Header Badge */}
      <div className="studio-top-badge">
        <button
          type="button"
          className="studio-back-btn"
          onClick={onBackToCarousel}
          aria-label="Back to hero carousel"
        >
          ← Carousel
        </button>
        <div className="studio-title-stack">
          <span className="studio-kicker">3D GELATO STUDIO</span>
          <strong className="studio-flavour-name">{currentFlavour.label}</strong>
          <span className="studio-cup-meta">{currentFlavour.cupMaterialLabel}</span>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (solid rgba surface, no backdrop-filter) */}
      <div className={`studio-dock-wrap ${dockHidden ? 'is-collapsed' : ''}`}>
        <button
          type="button"
          className="studio-dock-toggle"
          onClick={() => setDockHidden((v) => !v)}
          aria-expanded={!dockHidden}
        >
          {dockHidden ? '▲ Show Studio Controls (H)' : '▼ Hide Studio Controls (H)'}
        </button>

        <div className="studio-dock">
          <div className="dock-group">
            <span className="dock-label">Flavour</span>
            <div className="dock-swatches">
              {FLAVOURS.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  className={`dock-swatch ${idx === activeIdx ? 'is-active' : ''}`}
                  style={{ backgroundColor: f.bg, borderColor: f.ink }}
                  aria-label={`Select ${f.label}`}
                  title={f.label}
                  onClick={() => onSelectFlavour(idx)}
                />
              ))}
            </div>
            <button
              type="button"
              className={`dock-chip ${autoTurn ? 'is-active' : ''}`}
              onClick={toggleAutoTurn}
            >
              {autoTurn ? 'Pause Turn' : 'Auto Turn'}
            </button>
          </div>

          <div className="dock-group">
            <span className="dock-label">Camera</span>
            {(['studio', 'top', 'macro'] as CameraPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                className={`dock-chip ${preset === p ? 'is-active' : ''}`}
                onClick={() => handlePreset(p)}
              >
                {p === 'studio' ? '3/4 View' : p === 'top' ? 'Top-Down' : 'Scoop Macro'}
              </button>
            ))}
          </div>

          <div className="dock-group">
            <label className="dock-label" htmlFor="explodeRange">
              Explode {Math.round(explode * 100)}%
            </label>
            <input
              id="explodeRange"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={explode}
              onChange={(e) => handleExplodeChange(Number(e.target.value))}
              className="dock-slider"
            />
            <button
              type="button"
              className="dock-chip"
              onClick={() => onInspectIngredients(activeIdx)}
            >
              Ingredients
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
