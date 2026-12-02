import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DoorOpen, Eye, EyeOff, Lightbulb, MoveHorizontal, RotateCcw } from 'lucide-react';
import { NetworkRack, RackDevice } from '../../types/platform';

type CameraPreset = 'hero' | 'front' | 'angle' | 'rear';

interface CalloutAnchor {
  deviceId: string;
  title: string;
  subtitle: string;
  xPct: number;
  yPct: number;
  targetXPct: number;
  targetYPct: number;
  side: 'left' | 'right';
  statusColor: string;
}

const _projVec = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPerforatedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1629';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#040812';
    for (let y = 6; y < 128; y += 12) {
      for (let x = 6; x < 128; x += 12) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 14);
  return tex;
}

function createOrbitRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;

    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 248);
    grad.addColorStop(0, 'rgba(14, 165, 233, 0.24)');
    grad.addColorStop(0.55, 'rgba(6, 182, 212, 0.10)');
    grad.addColorStop(1, 'rgba(4, 12, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 165, 0.15, Math.PI * 1.45);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 205, Math.PI * 0.65, Math.PI * 1.82);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 238, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Rack3DView({
  rack,
  devices,
  selectedDeviceId,
  slideOutDeviceId,
  onSelectDevice,
  onToggleSlideOut,
}: {
  rack: NetworkRack;
  devices: RackDevice[];
  selectedDeviceId: string | null;
  slideOutDeviceId: string | null;
  onSelectDevice: (device: RackDevice) => void;
  onToggleSlideOut: (deviceId: string) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>('hero');
  const [glassDoorOpen, setGlassDoorOpen] = useState(true);
  const [rackLightOn, setRackLightOn] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [callouts, setCallouts] = useState<CalloutAnchor[]>([]);

  const onSelectRef = useRef(onSelectDevice);
  onSelectRef.current = onSelectDevice;

  const sceneApiRef = useRef<{
    rebuildRack: (
      r: NetworkRack,
      devs: RackDevice[],
      selId: string | null,
      slidId: string | null,
      doorOpen: boolean,
      lightOn: boolean
    ) => void;
    setCameraPreset: (p: CameraPreset, totalU: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 520);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040d1e);
    scene.fog = new THREE.FogExp2(0x040d1e, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 640) / (container.clientHeight || 520),
      0.1,
      60
    );

    const rackHeightMeters = Math.max(1.2, rack.totalU * 0.0445 + 0.24);
    camera.position.set(1.55, rackHeightMeters * 0.56, 3.65);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, rackHeightMeters * 0.48, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.5;
    controls.maxDistance = 6.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.update();

    // 3-Point Studio + Cyber Rim Lighting
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x061022, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.0);
    keyLight.position.set(3.2, 4.8, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rimLight.position.set(-3.4, 3.2, -2.5);
    scene.add(rimLight);

    const cabinetSpot = new THREE.PointLight(0x38bdf8, 1.6, 4.5);
    cabinetSpot.position.set(0, rackHeightMeters + 0.3, 0.65);
    scene.add(cabinetSpot);

    // Base perspective grid + Holographic Orbital Rings
    const floorGrid = new THREE.GridHelper(16, 32, 0x164e63, 0x0c213d);
    floorGrid.position.y = 0.004;
    scene.add(floorGrid);

    const orbitTex = createOrbitRingTexture();
    orbitTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const orbitBase = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: orbitTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    orbitBase.rotation.x = -Math.PI / 2;
    orbitBase.position.y = 0.015;
    scene.add(orbitBase);

    // Shared PBR Materials
    const perfTex = createPerforatedTexture();
    perfTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.28,
    });
    const chassisDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.55,
      roughness: 0.45,
    });
    const sidePanelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: perfTex,
      metalness: 0.48,
      roughness: 0.52,
    });
    const brushedFaceMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.32,
    });
    const serverFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0b1324,
      metalness: 0.6,
      roughness: 0.38,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.28,
      transmission: isSoftwareGl ? 0 : 0.45,
      depthWrite: false,
    });

    const rackRoot = new THREE.Group();
    scene.add(rackRoot);

    let interactables: THREE.Object3D[] = [];
    let calloutMeta: { device: RackDevice; anchorLocal: THREE.Vector3 }[] = [];

    const uUnitH = 0.0445;
    const cabW = 0.72;
    const cabD = 0.92;

    function rebuildRack(
      r: NetworkRack,
      devs: RackDevice[],
      selId: string | null,
      slidId: string | null,
      doorOpen: boolean,
      lightOn: boolean
    ) {
      while (rackRoot.children.length > 0) {
        rackRoot.remove(rackRoot.children[0]);
      }
      interactables = [];
      calloutMeta = [];

      cabinetSpot.intensity = lightOn ? 1.85 : 0.4;

      const totalH = Math.max(1.15, r.totalU * uUnitH + 0.16);
      const baseH = 0.08;
      const topH = 0.08;
      const bodyH = totalH - baseH - topH;

      // 1. Plinth & Leveling Feet
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.04, baseH, cabD + 0.04),
        chassisDarkMat
      );
      plinth.position.y = baseH / 2;
      plinth.castShadow = !isSoftwareGl;
      plinth.receiveShadow = !isSoftwareGl;
      rackRoot.add(plinth);

      // 2. Top Canopy Roof with cyan accent trim
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.04, topH, cabD + 0.04),
        chassisDarkMat
      );
      canopy.position.y = totalH - topH / 2;
      canopy.castShadow = !isSoftwareGl;
      rackRoot.add(canopy);

      const canopyTrim = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.045, 0.012, cabD + 0.045),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      canopyTrim.position.y = totalH - topH + 0.008;
      rackRoot.add(canopyTrim);

      // 3. Four Vertical Corner Posts + Inner Mounting Rails
      const postGeo = new THREE.BoxGeometry(0.045, bodyH, 0.045);
      const railGeo = new THREE.BoxGeometry(0.025, bodyH, 0.02);
      const corners: [number, number][] = [
        [-cabW / 2 + 0.022, cabD / 2 - 0.022],
        [cabW / 2 - 0.022, cabD / 2 - 0.022],
        [-cabW / 2 + 0.022, -cabD / 2 + 0.022],
        [cabW / 2 - 0.022, -cabD / 2 + 0.022],
      ];
      for (const [px, pz] of corners) {
        const post = new THREE.Mesh(postGeo, frameSteelMat);
        post.position.set(px, baseH + bodyH / 2, pz);
        post.castShadow = !isSoftwareGl;
        rackRoot.add(post);
      }

      // Front inner 19-inch steel mounting rails
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, frameSteelMat);
        rail.position.set(sx * (cabW / 2 - 0.065), baseH + bodyH / 2, cabD / 2 - 0.07);
        rackRoot.add(rail);
      }

      // 4. Side Perforated Panels & Rear Door
      for (const sx of [-1, 1]) {
        const sidePanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, bodyH - 0.02, cabD - 0.1),
          sidePanelMat
        );
        sidePanel.position.set(sx * (cabW / 2 - 0.01), baseH + bodyH / 2, 0);
        rackRoot.add(sidePanel);
      }

      const rearDoor = new THREE.Mesh(
        new THREE.BoxGeometry(cabW - 0.08, bodyH - 0.02, 0.018),
        sidePanelMat
      );
      rearDoor.position.set(0, baseH + bodyH / 2, -cabD / 2 + 0.012);
      rackRoot.add(rearDoor);

      // 5. Optional Hinged Front Glass Door
      if (!doorOpen) {
        const doorFrame = new THREE.Group();
        const glassPane = new THREE.Mesh(
          new THREE.PlaneGeometry(cabW - 0.1, bodyH - 0.06),
          glassMat
        );
        glassPane.position.set(0, baseH + bodyH / 2, cabD / 2 - 0.008);
        glassPane.renderOrder = 4;
        doorFrame.add(glassPane);
        rackRoot.add(doorFrame);
      }

      // 6. Mounted Devices inside U-Slots (Composite 3D Models)
      const inRack = devs.filter((d) => d.rackId === r.id);
      const devW = cabW - 0.14;
      const devD = cabD - 0.2;

      for (const dev of inRack) {
        const isSel = dev.id === selId;
        const isSlid = dev.id === slidId;
        const h = Math.max(0.036, dev.uHeight * uUnitH - 0.004);
        const yCenter = baseH + (dev.uStart - 1 + dev.uHeight / 2) * uUnitH;
        const zSlide = isSlid ? 0.24 : 0;

        const devGroup = new THREE.Group();
        devGroup.position.set(0, yCenter, -0.02 + zSlide);

        // Main chassis
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(devW, h, devD),
          dev.type === 'server' || dev.type === 'storage' ? serverFaceMat : brushedFaceMat
        );
        body.castShadow = !isSoftwareGl;
        body.receiveShadow = !isSoftwareGl;
        body.userData.device = dev;
        devGroup.add(body);
        interactables.push(body);

        // Slide rails if pulled out
        if (isSlid) {
          for (const sx of [-1, 1]) {
            const slideRail = new THREE.Mesh(
              new THREE.BoxGeometry(0.012, 0.012, 0.3),
              frameSteelMat
            );
            slideRail.position.set(sx * (devW / 2 + 0.01), 0, -devD / 2);
            devGroup.add(slideRail);
          }
        }

        // Front faceplate bezel & ears
        const frontZ = devD / 2 + 0.003;
        const earGeo = new THREE.BoxGeometry(0.02, h, 0.008);
        for (const sx of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, frameSteelMat);
          ear.position.set(sx * (devW / 2 + 0.012), 0, frontZ);
          devGroup.add(ear);
        }

        // Status accent bar / LED
        const statusHex =
          dev.status === 'critical'
            ? 0xef4444
            : dev.status === 'warning'
            ? 0xf59e0b
            : dev.status === 'maintenance'
            ? 0x38bdf8
            : 0x10b981;
        const statusLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, Math.min(0.014, h * 0.4), 0.008),
          new THREE.MeshBasicMaterial({ color: statusHex })
        );
        statusLed.position.set(devW / 2 - 0.026, 0, frontZ + 0.003);
        devGroup.add(statusLed);

        // Device-type specific 3D face details
        if (dev.type === 'switch' || dev.type === 'patch_panel' || dev.type === 'firewall') {
          const portStripColor =
            dev.type === 'firewall'
              ? 0xdc2626
              : dev.type === 'patch_panel'
              ? 0x0284c7
              : 0x0ea5e9;
          const portCount = dev.type === 'firewall' ? 6 : 12;
          const stripW = (devW - 0.14) / portCount;
          for (let p = 0; p < portCount; p++) {
            const portBlock = new THREE.Mesh(
              new THREE.BoxGeometry(stripW * 0.72, Math.min(0.014, h * 0.45), 0.007),
              new THREE.MeshBasicMaterial({
                color: p < Math.ceil(portCount * 0.7) ? portStripColor : 0x334155,
              })
            );
            portBlock.position.set(
              -devW / 2 + 0.05 + p * stripW,
              0,
              frontZ + 0.003
            );
            devGroup.add(portBlock);
          }
        } else if (dev.type === 'server' || dev.type === 'storage' || dev.type === 'nvr') {
          // Hot-swap drive bay grid
          const bayCount = 8;
          const bayW = (devW - 0.1) / bayCount;
          for (let b = 0; b < bayCount; b++) {
            const bay = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.84, h * 0.68, 0.01),
              new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                metalness: 0.75,
                roughness: 0.25,
              })
            );
            bay.position.set(-devW / 2 + 0.05 + b * bayW, 0, frontZ + 0.004);
            devGroup.add(bay);

            const bayLed = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, 0.004, 0.005),
              new THREE.MeshBasicMaterial({ color: b === 7 ? 0xf59e0b : 0x22d3ee })
            );
            bayLed.position.set(-devW / 2 + 0.05 + b * bayW, h * 0.2, frontZ + 0.01);
            devGroup.add(bayLed);
          }
        } else if (dev.type === 'ups') {
          // LCD Display screen on UPS
          const lcd = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, h * 0.55, 0.008),
            new THREE.MeshBasicMaterial({ color: 0x0284c7 })
          );
          lcd.position.set(-devW / 4, 0, frontZ + 0.004);
          devGroup.add(lcd);
        }

        // Selection cyan wireframe outline
        if (isSel) {
          const outline = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(devW + 0.02, h + 0.008, devD + 0.02)),
            new THREE.LineBasicMaterial({ color: 0x38bdf8 })
          );
          devGroup.add(outline);
        }

        rackRoot.add(devGroup);

        // Register top 3 key device categories for 3D callouts
        if (
          dev.type === 'patch_panel' ||
          dev.type === 'switch' ||
          dev.type === 'server' ||
          dev.type === 'ups'
        ) {
          if (calloutMeta.length < 3 && !calloutMeta.some((c) => c.device.type === dev.type)) {
            calloutMeta.push({
              device: dev,
              anchorLocal: new THREE.Vector3(
                calloutMeta.length % 2 === 0 ? devW / 2 : -devW / 2,
                yCenter,
                frontZ + zSlide
              ),
            });
          }
        }
      }

      requestRender();
    }

    function updateCallouts() {
      const w = container?.clientWidth || 640;
      const h = container?.clientHeight || 520;
      const next: CalloutAnchor[] = [];
      calloutMeta.forEach((item, idx) => {
        _projVec.copy(item.anchorLocal).project(camera);
        if (_projVec.z > 1) return;
        const targetXPct = Math.min(68, Math.max(32, ((_projVec.x + 1) / 2) * 100));
        const targetYPct = Math.min(82, Math.max(18, ((-_projVec.y + 1) / 2) * 100));
        const side: 'left' | 'right' = idx % 2 === 0 ? 'right' : 'left';
        const xPct = side === 'right' ? 81 : 19;
        const yPct = Math.min(82, Math.max(20, targetYPct - 2 + idx * 4));
        const statusColor =
          item.device.status === 'warning'
            ? '#f59e0b'
            : item.device.status === 'critical'
            ? '#ef4444'
            : '#22d3ee';
        next.push({
          deviceId: item.device.id,
          title: item.device.name,
          subtitle: `U${item.device.uStart} · ${item.device.type.replace('_', ' ').toUpperCase()}`,
          xPct,
          yPct,
          targetXPct,
          targetYPct,
          side,
          statusColor,
        });
      });
      if (w > 0 && h > 0) setCallouts(next);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let animatingPreset = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        if (animatingPreset) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 7, 0.032);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 7, 0.032);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 7, 0.032);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _lookTarget.x, 7, 0.032);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _lookTarget.y, 7, 0.032);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _lookTarget.z, 7, 0.032);
          if (camera.position.distanceTo(_camPosTarget) < 0.03) {
            camera.position.copy(_camPosTarget);
            controls.target.copy(_lookTarget);
            animatingPreset = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        updateCallouts();
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function setCameraPreset(p: CameraPreset, totalU: number) {
      const h = Math.max(1.2, totalU * uUnitH + 0.24);
      _lookTarget.set(0, h * 0.48, 0);
      if (p === 'front') _camPosTarget.set(0, h * 0.52, 3.75);
      else if (p === 'angle') _camPosTarget.set(-2.1, h * 0.62, 3.15);
      else if (p === 'rear') _camPosTarget.set(0.7, h * 0.56, -3.65);
      else _camPosTarget.set(1.55, h * 0.56, 3.65);

      if (isSoftwareGl) {
        camera.position.copy(_camPosTarget);
        controls.target.copy(_lookTarget);
        animatingPreset = false;
      } else {
        animatingPreset = true;
      }
      requestRender();
    }

    sceneApiRef.current = { rebuildRack, setCameraPreset };
    rebuildRack(rack, devices, selectedDeviceId, slideOutDeviceId, glassDoorOpen, rackLightOn);

    controls.addEventListener('start', () => {
      animatingPreset = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycast click to select rack device
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0 && hits[0].object.userData.device) {
        onSelectRef.current(hits[0].object.userData.device as RackDevice);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      perfTex.dispose();
      orbitTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.rebuildRack(
      rack,
      devices,
      selectedDeviceId,
      slideOutDeviceId,
      glassDoorOpen,
      rackLightOn
    );
  }, [rack, devices, selectedDeviceId, slideOutDeviceId, glassDoorOpen, rackLightOn]);

  const handlePreset = (p: CameraPreset) => {
    setPreset(p);
    sceneApiRef.current?.setCameraPreset(p, rack.totalU);
  };

  if (webglError) {
    return (
      <div className="h-[540px] rounded-xl bg-[#040d1e] border border-cyan-900/60 flex flex-col items-center justify-center text-slate-300 p-6 text-center gap-2">
        <p className="text-sm font-semibold">تعذر تهيئة محرك العرض ثلاثي الأبعاد للراك في هذا المتصفح</p>
        <p className="text-xs text-slate-400">يمكنك التبديل إلى المخطط التفصيلي 2D وفحص جميع الوحدات والمنافذ.</p>
      </div>
    );
  }

  return (
    <div
      data-testid="rack-3d-viewport"
      className="relative h-[560px] w-full rounded-xl overflow-hidden border border-cyan-900/50 bg-[#040d1e]"
    >
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Floating Rack Identifier Badge (matching digital twin focal header) */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
        <div className="px-5 py-1.5 rounded-lg bg-[#071936]/95 border border-cyan-400/50 text-center shadow-lg">
          <div className="text-xs font-mono font-bold tracking-wider text-cyan-200">
            {rack.code} · {rack.totalU}U
          </div>
          <div className="text-[10px] text-slate-300">{rack.nameAr}</div>
        </div>
      </div>

      {/* Projected 3D Callout SVG Leader Lines + Interactive Badges */}
      {callouts.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" aria-hidden="true">
          {callouts.map((c) => (
            <g key={`line-${c.deviceId}`}>
              <line
                x1={`${c.targetXPct}%`}
                y1={`${c.targetYPct}%`}
                x2={`${c.xPct}%`}
                y2={`${c.yPct}%`}
                stroke={c.statusColor}
                strokeWidth="1.2"
                strokeOpacity="0.8"
              />
              <circle
                cx={`${c.targetXPct}%`}
                cy={`${c.targetYPct}%`}
                r="3.5"
                fill={c.statusColor}
              />
            </g>
          ))}
        </svg>
      )}

      {callouts.map((c) => {
        const dev = devices.find((d) => d.id === c.deviceId);
        if (!dev) return null;
        const isSel = dev.id === selectedDeviceId;
        return (
          <button
            key={`btn-${c.deviceId}`}
            type="button"
            onClick={() => onSelectDevice(dev)}
            style={{
              left: `${c.xPct}%`,
              top: `${c.yPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`hidden md:flex absolute z-10 items-center gap-2 px-2.5 py-1 rounded-md border text-[10px] text-start transition-colors cursor-pointer ${
              isSel
                ? 'bg-[#0b2545] border-cyan-300 text-white'
                : 'bg-[#06152e]/95 border-cyan-500/45 text-cyan-100 hover:border-cyan-300'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: c.statusColor }}
            />
            <span className="truncate max-w-[125px] font-medium">{c.title}</span>
          </button>
        );
      })}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[96%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-md bg-[#06152e]/95 border border-cyan-800/70 text-[11px] text-cyan-100 hover:bg-[#0b2347] inline-flex items-center gap-1.5 cursor-pointer"
        >
          {dockCollapsed ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          <span>{dockCollapsed ? 'إظهار أدوات الراك 3D' : 'إخفاء الأدوات'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#06152e]/95 border border-cyan-800/70 shadow-lg">
            {(
              [
                { id: 'hero', label: 'منظور 3D' },
                { id: 'front', label: 'أمامي' },
                { id: 'angle', label: 'زاوية جانبية' },
                { id: 'rear', label: 'خلفي' },
              ] as { id: CameraPreset; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handlePreset(btn.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  preset === btn.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/90'
                }`}
              >
                {btn.label}
              </button>
            ))}

            <span className="h-4 w-px bg-cyan-900/70 mx-0.5" />

            <button
              type="button"
              onClick={() => setGlassDoorOpen((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                glassDoorOpen ? 'bg-sky-700/80 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>{glassDoorOpen ? 'الباب مفتوح' : 'باب زجاجي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setRackLightOn((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                rackLightOn ? 'bg-amber-600/80 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>إضاءة</span>
            </button>

            {selectedDeviceId && (
              <button
                type="button"
                onClick={() => onToggleSlideOut(selectedDeviceId)}
                className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  slideOutDeviceId === selectedDeviceId
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <MoveHorizontal className="w-3.5 h-3.5" />
                <span>{slideOutDeviceId === selectedDeviceId ? 'إدخال الوحدة' : 'سحب للخارج'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handlePreset('hero')}
              aria-label="إعادة ضبط الكاميرا"
              className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
