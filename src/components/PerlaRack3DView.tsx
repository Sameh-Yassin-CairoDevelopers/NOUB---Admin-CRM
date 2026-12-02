import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Cable,
  DoorClosed,
  DoorOpen,
  Eye,
  EyeOff,
  Lightbulb,
  MoveHorizontal,
  RotateCcw,
} from 'lucide-react';
import {
  MESHAWIR_RACK_META,
  RACK_EXTRA_SPECS,
  VLAN_DEFINITIONS,
  type RackDevice,
  type RackPort,
} from '../data/meshawirMasterData';

export type CameraPreset = 'hero' | 'front' | 'angle' | 'rear';

export interface ExtraHardwareInfo {
  title: string;
  subtitle: string;
  detail: string;
  statusNote?: string;
}

export interface PerlaRack3DViewProps {
  devices: RackDevice[];
  ports: RackPort[];
  selectedDeviceId: string | null;
  selectedPortId: string | null;
  r640SlidOut: boolean;
  glassDoorClosed: boolean;
  rackLightOn: boolean;
  showPatchCables: boolean;
  rearView: boolean;
  activeVlanFilter: string;
  searchQuery: string;
  onSelectDevice: (deviceId: string) => void;
  onSelectPort: (port: RackPort) => void;
  onPortDoubleClick?: (port: RackPort) => void;
  onInspectExtra: (info: ExtraHardwareInfo) => void;
  onSelectCable?: (cableId: string, info: ExtraHardwareInfo) => void;
  onToggleSlideOut: () => void;
  onToggleGlassDoor: () => void;
  onToggleRackLight: () => void;
  onTogglePatchCables: () => void;
  onRearViewChange: (isRear: boolean) => void;
}

interface HoverReadout {
  title: string;
  meta: string;
}

interface CalloutAnchor {
  deviceId: string;
  title: string;
  subtitle: string;
  xPct: number;
  yPct: number;
  targetXPct: number;
  targetYPct: number;
  statusColor: string;
}

const _projVec = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function getVlanColorHexNum(vlanId: number): number {
  if (vlanId >= 90 && vlanId <= 92) return 0xf59e0b;
  const found = VLAN_DEFINITIONS.find((v) => v.id === vlanId);
  if (!found) return 0x64748b;
  return Number.parseInt(found.colorHex.replace('#', ''), 16);
}

function portMatchesFilter(port: RackPort, activeVlanFilter: string, searchQuery: string): boolean {
  if (activeVlanFilter !== 'all') {
    if (activeVlanFilter === '90-92') {
      if (port.vlan_id < 90 || port.vlan_id > 92) return false;
    } else if (String(port.vlan_id) !== activeVlanFilter) {
      return false;
    }
  }
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    (port.label || '').toLowerCase().includes(q) ||
    (port.connected_device || '').toLowerCase().includes(q) ||
    (port.user_endpoint || '').toLowerCase().includes(q) ||
    (port.ip_address || '').toLowerCase().includes(q) ||
    (port.vlan_name || '').toLowerCase().includes(q)
  );
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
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
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#020617';
    for (let y = 6; y < 128; y += 12) {
      for (let x = 6; x < 128; x += 12) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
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

function createRailMarkingsTexture(totalU: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 64, 1024);
    const step = 1024 / totalU;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < totalU; i++) {
      const uNum = totalU - i;
      const y = i * step + step / 2;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(6, i * step + 3, 10, Math.max(4, step - 6));
      ctx.fillStyle = uNum % 5 === 0 || uNum === 27 || uNum === 1 ? '#38bdf8' : '#cbd5e1';
      ctx.fillText(String(uNum), 40, y);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(0, (i + 1) * step);
      ctx.lineTo(64, (i + 1) * step);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLcdTexture(
  line1: string,
  line2: string,
  bg = '#062c43',
  fg = '#7dd3fc',
  border = '#38bdf8'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = fg;
    ctx.font = 'bold 15px monospace';
    ctx.fillText(line1.slice(0, 28), 10, 24);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '12px monospace';
    ctx.fillText(line2.slice(0, 34), 10, 46);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPatchStripTexture(panelTitle: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 48;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 512, 48);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(panelTitle, 14, 16);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px monospace';
    const banksX = [24, 144, 264, 384];
    for (let b = 0; b < 4; b++) {
      for (let j = 0; j < 6; j++) {
        const num = String(b * 6 + j + 1).padStart(2, '0');
        ctx.fillText(num, banksX[b] + j * 17, 38);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeDynamicSubtree(
  root: THREE.Object3D,
  sharedGeos: Set<THREE.BufferGeometry>,
  sharedMats: Set<THREE.Material>
) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.LineSegments;
    if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as THREE.Mesh).material;
    if (mat) {
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (!sharedMats.has(m)) m.dispose();
        });
      } else if (!sharedMats.has(mat)) {
        mat.dispose();
      }
    }
  });
  while (root.children.length > 0) {
    root.remove(root.children[0]);
  }
}

