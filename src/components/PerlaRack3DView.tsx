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
import type { RackDevice, RackPort, VlanDefinition } from '../types/crm';

export const VLAN_DEFINITIONS: VlanDefinition[] = [
  { id: 10, groupKey: '10', name: 'VLAN 10 إدارة وموظفون', colorHex: '#3b82f6', badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  { id: 15, groupKey: '15', name: 'VLAN 15 كول سنتر', colorHex: '#6366f1', badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
  { id: 20, groupKey: '20', name: 'VLAN 20 كاميرات CCTV', colorHex: '#a855f7', badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40' },
  { id: 30, groupKey: '30', name: 'VLAN 30 سنترال VoIP', colorHex: '#22c55e', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { id: 40, groupKey: '40', name: 'VLAN 40 واي فاي', colorHex: '#e2e8f0', badgeClass: 'bg-slate-500/20 text-slate-200 border-slate-400/40' },
  { id: 50, groupKey: '50', name: 'VLAN 50 سيرفرات', colorHex: '#06b6d4', badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  { id: 90, groupKey: '90-92', name: 'VLAN 90-92 خطوط WAN والإنترنت', colorHex: '#f59e0b', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { id: 99, groupKey: '99', name: 'VLAN 99 إدارة معزولة', colorHex: '#ef4444', badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40' },
];

export const RACK_META = {
  id: 'rack-main-27u',
  name: 'كابينة السيرفرات والشبكة المركزية (27U)',
  total_units: 27,
  depth_mm: 1000,
  width_inches: 19,
  location: 'غرفة السيرفرات الرئيسية',
  cooling_type: 'مراوح تبريد سقفية + تكييف مخصص 24/7',
  power_backup: 'وحدة PDU + UPS حماية كهربائية',
  lock_status: 'باب زجاجي مؤمن بمفتاح لدى إدارة تكنولوجيا المعلومات',
};
const MESHAWIR_RACK_META = RACK_META;

export const RACK_EXTRA_SPECS = {
  roofFans: [
    { id: 'fan-1', label: 'FAN-1 (سقف أمامي يمين)', rpm: 2850, airflowCfm: 95, status: 'online' as const, notes: 'مروحة سقفية 120mm طرد هواء ساخن' },
    { id: 'fan-2', label: 'FAN-2 (سقف أمامي يسار)', rpm: 2820, airflowCfm: 95, status: 'online' as const, notes: 'مروحة سقفية 120mm متصلة بوحدة التوزيع' },
    { id: 'fan-3', label: 'FAN-3 (سقف خلفي يمين)', rpm: 2910, airflowCfm: 95, status: 'online' as const, notes: 'تسحب الحرارة الصاعدة من السيرفر والسويتش' },
    { id: 'fan-4', label: 'FAN-4 (سقف خلفي يسار)', rpm: 2870, airflowCfm: 95, status: 'online' as const, notes: 'مراقبة حرارية مستمرة داخل الكابينة' },
  ],
  sfpUplinks: [
    { id: 'sfp-1', portLabel: 'Te1/1/1 (S1)', transceiver: '10GBASE-SR / DAC Twinax', speed: '10 Gbps Full', destination: 'Router LAN SFP+ Trunk', status: 'active', notes: 'الوصلة المركزية بين الجدار الناري وسويتش الشبكة' },
    { id: 'sfp-2', portLabel: 'Te1/1/2 (S2)', transceiver: '10GBASE-LX Ready', speed: '10 Gbps Ready', destination: 'Fiber L3VPN Uplink', status: 'standby', notes: 'مجهز لربط خط الفايبر المركزي' },
    { id: 'sfp-3', portLabel: 'Te1/1/3 (S3)', transceiver: 'Empty SFP+ Cage', speed: '10G Slot', destination: 'توسعة ربط السيرفر 10GbE', status: 'standby', notes: 'متاح لترقية ربط السيرفر بسرعة 10 جيجابت' },
    { id: 'sfp-4', portLabel: 'Te1/1/4 (S4)', transceiver: 'Empty SFP+ Cage', speed: '10G Slot', destination: 'توسعة Stack / DR', status: 'standby', notes: 'متاح للربط الاحتياطي أو سويتش إضافي' },
  ],
  ciscoPsus: [
    {
      id: 'psu-1',
      label: 'PSU-A (PWR-C1-715WAC)',
      watts: 715,
      status: 'active',
      conflictNote: 'مزود طاقة رئيسي PoE+ لتغذية الأجهزة والكاميرات والهواتف.',
    },
    {
      id: 'psu-2',
      label: 'PSU-B (Redundant 715W)',
      watts: 715,
      status: 'active',
      conflictNote: 'مصدر تغذية مزدوج احتياطي على وحدة PDU لضمان استمرارية التشغيل.',
    },
  ],
  r640DriveBays: [
    { bay: 'D0', slotIndex: 0, label: 'Bay D0 · OS SSD 1', capacity: '256 GB Enterprise SSD', raidRole: 'RAID 1 (Mirror OS)', interfaceType: 'SATA/SAS 6Gbps', tempC: 31, status: 'online' as const, notes: 'نظام التشغيل الأساسي والـ Hypervisor' },
    { bay: 'D1', slotIndex: 1, label: 'Bay D1 · OS SSD 2', capacity: '256 GB Enterprise SSD', raidRole: 'RAID 1 (Mirror OS)', interfaceType: 'SATA/SAS 6Gbps', tempC: 32, status: 'online' as const, notes: 'نسخة مرآة تلقائية عبر PERC RAID' },
    { bay: 'D2', slotIndex: 2, label: 'Bay D2 · Data SAS 1', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 34, status: 'online' as const, notes: 'حاويات الإنتاج والنسخ الاحتياطي' },
    { bay: 'D3', slotIndex: 3, label: 'Bay D3 · Data SAS 2', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 34, status: 'online' as const, notes: 'بيانات النسخ الليلي' },
    { bay: 'D4', slotIndex: 4, label: 'Bay D4 · Data SAS 3', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 35, status: 'online' as const, notes: 'تخزين السجلات وقواعد البيانات المحلية' },
    { bay: 'D5', slotIndex: 5, label: 'Bay D5 · Storage Disk', capacity: '2.0 TB SAS', raidRole: 'Backup Volume', interfaceType: 'SAS 12Gbps', tempC: 33, status: 'online' as const, notes: 'قرص تخزين محلي إضافي لخزنة النسخ الاحتياطي' },
    { bay: 'D6', slotIndex: 6, label: 'Bay D6 · Archive Disk', capacity: '1.2 TB SAS', raidRole: 'Archive / Staging', interfaceType: 'SAS 12Gbps', tempC: 33, status: 'online' as const, notes: 'قرص أرشفة وبيانات تشغيل محلية' },
    { bay: 'D7', slotIndex: 7, label: 'Bay D7 · Hot Spare', capacity: '1.2 TB SAS Spare', raidRole: 'Global Hot Spare', interfaceType: 'SAS 12Gbps', tempC: 29, status: 'hot_spare' as const, notes: 'يعوض تلقائياً أي قرص يتعطل في مصفوفة RAID' },
  ],
  grandstreamLcd: {
    resolution: '128×32 Monochrome Backlit LCD',
    displayLine1: 'PBX Console · IP: 192.168.30.1',
    displayLine2: 'EXT: 100 | 200 | 300 | 400 | FXO-1: Active',
    conflictNote: 'شاشة السنترال المركزي لإدارة الاتصالات والتحويلات.',
  },
  directAdminLinks: [
    {
      deviceId: 'firewall-main',
      label: 'لوحة إدارة الراوتر / الجدار الناري',
      url: 'https://192.168.1.1',
      username: 'admin',
      protocolNote: 'HTTPS Management Console (LAN)',
    },
    {
      deviceId: 'switch-core',
      label: 'إدارة السويتش المركزي PoE+',
      url: 'https://192.168.1.2',
      username: 'netadmin',
      protocolNote: 'Web GUI / SSH VLAN Management',
    },
    {
      deviceId: 'server-main',
      label: 'بوابة إدارة السيرفر الرئيسي (iDRAC / Hypervisor)',
      url: 'https://192.168.50.10',
      username: 'root',
      protocolNote: 'Out-of-Band & VM Console',
    },
    {
      deviceId: 'pbx-voip',
      label: 'لوحة السنترال الداخلي VoIP',
      url: 'https://192.168.30.1:8089',
      username: 'admin',
      protocolNote: 'SIP Trunk & Extensions Console',
    },
  ],
};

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
  ledBlink?: boolean;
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

/* ============================================================================
   High-DPI Procedural Canvas PBR Textures (Zero external assets / zero 404s)
   ============================================================================ */

function createBrushedMetalTexture(baseHex: string, streakAlpha = 0.08): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y++) {
      const bright = (Math.sin(y * 1.7) * 0.5 + 0.5) * streakAlpha;
      ctx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${bright.toFixed(3)})` : `rgba(0,0,0,${(bright * 0.8).toFixed(3)})`;
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 160; i++) {
      const rx = (i * 47) % 256;
      const ry = (i * 23) % 128;
      const rw = 24 + (i % 48);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(rx, ry, rw, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPerforatedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182234';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 10) {
      const offset = (Math.floor(y / 10) % 2) * 5;
      for (let x = offset; x < 128; x += 10) {
        ctx.fillStyle = '#040812';
        ctx.beginPath();
        ctx.arc(x + 3, y + 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.12)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 16);
  return tex;
}

function createHoneycombGrillTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141c2b';
    ctx.fillRect(0, 0, 128, 128);
    const stepX = 14;
    const stepY = 12;
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = col * stepX + (row % 2 === 0 ? 0 : stepX / 2) + 4;
        const cy = row * stepY + 6;
        ctx.fillStyle = '#03060c';
        ctx.beginPath();
        for (let a = 0; a < 6; a++) {
          const ang = (Math.PI / 3) * a + Math.PI / 6;
          const px = cx + Math.cos(ang) * 4.2;
          const py = cy + Math.sin(ang) * 4.2;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createRailMarkingsTexture(totalU: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#273446';
    ctx.fillRect(0, 0, 96, 1024);
    ctx.fillStyle = '#3b4a5e';
    ctx.fillRect(0, 0, 4, 1024);
    ctx.fillRect(92, 0, 4, 1024);
    const step = 1024 / totalU;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < totalU; i++) {
      const uNum = totalU - i;
      const yTop = i * step;
      const yMid = yTop + step / 2;
      // 3 square cage-nut mounting holes per 1U
      for (let hIdx = 0; hIdx < 3; hIdx++) {
        const hy = yTop + step * (0.2 + hIdx * 0.3) - 3;
        ctx.fillStyle = '#070b14';
        ctx.fillRect(12, hy, 9, 6);
        ctx.strokeStyle = 'rgba(203,213,225,0.28)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(12, hy, 9, 6);
      }
      ctx.fillStyle = uNum % 5 === 0 || uNum === 27 || uNum === 1 ? '#38bdf8' : '#cbd5e1';
      ctx.fillText(String(uNum).padStart(2, '0'), 58, yMid);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, (i + 1) * step);
      ctx.lineTo(96, (i + 1) * step);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanopyHeaderTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 1024, 5);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('PERLA  27U  ENTERPRISE  CABINET', 36, 56);
    // Digital thermostat panel on right
    ctx.fillStyle = '#020617';
    ctx.fillRect(770, 20, 220, 56);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(770, 20, 220, 56);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('22.4 C  FAN:4x', 790, 55);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCiscoFaceplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#3b4859');
    grad.addColorStop(1, '#2b3646');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 96);

    // Subtle recessed port bay background
    ctx.fillStyle = '#18202c';
    ctx.fillRect(88, 12, 745, 72);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(88, 12, 745, 72);

    // Left Cisco badge & status label column
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(14, 14, 62, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CISCO', 22, 27);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('C3850-48P', 12, 46);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px monospace';
    ctx.fillText('SYST STAT', 12, 62);
    ctx.fillText('PoE+  1G', 12, 76);

    // Port numbers 1..48 silkscreen above/below
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    const portsW = 730;
    const colW = portsW / 24;
    for (let col = 0; col < 24; col++) {
      const gap = col >= 12 ? 12 : 0;
      const cx = 96 + col * colW + colW / 2 + gap;
      ctx.fillText(String(col * 2 + 1), cx, 10);
      ctx.fillText(String(col * 2 + 2), cx, 92);
    }

    // Right SFP+ 4x10G module faceplate
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(846, 12, 164, 72);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(846, 12, 164, 72);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('C3850-NM-4-10G', 854, 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEr8411FaceplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#273142');
    grad.addColorStop(0.5, '#1d2636');
    grad.addColorStop(1, '#141b27');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 96);

    // Left vent perforations
    ctx.fillStyle = '#090d16';
    for (let vx = 18; vx < 170; vx += 14) {
      for (let vy = 16; vy < 82; vy += 14) {
        ctx.fillRect(vx, vy, 8, 6);
      }
    }

    // Brand label
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('tp-link', 190, 38);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('Omada ER8411', 190, 62);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '10px monospace';
    ctx.fillText('10G MULTI-WAN VPN ROUTER', 190, 80);

    // Port block recess on right
    ctx.fillStyle = '#0f1623';
    ctx.fillRect(420, 14, 580, 68);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(420, 14, 580, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNvrFaceplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 140;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c111a';
    ctx.fillRect(0, 0, 1024, 140);
    // Glossy split horizontal bezel band
    const grad = ctx.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#182232');
    grad.addColorStop(0.5, '#253146');
    grad.addColorStop(1, '#182232');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 48, 1024, 44);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(28, 58, 10, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('HIKVISION', 48, 79);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DS-7616NI-I2/16P · 16CH 4K PoE NVR', 250, 76);

    // Vent louvers bottom strip
    ctx.fillStyle = '#05080f';
    for (let x = 32; x < 980; x += 22) {
      ctx.fillRect(x, 106, 14, 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createR640EarTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
    if (side === 'left') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('DELL', 24, 34);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('R640', 26, 56);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(24, 74, 80, 34);
      ctx.fillStyle = '#22d3ee';
      ctx.font = '11px monospace';
      ctx.fillText('iDRAC9', 34, 96);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(64, 40, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('PWR / ID', 30, 84);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('USB + VGA', 26, 106);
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
  c.width = 1024;
  c.height = 84;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 84);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#111827');
    grad.addColorStop(1, '#090f1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 84);

    // Top designation label strip
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(28, 8, 968, 16);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(panelTitle, 38, 20);

    // 4 banks x 6 port numbers
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    const banksX = [44, 288, 532, 776];
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = '#050912';
      ctx.fillRect(banksX[b] - 8, 30, 214, 46);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(banksX[b] - 8, 30, 214, 46);
      ctx.fillStyle = '#cbd5e1';
      for (let j = 0; j < 6; j++) {
        const num = String(b * 6 + j + 1).padStart(2, '0');
        ctx.fillText(num, banksX[b] + j * 34 + 6, 43);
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
  ledBlink = true,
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
      ledBlink: boolean;
      activeVlanFilter: string;
      searchQuery: string;
    }) => void;
    setCameraPreset: (p: CameraPreset) => void;
    setTargetSlide: (slid: boolean) => void;
    setLedBlinkState: (enabled: boolean) => void;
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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d18);
    scene.fog = new THREE.FogExp2(0x070d18, 0.035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmrem.dispose();

    const totalU = MESHAWIR_RACK_META.total_units;
    const uUnitH = 0.0445;
    const cabW = 0.76;
    const cabD = 0.98;
    const rackHeightMeters = totalU * uUnitH + 0.18;

    const camera = new THREE.PerspectiveCamera(35, initW / initH, 0.1, 60);
    camera.position.set(1.12, rackHeightMeters * 0.55, 3.18);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, rackHeightMeters * 0.5, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.0;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.update();

    // Clean Studio 3-Point Lighting + Cabinet LED Spot
    const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.25);
    keyLight.position.set(2.8, 4.6, 3.9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.3);
    fillLight.position.set(-3.0, 2.9, 2.8);
    scene.add(fillLight);

    const rearFillLight = new THREE.DirectionalLight(0xbae6fd, 1.1);
    rearFillLight.position.set(0.8, 2.6, -3.5);
    scene.add(rearFillLight);

    const cabinetSpot = new THREE.PointLight(0xe0f2fe, 2.2, 4.8);
    cabinetSpot.position.set(0, rackHeightMeters - 0.05, 0.42);
    scene.add(cabinetSpot);

    // Server room technical floor grid + recessed metallic base pad
    const floorGrid = new THREE.GridHelper(14, 28, 0x1e3a5f, 0x0e172a);
    floorGrid.position.y = 0.004;
    scene.add(floorGrid);

    const floorPadGeo = new THREE.PlaneGeometry(1.5, 1.6);
    const floorPadMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.55,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorPad = new THREE.Mesh(floorPadGeo, floorPadMat);
    floorPad.rotation.x = -Math.PI / 2;
    floorPad.position.y = 0.008;
    floorPad.receiveShadow = !isSoftwareGl;
    scene.add(floorPad);

    // Shared High-DPI Procedural Textures & Realistic PBR Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const perfTex = createPerforatedTexture();
    perfTex.anisotropy = maxAniso;

    const honeycombTex = createHoneycombGrillTexture();
    honeycombTex.anisotropy = maxAniso;

    const brushedDarkTex = createBrushedMetalTexture('#1a2333', 0.08);
    brushedDarkTex.anisotropy = maxAniso;

    const brushedSilverTex = createBrushedMetalTexture('#94a3b8', 0.1);
    brushedSilverTex.anisotropy = maxAniso;

    const railTex = createRailMarkingsTexture(totalU);
    railTex.anisotropy = maxAniso;

    const canopyHeaderTex = createCanopyHeaderTexture();
    canopyHeaderTex.anisotropy = maxAniso;

    const ciscoFaceTex = createCiscoFaceplateTexture();
    ciscoFaceTex.anisotropy = maxAniso;

    const er8411FaceTex = createEr8411FaceplateTexture();
    er8411FaceTex.anisotropy = maxAniso;

    const nvrFaceTex = createNvrFaceplateTexture();
    nvrFaceTex.anisotropy = maxAniso;

    const r640LeftEarTex = createR640EarTexture('left');
    r640LeftEarTex.anisotropy = maxAniso;
    const r640RightEarTex = createR640EarTexture('right');
    r640RightEarTex.anisotropy = maxAniso;

    const pp1Tex = createPatchStripTexture('PP1 · CAT6 24P PATCH PANEL · OFFICES 1-7 & CALL CENTER');
    pp1Tex.anisotropy = maxAniso;
    const pp2Tex = createPatchStripTexture('PP2 · CAT6 24P PATCH PANEL · HIKVISION CAMERAS & SERVERS');
    pp2Tex.anisotropy = maxAniso;

    const gsLcdTex = createLcdTexture(
      RACK_EXTRA_SPECS.grandstreamLcd.displayLine1,
      RACK_EXTRA_SPECS.grandstreamLcd.displayLine2
    );
    gsLcdTex.anisotropy = maxAniso;

    const upsLcdTex = createLcdTexture(
      'UPS 1500VA · PLANNED',
      'RESERVED SLOT · U01',
      '#111827',
      '#fbbf24',
      '#64748b'
    );
    upsLcdTex.anisotropy = maxAniso;

    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x263244,
      map: brushedDarkTex,
      metalness: 0.84,
      roughness: 0.28,
    });
    const aluminumSilverMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: brushedSilverTex,
      metalness: 0.88,
      roughness: 0.22,
    });
    const ciscoChassisMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: brushedDarkTex,
      metalness: 0.78,
      roughness: 0.32,
    });
    const chassisDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      metalness: 0.62,
      roughness: 0.42,
    });
    const socketCavityMat = new THREE.MeshStandardMaterial({
      color: 0x020617,
      metalness: 0.18,
      roughness: 0.78,
    });
    const portCollarMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.26,
    });
    const sidePanelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: perfTex,
      metalness: 0.56,
      roughness: 0.44,
    });
    const honeycombDriveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: honeycombTex,
      metalness: 0.68,
      roughness: 0.34,
    });
    const railMarkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: railTex,
      metalness: 0.6,
      roughness: 0.32,
    });
    const brushedFaceMat = new THREE.MeshStandardMaterial({
      color: 0x243044,
      map: brushedDarkTex,
      metalness: 0.72,
      roughness: 0.34,
    });
    const serverFaceMat = new THREE.MeshStandardMaterial({
      color: 0x0c1322,
      map: brushedDarkTex,
      metalness: 0.68,
      roughness: 0.35,
    });
    const dellOrangeLatchMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      metalness: 0.3,
      roughness: 0.4,
    });
    const pbxBodyMat = new THREE.MeshStandardMaterial({
      color: 0x273244,
      map: brushedDarkTex,
      metalness: 0.48,
      roughness: 0.42,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfdbfe,
      metalness: 0.08,
      roughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.2 : 0.24,
      transmission: isSoftwareGl ? 0 : 0.48,
      ior: 1.5,
      depthWrite: false,
    });

    const canopyHeaderMat = new THREE.MeshStandardMaterial({ map: canopyHeaderTex, metalness: 0.5, roughness: 0.35 });
    const ciscoFaceMat = new THREE.MeshStandardMaterial({ map: ciscoFaceTex, metalness: 0.55, roughness: 0.34 });
    const er8411FaceMat = new THREE.MeshStandardMaterial({ map: er8411FaceTex, metalness: 0.58, roughness: 0.32 });
    const nvrFaceMat = new THREE.MeshStandardMaterial({ map: nvrFaceTex, metalness: 0.48, roughness: 0.36 });
    const r640LeftEarMat = new THREE.MeshStandardMaterial({ map: r640LeftEarTex, metalness: 0.55, roughness: 0.34 });
    const r640RightEarMat = new THREE.MeshStandardMaterial({ map: r640RightEarTex, metalness: 0.55, roughness: 0.34 });
    const pp1StripMat = new THREE.MeshStandardMaterial({ map: pp1Tex, metalness: 0.48, roughness: 0.38 });
    const pp2StripMat = new THREE.MeshStandardMaterial({ map: pp2Tex, metalness: 0.48, roughness: 0.38 });
    const gsLcdMat = new THREE.MeshBasicMaterial({ map: gsLcdTex });
    const upsLcdMat = new THREE.MeshBasicMaterial({ map: upsLcdTex });
    const canopyAccentMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
    });

    const sharedGeos = new Set<THREE.BufferGeometry>([floorPadGeo]);
    const sharedMats = new Set<THREE.Material>([
      floorPadMat,
      frameSteelMat,
      aluminumSilverMat,
      ciscoChassisMat,
      chassisDarkMat,
      socketCavityMat,
      portCollarMat,
      sidePanelMat,
      honeycombDriveMat,
      railMarkMat,
      brushedFaceMat,
      serverFaceMat,
      dellOrangeLatchMat,
      pbxBodyMat,
      glassMat,
      canopyHeaderMat,
      ciscoFaceMat,
      er8411FaceMat,
      nvrFaceMat,
      r640LeftEarMat,
      r640RightEarMat,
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
    let blinkLedMats: THREE.MeshStandardMaterial[] = [];
    let r640GroupRef: THREE.Group | null = null;
    let r640CurrentZ = r640SlidOut ? 0.24 : 0;
    let r640TargetZ = r640CurrentZ;
    let animatingSlide = false;
    let ledBlinkEnabled = ledBlink;

    function registerHit(obj: THREE.Object3D, payload: Record<string, unknown>) {
      obj.userData = { ...obj.userData, ...payload };
      interactables.push(obj);
    }

    function addScrewHeads(group: THREE.Group, x: number, y: number, z: number, height: number) {
      for (const sy of [-height * 0.3, height * 0.3]) {
        const screw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0036, 0.0036, 0.003, 8),
          aluminumSilverMat
        );
        screw.rotation.x = Math.PI / 2;
        screw.position.set(x, y + sy, z);
        group.add(screw);
      }
    }

    function addRecessedRj45Socket(
      group: THREE.Group,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      ledColor: number,
      isActive: boolean,
      hitPayload?: Record<string, unknown>
    ) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.006), portCollarMat);
      collar.position.set(x, y, z);
      if (hitPayload) registerHit(collar, hitPayload);
      group.add(collar);

      const cavity = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, h * 0.74, 0.007), socketCavityMat);
      cavity.position.set(x, y - h * 0.04, z + 0.0012);
      if (hitPayload) registerHit(cavity, hitPayload);
      group.add(cavity);

      const ledMat = new THREE.MeshStandardMaterial({
        color: ledColor,
        emissive: ledColor,
        emissiveIntensity: isActive ? 1.5 : 0.25,
        roughness: 0.2,
      });
      if (isActive) blinkLedMats.push(ledMat);
      const led = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.2, 0.0075), ledMat);
      led.position.set(x - w * 0.25, y + h * 0.36, z + 0.0015);
      group.add(led);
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
      ledBlink: boolean;
      activeVlanFilter: string;
      searchQuery: string;
    }) {
      if (isDisposed) return;
      disposeDynamicSubtree(rackRoot, sharedGeos, sharedMats);
      interactables = [];
      calloutMeta = [];
      blinkLedMats = [];
      r640GroupRef = null;
      ledBlinkEnabled = params.ledBlink;

      cabinetSpot.intensity = params.rackLightOn ? 2.3 : 0.35;
      r640TargetZ = params.r640SlidOut ? 0.24 : 0;
      if (isSoftwareGl) r640CurrentZ = r640TargetZ;

      const totalH = totalU * uUnitH + 0.18;
      const baseH = 0.085;
      const topH = 0.095;
      const bodyH = totalH - baseH - topH;

      // 1. Heavy-Duty Steel Plinth & Leveling Casters/Feet
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.04, baseH, cabD + 0.04),
        chassisDarkMat
      );
      plinth.position.y = baseH / 2;
      plinth.castShadow = !isSoftwareGl;
      plinth.receiveShadow = !isSoftwareGl;
      rackRoot.add(plinth);

      const plinthTrim = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.044, 0.012, 0.01),
        frameSteelMat
      );
      plinthTrim.position.set(0, baseH - 0.01, (cabD + 0.04) / 2);
      rackRoot.add(plinthTrim);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const foot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.028, 0.018, 14),
            aluminumSilverMat
          );
          foot.position.set(sx * (cabW / 2 - 0.05), 0.009, sz * (cabD / 2 - 0.05));
          rackRoot.add(foot);
        }
      }

      // 2. Top Canopy + PERLA Digital Nameplate + 4 Modeled Cooling Fans (F1..F4)
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.04, topH, cabD + 0.04),
        chassisDarkMat
      );
      canopy.position.y = totalH - topH / 2;
      canopy.castShadow = !isSoftwareGl;
      rackRoot.add(canopy);

      const canopyHeader = new THREE.Mesh(
        new THREE.PlaneGeometry(cabW - 0.02, topH * 0.72),
        canopyHeaderMat
      );
      canopyHeader.position.set(0, totalH - topH / 2, (cabD + 0.042) / 2);
      rackRoot.add(canopyHeader);

      const canopyAccent = new THREE.Mesh(
        new THREE.BoxGeometry(cabW + 0.046, 0.006, cabD + 0.046),
        canopyAccentMat
      );
      canopyAccent.position.y = totalH - topH + 0.004;
      rackRoot.add(canopyAccent);

      if (params.rackLightOn) {
        const interiorLedBar = new THREE.Mesh(
          new THREE.BoxGeometry(cabW - 0.16, 0.008, 0.022),
          new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            emissive: 0xbae6fd,
            emissiveIntensity: 2.2,
          })
        );
        interiorLedBar.position.set(0, totalH - topH - 0.005, cabD / 2 - 0.12);
        rackRoot.add(interiorLedBar);
      }

      const fanPositions: [number, number][] = [
        [0.14, 0.18],
        [-0.14, 0.18],
        [0.14, -0.18],
        [-0.14, -0.18],
      ];
      RACK_EXTRA_SPECS.roofFans.forEach((fan, idx) => {
        const [fx, fz] = fanPositions[idx] || [0, 0];
        const fanHousing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.088, 0.022, 24),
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

        const fanRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.068, 0.004, 8, 24),
          aluminumSilverMat
        );
        fanRing.rotation.x = Math.PI / 2;
        fanRing.position.set(fx, totalH + 0.016, fz);
        rackRoot.add(fanRing);

        const fanHub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.024, 16),
          chassisDarkMat
        );
        fanHub.position.set(fx, totalH + 0.007, fz);
        rackRoot.add(fanHub);
      });

      // 3. Four Vertical Corner Columns + 19" U-Marked Inner Mounting Rails + Cable D-Rings
      const postGeo = new THREE.BoxGeometry(0.048, bodyH, 0.048);
      const corners: [number, number][] = [
        [-cabW / 2 + 0.024, cabD / 2 - 0.024],
        [cabW / 2 - 0.024, cabD / 2 - 0.024],
        [-cabW / 2 + 0.024, -cabD / 2 + 0.024],
        [cabW / 2 - 0.024, -cabD / 2 + 0.024],
      ];
      for (const [px, pz] of corners) {
        const post = new THREE.Mesh(postGeo, frameSteelMat);
        post.position.set(px, baseH + bodyH / 2, pz);
        post.castShadow = !isSoftwareGl;
        rackRoot.add(post);
      }

      const railGeo = new THREE.BoxGeometry(0.042, bodyH, 0.02);
      for (const sx of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, railMarkMat);
        rail.position.set(sx * (cabW / 2 - 0.068), baseH + bodyH / 2, cabD / 2 - 0.082);
        rackRoot.add(rail);

        // Vertical cable management D-rings every ~5U
        for (let rIdx = 0; rIdx < 5; rIdx++) {
          const ry = baseH + 0.16 + rIdx * 0.24;
          const dRing = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.026, 0.036),
            frameSteelMat
          );
          dRing.position.set(sx * (cabW / 2 - 0.056), ry, cabD / 2 - 0.056);
          rackRoot.add(dRing);
        }
      }

      // 4. Side Perforated Steel Panels & Rear Door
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

      // 5. Realistic Framed Tempered Glass Front Door with Chrome Swing-Handle Lock
      if (params.glassDoorClosed) {
        const doorFrame = new THREE.Group();
        const doorZ = cabD / 2 - 0.006;
        const stileW = 0.044;
        const innerW = cabW - 0.06;

        // Left & right brushed steel door stiles + top & bottom rails
        for (const sx of [-1, 1]) {
          const stile = new THREE.Mesh(
            new THREE.BoxGeometry(stileW, bodyH - 0.01, 0.018),
            frameSteelMat
          );
          stile.position.set(sx * (innerW / 2 - stileW / 2), baseH + bodyH / 2, doorZ);
          doorFrame.add(stile);
        }
        for (const sy of [-1, 1]) {
          const railBar = new THREE.Mesh(
            new THREE.BoxGeometry(innerW - stileW * 2, 0.036, 0.018),
            frameSteelMat
          );
          railBar.position.set(
            0,
            sy > 0 ? baseH + bodyH - 0.023 : baseH + 0.023,
            doorZ
          );
          doorFrame.add(railBar);
        }

        // Hinge barrels on left stile
        for (const hy of [baseH + 0.16, baseH + bodyH / 2, baseH + bodyH - 0.16]) {
          const hinge = new THREE.Mesh(
            new THREE.CylinderGeometry(0.007, 0.007, 0.036, 10),
            aluminumSilverMat
          );
          hinge.position.set(-innerW / 2 + 0.004, hy, doorZ + 0.008);
          doorFrame.add(hinge);
        }

        // Smoked tempered glass center panel
        const glassPane = new THREE.Mesh(
          new THREE.PlaneGeometry(innerW - stileW * 2, bodyH - 0.08),
          glassMat
        );
        glassPane.position.set(0, baseH + bodyH / 2, doorZ);
        glassPane.renderOrder = 4;
        doorFrame.add(glassPane);

        // Chrome swing-handle lock cylinder on right stile
        const lockPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.16, 0.01),
          chassisDarkMat
        );
        lockPlate.position.set(innerW / 2 - stileW / 2, baseH + bodyH / 2, doorZ + 0.011);
        doorFrame.add(lockPlate);

        const doorHandle = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.11, 0.016),
          aluminumSilverMat
        );
        doorHandle.position.set(innerW / 2 - stileW / 2, baseH + bodyH / 2 - 0.01, doorZ + 0.018);
        doorFrame.add(doorHandle);

        rackRoot.add(doorFrame);
      }

      const devW = cabW - 0.175;
      const devD = cabD - 0.24;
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
        const h = Math.max(0.036, dev.u_height * uUnitH - 0.003);
        const yCenter = getUCenterY(dev.u_position_start, dev.u_height);
        const isR640 = dev.id === 'dell-r640';
        const zOffset = isR640 ? r640CurrentZ : 0;

        // U23-U21 Open 3U Airflow Separation Bay
        if (dev.device_category === 'spacer') {
          const spacerGroup = new THREE.Group();
          spacerGroup.position.set(0, yCenter, -0.02);

          const hitBox = new THREE.Mesh(
            new THREE.BoxGeometry(devW, h, 0.05),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.015, color: 0x38bdf8 })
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

        // U19: Grandstream UCM6304A on Vented 1U Cantilever Rack Shelf
        if (dev.id === 'grandstream-pbx-604a') {
          const shelfGroup = new THREE.Group();
          shelfGroup.position.set(0, yCenter, -0.02);
          const frontZ = devD / 2 + 0.004;

          const shelfPlate = new THREE.Mesh(
            new THREE.BoxGeometry(devW, 0.005, 0.34),
            frameSteelMat
          );
          shelfPlate.position.set(0, -h / 2 + 0.003, devD / 2 - 0.17);
          shelfGroup.add(shelfPlate);

          for (const sx of [-1, 1]) {
            const ear = new THREE.Mesh(new THREE.BoxGeometry(0.024, h, 0.007), frameSteelMat);
            ear.position.set(sx * (devW / 2 + 0.014), 0, frontZ);
            shelfGroup.add(ear);
            addScrewHeads(shelfGroup, sx * (devW / 2 + 0.014), 0, frontZ + 0.005, h);
          }

          const pbxW = devW * 0.64;
          const pbxH = h * 0.84;
          const pbxD = 0.24;
          const pbxZ = devD / 2 - pbxD / 2 - 0.01;
          const pbxFrontZ = pbxZ + pbxD / 2 + 0.002;

          const pbxBody = new THREE.Mesh(new THREE.BoxGeometry(pbxW, pbxH, pbxD), pbxBodyMat);
          pbxBody.position.set(0, -h / 2 + 0.006 + pbxH / 2, pbxZ);
          pbxBody.castShadow = !isSoftwareGl;
          registerHit(pbxBody, {
            deviceId: dev.id,
            hoverTitle: dev.arabic_name,
            hoverMeta: `U19 (على رف) · ${dev.ip_management || '192.168.30.1:8089'} · ${pbxPorts.length} منافذ`,
          });
          shelfGroup.add(pbxBody);

          const silverTrim = new THREE.Mesh(
            new THREE.BoxGeometry(pbxW - 0.008, 0.004, 0.006),
            aluminumSilverMat
          );
          silverTrim.position.set(0, -h / 2 + 0.008, pbxFrontZ);
          shelfGroup.add(silverTrim);

          // Recessed LCD glass bezel
          const lcdBezel = new THREE.Mesh(
            new THREE.BoxGeometry(0.146, pbxH * 0.78, 0.005),
            chassisDarkMat
          );
          lcdBezel.position.set(-pbxW / 2 + 0.084, 0.002, pbxFrontZ + 0.001);
          shelfGroup.add(lcdBezel);

          const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.134, pbxH * 0.66), gsLcdMat);
          lcdMesh.position.set(-pbxW / 2 + 0.084, 0.002, pbxFrontZ + 0.004);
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

          const pbxStartX = -0.005;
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
            addRecessedRj45Socket(
              shelfGroup,
              pbxStartX + idx * pbxSlotW + pbxSlotW / 2,
              0.002,
              pbxFrontZ + 0.003,
              pbxSlotW * 0.76,
              pbxH * 0.52,
              pColor,
              visible && port.status === 'active',
              {
                deviceId: dev.id,
                port,
                hoverTitle: `604A · ${port.label}`,
                hoverMeta: `${port.connected_device || ''} (${port.ip_address || '—'})`,
              }
            );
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

        const body = new THREE.Mesh(new THREE.BoxGeometry(devW, h, devDepth), chassisMat);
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

        // Rack Mounting Ears + Realistic Silver Torx/Phillips Screws
        const earMat = isR640 || dev.id === 'cisco-switch-48' ? aluminumSilverMat : frameSteelMat;
        const earGeo = new THREE.BoxGeometry(0.024, h, 0.007);
        for (const sx of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(sx * (devW / 2 + 0.014), 0, frontZ);
          devGroup.add(ear);
          addScrewHeads(devGroup, sx * (devW / 2 + 0.014), 0, frontZ + 0.005, h);
        }

        // R640 Telescoping Slide Rails & Internal Top Lid Architecture
        if (isR640) {
          for (const sx of [-1, 1]) {
            const slideRail = new THREE.Mesh(
              new THREE.BoxGeometry(0.01, 0.014, 0.38),
              aluminumSilverMat
            );
            slideRail.position.set(sx * (devW / 2 + 0.008), 0, -0.14);
            devGroup.add(slideRail);
          }
          // Internal hardware silhouette visible when pulled out
          const topLidStrip = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.04, devDepth * 0.45),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.32 })
          );
          topLidStrip.rotation.x = -Math.PI / 2;
          topLidStrip.position.set(0, h / 2 + 0.001, chassisZShift + 0.12);
          devGroup.add(topLidStrip);
        }

        // U27 & U25: Patch Panels (Metallic port collars + dark cavities + silkscreen label bar)
        if (dev.id === 'patch-panel-1' || dev.id === 'patch-panel-2') {
          const isPp1 = dev.id === 'patch-panel-1';
          const stripOverlay = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.008, h * 0.92),
            isPp1 ? pp1StripMat : pp2StripMat
          );
          stripOverlay.position.set(0, 0, frontZ + 0.0015);
          devGroup.add(stripOverlay);

          const bankGap = 0.018;
          const totalBanksW = devW - 0.056;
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

              const px = bankStartX + j * jackW + jackW / 2;
              addRecessedRj45Socket(
                devGroup,
                px,
                -h * 0.08,
                frontZ + 0.003,
                jackW * 0.78,
                h * 0.42,
                visible ? jackColor : 0x1e293b,
                Boolean(visible && linkedPort?.status === 'active'),
                linkedPort
                  ? {
                      deviceId: dev.id,
                      port: linkedPort,
                      hoverTitle: `${isPp1 ? 'PP1' : 'PP2'}-${String(idx + 1).padStart(2, '0')} → ${linkedPort.label}`,
                      hoverMeta: `${linkedPort.connected_device || ''} · ${linkedPort.ip_address || ''}`,
                    }
                  : undefined
              );
            }
          }
          cableAnchors[dev.id] = new THREE.Vector3(-devW * 0.28, yCenter, frontZ + 0.01);
        } else if (dev.id === 'cisco-switch-48') {
          // Authentic Cisco Catalyst 3850-48P Front Faceplate + Recessed 48 Ports + 4x 10G SFP+ Cages
          const faceplate = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.006, h * 0.94),
            ciscoFaceMat
          );
          faceplate.position.set(0, 0, frontZ + 0.0015);
          devGroup.add(faceplate);

          // Left System/Stat/PoE pinpoint LEDs
          [0x10b981, 0x10b981, 0x22d3ee, 0x38bdf8].forEach((colHex, lIdx) => {
            const sLed = new THREE.Mesh(
              new THREE.BoxGeometry(0.004, 0.003, 0.004),
              new THREE.MeshStandardMaterial({
                color: colHex,
                emissive: colHex,
                emissiveIntensity: 1.4,
              })
            );
            sLed.position.set(-devW / 2 + 0.018 + (lIdx % 2) * 0.012, h * 0.05 - Math.floor(lIdx / 2) * 0.009, frontZ + 0.003);
            devGroup.add(sLed);
          });

          const portsAreaW = devW - 0.165;
          const colW = portsAreaW / 24;
          const startX = -devW / 2 + 0.052;

          for (let col = 0; col < 24; col++) {
            const groupGap = col >= 12 ? 0.009 : 0;
            const oddPort = ciscoPorts.find((p) => p.port_number === col * 2 + 1);
            const evenPort = ciscoPorts.find((p) => p.port_number === col * 2 + 2);
            const pair: [RackPort | undefined, number][] = [
              [oddPort, h * 0.18],
              [evenPort, -h * 0.18],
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

              addRecessedRj45Socket(
                devGroup,
                startX + col * colW + groupGap,
                py,
                frontZ + 0.003,
                colW * 0.8,
                h * 0.3,
                ledColor,
                visible && port.status === 'active',
                {
                  deviceId: dev.id,
                  port,
                  hoverTitle: `${port.label} · ${port.connected_device || 'متاح'}`,
                  hoverMeta: `${port.vlan_name || ''} · IP: ${port.ip_address || '—'} · ${port.user_endpoint || ''}`,
                }
              );
            }
          }

          // 4x 10G SFP+ Network Module Bays on Right
          const sfpStartX = devW / 2 - 0.082;
          RACK_EXTRA_SPECS.sfpUplinks.forEach((sfp, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const sxPos = sfpStartX + col * 0.036;
            const syPos = row === 0 ? h * 0.16 : -h * 0.22;

            const sfpCage = new THREE.Mesh(
              new THREE.BoxGeometry(0.028, h * 0.28, 0.009),
              aluminumSilverMat
            );
            sfpCage.position.set(sxPos, syPos, frontZ + 0.004);
            registerHit(sfpCage, {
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
            devGroup.add(sfpCage);

            const sfpInner = new THREE.Mesh(
              new THREE.BoxGeometry(0.022, h * 0.18, 0.01),
              socketCavityMat
            );
            sfpInner.position.set(sxPos, syPos, frontZ + 0.0045);
            devGroup.add(sfpInner);

            if (sfp.status === 'active') {
              const sfpBail = new THREE.Mesh(
                new THREE.BoxGeometry(0.018, 0.004, 0.014),
                new THREE.MeshStandardMaterial({
                  color: 0x06b6d4,
                  emissive: 0x0891b2,
                  emissiveIntensity: 0.8,
                })
              );
              sfpBail.position.set(sxPos, syPos - h * 0.06, frontZ + 0.007);
              devGroup.add(sfpBail);
            }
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
                statusNote: 'تأكيد المواصفات مع إدارة تكنولوجيا المعلومات',
              } satisfies ExtraHardwareInfo,
            });
            devGroup.add(psuMesh);

            const psuLed = new THREE.Mesh(
              new THREE.BoxGeometry(0.008, 0.006, 0.008),
              new THREE.MeshStandardMaterial({
                color: 0x10b981,
                emissive: 0x10b981,
                emissiveIntensity: 1.4,
              })
            );
            psuLed.position.set(-devW / 2 + 0.13 + idx * 0.13, 0, rearZ - 0.012);
            devGroup.add(psuLed);
          });

          cableAnchors['cisco-left'] = new THREE.Vector3(-devW * 0.28, yCenter, frontZ + 0.01);
          cableAnchors['cisco-sfp'] = new THREE.Vector3(devW / 2 - 0.07, yCenter, frontZ + 0.015);
          cableAnchors['cisco-voip'] = new THREE.Vector3(-devW * 0.04, yCenter, frontZ + 0.01);
        } else if (isR640) {
          // Authentic Dell PowerEdge R640 Front Faceplate: Control Ears + 8x Honeycomb SFF Caddies + Burnt-Orange Latches
          const leftControlEar = new THREE.Mesh(
            new THREE.PlaneGeometry(0.038, h * 0.9),
            r640LeftEarMat
          );
          leftControlEar.position.set(-devW / 2 + 0.022, 0, frontZ + 0.002);
          devGroup.add(leftControlEar);

          const rightControlEar = new THREE.Mesh(
            new THREE.PlaneGeometry(0.042, h * 0.9),
            r640RightEarMat
          );
          rightControlEar.position.set(devW / 2 - 0.024, 0, frontZ + 0.002);
          registerHit(rightControlEar, {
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
          devGroup.add(rightControlEar);

          const bayCount = RACK_EXTRA_SPECS.r640DriveBays.length;
          const bayAreaW = devW - 0.11;
          const bayW = bayAreaW / bayCount;
          RACK_EXTRA_SPECS.r640DriveBays.forEach((drive, bIdx) => {
            const bx = -devW / 2 + 0.052 + bIdx * bayW + bayW / 2;

            // Metallic drive carrier surround
            const carrierFrame = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.92, h * 0.8, 0.011),
              frameSteelMat
            );
            carrierFrame.position.set(bx, 0, frontZ + 0.003);
            registerHit(carrierFrame, {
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
            devGroup.add(carrierFrame);

            // Honeycomb perforated inner face
            const honeycombFace = new THREE.Mesh(
              new THREE.PlaneGeometry(bayW * 0.78, h * 0.64),
              honeycombDriveMat
            );
            honeycombFace.position.set(bx, 0, frontZ + 0.0095);
            devGroup.add(honeycombFace);

            // Silver release latch + Dell burnt-orange release tab
            const latch = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.22, h * 0.56, 0.004),
              aluminumSilverMat
            );
            latch.position.set(bx - bayW * 0.24, -h * 0.02, frontZ + 0.011);
            devGroup.add(latch);

            const orangeTab = new THREE.Mesh(
              new THREE.BoxGeometry(bayW * 0.14, h * 0.18, 0.005),
              dellOrangeLatchMat
            );
            orangeTab.position.set(bx - bayW * 0.24, -h * 0.2, frontZ + 0.012);
            devGroup.add(orangeTab);

            // Pinpoint emissive activity LED
            const ledHex = drive.status === 'hot_spare' ? 0xf59e0b : 0x22d3ee;
            const bayLedMat = new THREE.MeshStandardMaterial({
              color: ledHex,
              emissive: ledHex,
              emissiveIntensity: 1.5,
            });
            blinkLedMats.push(bayLedMat);
            const bayLed = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, 0.004), bayLedMat);
            bayLed.position.set(bx + bayW * 0.22, h * 0.24, frontZ + 0.011);
            devGroup.add(bayLed);
          });

          // Rear Dual 750W Platinum PSUs + 4x LACP + Dedicated iDRAC9
          for (let p = 0; p < 2; p++) {
            const psu = new THREE.Mesh(
              new THREE.BoxGeometry(0.09, h * 0.72, 0.016),
              frameSteelMat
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

            const psuHandle = new THREE.Mesh(
              new THREE.BoxGeometry(0.018, h * 0.45, 0.012),
              dellOrangeLatchMat
            );
            psuHandle.position.set(-devW / 2 + 0.045 + p * 0.11, 0, rearZ - 0.014);
            devGroup.add(psuHandle);
          }

          const lacpBlock = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, h * 0.55, 0.014),
            portCollarMat
          );
          lacpBlock.position.set(0.05, 0, rearZ - 0.005);
          devGroup.add(lacpBlock);

          const idracRear = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, h * 0.55, 0.014),
            socketCavityMat
          );
          idracRear.position.set(devW / 2 - 0.05, 0, rearZ - 0.005);
          devGroup.add(idracRear);
        } else if (dev.id === 'nvr-16-ch') {
          // Hikvision DS-7616NI-I2/16P Matte-Black + Brushed Fascia
          const nvrFace = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.008, h * 0.92),
            nvrFaceMat
          );
          nvrFace.position.set(0, 0, frontZ + 0.002);
          devGroup.add(nvrFace);

          for (let ledIdx = 0; ledIdx < 3; ledIdx++) {
            const cHex = ledIdx === 0 ? 0xef4444 : 0x10b981;
            const lMat = new THREE.MeshStandardMaterial({
              color: cHex,
              emissive: cHex,
              emissiveIntensity: 1.4,
            });
            if (ledIdx > 0) blinkLedMats.push(lMat);
            const l = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.004), lMat);
            l.position.set(devW / 2 - 0.035 - ledIdx * 0.016, 0, frontZ + 0.004);
            devGroup.add(l);
          }
        } else if (dev.id === 'tplink-er8411-fw') {
          // Authentic TP-Link Omada ER8411 Brushed Gunmetal Faceplate + Recessed Ports
          const erFace = new THREE.Mesh(
            new THREE.PlaneGeometry(devW - 0.008, h * 0.92),
            er8411FaceMat
          );
          erFace.position.set(0, 0, frontZ + 0.0018);
          devGroup.add(erFace);

          const erStartX = -0.05;
          const erSlotW = (devW / 2 + 0.025) / Math.max(1, er8411Ports.length);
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
            addRecessedRj45Socket(
              devGroup,
              erStartX + idx * erSlotW + erSlotW / 2,
              0,
              frontZ + 0.003,
              erSlotW * 0.76,
              h * 0.52,
              pColor,
              visible && port.status === 'active',
              {
                deviceId: dev.id,
                port,
                hoverTitle: `ER8411 · ${port.label}`,
                hoverMeta: `${port.connected_device || ''} · ${port.ip_address || ''}`,
              }
            );
          });
          cableAnchors['er-sfp'] = new THREE.Vector3(devW / 2 - 0.06, yCenter, frontZ + 0.015);
        } else {
          // Generic enterprise rack appliance faceplate (custom/extra added hardware)
          const ventStrip = new THREE.Mesh(
            new THREE.PlaneGeometry(devW * 0.65, h * 0.56),
            honeycombDriveMat
          );
          ventStrip.position.set(-devW * 0.12, 0, frontZ + 0.002);
          devGroup.add(ventStrip);

          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.01, 0.006, 0.005),
            new THREE.MeshStandardMaterial({
              color: 0x22d3ee,
              emissive: 0x06b6d4,
              emissiveIntensity: 1.3,
            })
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

      // 7. Side Pedestal: HP Z440 Workstation Tower with Perforated Front Bezel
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

      const z440Grill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.34),
        honeycombDriveMat
      );
      z440Grill.position.set(-cabW / 2 - 0.16, 0.21, 0.292);
      rackRoot.add(z440Grill);

      const z440Accent = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.32, 0.008),
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x0891b2,
          emissiveIntensity: 1.2,
        })
      );
      z440Accent.position.set(-cabW / 2 - 0.235, 0.228, 0.292);
      rackRoot.add(z440Accent);

      // 8. Bottom U02-U01: PDU 8-Outlet + UPS 1500VA Planned Slot
      const pduY = getUCenterY(2, 1);
      const upsY = getUCenterY(1, 1);
      const frontEdgeZ = devD / 2 + 0.004;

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

      // Red illuminated main rocker switch on PDU
      const pduBreaker = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.016, 0.008),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 1.1,
        })
      );
      pduBreaker.position.set(-devW / 2 + 0.028, pduY, frontEdgeZ - 0.006);
      rackRoot.add(pduBreaker);

      for (let o = 0; o < 8; o++) {
        addRecessedRj45Socket(
          rackRoot,
          -devW / 2 + 0.075 + o * 0.06,
          pduY,
          frontEdgeZ - 0.008,
          0.03,
          0.022,
          o < 6 ? 0x10b981 : 0x334155,
          o < 6
        );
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

      const upsGrill = new THREE.Mesh(
        new THREE.PlaneGeometry(devW * 0.56, uUnitH * 0.65),
        honeycombDriveMat
      );
      upsGrill.position.set(0.09, upsY, frontEdgeZ - 0.006);
      rackRoot.add(upsGrill);

      const upsLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.18, uUnitH * 0.65), upsLcdMat);
      upsLcd.position.set(-devW / 2 + 0.11, upsY, frontEdgeZ - 0.006);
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
            roughness: 0.42,
            metalness: 0.18,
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
    let blinkTimerId = 0;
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
      if (p === 'front') _camPosTarget.set(0, rackHeightMeters * 0.54, 3.22);
      else if (p === 'angle') _camPosTarget.set(-1.95, rackHeightMeters * 0.58, 2.85);
      else if (p === 'rear') _camPosTarget.set(0.65, rackHeightMeters * 0.56, -3.35);
      else _camPosTarget.set(1.12, rackHeightMeters * 0.55, 3.18);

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

    function setLedBlinkState(enabled: boolean) {
      ledBlinkEnabled = enabled;
      if (!enabled && !isDisposed) {
        blinkLedMats.forEach((m) => {
          m.emissiveIntensity = 1.1;
        });
        requestRender();
      }
    }

    // Subtle realistic Gigabit/10G port LED traffic flicker (paced cleanly)
    let blinkPhase = 0;
    if (!isSoftwareGl) {
      blinkTimerId = window.setInterval(() => {
        if (isDisposed || !ledBlinkEnabled || blinkLedMats.length === 0) return;
        blinkPhase += 1;
        for (let i = 0; i < blinkLedMats.length; i++) {
          const on = ((i + blinkPhase) % 5) !== 0;
          blinkLedMats[i].emissiveIntensity = on ? 1.55 : 0.45;
        }
        requestRender();
      }, 650);
    }

    sceneApiRef.current = { rebuildRack, setCameraPreset, setTargetSlide, setLedBlinkState };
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
      ledBlink,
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
      clearInterval(blinkTimerId);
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
      honeycombTex.dispose();
      brushedDarkTex.dispose();
      brushedSilverTex.dispose();
      railTex.dispose();
      canopyHeaderTex.dispose();
      ciscoFaceTex.dispose();
      er8411FaceTex.dispose();
      nvrFaceTex.dispose();
      r640LeftEarTex.dispose();
      r640RightEarTex.dispose();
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
      ledBlink,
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
    ledBlink,
    activeVlanFilter,
    searchQuery,
  ]);

  useEffect(() => {
    sceneApiRef.current?.setTargetSlide(r640SlidOut);
  }, [r640SlidOut]);

  useEffect(() => {
    sceneApiRef.current?.setLedBlinkState(ledBlink);
  }, [ledBlink]);

  const handlePreset = (p: CameraPreset) => {
    setPreset(p);
    sceneApiRef.current?.setCameraPreset(p);
    onRearViewChange(p === 'rear');
  };

  if (webglError) {
    return (
      <div className="h-full min-h-[540px] rounded-xl bg-[#070d18] border border-slate-800 flex flex-col items-center justify-center text-slate-300 p-6 text-center gap-2">
        <p className="text-sm font-semibold">تعذر تهيئة العرض ثلاثي الأبعاد للراك في هذا المتصفح</p>
        <p className="text-xs text-slate-400">يمكنك التبديل إلى المخطط التفصيلي 2D من الشريط العلوي.</p>
      </div>
    );
  }

  return (
    <div
      data-testid="perla-rack-3d-viewport"
      className="relative h-full min-h-[540px] w-full rounded-xl overflow-hidden border border-slate-800 bg-[#070d18]"
    >
      {/* Isolated empty WebGL container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Live Hover Readout */}
      {hoverInfo && (
        <div className="absolute top-3 right-3 z-10 pointer-events-none max-w-xs bg-slate-900/95 border border-cyan-500/60 rounded-lg px-3 py-2 shadow-lg">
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
              <circle cx={`${c.targetXPct}%`} cy={`${c.targetYPct}%`} r="3.5" fill={c.statusColor} />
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
                : 'bg-slate-900/95 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.statusColor }} />
            <span className="truncate max-w-[130px] font-medium font-mono" dir="ltr">
              {c.title}
            </span>
          </button>
        );
      })}

      {/* Compact Single-Row Bottom Camera & Hardware Dock */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center justify-center max-w-[97%]">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className="px-2.5 py-1 rounded-md bg-slate-900/95 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>إظهار شريط الكاميرا</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 shadow-lg">
            {(
              [
                { id: 'hero', label: '3D' },
                { id: 'front', label: 'أمامي' },
                { id: 'angle', label: 'جانبي' },
                { id: 'rear', label: 'خلفي' },
              ] as { id: CameraPreset; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handlePreset(btn.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  preset === btn.id ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {btn.label}
              </button>
            ))}

            <span className="h-4 w-px bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={onToggleGlassDoor}
              title={glassDoorClosed ? 'فتح الباب الزجاجي' : 'إغلاق الباب الزجاجي'}
              className={`px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                glassDoorClosed ? 'bg-sky-700 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {glassDoorClosed ? <DoorClosed className="w-3.5 h-3.5" /> : <DoorOpen className="w-3.5 h-3.5" />}
              <span>الباب</span>
            </button>

            <button
              type="button"
              onClick={onToggleRackLight}
              title="إضاءة الراك"
              className={`px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                rackLightOn ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>إضاءة</span>
            </button>

            <button
              type="button"
              onClick={onTogglePatchCables}
              title="كابلات الباتش"
              className={`px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                showPatchCables ? 'bg-purple-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>كابلات</span>
            </button>

            <button
              type="button"
              onClick={onToggleSlideOut}
              title={r640SlidOut ? 'إدخال R640' : 'سحب R640'}
              className={`px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                r640SlidOut ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MoveHorizontal className="w-3.5 h-3.5" />
              <span>R640</span>
            </button>

            <button
              type="button"
              onClick={() => handlePreset('hero')}
              title="إعادة ضبط الكاميرا"
              aria-label="إعادة ضبط الكاميرا"
              className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              title="إخفاء شريط الكاميرا"
              aria-label="إخفاء شريط الكاميرا"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