export const PerlaRack3DView: React.FC<PerlaRack3DViewProps> = ({
  devices,
  ports,
  selectedDeviceId,
  selectedPortId,
  r640SlidOut,
  glassDoorClosed,
  rackLightOn,
  showPatchCables,
  rearView,
  activeVlanFilter,
  searchQuery,
  onSelectDevice,
  onSelectPort,
  onPortDoubleClick,
  onInspectExtra,
  onSelectCable,
  onToggleSlideOut,
  onToggleGlassDoor,
  onToggleRackLight,
  onTogglePatchCables,
  onRearViewChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>(rearView ? 'rear' : 'hero');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [callouts, setCallouts] = useState<CalloutAnchor[]>([]);
  const [hoverInfo, setHoverInfo] = useState<HoverReadout | null>(null);

  const callbacksRef = useRef({
    onSelectDevice,
    onSelectPort,
    onPortDoubleClick,
    onInspectExtra,
    onSelectCable,
  });
  callbacksRef.current = {
    onSelectDevice,
    onSelectPort,
    onPortDoubleClick,
    onInspectExtra,
    onSelectCable,
  };

  const sceneApiRef = useRef<{
    rebuildRack: (params: {
      devices: RackDevice[];
      ports: RackPort[];
      selectedDeviceId: string | null;
      selectedPortId: string | null;
      r640SlidOut: boolean;
      glassDoorClosed: boolean;
      rackLightOn: boolean;
      showPatchCables: boolean;
      rearView: boolean;
      activeVlanFilter: string;
      searchQuery: string;
    }) => void;
    setCameraPreset: (p: CameraPreset) => void;
    setTargetSlide: (slid: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const nextPreset: CameraPreset = rearView ? 'rear' : 'hero';
    setPreset((prev) => {
      if (rearView) return 'rear';
      return prev === 'rear' ? 'hero' : prev;
    });
    sceneApiRef.current?.setCameraPreset(nextPreset);
  }, [rearView]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isDisposed = false;
    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    const initW = container.clientWidth || 720;
    const initH = container.clientHeight || 680;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09111e);
    scene.fog = new THREE.FogExp2(0x09111e, 0.038);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const totalU = MESHAWIR_RACK_META.total_units;
    const uUnitH = 0.0445;
    const cabW = 0.74;
    const cabD = 0.96;
    const rackHeightMeters = totalU * uUnitH + 0.16;

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 60);
    camera.position.set(1.38, rackHeightMeters * 0.56, 3.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, rackHeightMeters * 0.5, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.15;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.update();

    // Clean Studio 3-Point Lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(3.0, 4.8, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.15);
    fillLight.position.set(-3.2, 3.0, 2.5);
    scene.add(fillLight);

    const rearFillLight = new THREE.DirectionalLight(0xbae6fd, 0.95);
    rearFillLight.position.set(0.8, 2.6, -3.5);
    scene.add(rearFillLight);

    const cabinetSpot = new THREE.PointLight(0xe0f2fe, 1.8, 4.5);
    cabinetSpot.position.set(0, rackHeightMeters + 0.22, 0.65);
    scene.add(cabinetSpot);

    // Server room technical floor grid + subtle plinth floor pad
    const floorGrid = new THREE.GridHelper(14, 28, 0x1e3a5f, 0x111c31);
    floorGrid.position.y = 0.004;
    scene.add(floorGrid);

    const floorPadGeo = new THREE.PlaneGeometry(1.4, 1.5);
    const floorPadMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.7,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorPad = new THREE.Mesh(floorPadGeo, floorPadMat);
    floorPad.rotation.x = -Math.PI / 2;
    floorPad.position.y = 0.008;
    floorPad.receiveShadow = !isSoftwareGl;
    scene.add(floorPad);

    // Shared Textures & PBR Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const perfTex = createPerforatedTexture();
    perfTex.anisotropy = maxAniso;

    const railTex = createRailMarkingsTexture(totalU);
    railTex.anisotropy = maxAniso;

    const pp1Tex = createPatchStripTexture('PP1 · CAT6 24P');
    pp1Tex.anisotropy = maxAniso;

    const pp2Tex = createPatchStripTexture('PP2 · CAT6 24P');
    pp2Tex.anisotropy = maxAniso;

    const gsLcdTex = createLcdTexture(
      RACK_EXTRA_SPECS.grandstreamLcd.displayLine1,
      RACK_EXTRA_SPECS.grandstreamLcd.displayLine2
    );
    gsLcdTex.anisotropy = maxAniso;

    const upsLcdTex = createLcdTexture(
      'UPS 1500VA · PENDING',
      'PLANNED SLOT · U01',
      '#1e293b',
      '#fbbf24',
      '#64748b'
    );
    upsLcdTex.anisotropy = maxAniso;

    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.8,
      roughness: 0.28,
    });
    const aluminumSilverMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.24,
    });
    const ciscoChassisMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.72,
      roughness: 0.34,
    });
    const chassisDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.52,
      roughness: 0.48,
    });
    const sidePanelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: perfTex,
      metalness: 0.48,
      roughness: 0.52,
    });
    const railMarkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: railTex,
      metalness: 0.55,
      roughness: 0.35,
    });
    const brushedFaceMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.68,
      roughness: 0.36,
    });
    const serverFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      metalness: 0.6,
      roughness: 0.38,
    });
    const pbxBodyMat = new THREE.MeshStandardMaterial({
      color: 0x273244,
      metalness: 0.42,
      roughness: 0.45,
    });
    const copperPortShellMat = new THREE.MeshStandardMaterial({
      color: 0x09111f,
      metalness: 0.35,
      roughness: 0.6,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfdbfe,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.26,
      transmission: isSoftwareGl ? 0 : 0.45,
      depthWrite: false,
    });
    const pp1StripMat = new THREE.MeshBasicMaterial({ map: pp1Tex });
    const pp2StripMat = new THREE.MeshBasicMaterial({ map: pp2Tex });
    const gsLcdMat = new THREE.MeshBasicMaterial({ map: gsLcdTex });
    const upsLcdMat = new THREE.MeshBasicMaterial({ map: upsLcdTex });
    const canopyAccentMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });

    const sharedGeos = new Set<THREE.BufferGeometry>([floorPadGeo]);
    const sharedMats = new Set<THREE.Material>([
      floorPadMat,
      frameSteelMat,
      aluminumSilverMat,
      ciscoChassisMat,
      chassisDarkMat,
      sidePanelMat,
      railMarkMat,
      brushedFaceMat,
      serverFaceMat,
      pbxBodyMat,
      copperPortShellMat,
      glassMat,
      pp1StripMat,
      pp2StripMat,
      gsLcdMat,
      upsLcdMat,
      canopyAccentMat,
    ]);

    const rackRoot = new THREE.Group();
    scene.add(rackRoot);

    let interactables: THREE.Object3D[] = [];
    let calloutMeta: { device: RackDevice; anchorLocal: THREE.Vector3; subtitle: string; color: string }[] = [];
    let r640GroupRef: THREE.Group | null = null;
    let r640CurrentZ = r640SlidOut ? 0.24 : 0;
    let r640TargetZ = r640CurrentZ;
    let animatingSlide = false;

    function registerHit(obj: THREE.Object3D, payload: Record<string, unknown>) {
      obj.userData = { ...obj.userData, ...payload };
      interactables.push(obj);
    }

    function rebuildRack(params: {
      devices: RackDevice[];
      ports: RackPort[];
      selectedDeviceId: string | null;
      selectedPortId: string | null;
      r640SlidOut: boolean;
      glassDoorClosed: boolean;
      rackLightOn: boolean;
      showPatchCables: boolean;
      rearView: boolean;
      activeVlanFilter: string;
      searchQuery: string;
    }) {
      if (isDisposed) return;
      disposeDynamicSubtree(rackRoot, sharedGeos, sharedMats);
      interactables = [];
      calloutMeta = [];
      r640GroupRef = null;

      cabinetSpot.intensity = params.rackLightOn ? 1.85 : 0.35;
      r640TargetZ = params.r640SlidOut ? 0.24 : 0;
      if (isSoftwareGl) r640CurrentZ = r640TargetZ;

      const totalH = totalU * uUnitH + 0.16;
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

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const foot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.026, 0.016, 12),
            frameSteelMat
          );
          foot.position.set(sx * (cabW / 2 - 0.05), 0.008, sz * (cabD / 2 - 0.05));
          rackRoot.add(foot);
        }
      }

      // 2. Top Canopy + 4 Modeled Cooling Fans (F1..F4)
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.04, topH, cabD + 0.04),
        chassisDarkMat
      );
      canopy.position.y = totalH - topH / 2;
      canopy.castShadow = !isSoftwareGl;
      rackRoot.add(canopy);

      const canopyAccent = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.046, 0.008, cabD + 0.046),
        canopyAccentMat
      );
      canopyAccent.position.y = totalH - topH + 0.006;
      rackRoot.add(canopyAccent);

      const fanPositions: [number, number][] = [
        [0.14, 0.18],
        [-0.14, 0.18],
        [0.14, -0.18],
        [-0.14, -0.18],
      ];
      RACK_EXTRA_SPECS.roofFans.forEach((fan, idx) => {
        const [fx, fz] = fanPositions[idx] || [0, 0];
        const fanHousing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, 0.022, 20),
          frameSteelMat
        );
        fanHousing.position.set(fx, totalH + 0.004, fz);
        registerHit(fanHousing, {
          hoverTitle: fan.label,
          hoverMeta: `${fan.rpm} RPM · ${fan.airflowCfm} CFM`,
          extraInfo: {
            title: fan.label,
            subtitle: `${fan.rpm} RPM · ${fan.airflowCfm} CFM`,
            detail: fan.notes,
            statusNote: 'مروحة سقفية 120mm متصلة بوحدة التوزيع PDU',
          } satisfies ExtraHardwareInfo,
        });
        rackRoot.add(fanHousing);

        const fanHub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.024, 14),
          chassisDarkMat
        );
        fanHub.position.set(fx, totalH + 0.006, fz);
        rackRoot.add(fanHub);
      });

      // 3. Four Vertical Steel Corner Posts + 19" U-Marked Inner Rails
      const postGeo = new THREE.BoxGeometry(0.045, bodyH, 0.045);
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

      const railGeo = new THREE.BoxGeometry(0.032, bodyH, 0.018);
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, railMarkMat);
        rail.position.set(sx * (cabW / 2 - 0.062), baseH + bodyH / 2, cabD / 2 - 0.07);
        rackRoot.add(rail);
      }

      // 4. Side Perforated Panels & Rear Door (swung open in rearView)
      for (const sx of [-1, 1]) {
        const sidePanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, bodyH - 0.02, cabD - 0.1),
          sidePanelMat
        );
        sidePanel.position.set(sx * (cabW / 2 - 0.01), baseH + bodyH / 2, 0);
        rackRoot.add(sidePanel);
      }

      if (!params.rearView) {
        const rearDoor = new THREE.Mesh(
          new THREE.BoxGeometry(cabW - 0.08, bodyH - 0.02, 0.016),
          sidePanelMat
        );
        rearDoor.position.set(0, baseH + bodyH / 2, -cabD / 2 + 0.012);
        rackRoot.add(rearDoor);
      } else {
        const rearDoorPivot = new THREE.Group();
        rearDoorPivot.position.set(-cabW / 2 + 0.04, baseH + bodyH / 2, -cabD / 2 + 0.012);
        rearDoorPivot.rotation.y = Math.PI * 0.58;
        const rearDoorLeaf = new THREE.Mesh(
          new THREE.BoxGeometry(cabW - 0.08, bodyH - 0.02, 0.016),
          sidePanelMat
        );
        rearDoorLeaf.position.set((cabW - 0.08) / 2, 0, 0);
        rearDoorPivot.add(rearDoorLeaf);
        rackRoot.add(rearDoorPivot);
      }

      // 5. Optional Hinged Front Glass Door
      if (params.glassDoorClosed) {
        const doorFrame = new THREE.Group();
        const glassPane = new THREE.Mesh(
          new THREE.PlaneGeometry(cabW - 0.1, bodyH - 0.06),
          glassMat
        );
        glassPane.position.set(0, baseH + bodyH / 2, cabD / 2 - 0.008);
        glassPane.renderOrder = 4;
        doorFrame.add(glassPane);

        const doorHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, 0.18, 0.018),
          frameSteelMat
        );
        doorHandle.position.set(cabW / 2 - 0.07, baseH + bodyH / 2, cabD / 2 + 0.004);
        doorFrame.add(doorHandle);
        rackRoot.add(doorFrame);
      }

      const devW = cabW - 0.15;
      const devD = cabD - 0.22;
      const ciscoPorts = params.ports
        .filter((p) => p.device_id === 'cisco-switch-48')
        .sort((a, b) => a.port_number - b.port_number);
      const er8411Ports = params.ports
        .filter((p) => p.device_id === 'tplink-er8411-fw')
        .sort((a, b) => a.port_number - b.port_number);
      const pbxPorts = params.ports
        .filter((p) => p.device_id === 'grandstream-pbx-604a')
        .sort((a, b) => a.port_number - b.port_number);

      const getUCenterY = (uStart: number, uHeight: number) =>
        baseH + (uStart - 1 + uHeight / 2) * uUnitH;

      const cableAnchors: Record<string, THREE.Vector3> = {};

      // 6. Real Perla 27U Devices in Exact Documented Order
      for (const dev of params.devices) {
        const isSel = dev.id === params.selectedDeviceId;
        const h = Math.max(0.036, dev.u_height * uUnitH - 0.004);
        const yCenter = getUCenterY(dev.u_position_start, dev.u_height);
        const isR640 = dev.id === 'dell-r640';
        const zOffset = isR640 ? r640CurrentZ : 0;

        // U23-U21 Open 3U Airflow Separation Bay
        if (dev.device_category === 'spacer') {
          const spacerGroup = new THREE.Group();
          spacerGroup.position.set(0, yCenter, -0.02);

          const hitBox = new THREE.Mesh(
            new THREE.BoxGeometry(devW, h, 0.05),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.02, color: 0x38bdf8 })
          );
          hitBox.position.z = devD / 2 - 0.025;
          registerHit(hitBox, {
            deviceId: dev.id,
            hoverTitle: 'U23–U21 · مسافة تهوية وفصل حراري (3U)',
            hoverMeta: 'فراغ تهوية مفتوح بين السيرفرات ومنظومة المراقبة والسنترال',
          });
          spacerGroup.add(hitBox);

          for (const sx of [-1, 1]) {
            const bracket = new THREE.Mesh(
              new THREE.BoxGeometry(0.016, h - 0.006, 0.022),
              frameSteelMat
            );
            bracket.position.set(sx * (devW / 2 - 0.005), 0, devD / 2 - 0.01);
            spacerGroup.add(bracket);
          }

          if (isSel) {
            const outline = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(devW + 0.016, h + 0.004, 0.05)),
              new THREE.LineBasicMaterial({ color: 0x38bdf8 })
            );
            outline.position.z = devD / 2 - 0.025;
            spacerGroup.add(outline);
          }

          rackRoot.add(spacerGroup);
          continue;
        }

        // U19: Grandstream 604A sits on a real 1U Vented Cantilever Rack Shelf (non-rackmount compact appliance)
        if (dev.id === 'grandstream-pbx-604a') {
          const shelfGroup = new THREE.Group();
          shelfGroup.position.set(0, yCenter, -0.02);
          const frontZ = devD / 2 + 0.003;

          // 1U steel cantilever rack shelf base + side ears
          const shelfPlate = new THREE.Mesh(
            new THREE.BoxGeometry(devW, 0.005, 0.34),
            frameSteelMat
          );
          shelfPlate.position.set(0, -h / 2 + 0.003, devD / 2 - 0.17);
          shelfGroup.add(shelfPlate);

          for (const sx of [-1, 1]) {
            const ear = new THREE.Mesh(
              new THREE.BoxGeometry(0.02, h, 0.008),
              frameSteelMat
            );
            ear.position.set(sx * (devW / 2 + 0.012), 0, frontZ);
            shelfGroup.add(ear);
          }

          // Compact desktop Grandstream UCM6304A ("604A") centered on shelf (~55% rack width)
          const pbxW = devW * 0.62;
          const pbxH = h * 0.82;
          const pbxD = 0.24;
          const pbxZ = devD / 2 - pbxD / 2 - 0.01;
          const pbxFrontZ = pbxZ + pbxD / 2 + 0.002;

          const pbxBody = new THREE.Mesh(
            new THREE.BoxGeometry(pbxW, pbxH, pbxD),
            pbxBodyMat
          );
          pbxBody.position.set(0, -h / 2 + 0.006 + pbxH / 2, pbxZ);
          pbxBody.castShadow = !isSoftwareGl;
          registerHit(pbxBody, {
            deviceId: dev.id,
            hoverTitle: dev.arabic_name,
            hoverMeta: `U19 (على رف) · ${dev.ip_management || '192.168.30.1:8089'} · ${pbxPorts.length} منافذ`,
          });
          shelfGroup.add(pbxBody);

          // Silver bezel accent bar on Grandstream 604A
          const silverTrim = new THREE.Mesh(
            new THREE.BoxGeometry(pbxW - 0.01, 0.006, 0.006),
            aluminumSilverMat
          );
          silverTrim.position.set(0, -h / 2 + 0.009, pbxFrontZ);
          shelfGroup.add(silverTrim);

          // 128x32 Backlit LCD Screen on left half of UCM6304A
          const lcdMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.135, pbxH * 0.68),
            gsLcdMat
          );
          lcdMesh.position.set(-pbxW / 2 + 0.082, 0.002, pbxFrontZ + 0.003);
          registerHit(lcdMesh, {
            deviceId: dev.id,
            hoverTitle: 'شاشة Grandstream 604A LCD (128×32)',
            hoverMeta: RACK_EXTRA_SPECS.grandstreamLcd.displayLine1,
            extraInfo: {
              title: 'شاشة Grandstream 604A LCD (128×32)',
              subtitle: RACK_EXTRA_SPECS.grandstreamLcd.displayLine1,
              detail: RACK_EXTRA_SPECS.grandstreamLcd.displayLine2,
              statusNote: RACK_EXTRA_SPECS.grandstreamLcd.conflictNote,
            } satisfies ExtraHardwareInfo,
          });
          shelfGroup.add(lcdMesh);

          // Clickable FXO/FXS/WAN/LAN Ports on right half of UCM6304A
          const pbxStartX = -0.01;
          const pbxSlotW = (pbxW / 2 - 0.015) / Math.max(1, pbxPorts.length);
          pbxPorts.forEach((port, idx) => {
            const visible = portMatchesFilter(port, params.activeVlanFilter, params.searchQuery);
            const isPortSel = port.id === params.selectedPortId;
            const pColor = isPortSel
              ? 0xffffff
              : !visible
                ? 0x1e293b
                : port.status === 'active'
                  ? 0x22c55e
                  : 0x475569;
            const pMesh = new THREE.Mesh(
              new THREE.BoxGeometry(pbxSlotW * 0.72, pbxH * 0.52, 0.009),
              new THREE.MeshBasicMaterial({ color: pColor })
            );
            pMesh.position.set(pbxStartX + idx * pbxSlotW + pbxSlotW / 2, 0.002, pbxFrontZ + 0.003);
            registerHit(pMesh, {
              deviceId: dev.id,
              port,
              hoverTitle: `604A · ${port.label}`,
              hoverMeta: `${port.connected_device || ''} (${port.ip_address || '—'})`,
            });
            shelfGroup.add(pMesh);
          });

          cableAnchors['pbx-lan'] = new THREE.Vector3(pbxW / 2 - 0.02, yCenter, pbxFrontZ + 0.01);

          if (isSel) {
            const outline = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(pbxW + 0.016, pbxH + 0.008, pbxD + 0.016)),
              new THREE.LineBasicMaterial({ color: 0x38bdf8 })
            );
            outline.position.copy(pbxBody.position);
            shelfGroup.add(outline);
          }

          rackRoot.add(shelfGroup);
          calloutMeta.push({
            device: { ...dev, name: 'Grandstream 604A (رف U19)' },
            subtitle: `U19 · ${(dev.ip_management || '').replace('https://', '')}`,
            color: '#34d399',
            anchorLocal: new THREE.Vector3(-pbxW / 2, yCenter, pbxFrontZ),
          });
          continue;
        }

        // Standard 19-inch Rackmount Devices
        const devGroup = new THREE.Group();
        devGroup.position.set(0, yCenter, -0.02 + zOffset);
        if (isR640) r640GroupRef = devGroup;

        const devDepth =
          dev.device_category === 'patch_panel'
            ? 0.14
            : dev.device_category === 'firewall'
              ? 0.34
              : dev.device_category === 'switch'
                ? 0.44
                : devD;

        const chassisZShift = (devD - devDepth) / 2;
        const chassisMat =
          dev.id === 'cisco-switch-48'
            ? ciscoChassisMat
            : dev.device_category === 'server' || dev.device_category === 'nvr'
              ? serverFaceMat
              : brushedFaceMat;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(devW, h, devDepth),
          chassisMat
        );
        body.position.z = chassisZShift;
        body.castShadow = !isSoftwareGl;
        body.receiveShadow = !isSoftwareGl;
        registerHit(body, {
          deviceId: dev.id,
          hoverTitle: dev.arabic_name,
          hoverMeta: `U${dev.u_position_start} · ${dev.model} · ${dev.ip_management || 'Passive'}`,
        });
        devGroup.add(body);

        const frontZ = devD / 2 + 0.003;
        const rearZ = chassisZShift - devDepth / 2 - 0.003;

        // Rack Ears
        const earMat = isR640 || dev.id === 'cisco-switch-48' ? aluminumSilverMat : frameSteelMat;
        const earGeo = new THREE.BoxGeometry(0.02, h, 0.008);
        for (const sx of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(sx * (devW / 2 + 0.012), 0, frontZ);
          devGroup.add(ear);
        }

        // R640 Telescoping Slide Rails
        if (isR640 && (params.r640SlidOut || !isSoftwareGl)) {
          for (const sx of [-1, 1]) {
            const slideRail = new THREE.Mesh(
              new THREE.BoxGeometry(0.01, 0.014, 0.34),
              aluminumSilverMat
            );
            slideRail.position.set(sx * (devW / 2 + 0.008), 0, -0.14);
            devGroup.add(slideRail);
          }
        }

        // U27 & U25: Patch Panels (6-6-6-6 banks + printed numbering strip)
        if (dev.id === 'patch-panel-1' || dev.id === 'patch-panel-2') {
          const isPp1 = dev.id === 'patch-panel-1';
          const stripOverlay = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.02, h * 0.9),
            isPp1 ? pp1StripMat : pp2StripMat
          );
          stripOverlay.position.set(0, 0, frontZ + 0.001);
          devGroup.add(stripOverlay);

          const bankGap = 0.018;
          const totalBanksW = devW - 0.06;
          const bankW = (totalBanksW - bankGap * 3) / 4;
          const jackW = bankW / 6;

          for (let bank = 0; bank < 4; bank++) {
            const bankStartX = -totalBanksW / 2 + bank * (bankW + bankGap);
            for (let j = 0; j < 6; j++) {
              const idx = bank * 6 + j;
              const swPortNum = isPp1 ? idx + 1 : 17 + idx;
              const linkedPort = ciscoPorts.find((p) => p.port_number === swPortNum);
              const isPrinter = isPp1 && swPortNum === 7;
              const isPortSel = linkedPort && linkedPort.id === params.selectedPortId;
              const visible = linkedPort
                ? portMatchesFilter(linkedPort, params.activeVlanFilter, params.searchQuery)
                : true;

              const jackColor = isPortSel
                ? 0xfef08a
                : isPrinter
                  ? 0xf97316
                  : linkedPort?.status === 'active'
                    ? getVlanColorHexNum(linkedPort.vlan_id)
                    : 0x334155;

              const jackMesh = new THREE.Mesh(
                new THREE.BoxGeometry(jackW * 0.76, h * 0.44, 0.009),
                new THREE.MeshBasicMaterial({
                  color: visible ? jackColor : 0x1e293b,
                })
              );
              const px = bankStartX + j * jackW + jackW / 2;
              jackMesh.position.set(px, -h * 0.04, frontZ + 0.004);
              if (linkedPort) {
                registerHit(jackMesh, {
                  deviceId: dev.id,
                  port: linkedPort,
                  hoverTitle: `${isPp1 ? 'PP1' : 'PP2'}-${String(idx + 1).padStart(2, '0')} → ${linkedPort.label}`,
                  hoverMeta: `${linkedPort.connected_device || ''} · ${linkedPort.ip_address || ''}`,
                });
              }
              devGroup.add(jackMesh);
            }
          }
          cableAnchors[dev.id] = new THREE.Vector3(-devW * 0.28, yCenter, frontZ + 0.01);
        } else if (dev.id === 'cisco-switch-48') {
          // Authentic Cisco Catalyst 3850-48P: Left Status/Console + 48 Staggered Ports + Right 4x10G SFP+ Module
          const leftLedPanel = new THREE.Mesh(
            new THREE.BoxGeometry(0.036, h * 0.72, 0.006),
            chassisDarkMat
          );
          leftLedPanel.position.set(-devW / 2 + 0.022, 0, frontZ + 0.002);
          devGroup.add(leftLedPanel);

          const portsAreaW = devW - 0.165;
          const colW = portsAreaW / 24;
          const startX = -devW / 2 + 0.052;

          for (let col = 0; col < 24; col++) {
            // Physical 12-port group gap after port 24 (col 12)
            const groupGap = col >= 12 ? 0.01 : 0;
            const oddPort = ciscoPorts.find((p) => p.port_number === col * 2 + 1);
            const evenPort = ciscoPorts.find((p) => p.port_number === col * 2 + 2);
            const pair: [RackPort | undefined, number][] = [
              [oddPort, h * 0.2],
              [evenPort, -h * 0.2],
            ];
            for (const [port, py] of pair) {
              if (!port) continue;
              const visible = portMatchesFilter(port, params.activeVlanFilter, params.searchQuery);
              const isPortSel = port.id === params.selectedPortId;
              const vlanHex = getVlanColorHexNum(port.vlan_id);
              const ledColor = isPortSel
                ? 0xffffff
                : !visible
                  ? 0x1e293b
                  : port.status === 'active'
                    ? vlanHex
                    : port.status === 'standby'
                      ? 0xf59e0b
                      : 0x334155;

              const cage = new THREE.Mesh(
                new THREE.BoxGeometry(colW * 0.76, h * 0.3, 0.007),
                copperPortShellMat
              );
              cage.position.set(startX + col * colW + groupGap, py, frontZ + 0.002);
              registerHit(cage, {
                deviceId: dev.id,
                port,
                hoverTitle: `${port.label} · ${port.connected_device || 'متاح'}`,
                hoverMeta: `${port.vlan_name || ''} · IP: ${port.ip_address || '—'} · ${port.user_endpoint || ''}`,
              });
              devGroup.add(cage);

              const led = new THREE.Mesh(
                new THREE.BoxGeometry(colW * 0.56, h * 0.13, 0.009),
                new THREE.MeshBasicMaterial({ color: ledColor })
              );
              led.position.set(startX + col * colW + groupGap, py + h * 0.14, frontZ + 0.004);
              registerHit(led, {
                deviceId: dev.id,
                port,
                hoverTitle: `${port.label} · ${port.connected_device || 'متاح'}`,
                hoverMeta: `${port.vlan_name || ''} · IP: ${port.ip_address || '—'}`,
              });
              devGroup.add(led);
            }
          }

          // 4x 10G SFP+ Network Module on Right
          const sfpStartX = devW / 2 - 0.088;
          RACK_EXTRA_SPECS.sfpUplinks.forEach((sfp, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const sfpMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.032, h * 0.34, 0.011),
              new THREE.MeshBasicMaterial({
                color: sfp.status === 'active' ? 0x22d3ee : 0x334155,
              })
            );
            sfpMesh.position.set(
              sfpStartX + col * 0.038,
              row === 0 ? h * 0.2 : -h * 0.2,
              frontZ + 0.004
            );
            registerHit(sfpMesh, {
              deviceId: dev.id,
              hoverTitle: sfp.portLabel,
              hoverMeta: `${sfp.transceiver} → ${sfp.destination}`,
              extraInfo: {
                title: sfp.portLabel,
                subtitle: `${sfp.transceiver} · ${sfp.speed}`,
                detail: `${sfp.destination} — ${sfp.notes}`,
                statusNote: sfp.status === 'active' ? 'وصلة 10G نشطة' : 'منفذ جاهز للتوسع',
              } satisfies ExtraHardwareInfo,
            });
            devGroup.add(sfpMesh);
          });

          // Rear Dual 715W PSUs
          RACK_EXTRA_SPECS.ciscoPsus.forEach((psu, idx) => {
            const psuMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.11, h * 0.72, 0.016),
              frameSteelMat
            );
            psuMesh.position.set(-devW / 2 + 0.09 + idx * 0.13, 0, rearZ - 0.004);
            registerHit(psuMesh, {
              deviceId: dev.id,
              hoverTitle: psu.label,
              hoverMeta: `${psu.watts}W Redundant PSU`,
              extraInfo: {
                title: psu.label,
                subtitle: `Cisco Catalyst 3850 · ${psu.watts}W`,
                detail: psu.conflictNote,
                statusNote: 'غير مؤكد — برجاء مراجعة إدارة التكنولوجيا (سامح ياسين) (-48P-S vs -48P-L)',
              } satisfies ExtraHardwareInfo,
            });
            devGroup.add(psuMesh);

            const psuLed = new THREE.Mesh(
              new THREE.BoxGeometry(0.014, 0.008, 0.008),
              new THREE.MeshBasicMaterial({ color: 0x10b981 })
            );
            psuLed.position.set(-devW / 2 + 0.13 + idx * 0.13, 0, rearZ - 0.012);
            devGroup.add(psuLed);
          });

          cableAnchors['cisco-left'] = new THREE.Vector3(-devW * 0.28, yCenter, frontZ + 0.01);
          cableAnchors['cisco-sfp'] = new THREE.Vector3(devW / 2 - 0.07, yCenter, frontZ + 0.015);
          cableAnchors['cisco-voip'] = new THREE.Vector3(-devW * 0.04, yCenter, frontZ + 0.01);
        } else if (isR640) {
          // Authentic Dell PowerEdge R640 8x 2.5" Hot-Swap Caddies + Metallic Latches + Rear Dual 750W PSUs
          const bayCount = RACK_EXTRA_SPECS.r640DriveBays.length;
          const bayAreaW = devW - 0.13;
          const bayW = bayAreaW / bayCount;
          RACK_EXTRA_SPECS.r640DriveBays.forEach((drive, bIdx) => {
            const bx = -devW / 2 + 0.045 + bIdx * bayW + bayW / 2;
            const bayBody = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.86, h * 0.72, 0.012),
              new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                metalness: 0.78,
                roughness: 0.25,
              })
            );
            bayBody.position.set(bx, 0, frontZ + 0.004);
            registerHit(bayBody, {
              deviceId: dev.id,
              hoverTitle: drive.label,
              hoverMeta: `${drive.capacity} · ${drive.raidRole}`,
              extraInfo: {
                title: drive.label,
                subtitle: `${drive.capacity} · ${drive.raidRole}`,
                detail: `${drive.interfaceType} · ${drive.notes}`,
                statusNote:
                  drive.status === 'hot_spare'
                    ? 'Hot Spare جاهز للتعويض الفوري'
                    : 'قرص نشط بالمصفوفة',
              } satisfies ExtraHardwareInfo,
            });
            devGroup.add(bayBody);

            // Metallic release latch handle
            const latch = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.22, h * 0.48, 0.004),
              aluminumSilverMat
            );
            latch.position.set(bx - bayW * 0.22, -h * 0.05, frontZ + 0.012);
            devGroup.add(latch);

            const bayLed = new THREE.Mesh(
              new THREE.BoxGeometry(0.01, 0.005, 0.006),
              new THREE.MeshBasicMaterial({
                color: drive.status === 'hot_spare' ? 0xf59e0b : 0x22d3ee,
              })
            );
            bayLed.position.set(bx + bayW * 0.18, h * 0.22, frontZ + 0.011);
            devGroup.add(bayLed);
          });

          // Right Front Power/iDRAC Tag
          const idracBadge = new THREE.Mesh(
            new THREE.BoxGeometry(0.052, h * 0.6, 0.012),
            new THREE.MeshBasicMaterial({ color: 0x0284c7 })
          );
          idracBadge.position.set(devW / 2 - 0.036, 0, frontZ + 0.005);
          registerHit(idracBadge, {
            deviceId: dev.id,
            hoverTitle: 'Dell R640 iDRAC9 & Proxmox Z440',
            hoverMeta: 'iDRAC9: 192.168.10.9 · R640: .10.10 · Z440: .10.20',
            extraInfo: {
              title: 'Dell R640 iDRAC9 & Proxmox Z440',
              subtitle: 'iDRAC9: 192.168.10.9 · R640: .10.10 · Z440: .10.20',
              detail: '2× Xeon Gold 8160 (48T) · 64GB ECC · PERC H730P · 4× 1GbE LACP (Gi1/0/25-28).',
              statusNote: 'اضغط "سحب R640" لإخراج السيرفر على القضبان',
            } satisfies ExtraHardwareInfo,
          });
          devGroup.add(idracBadge);

          // Rear Dual 750W PSUs + 4x LACP + Dedicated iDRAC9 Port
          for (let p = 0; p < 2; p++) {
            const psu = new THREE.Mesh(
              new THREE.BoxGeometry(0.09, h * 0.72, 0.016),
              new THREE.MeshBasicMaterial({ color: 0x10b981 })
            );
            psu.position.set(-devW / 2 + 0.07 + p * 0.11, 0, rearZ - 0.005);
            registerHit(psu, {
              deviceId: dev.id,
              hoverTitle: `Dell R640 PSU-${p + 1} (750W Platinum)`,
              hoverMeta: 'Redundant Hot-Plug Power Supply',
              extraInfo: {
                title: `Dell R640 PSU-${p + 1} (750W Platinum)`,
                subtitle: 'Redundant Hot-Plug Power Supply',
                detail: 'مصدر تغذية مزدوج متصل بوحدة التوزيع PDU داخل كابينة Perla 27U.',
              } satisfies ExtraHardwareInfo,
            });
            devGroup.add(psu);
          }

          const lacpBlock = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, h * 0.55, 0.014),
            new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
          );
          lacpBlock.position.set(0.05, 0, rearZ - 0.005);
          devGroup.add(lacpBlock);

          const idracRear = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, h * 0.55, 0.014),
            new THREE.MeshBasicMaterial({ color: 0xef4444 })
          );
          idracRear.position.set(devW / 2 - 0.05, 0, rearZ - 0.005);
          devGroup.add(idracRear);
        } else if (dev.id === 'nvr-16-ch') {
          // Hikvision DS-7616NI-I2/16P Matte-Black NVR
          const hikBadge = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, h * 0.28, 0.008),
            aluminumSilverMat
          );
          hikBadge.position.set(-devW / 2 + 0.07, 0, frontZ + 0.004);
          devGroup.add(hikBadge);

          const camStrip = new THREE.Mesh(
            new THREE.BoxGeometry(devW * 0.42, h * 0.18, 0.008),
            new THREE.MeshBasicMaterial({ color: 0xa855f7 })
          );
          camStrip.position.set(0.02, 0, frontZ + 0.004);
          devGroup.add(camStrip);

          for (let ledIdx = 0; ledIdx < 3; ledIdx++) {
            const l = new THREE.Mesh(
              new THREE.BoxGeometry(0.014, 0.008, 0.008),
              new THREE.MeshBasicMaterial({ color: ledIdx === 0 ? 0xef4444 : 0x10b981 })
            );
            l.position.set(devW / 2 - 0.04 - ledIdx * 0.025, 0, frontZ + 0.005);
            devGroup.add(l);
          }
        } else if (dev.id === 'tplink-er8411-fw') {
          // Authentic TP-Link ER8411 1U Rackmount Enterprise Router
          const brandPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.095, h * 0.42, 0.006),
            aluminumSilverMat
          );
          brandPlate.position.set(-devW / 2 + 0.065, 0, frontZ + 0.003);
          devGroup.add(brandPlate);

          const erStartX = -0.06;
          const erSlotW = (devW / 2 + 0.03) / Math.max(1, er8411Ports.length);
          er8411Ports.forEach((port, idx) => {
            const visible = portMatchesFilter(port, params.activeVlanFilter, params.searchQuery);
            const isPortSel = port.id === params.selectedPortId;
            const pColor = isPortSel
              ? 0xffffff
              : !visible
                ? 0x1e293b
                : port.status === 'active'
                  ? 0xf59e0b
                  : 0x0ea5e9;
            const pMesh = new THREE.Mesh(
              new THREE.BoxGeometry(erSlotW * 0.74, h * 0.5, 0.01),
              new THREE.MeshBasicMaterial({ color: pColor })
            );
            pMesh.position.set(erStartX + idx * erSlotW + erSlotW / 2, 0, frontZ + 0.004);
            registerHit(pMesh, {
              deviceId: dev.id,
              port,
              hoverTitle: `ER8411 · ${port.label}`,
              hoverMeta: `${port.connected_device || ''} · ${port.ip_address || ''}`,
            });
            devGroup.add(pMesh);
          });
          cableAnchors['er-sfp'] = new THREE.Vector3(devW / 2 - 0.06, yCenter, frontZ + 0.015);
        } else {
          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, h * 0.4, 0.009),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee })
          );
          led.position.set(devW / 2 - 0.03, 0, frontZ + 0.004);
          devGroup.add(led);
        }

        if (isSel) {
          const outline = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(devW + 0.018, h + 0.006, devDepth + 0.018)),
            new THREE.LineBasicMaterial({ color: 0x38bdf8 })
          );
          outline.position.z = chassisZShift;
          devGroup.add(outline);
        }

        rackRoot.add(devGroup);

        if (
          dev.id === 'cisco-switch-48' ||
          dev.id === 'dell-r640' ||
          dev.id === 'tplink-er8411-fw'
        ) {
          const shortTitle =
            dev.id === 'cisco-switch-48'
              ? 'Cisco 3850-48P'
              : dev.id === 'dell-r640'
                ? 'Dell PowerEdge R640'
                : 'TP-Link ER8411';
          const ipFirst = (dev.ip_management || '').split(' ')[0];
          calloutMeta.push({
            device: { ...dev, name: shortTitle },
            subtitle: `U${dev.u_position_start} · ${ipFirst}`,
            color: dev.id === 'tplink-er8411-fw' ? '#f59e0b' : '#22d3ee',
            anchorLocal: new THREE.Vector3(
              calloutMeta.length % 2 === 0 ? devW / 2 : -devW / 2,
              yCenter,
              frontZ + zOffset
            ),
          });
        }
      }

      // 7. Side Pedestal: HP Z440 Workstation ("Proxmox VE Vault") beside Rack (non-rackmount tower)
      const z440Tower = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.44, 0.48),
        serverFaceMat
      );
      z440Tower.position.set(-cabW / 2 - 0.16, 0.228, 0.05);
      z440Tower.castShadow = !isSoftwareGl;
      const z440Dev = params.devices.find((d) => d.id === 'dell-r640');
      registerHit(z440Tower, {
        deviceId: z440Dev ? z440Dev.id : 'dell-r640',
        hoverTitle: 'HP Z440 Workstation (Proxmox VE)',
        hoverMeta: '192.168.10.20 · Gi1/0/30 · وحدة بجانب الراك',
        extraInfo: {
          title: 'HP Z440 Workstation (Proxmox VE Vault)',
          subtitle: 'IP: 192.168.10.20 · Port: Gi1/0/30',
          detail: 'محطة تشغيل Proxmox VE والنسخ الاحتياطي بجانب كابينة Perla 27U.',
        } satisfies ExtraHardwareInfo,
      });
      rackRoot.add(z440Tower);

      const z440Accent = new THREE.Mesh(
        new THREE.BoxGeometry(0.015, 0.36, 0.01),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
      );
      z440Accent.position.set(-cabW / 2 - 0.16, 0.228, 0.292);
      rackRoot.add(z440Accent);

      // 8. Bottom U02-U01: PDU 8-Outlet + UPS 1500VA Planned Slot
      const pduY = getUCenterY(2, 1);
      const upsY = getUCenterY(1, 1);
      const frontEdgeZ = devD / 2 + 0.003;

      const pduBody = new THREE.Mesh(
        new THREE.BoxGeometry(devW, uUnitH - 0.005, 0.14),
        chassisDarkMat
      );
      pduBody.position.set(0, pduY, frontEdgeZ - 0.08);
      registerHit(pduBody, {
        hoverTitle: 'U02 · وحدة توزيع الطاقة PDU (8 منافذ)',
        hoverMeta: '6 منافذ نشطة + منفذان احتياطيان',
        extraInfo: {
          title: 'وحدة توزيع الطاقة PDU (8 منافذ)',
          subtitle: 'U02 · 6 منافذ نشطة + منفذان احتياطيان',
          detail: 'تغذي السيرفر R640 (مزدوج)، سويتش سيسكو 3850 (715W مزدوج)، NVR، السنترال 604A، والراوتر ER8411.',
        } satisfies ExtraHardwareInfo,
      });
      rackRoot.add(pduBody);

      for (let o = 0; o < 8; o++) {
        const outlet = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.02, 0.008),
          new THREE.MeshBasicMaterial({ color: o < 6 ? 0x10b981 : 0x334155 })
        );
        outlet.position.set(-devW / 2 + 0.06 + o * 0.06, pduY, frontEdgeZ - 0.008);
        rackRoot.add(outlet);
      }

      const upsBody = new THREE.Mesh(
        new THREE.BoxGeometry(devW, uUnitH - 0.004, 0.45),
        brushedFaceMat
      );
      upsBody.position.set(0, upsY, frontEdgeZ - 0.235);
      registerHit(upsBody, {
        hoverTitle: 'U01 · UPS 1500VA (قيد التوريد)',
        hoverMeta: MESHAWIR_RACK_META.power_backup,
        extraInfo: {
          title: 'وحدة UPS 1500VA (قيد التوريد)',
          subtitle: 'U01 · موقع محجوز ومخطط بالراك',
          detail: MESHAWIR_RACK_META.power_backup,
          statusNote: 'قيد التوريد — غير مفعلة حتى الاستلام الفعلي',
        } satisfies ExtraHardwareInfo,
      });
      rackRoot.add(upsBody);

      const upsLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.18, uUnitH * 0.65), upsLcdMat);
      upsLcd.position.set(-devW / 2 + 0.11, upsY, frontEdgeZ - 0.008);
      rackRoot.add(upsLcd);

      // 9. 3D Cat6 & 10G SFP+ Patch Cables
      if (params.showPatchCables) {
        const addCableCurve = (
          id: string,
          pts: THREE.Vector3[],
          colorHex: number,
          radius: number,
          info: ExtraHardwareInfo
        ) => {
          const curve = new THREE.CatmullRomCurve3(pts);
          const geo = new THREE.TubeGeometry(curve, 20, radius, 6, false);
          const mat = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.4,
            metalness: 0.2,
          });
          const cableMesh = new THREE.Mesh(geo, mat);
          registerHit(cableMesh, {
            cableId: id,
            hoverTitle: info.title,
            hoverMeta: info.detail,
            extraInfo: info,
          });
          rackRoot.add(cableMesh);
        };

        const pp1 = cableAnchors['patch-panel-1'];
        const cLeft = cableAnchors['cisco-left'];
        const pp2 = cableAnchors['patch-panel-2'];
        const cSfp = cableAnchors['cisco-sfp'];
        const erSfp = cableAnchors['er-sfp'];
        const pbxLan = cableAnchors['pbx-lan'];
        const cVoip = cableAnchors['cisco-voip'];

        if (pp1 && cLeft) {
          addCableCurve(
            'cord-pp1-m404n',
            [
              pp1.clone().add(new THREE.Vector3(0.03, 0, 0)),
              pp1.clone().add(new THREE.Vector3(-0.04, -0.02, 0.04)),
              cLeft.clone().add(new THREE.Vector3(0.03, 0.01, 0.035)),
              cLeft.clone().add(new THREE.Vector3(0.03, 0, 0)),
            ],
            0xf97316,
            0.004,
            {
              title: 'تتبع كابل الباتش الفيزيائي',
              subtitle: 'CORD-PP1-M404N',
              detail: 'PP1-07 → Gi1/0/7 (طابعة HP M404n · 192.168.10.45)',
            }
          );
        }

        if (cLeft && pp2) {
          addCableCurve(
            'cord-sw-pp2-cam',
            [
              cLeft.clone().add(new THREE.Vector3(0.14, 0, 0)),
              cLeft.clone().add(new THREE.Vector3(0.18, -0.02, 0.042)),
              pp2.clone().add(new THREE.Vector3(0.14, 0, 0)),
            ],
            0xa855f7,
            0.0038,
            {
              title: 'كابلات الكاميرات Hikvision PoE',
              subtitle: 'CORD-SW-PP2-CAM',
              detail: 'Gi1/0/17..24 → PP2-01..08 (كاميرات Hikvision 5MP PoE)',
            }
          );
        }

        if (erSfp && cSfp) {
          addCableCurve(
            'cord-er-trunk',
            [
              erSfp.clone(),
              new THREE.Vector3(devW / 2 + 0.01, erSfp.y + 0.04, erSfp.z + 0.03),
              new THREE.Vector3(devW / 2 + 0.015, (erSfp.y + cSfp.y) / 2, erSfp.z + 0.035),
              new THREE.Vector3(devW / 2 + 0.01, cSfp.y - 0.04, cSfp.z + 0.03),
              cSfp.clone(),
            ],
            0xf59e0b,
            0.0046,
            {
              title: 'ترنك الألياف / DAC 10Gbps',
              subtitle: 'CORD-ER-TRUNK',
              detail: 'ER8411 LAN SFP+ → Cisco Te1/1/1 (10G Trunk Uplink)',
            }
          );
        }

        if (pbxLan && cVoip) {
          addCableCurve(
            'cord-pbx-lan',
            [
              pbxLan.clone(),
              new THREE.Vector3(pbxLan.x + 0.14, pbxLan.y + 0.05, pbxLan.z + 0.035),
              new THREE.Vector3(pbxLan.x + 0.15, (pbxLan.y + cVoip.y) / 2, pbxLan.z + 0.04),
              cVoip.clone(),
            ],
            0x22c55e,
            0.0036,
            {
              title: 'وصلة السنترال Grandstream 604A',
              subtitle: 'CORD-PBX-LAN',
              detail: 'Grandstream 604A LAN → Gi1/0/13 (VLAN 30 VoIP)',
            }
          );
        }
      }

      requestRender();
    }

    let lastCalloutsKey = '';
    function updateCallouts() {
      if (isDisposed) return;
      const w = container?.clientWidth || 720;
      const h = container?.clientHeight || 680;
      if (w <= 0 || h <= 0) return;

      const next: CalloutAnchor[] = [];
      calloutMeta.forEach((item, idx) => {
        _projVec.copy(item.anchorLocal).project(camera);
        if (_projVec.z > 1) return;
        const targetXPct = Math.min(68, Math.max(32, ((_projVec.x + 1) / 2) * 100));
        const targetYPct = Math.min(82, Math.max(16, ((-_projVec.y + 1) / 2) * 100));
        const sideRight = idx % 2 === 0;
        const xPct = sideRight ? 83 : 17;
        const yPct = Math.min(82, Math.max(18, targetYPct + (idx - 1) * 2.5));
        next.push({
          deviceId: item.device.id,
          title: item.device.name,
          subtitle: item.subtitle,
          xPct,
          yPct,
          targetXPct,
          targetYPct,
          statusColor: item.color,
        });
      });

      const key = next
        .map((c) => `${c.deviceId}:${c.xPct.toFixed(1)},${c.yPct.toFixed(1)},${c.targetXPct.toFixed(1)},${c.targetYPct.toFixed(1)}`)
        .join('|');
      if (key !== lastCalloutsKey) {
        lastCalloutsKey = key;
        setCallouts(next);
      }
    }

    let rafId = 0;
    let timerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let animatingPreset = false;

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (isDisposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = requestAnimationFrame(() => {
        if (isDisposed) return;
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

        if (animatingSlide && r640GroupRef) {
          r640CurrentZ = THREE.MathUtils.damp(r640CurrentZ, r640TargetZ, 8, 0.032);
          r640GroupRef.position.z = -0.02 + r640CurrentZ;
          if (Math.abs(r640CurrentZ - r640TargetZ) < 0.002) {
            r640CurrentZ = r640TargetZ;
            r640GroupRef.position.z = -0.02 + r640TargetZ;
            animatingSlide = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);
        updateCallouts();
        const done = () => {
          renderBusy = false;
          if (!isDisposed && renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function setCameraPreset(p: CameraPreset) {
      if (isDisposed) return;
      _lookTarget.set(0, rackHeightMeters * 0.5, 0);
      if (p === 'front') _camPosTarget.set(0, rackHeightMeters * 0.54, 3.4);
      else if (p === 'angle') _camPosTarget.set(-2.05, rackHeightMeters * 0.6, 2.95);
      else if (p === 'rear') _camPosTarget.set(0.65, rackHeightMeters * 0.56, -3.45);
      else _camPosTarget.set(1.38, rackHeightMeters * 0.56, 3.35);

      if (isSoftwareGl) {
        camera.position.copy(_camPosTarget);
        controls.target.copy(_lookTarget);
        animatingPreset = false;
      } else {
        animatingPreset = true;
      }
      requestRender();
    }

    function setTargetSlide(slid: boolean) {
      if (isDisposed) return;
      r640TargetZ = slid ? 0.24 : 0;
      if (isSoftwareGl && r640GroupRef) {
        r640CurrentZ = r640TargetZ;
        r640GroupRef.position.z = -0.02 + r640TargetZ;
        animatingSlide = false;
      } else {
        animatingSlide = true;
      }
      requestRender();
    }

    sceneApiRef.current = { rebuildRack, setCameraPreset, setTargetSlide };
    rebuildRack({
      devices,
      ports,
      selectedDeviceId,
      selectedPortId,
      r640SlidOut,
      glassDoorClosed,
      rackLightOn,
      showPatchCables,
      rearView,
      activeVlanFilter,
      searchQuery,
    });

    controls.addEventListener('start', () => {
      animatingPreset = false;
    });
    controls.addEventListener('change', requestRender);

    // Raycast Click, Double-Click, and Throttled Hover Readout
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverTs = 0;

    const getHitPayload = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      return hits.length > 0 ? hits[0].object.userData : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 45) return;
      lastHoverTs = now;
      const data = getHitPayload(e.clientX, e.clientY);
      if (data && data.hoverTitle) {
        renderer.domElement.style.cursor = 'pointer';
        setHoverInfo({
          title: String(data.hoverTitle),
          meta: String(data.hoverMeta || ''),
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    const onPointerLeave = () => {
      setHoverInfo(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const data = getHitPayload(e.clientX, e.clientY);
      if (!data) return;

      if (data.cableId && data.extraInfo && callbacksRef.current.onSelectCable) {
        callbacksRef.current.onSelectCable(
          String(data.cableId),
          data.extraInfo as ExtraHardwareInfo
        );
      } else if (data.extraInfo) {
        if (data.deviceId) callbacksRef.current.onSelectDevice(String(data.deviceId));
        callbacksRef.current.onInspectExtra(data.extraInfo as ExtraHardwareInfo);
      } else if (data.port) {
        callbacksRef.current.onSelectPort(data.port as RackPort);
      } else if (data.deviceId) {
        callbacksRef.current.onSelectDevice(String(data.deviceId));
      }
    };

    const onDblClick = (e: MouseEvent) => {
      const data = getHitPayload(e.clientX, e.clientY);
      if (data?.port && callbacksRef.current.onPortDoubleClick) {
        callbacksRef.current.onPortDoubleClick(data.port as RackPort);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDblClick);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!isDisposed) setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const ro = new ResizeObserver(() => {
      if (!container || isDisposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDblClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeDynamicSubtree(rackRoot, sharedGeos, sharedMats);
      floorGrid.dispose();
      controls.dispose();
      sharedGeos.forEach((g) => g.dispose());
      sharedMats.forEach((m) => m.dispose());
      perfTex.dispose();
      railTex.dispose();
      pp1Tex.dispose();
      pp2Tex.dispose();
      gsLcdTex.dispose();
      upsLcdTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneApiRef.current?.rebuildRack({
      devices,
      ports,
      selectedDeviceId,
      selectedPortId,
      r640SlidOut,
      glassDoorClosed,
      rackLightOn,
      showPatchCables,
      rearView,
      activeVlanFilter,
      searchQuery,
    });
  }, [
    devices,
    ports,
    selectedDeviceId,
    selectedPortId,
    r640SlidOut,
    glassDoorClosed,
    rackLightOn,
    showPatchCables,
    rearView,
    activeVlanFilter,
    searchQuery,
  ]);

  useEffect(() => {
    sceneApiRef.current?.setTargetSlide(r640SlidOut);
  }, [r640SlidOut]);

  const handlePreset = (p: CameraPreset) => {
    setPreset(p);
    sceneApiRef.current?.setCameraPreset(p);
    onRearViewChange(p === 'rear');
  };

  if (webglError) {
    return (
      <div className="h-[720px] rounded-xl bg-[#09111e] border border-slate-800 flex flex-col items-center justify-center text-slate-300 p-6 text-center gap-2">
        <p className="text-sm font-semibold">تعذر تهيئة العرض ثلاثي الأبعاد للراك في هذا المتصفح</p>
        <p className="text-xs text-slate-400">يمكنك التبديل إلى المخطط التفصيلي 2D من الشريط العلوي.</p>
      </div>
    );
  }

  return (
    <div
      data-testid="perla-rack-3d-viewport"
      className="relative h-[740px] w-full rounded-xl overflow-hidden border border-slate-800 bg-[#09111e]"
    >
      {/* Isolated empty WebGL container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Rack Identifier */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
        <div className="px-4 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-center shadow-lg">
          <div className="text-xs font-mono font-bold tracking-wider text-cyan-300">
            PERLA 27U · {MESHAWIR_RACK_META.depth_mm}mm × {MESHAWIR_RACK_META.width_inches}&quot;
          </div>
          <div className="text-[10px] text-slate-300">كابينة السيرفرات والشبكات — مقر المعادي</div>
        </div>
      </div>

      {/* Live Hover Readout (shows exact port/device/IP when pointing in 3D) */}
      {hoverInfo && (
        <div className="absolute top-16 right-4 z-10 pointer-events-none max-w-xs bg-slate-900 border border-cyan-500/60 rounded-lg px-3 py-2 shadow-lg">
          <div className="text-xs font-bold text-white">{hoverInfo.title}</div>
          {hoverInfo.meta && (
            <div className="text-[11px] font-mono text-cyan-300 mt-0.5 truncate" dir="ltr">
              {hoverInfo.meta}
            </div>
          )}
        </div>
      )}

      {/* Projected 3D Callout SVG Leader Lines */}
      {callouts.length > 0 && (
        <svg className="hidden md:block absolute inset-0 w-full h-full pointer-events-none z-10" aria-hidden="true">
          {callouts.map((c) => (
            <g key={`line-${c.deviceId}`}>
              <line
                x1={`${c.targetXPct}%`}
                y1={`${c.targetYPct}%`}
                x2={`${c.xPct}%`}
                y2={`${c.yPct}%`}
                stroke={c.statusColor}
                strokeWidth="1.2"
                strokeOpacity="0.85"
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
        const isSel = c.deviceId === selectedDeviceId;
        return (
          <button
            key={`btn-${c.deviceId}`}
            type="button"
            onClick={() => onSelectDevice(c.deviceId)}
            style={{
              left: `${c.xPct}%`,
              top: `${c.yPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`hidden md:flex absolute z-10 items-center gap-2 px-2.5 py-1 rounded-md border text-[10px] text-start transition-colors cursor-pointer ${
              isSel
                ? 'bg-slate-800 border-cyan-300 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: c.statusColor }}
            />
            <span className="truncate max-w-[130px] font-medium font-mono" dir="ltr">
              {c.title}
            </span>
          </button>
        );
      })}

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[96%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-md bg-slate-900 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {dockCollapsed ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          <span>{dockCollapsed ? 'إظهار أدوات الراك' : 'إخفاء الأدوات'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 shadow-lg">
            {(
              [
                { id: 'hero', label: 'منظور 3D' },
                { id: 'front', label: 'أمامي' },
                { id: 'angle', label: 'زاوية جانبية' },
                { id: 'rear', label: 'خلفي (PSUs)' },
              ] as { id: CameraPreset; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handlePreset(btn.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  preset === btn.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {btn.label}
              </button>
            ))}

            <span className="h-4 w-px bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={onToggleGlassDoor}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                glassDoorClosed ? 'bg-sky-700 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {glassDoorClosed ? <DoorClosed className="w-3.5 h-3.5" /> : <DoorOpen className="w-3.5 h-3.5" />}
              <span>{glassDoorClosed ? 'الباب مغلق' : 'الباب مفتوح'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRackLight}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                rackLightOn ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>إضاءة</span>
            </button>

            <button
              type="button"
              onClick={onTogglePatchCables}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                showPatchCables ? 'bg-purple-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>كابلات</span>
            </button>

            <button
              type="button"
              onClick={onToggleSlideOut}
              className={`px-2.5 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                r640SlidOut ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MoveHorizontal className="w-3.5 h-3.5" />
              <span>{r640SlidOut ? 'إدخال R640' : 'سحب R640'}</span>
            </button>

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
};
