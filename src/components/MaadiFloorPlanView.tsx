import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Camera,
  Network,
  Monitor,
  ShieldAlert,
  PhoneCall,
  Server,
  Edit3,
  Check,
  X,
  Plus,
  LayoutGrid,
  Radio,
  Eye,
  EyeOff,
  Crosshair,
  Minimize2,
  Maximize2,
  Box,
  Square,
  AlertTriangle,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowUpLeft,
  Printer,
  Wifi,
  Flame,
  Fingerprint,
  Globe,
} from 'lucide-react';
import {
  INITIAL_MAADI_FLOORPLAN_STATE,
  MAADI_CABLE_TRUNK_PATHS,
  MAADI_CANVAS_HEIGHT,
  MAADI_CANVAS_WIDTH,
} from '../data/maadiFloorPlanData';
import {
  loadFloorPlanState,
  resetFloorPlanStateLocal,
  saveFloorPlanState,
} from '../lib/dataService';
import type {
  FloorPlanCamera,
  FloorPlanDeskPhone,
  FloorPlanDeviceNode,
  FloorPlanLayerId,
  FloorPlanRoom,
  FloorPlanRoomOccupant,
  FloorPlanState,
  FloorPlanWallJack,
} from '../types/crm';

export interface MaadiFloorPlanViewProps {
  canEdit?: boolean;
  onOpenRackView?: () => void;
}

type SelectionTarget =
  | { kind: 'room'; id: string }
  | { kind: 'camera'; id: string }
  | { kind: 'voip'; id: string }
  | { kind: 'device'; id: string };

const LAYER_OPTIONS: Array<{
  id: FloorPlanLayerId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'rooms', label: 'الغرف والمكاتب', icon: LayoutGrid },
  { id: 'cameras', label: 'الكاميرات (16)', icon: Camera },
  { id: 'fovWaves', label: 'موجات الرؤية FOV', icon: Radio },
  { id: 'cabling', label: 'كابلات Cat6', icon: Network },
  { id: 'workstations', label: 'محطات العمل (17)', icon: Monitor },
  { id: 'voip', label: 'السنترال والهواتف', icon: PhoneCall },
  { id: 'security', label: 'الأمن والبصمة', icon: ShieldAlert },
];

const DEFAULT_VISIBLE_LAYERS: Record<FloorPlanLayerId, boolean> = {
  rooms: true,
  cameras: true,
  fovWaves: true,
  cabling: true,
  workstations: true,
  voip: true,
  security: true,
};

function computeFovPolygon(
  cx: number,
  cy: number,
  angleDeg: number,
  fovDeg: number,
  range: number
): string {
  const half = fovDeg / 2;
  const steps = 10;
  const pts: string[] = [`${cx},${cy}`];
  for (let i = 0; i <= steps; i++) {
    const a = ((angleDeg - half + (fovDeg * i) / steps) * Math.PI) / 180;
    const px = cx + Math.cos(a) * range;
    const py = cy + Math.sin(a) * range;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

function renderDoorGeometry(room: FloorPlanRoom) {
  if (!room.doorSide || room.doorSide === 'none') return null;
  const r = 20;
  if (room.doorSide === 'bottom') {
    const dx = room.x + room.w / 2 - r / 2;
    const dy = room.y + room.h;
    return (
      <g className="pointer-events-none">
        <line x1={dx} y1={dy} x2={dx + r} y2={dy} stroke="#0f172a" strokeWidth="4" />
        <line x1={dx} y1={dy} x2={dx} y2={dy - r} stroke="#f59e0b" strokeWidth="1.8" />
        <path
          d={`M ${dx} ${dy - r} A ${r} ${r} 0 0 1 ${dx + r} ${dy}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      </g>
    );
  }
  if (room.doorSide === 'top') {
    const dx = room.x + room.w / 2 - r / 2;
    const dy = room.y;
    return (
      <g className="pointer-events-none">
        <line x1={dx} y1={dy} x2={dx + r} y2={dy} stroke="#0f172a" strokeWidth="4" />
        <line x1={dx} y1={dy} x2={dx} y2={dy + r} stroke="#f59e0b" strokeWidth="1.8" />
        <path
          d={`M ${dx} ${dy + r} A ${r} ${r} 0 0 0 ${dx + r} ${dy}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      </g>
    );
  }
  if (room.doorSide === 'right') {
    const dx = room.x + room.w;
    const dy = room.y + room.h / 2 - r / 2;
    return (
      <g className="pointer-events-none">
        <line x1={dx} y1={dy} x2={dx} y2={dy + r} stroke="#0f172a" strokeWidth="4" />
        <line x1={dx} y1={dy} x2={dx - r} y2={dy} stroke="#f59e0b" strokeWidth="1.8" />
        <path
          d={`M ${dx - r} ${dy} A ${r} ${r} 0 0 1 ${dx} ${dy + r}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      </g>
    );
  }
  if (room.doorSide === 'left') {
    const dx = room.x;
    const dy = room.y + room.h / 2 - r / 2;
    return (
      <g className="pointer-events-none">
        <line x1={dx} y1={dy} x2={dx} y2={dy + r} stroke="#0f172a" strokeWidth="4" />
        <line x1={dx} y1={dy} x2={dx + r} y2={dy} stroke="#f59e0b" strokeWidth="1.8" />
        <path
          d={`M ${dx + r} ${dy} A ${r} ${r} 0 0 0 ${dx} ${dy + r}`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      </g>
    );
  }
  return null;
}

function renderWindowsGeometry(room: FloorPlanRoom) {
  if (!room.windows || room.windows.length === 0) return null;
  return room.windows.map((win, idx) => {
    const span = Math.min(46, Math.max(24, (win.side === 'top' || win.side === 'bottom' ? room.w : room.h) * 0.4));
    if (win.side === 'top') {
      const x1 = room.x + room.w / 2 - span / 2;
      return (
        <g key={`${room.id}-win-${idx}`} className="pointer-events-none">
          <line x1={x1} y1={room.y} x2={x1 + span} y2={room.y} stroke="#38bdf8" strokeWidth="4.5" />
          <line x1={x1} y1={room.y} x2={x1 + span} y2={room.y} stroke="#e0f2fe" strokeWidth="1.2" />
        </g>
      );
    }
    if (win.side === 'right') {
      const y1 = room.y + room.h / 2 - span / 2;
      return (
        <g key={`${room.id}-win-${idx}`} className="pointer-events-none">
          <line x1={room.x + room.w} y1={y1} x2={room.x + room.w} y2={y1 + span} stroke="#38bdf8" strokeWidth="4.5" />
          <line x1={room.x + room.w} y1={y1} x2={room.x + room.w} y2={y1 + span} stroke="#e0f2fe" strokeWidth="1.2" />
        </g>
      );
    }
    if (win.side === 'left') {
      const y1 = room.y + room.h / 2 - span / 2;
      return (
        <g key={`${room.id}-win-${idx}`} className="pointer-events-none">
          <line x1={room.x} y1={y1} x2={room.x} y2={y1 + span} stroke="#38bdf8" strokeWidth="4.5" />
          <line x1={room.x} y1={y1} x2={room.x} y2={y1 + span} stroke="#e0f2fe" strokeWidth="1.2" />
        </g>
      );
    }
    return null;
  });
}

export const MaadiFloorPlanView: React.FC<MaadiFloorPlanViewProps> = ({
  canEdit = true,
  onOpenRackView,
}) => {
  const [state, setState] = useState<FloorPlanState>(INITIAL_MAADI_FLOORPLAN_STATE);
  const [loading, setLoading] = useState(true);
  const [visibleLayers, setVisibleLayers] = useState<Record<FloorPlanLayerId, boolean>>(
    DEFAULT_VISIBLE_LAYERS
  );
  const [is3DView, setIs3DView] = useState(false);
  const [autoZoomRoom, setAutoZoomRoom] = useState(true);
  const [selection, setSelection] = useState<SelectionTarget>({ kind: 'room', id: 'room-server' });
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [hoveredControlLabel, setHoveredControlLabel] = useState<string | null>(null);

  // Zoom & Pan
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Edit mode state + Room People/Phones/Jacks Builders
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [roomDraft, setRoomDraft] = useState<FloorPlanRoom | null>(null);
  const [cameraDraft, setCameraDraft] = useState<FloorPlanCamera | null>(null);
  const [deviceDraft, setDeviceDraft] = useState<FloorPlanDeviceNode | null>(null);
  const [addingNode, setAddingNode] = useState(false);
  const [newOccupant, setNewOccupant] = useState({ name: '', role: '', phone: '' });
  const [newPhone, setNewPhone] = useState({ ext: '', model: 'Grandstream GXP1625', ip: '192.168.30.', switchPort: '' });
  const [newJack, setNewJack] = useState({ jackCode: '', ipAddress: '192.168.10.', vlan: 'VLAN 10', switchPort: '' });
  const [newNode, setNewNode] = useState({
    label: '',
    roomId: 'room-open-hall',
    kind: 'workstation' as FloorPlanDeviceNode['kind'],
    ip: '192.168.15.',
    detail: '',
  });

  useEffect(() => {
    let mounted = true;
    loadFloorPlanState().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedRoom = useMemo(
    () => (selection.kind === 'room' ? state.rooms.find((r) => r.id === selection.id) || null : null),
    [selection, state.rooms]
  );

  const selectedCamera = useMemo(
    () => (selection.kind === 'camera' ? state.cameras.find((c) => c.id === selection.id) || null : null),
    [selection, state.cameras]
  );

  const selectedVoip = useMemo(
    () => (selection.kind === 'voip' ? state.voipPoints.find((v) => v.id === selection.id) || null : null),
    [selection, state.voipPoints]
  );

  const selectedDevice = useMemo(
    () => (selection.kind === 'device' ? state.devices.find((d) => d.id === selection.id) || null : null),
    [selection, state.devices]
  );

  useEffect(() => {
    setRoomDraft(selectedRoom ? { ...selectedRoom } : null);
    setCameraDraft(selectedCamera ? { ...selectedCamera } : null);
    setDeviceDraft(selectedDevice ? { ...selectedDevice } : null);
  }, [selectedRoom, selectedCamera, selectedDevice]);

  const counts = useMemo(() => {
    const audioCams = state.cameras.filter((c) => c.hasAudio).length;
    const totalDrops = state.rooms.reduce((s, r) => s + Number(r.networkDrops || 0), 0);
    const totalArea = state.rooms.reduce((s, r) => s + Number(r.areaSqm || 0), 0);
    return {
      rooms: state.rooms.length,
      cameras: state.cameras.length,
      audioCams,
      standardCams: state.cameras.length - audioCams,
      voip: state.voipPoints.length,
      devices: state.devices.length,
      totalDrops,
      totalArea: totalArea.toFixed(1),
    };
  }, [state]);

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const focusRoom = (room: FloorPlanRoom) => {
    setSelection({ kind: 'room', id: room.id });
    if (!autoZoomRoom) return;
    const cx = room.x + room.w / 2;
    const cy = room.y + room.h / 2;
    const targetZoom = room.w < 180 ? 1.65 : 1.3;
    const dx = (MAADI_CANVAS_WIDTH / 2 - cx) * 0.68;
    const dy = (MAADI_CANVAS_HEIGHT / 2 - cy) * 0.68;
    setZoom(targetZoom);
    setPan({ x: Math.round(dx), y: Math.round(dy) });
  };

  const toggleLayer = (id: FloorPlanLayerId) => {
    setVisibleLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllLayers = (value: boolean) => {
    setVisibleLayers({
      rooms: value,
      cameras: value,
      fovWaves: value,
      cabling: value,
      workstations: value,
      voip: value,
      security: value,
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, select, a, [data-fp-node="true"]')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({
      x: dragStart.current.panX + (e.clientX - dragStart.current.x),
      y: dragStart.current.panY + (e.clientY - dragStart.current.y),
    });
  };

  const handleMouseUp = () => setDragging(false);

  const persistState = async (next: FloorPlanState) => {
    setSaving(true);
    try {
      const saved = await saveFloorPlanState(next);
      setState(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoomDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomDraft) return;
    const next: FloorPlanState = {
      ...state,
      rooms: state.rooms.map((r) => (r.id === roomDraft.id ? roomDraft : r)),
    };
    await persistState(next);
  };

  const handleSaveCameraDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cameraDraft) return;
    const next: FloorPlanState = {
      ...state,
      cameras: state.cameras.map((c) => (c.id === cameraDraft.id ? cameraDraft : c)),
    };
    await persistState(next);
  };

  const handleSaveDeviceDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceDraft) return;
    const next: FloorPlanState = {
      ...state,
      devices: state.devices.map((d) => (d.id === deviceDraft.id ? deviceDraft : d)),
    };
    await persistState(next);
  };

  const handleAddDeviceNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNode.label.trim()) return;
    const targetRoom = state.rooms.find((r) => r.id === newNode.roomId) || state.rooms[0];
    const jitter = (state.devices.length % 4) * 18 - 20;
    const node: FloorPlanDeviceNode = {
      id: `fp-custom-${Date.now()}`,
      roomId: targetRoom.id,
      label: newNode.label.trim(),
      kind: newNode.kind,
      x: Math.round(targetRoom.x + targetRoom.w / 2 + jitter),
      y: Math.round(targetRoom.y + targetRoom.h / 2),
      colorHex:
        newNode.kind === 'biometric' || newNode.kind === 'fire'
          ? '#e11d48'
          : newNode.kind === 'rack' || newNode.kind === 'printer'
            ? '#f59e0b'
            : '#38bdf8',
      ip: newNode.ip.trim() || undefined,
      detail: newNode.detail.trim() || `أصل مضاف داخل ${targetRoom.name}`,
    };
    const next: FloorPlanState = {
      ...state,
      devices: [...state.devices, node],
    };
    await persistState(next);
    setSelection({ kind: 'device', id: node.id });
    setAddingNode(false);
    setNewNode({
      label: '',
      roomId: 'room-open-hall',
      kind: 'workstation',
      ip: '192.168.15.',
      detail: '',
    });
  };

  const handleAddRoomOccupant = async () => {
    if (!selectedRoom || !newOccupant.name.trim()) return;
    const occ: FloorPlanRoomOccupant = {
      id: `occ-${Date.now()}`,
      name: newOccupant.name.trim(),
      role: newOccupant.role.trim() || 'عضو فريق',
      phone: newOccupant.phone.trim() || '—',
    };
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id ? { ...r, occupants: [...(r.occupants || []), occ] } : r
    );
    await persistState({ ...state, rooms: nextRooms });
    setNewOccupant({ name: '', role: '', phone: '' });
  };

  const handleRemoveRoomOccupant = async (occId: string) => {
    if (!selectedRoom) return;
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id
        ? { ...r, occupants: (r.occupants || []).filter((o) => o.id !== occId) }
        : r
    );
    await persistState({ ...state, rooms: nextRooms });
  };

  const handleAddRoomPhone = async () => {
    if (!selectedRoom || !newPhone.ext.trim()) return;
    const parsedSwitchPort = parseInt(newPhone.switchPort.replace(/\D/g, ''), 10);
    const phoneItem: FloorPlanDeskPhone = {
      id: `ph-${Date.now()}`,
      ext: newPhone.ext.trim(),
      model: newPhone.model.trim() || 'Grandstream',
      ipAddress: newPhone.ip.trim() || '—',
      switchPort: Number.isFinite(parsedSwitchPort) ? parsedSwitchPort : null,
    };
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id ? { ...r, deskPhones: [...(r.deskPhones || []), phoneItem] } : r
    );
    await persistState({ ...state, rooms: nextRooms });
    setNewPhone({ ext: '', model: 'Grandstream GXP1625', ip: '192.168.30.', switchPort: '' });
  };

  const handleRemoveRoomPhone = async (phId: string) => {
    if (!selectedRoom) return;
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id
        ? { ...r, deskPhones: (r.deskPhones || []).filter((p) => p.id !== phId) }
        : r
    );
    await persistState({ ...state, rooms: nextRooms });
  };

  const handleAddRoomJack = async () => {
    if (!selectedRoom || !newJack.jackCode.trim()) return;
    const parsedPort = parseInt(newJack.switchPort.replace(/\D/g, ''), 10);
    const parsedVlan = parseInt(newJack.vlan.replace(/\D/g, ''), 10);
    const jackItem: FloorPlanWallJack = {
      id: `jk-${Date.now()}`,
      jackCode: newJack.jackCode.trim(),
      ipAddress: newJack.ipAddress.trim() || '—',
      vlanId: Number.isFinite(parsedVlan) ? parsedVlan : 10,
      switchPort: Number.isFinite(parsedPort) ? parsedPort : null,
      deviceLabel: 'منفذ محطة عمل',
    };
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id
        ? {
            ...r,
            wallJacks: [...(r.wallJacks || []), jackItem],
            networkDrops: Math.max(r.networkDrops, (r.wallJacks?.length || 0) + 1),
          }
        : r
    );
    await persistState({ ...state, rooms: nextRooms });
    setNewJack({ jackCode: '', ipAddress: '192.168.10.', vlan: 'VLAN 10', switchPort: '' });
  };

  const handleRemoveRoomJack = async (jkId: string) => {
    if (!selectedRoom) return;
    const nextRooms = state.rooms.map((r) =>
      r.id === selectedRoom.id
        ? { ...r, wallJacks: (r.wallJacks || []).filter((j) => j.id !== jkId) }
        : r
    );
    await persistState({ ...state, rooms: nextRooms });
  };

  const handleResetSeed = async () => {
    const fresh = resetFloorPlanStateLocal();
    await persistState(fresh);
    setSelection({ kind: 'room', id: 'room-server' });
    setEditMode(false);
  };

  const showRooms = visibleLayers.rooms;
  const showCameras = visibleLayers.cameras;
  const showFovWaves = visibleLayers.cameras && visibleLayers.fovWaves;
  const showNetwork = visibleLayers.cabling;
  const showWorkstations = visibleLayers.workstations;
  const showSecurity = visibleLayers.security;
  const showVoip = visibleLayers.voip;

  const visibleDevices = useMemo(() => {
    return state.devices.filter((d) => {
      if (d.kind === 'rack' || d.kind === 'wifi' || d.kind === 'wan' || d.kind === 'server') {
        return visibleLayers.cabling || visibleLayers.rooms;
      }
      if (d.kind === 'workstation' || d.kind === 'printer') return visibleLayers.workstations;
      if (d.kind === 'biometric' || d.kind === 'fire') return visibleLayers.security;
      if (d.kind === 'nvr') return visibleLayers.cameras || visibleLayers.security;
      return true;
    });
  }, [visibleLayers, state.devices]);

  const openHallWorkstations = useMemo(() => {
    // 17 physical workstation markers arranged inside القاعة الكبرى المفتوحة (55,65 -> w:390,h:390)
    const cols = 4;
    const startX = 96;
    const startY = 128;
    const stepX = 82;
    const stepY = 58;
    return Array.from({ length: 17 }, (_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return {
        num: i + 1,
        x: startX + col * stepX,
        y: startY + row * stepY,
      };
    });
  }, []);

  if (loading) {
    return (
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-10 text-center text-slate-300 text-sm">
        جاري تحميل التوأم الرقمي لمقر المعادي (25.91م × 20.94م)...
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Slim Single-Line Top Bar so the entire Blueprint + Controls fit on ONE screen */}
      <div className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Server className="w-4 h-4 text-orange-400 shrink-0" />
          <h2 className="text-sm font-bold text-white truncate">
            مخطط مقر المعادي — المعراج (25.91م × 20.94م)
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-sky-300 hidden sm:inline" dir="ltr">
            {counts.rooms} Zones · {counts.totalDrops} Cat6 · ~{counts.totalArea}m²
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {hoveredControlLabel && (
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[11px] font-semibold">
              {hoveredControlLabel}
            </span>
          )}

          {onOpenRackView && (
            <button
              type="button"
              onClick={onOpenRackView}
              onMouseEnter={() => setHoveredControlLabel('فتح كابينة السيرفرات 27U RACK')}
              onMouseLeave={() => setHoveredControlLabel(null)}
              title="فتح كابينة 27U RACK"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span>27U RACK</span>
              <ArrowUpLeft className="w-3 h-3 shrink-0" />
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              onMouseEnter={() =>
                setHoveredControlLabel(editMode ? 'إنهاء وضع التحرير' : 'وضع تحرير المخطط')
              }
              onMouseLeave={() => setHoveredControlLabel(null)}
              title={editMode ? 'إنهاء وضع التحرير' : 'وضع تحرير المخطط'}
              aria-label={editMode ? 'إنهاء وضع التحرير' : 'وضع تحرير المخطط'}
              className={`w-8 h-8 inline-flex items-center justify-center border rounded-lg cursor-pointer transition-colors ${
                editMode
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          {canEdit && editMode && (
            <>
              <button
                type="button"
                onClick={() => setAddingNode(true)}
                onMouseEnter={() => setHoveredControlLabel('إضافة جهاز أو نقطة جديدة')}
                onMouseLeave={() => setHoveredControlLabel(null)}
                title="إضافة جهاز/نقطة"
                aria-label="إضافة جهاز أو نقطة"
                className="w-8 h-8 inline-flex items-center justify-center bg-sky-600 hover:bg-sky-500 text-white rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetSeed}
                onMouseEnter={() => setHoveredControlLabel('استعادة بيانات المخطط الأصلية')}
                onMouseLeave={() => setHoveredControlLabel(null)}
                title="استعادة الأصل"
                aria-label="استعادة الأصل"
                className="w-8 h-8 inline-flex items-center justify-center bg-red-950/70 hover:bg-red-900 border border-red-700 text-red-200 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setInspectorCollapsed((v) => !v)}
            onMouseEnter={() =>
              setHoveredControlLabel(inspectorCollapsed ? 'إظهار لوحة الفحص الجانبية' : 'توسيع المخطط وإخفاء اللوحة')
            }
            onMouseLeave={() => setHoveredControlLabel(null)}
            title={inspectorCollapsed ? 'إظهار لوحة الفحص' : 'توسيع المخطط'}
            aria-label={inspectorCollapsed ? 'إظهار لوحة الفحص' : 'توسيع المخطط'}
            className="w-8 h-8 inline-flex items-center justify-center bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-lg cursor-pointer"
          >
            {inspectorCollapsed ? (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Single-Screen Blueprint Canvas + Side Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        <div
          className={`${
            inspectorCollapsed ? 'xl:col-span-12' : 'xl:col-span-8'
          } bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col select-none ${
            is3DView ? 'floorplan-3d-stage' : ''
          }`}
          style={{ height: '636px' }}
        >
          {/* Inside-Canvas Icon-Only Toolbar with Instant Hover Tooltip Labels */}
          <div className="px-2.5 py-1.5 border-b border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
            {/* Layer Icon Toggles */}
            <div className="flex flex-wrap items-center gap-1">
              {LAYER_OPTIONS.map((layer) => {
                const Icon = layer.icon;
                const active = visibleLayers[layer.id];
                return (
                  <div key={layer.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => {
                        toggleLayer(layer.id);
                        setHoveredControlLabel(`${layer.label} (${active ? 'مخفي' : 'ظاهر'})`);
                      }}
                      onMouseEnter={() => setHoveredControlLabel(layer.label)}
                      onMouseLeave={() => setHoveredControlLabel(null)}
                      title={layer.label}
                      aria-label={layer.label}
                      aria-pressed={active}
                      className={`w-7 h-7 inline-flex items-center justify-center rounded-md border cursor-pointer transition-all ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-[0_0_8px_rgba(56,189,248,0.28)]'
                          : 'bg-slate-950/70 border-slate-800 text-slate-500 opacity-55 hover:opacity-90'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity absolute top-full mt-1.5 right-1/2 translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                      {layer.label}
                    </span>
                  </div>
                );
              })}

              <span className="h-4 w-px bg-slate-800 mx-0.5" />

              {/* Show All / Hide All / Auto-Zoom Icons */}
              <div className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    setAllLayers(true);
                    setHoveredControlLabel('إظهار جميع الطبقات');
                  }}
                  onMouseEnter={() => setHoveredControlLabel('إظهار جميع الطبقات')}
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  title="إظهار جميع الطبقات"
                  aria-label="إظهار جميع الطبقات"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-800 bg-slate-950 text-emerald-400 hover:border-emerald-500/60 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 right-1/2 translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                  إظهار الكل
                </span>
              </div>

              <div className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    setAllLayers(false);
                    setHoveredControlLabel('إخفاء جميع الطبقات');
                  }}
                  onMouseEnter={() => setHoveredControlLabel('إخفاء جميع الطبقات')}
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  title="إخفاء جميع الطبقات"
                  aria-label="إخفاء جميع الطبقات"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md border border-slate-800 bg-slate-950 text-amber-400 hover:border-amber-500/60 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 right-1/2 translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                  إخفاء الكل
                </span>
              </div>

              <div className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    setAutoZoomRoom((v) => !v);
                    setHoveredControlLabel(
                      !autoZoomRoom ? 'تكبير تلقائي للغرفة: مفعّل' : 'تكبير تلقائي للغرفة: متوقف'
                    );
                  }}
                  onMouseEnter={() =>
                    setHoveredControlLabel(
                      autoZoomRoom ? 'تكبير تلقائي للغرفة (مفعّل)' : 'تثبيت التكبير اليدوي'
                    )
                  }
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  title="تكبير تلقائي للغرفة عند النقر"
                  aria-label="تكبير تلقائي للغرفة عند النقر"
                  aria-pressed={autoZoomRoom}
                  className={`w-7 h-7 inline-flex items-center justify-center rounded-md border cursor-pointer transition-all ${
                    autoZoomRoom
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-500 opacity-55 hover:opacity-90'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 right-1/2 translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                  {autoZoomRoom ? 'تكبير تلقائي للغرفة' : 'تثبيت التكبير'}
                </span>
              </div>
            </div>

            {/* Right Controls: Lit/Dim 2D & 3D Micro Icons + 3 Tiny Zoom/Reset Icons (No +/- signs) */}
            <div className="flex items-center gap-1.5">
              {/* Mobile/Inline active hover readout inside toolbar */}
              {hoveredControlLabel && (
                <span className="md:hidden text-[10px] font-semibold text-sky-300 truncate max-w-[120px]">
                  {hoveredControlLabel}
                </span>
              )}

              {/* Lit / Dim 2D & 3D Micro Toggle */}
              <div className="inline-flex items-center rounded-md border border-slate-800 bg-slate-950 p-0.5 gap-0.5">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setIs3DView(false)}
                    onMouseEnter={() => setHoveredControlLabel('عرض 2D مسطح')}
                    onMouseLeave={() => setHoveredControlLabel(null)}
                    title="عرض 2D مسطح"
                    aria-label="عرض 2D مسطح"
                    aria-pressed={!is3DView}
                    className={`h-6 px-1.5 rounded inline-flex items-center gap-1 text-[10px] font-mono font-bold cursor-pointer transition-all ${
                      !is3DView
                        ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.55)]'
                        : 'text-slate-500 opacity-45 hover:opacity-85'
                    }`}
                  >
                    <Square className="w-3 h-3" />
                    <span>2D</span>
                  </button>
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                    عرض 2D مسطح
                  </span>
                </div>

                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setIs3DView(true)}
                    onMouseEnter={() => setHoveredControlLabel('عرض 3D مجسم')}
                    onMouseLeave={() => setHoveredControlLabel(null)}
                    title="عرض 3D مجسم"
                    aria-label="عرض 3D مجسم"
                    aria-pressed={is3DView}
                    className={`h-6 px-1.5 rounded inline-flex items-center gap-1 text-[10px] font-mono font-bold cursor-pointer transition-all ${
                      is3DView
                        ? 'bg-orange-500 text-slate-950 shadow-[0_0_10px_rgba(249,115,22,0.6)]'
                        : 'text-slate-500 opacity-45 hover:opacity-85'
                    }`}
                  >
                    <Box className="w-3 h-3" />
                    <span>3D</span>
                  </button>
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                    عرض 3D مجسم
                  </span>
                </div>
              </div>

              {/* 3 Tiny Zoom / Refresh Icons (No +/- signs) */}
              <div className="inline-flex items-center gap-0.5">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                    onMouseEnter={() => setHoveredControlLabel('تصغير المخطط')}
                    onMouseLeave={() => setHoveredControlLabel(null)}
                    title="تصغير"
                    aria-label="تصغير"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                    تصغير
                  </span>
                </div>

                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.15).toFixed(2))))}
                    onMouseEnter={() => setHoveredControlLabel('تكبير المخطط')}
                    onMouseLeave={() => setHoveredControlLabel(null)}
                    title="تكبير"
                    aria-label="تكبير"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                    تكبير
                  </span>
                </div>

                <div className="relative group">
                  <button
                    type="button"
                    onClick={resetViewport}
                    onMouseEnter={() => setHoveredControlLabel('إعادة ضبط العرض')}
                    onMouseLeave={() => setHoveredControlLabel(null)}
                    title="إعادة ضبط العرض"
                    aria-label="إعادة ضبط العرض"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                    إعادة ضبط
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive SVG Blueprint Stage (Fits fully inside one screen!) */}
          <div
            className="flex-1 overflow-hidden relative flex items-center justify-center p-2"
            style={{ cursor: dragging ? 'grabbing' : 'grab' }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <div
              className={`w-full h-full flex items-center justify-center transition-transform duration-200 origin-center ${
                is3DView ? 'floorplan-3d-surface' : ''
              }`}
              style={{
                transform: is3DView
                  ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotateX(46deg) rotateZ(-20deg)`
                  : `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              <svg
                viewBox={`0 0 ${MAADI_CANVAS_WIDTH} ${MAADI_CANVAS_HEIGHT}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full max-h-[550px] rounded-lg bg-[#0b1322] border border-slate-800"
              >
              <defs>
                <pattern id="maadiGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                  <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#1e293b" strokeWidth="0.6" />
                </pattern>
                <pattern id="wcHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#334155" strokeWidth="1" />
                </pattern>
              </defs>

              {/* Architectural Blueprint Grid Background */}
              <rect width={MAADI_CANVAS_WIDTH} height={MAADI_CANVAS_HEIGHT} fill="url(#maadiGrid)" />

              {/* Outer Dimension Rulers */}
              <g className="pointer-events-none">
                <line x1="55" y1="36" x2="970" y2="36" stroke="#38bdf8" strokeWidth="1.2" />
                <line x1="55" y1="30" x2="55" y2="42" stroke="#38bdf8" strokeWidth="1.2" />
                <line x1="970" y1="30" x2="970" y2="42" stroke="#38bdf8" strokeWidth="1.2" />
                <rect x="435" y="24" width="150" height="22" rx="4" fill="#0b1322" stroke="#1e3a5f" />
                <text x="510" y="39" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700" fontFamily="monospace">
                  25.91m Total Width
                </text>

                <line x1="28" y1="65" x2="28" y2="700" stroke="#f97316" strokeWidth="1.2" />
                <line x1="22" y1="65" x2="34" y2="65" stroke="#f97316" strokeWidth="1.2" />
                <line x1="22" y1="700" x2="34" y2="700" stroke="#f97316" strokeWidth="1.2" />
                <text
                  x="18"
                  y="382"
                  textAnchor="middle"
                  fill="#fdba74"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                  transform="rotate(-90 18 382)"
                >
                  20.94m Total Depth
                </text>
              </g>

              {/* Outer Footprint Perimeter */}
              <rect
                x="55"
                y="65"
                width="915"
                height="635"
                fill="none"
                stroke="#475569"
                strokeWidth="3"
              />

              {/* Rooms */}
              {showRooms && state.rooms.map((room) => {
                const isSelected = selection.kind === 'room' && selection.id === room.id;
                const isWc = Boolean(room.isWc);
                const isSrv = Boolean(room.isServerRoom);
                const isCorr = Boolean(room.isCorridor);
                const hasUncertainty = Boolean(room.uncertainNote);

                const fill = isSrv
                  ? 'rgba(242, 100, 0, 0.14)'
                  : isWc
                    ? 'url(#wcHatch)'
                    : isCorr
                      ? 'rgba(30, 58, 95, 0.25)'
                      : 'rgba(15, 23, 42, 0.88)';
                const stroke = isSelected
                  ? '#f97316'
                  : isSrv
                    ? '#f59e0b'
                    : hasUncertainty
                      ? '#eab308'
                      : '#38bdf8';

                return (
                  <g
                    key={room.id}
                    data-fp-node="true"
                    className="cursor-pointer"
                    onClick={() => focusRoom(room)}
                  >
                    <rect
                      x={room.x}
                      y={room.y}
                      width={room.w}
                      height={room.h}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : isSrv ? 2.2 : 1.3}
                      strokeDasharray={isCorr ? '5 4' : undefined}
                    />
                    {renderDoorGeometry(room)}
                    {renderWindowsGeometry(room)}

                    {/* Room Labels */}
                    <text
                      x={room.x + room.w / 2}
                      y={isSrv ? room.y + 18 : room.y + 22}
                      textAnchor="middle"
                      fill={isSrv ? '#fed7aa' : '#f8fafc'}
                      fontSize={room.w < 95 ? 9.5 : 11.5}
                      fontWeight="700"
                    >
                      {room.shortLabel}
                    </text>
                    <text
                      x={room.x + room.w / 2}
                      y={isSrv ? room.y + 32 : room.y + 36}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {room.dimensionsText} ({room.areaSqm}m²)
                    </text>
                    {!isWc && !isCorr && room.networkDrops > 0 && (
                      <text
                        x={room.x + room.w / 2}
                        y={room.y + room.h - 10}
                        textAnchor="middle"
                        fill="#7dd3fc"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {room.networkDrops} Cat6 · {room.powerOutlets} PWR
                      </text>
                    )}
                    {hasUncertainty && (
                      <g transform={`translate(${room.x + room.w - 16}, ${room.y + 8})`}>
                        <circle cx="0" cy="0" r="7" fill="#eab308" />
                        <text x="0" y="3.5" textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="900">
                          ؟
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 17 Workstations inside القاعة الكبرى المفتوحة */}
              {showWorkstations && (
                <g className="pointer-events-none">
                  {openHallWorkstations.map((ws) => (
                    <g key={ws.num} transform={`translate(${ws.x}, ${ws.y})`}>
                      <rect
                        x="-16"
                        y="-10"
                        width="32"
                        height="20"
                        rx="3"
                        fill="rgba(56, 189, 248, 0.14)"
                        stroke="#38bdf8"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#bae6fd"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        WS{ws.num}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              {/* Cat6 Cable Trunks */}
              {showNetwork && (
                <g className="pointer-events-none">
                  {MAADI_CABLE_TRUNK_PATHS.map((trk) => (
                    <path
                      key={trk.id}
                      d={trk.d}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={trk.dashed ? 2 : 3.2}
                      strokeDasharray={trk.dashed ? '6 4' : undefined}
                      opacity={0.78}
                    />
                  ))}
                </g>
              )}

              {/* 16 CCTV Cameras + Directional FOV Wedges */}
              {showCameras &&
                state.cameras.map((cam) => {
                  const isSelected = selection.kind === 'camera' && selection.id === cam.id;
                  const baseHex = cam.hasAudio ? '#f97316' : '#38bdf8';
                  const fovPoints = computeFovPolygon(cam.x, cam.y, cam.angle, cam.fov, cam.range);
                  return (
                    <g
                      key={cam.id}
                      data-fp-node="true"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelection({ kind: 'camera', id: cam.id });
                      }}
                    >
                      {showFovWaves && (
                        <polygon
                          points={fovPoints}
                          fill={baseHex}
                          fillOpacity={isSelected ? 0.34 : 0.16}
                          stroke={baseHex}
                          strokeWidth={isSelected ? 1.5 : 0.7}
                          strokeOpacity={0.7}
                          className="pointer-events-none"
                        />
                      )}
                      <circle
                        cx={cam.x}
                        cy={cam.y}
                        r={isSelected ? 10 : 7.5}
                        fill={baseHex}
                        stroke={isSelected ? '#ffffff' : '#0f172a'}
                        strokeWidth={isSelected ? 2.2 : 1.5}
                      />
                      <text
                        x={cam.x}
                        y={cam.y - 11}
                        textAnchor="middle"
                        fill={cam.hasAudio ? '#fed7aa' : '#bae6fd'}
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {cam.code}
                        {cam.hasAudio ? ' ♪' : ''}
                      </text>
                    </g>
                  );
                })}

              {/* 8 VoIP Extensions */}
              {showVoip &&
                state.voipPoints.map((vp) => {
                  const isSelected = selection.kind === 'voip' && selection.id === vp.id;
                  return (
                    <g
                      key={vp.id}
                      data-fp-node="true"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelection({ kind: 'voip', id: vp.id });
                      }}
                    >
                      <rect
                        x={vp.x - 24}
                        y={vp.y - 9}
                        width="48"
                        height="18"
                        rx="4"
                        fill={isSelected ? '#10b981' : '#065f46'}
                        stroke={isSelected ? '#ffffff' : '#34d399'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      />
                      <text
                        x={vp.x}
                        y={vp.y + 3}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="8"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {vp.ext.replace(' (5×)', '')}
                      </text>
                    </g>
                  );
                })}

              {/* 11 Interactive Hardware / Security / Network Nodes */}
              {visibleDevices.map((dev) => {
                const isSelected = selection.kind === 'device' && selection.id === dev.id;
                const isRackBtn = dev.id === 'fp-27u-rack';
                return (
                  <g
                    key={dev.id}
                    data-fp-node="true"
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelection({ kind: 'device', id: dev.id });
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (dev.opensRackView && onOpenRackView) onOpenRackView();
                    }}
                  >
                    {isRackBtn ? (
                      <>
                        <rect
                          x={dev.x - 36}
                          y={dev.y - 14}
                          width="72"
                          height="28"
                          rx="5"
                          fill="#f26400"
                          stroke={isSelected ? '#ffffff' : '#fed7aa'}
                          strokeWidth={isSelected ? 2.5 : 1.5}
                        />
                        <text
                          x={dev.x}
                          y={dev.y + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="9.5"
                          fontWeight="800"
                          fontFamily="monospace"
                        >
                          27U RACK
                        </text>
                      </>
                    ) : (
                      <>
                        <circle
                          cx={dev.x}
                          cy={dev.y}
                          r={isSelected ? 11 : 8.5}
                          fill={dev.colorHex}
                          stroke={isSelected ? '#ffffff' : '#0f172a'}
                          strokeWidth={isSelected ? 2.2 : 1.5}
                        />
                        <rect
                          x={dev.x - 42}
                          y={dev.y + 11}
                          width="84"
                          height="14"
                          rx="3"
                          fill="rgba(15,23,42,0.9)"
                          stroke={dev.colorHex}
                          strokeWidth="0.6"
                        />
                        <text
                          x={dev.x}
                          y={dev.y + 21}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="7.5"
                          fontWeight="700"
                        >
                          {dev.label.length > 16 ? `${dev.label.slice(0, 15)}…` : dev.label}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
            </div>
          </div>

          {/* Compact 1-Line Color Key Inside Canvas Footer */}
          <div className="px-3 py-1.5 bg-slate-900/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300 shrink-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 border border-orange-300 inline-block" />
                <span>كاميرات صوت وصورة ({counts.audioCams})</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 border border-sky-200 inline-block" />
                <span>كاميرات قياسية ({counts.standardCams})</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-sky-400 inline-block" />
                <span>ترانك Cat6</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-emerald-200 inline-block" />
                <span>هواتف VoIP</span>
              </span>
            </div>
            <span className="font-mono text-slate-400" dir="ltr">
              {Math.round(zoom * 100)}%
            </span>
          </div>
        </div>

        {/* Side Inspector Panel (Matched height to keep all controls & details in ONE screen) */}
        {!inspectorCollapsed && (
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 sticky top-3 h-[636px] overflow-y-auto">
            {/* Compact Quick-Jump Combo-Box instead of 6 extra buttons */}
            <div className="pb-3 border-b border-slate-200">
              <label htmlFor="fp-quick-jump" className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                الانتقال السريع لغرفة أو جهاز بالمقر:
              </label>
              <select
                id="fp-quick-jump"
                value={`${selection.kind}:${selection.id}`}
                onChange={(e) => {
                  const [kind, id] = e.target.value.split(':');
                  if (kind === 'room') {
                    const rm = state.rooms.find((r) => r.id === id);
                    if (rm) focusRoom(rm);
                    else setSelection({ kind: 'room', id });
                  } else if (kind === 'device' || kind === 'camera' || kind === 'voip') {
                    setSelection({ kind, id });
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 text-slate-900 font-semibold focus:outline-none focus:border-[#1E3A5F]"
              >
                <optgroup label="الغرف والمناطق">
                  {state.rooms.map((rm) => (
                    <option key={rm.id} value={`room:${rm.id}`}>
                      {rm.shortLabel} ({rm.dimensionsText})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="الأجهزة الرئيسية">
                  {state.devices.map((dv) => (
                    <option key={dv.id} value={`device:${dv.id}`}>
                      {dv.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Selected ROOM Details */}
            {selectedRoom && (
              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-orange-600">
                      FLOORPLAN ZONE · {selectedRoom.dimensionsText}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedRoom.name}</h3>
                    <p className="text-slate-600 mt-0.5">المسؤول: {selectedRoom.owner}</p>
                  </div>
                  {selectedRoom.isServerRoom && onOpenRackView && (
                    <button
                      type="button"
                      onClick={onOpenRackView}
                      className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white font-semibold rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      فتح 27U RACK
                    </button>
                  )}
                </div>

                {selectedRoom.uncertainNote && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">غير مؤكد — برجاء مراجعة إدارة التكنولوجيا (سامح ياسين):</strong>
                      <span>{selectedRoom.uncertainNote}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block font-sans">المساحة</span>
                    <strong className="text-slate-900">{selectedRoom.areaSqm} م²</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block font-sans">مخارج Cat6</span>
                    <strong className="text-blue-700">{selectedRoom.networkDrops}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block font-sans">مخارج كهرباء</span>
                    <strong className="text-slate-900">{selectedRoom.powerOutlets}</strong>
                  </div>
                </div>

                <div>
                  <p className="font-bold text-slate-900 mb-1.5">المكونات والتجهيزات الموثقة:</p>
                  <ul className="space-y-1.5 text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {selectedRoom.equipment.map((eq, i) => (
                      <li key={i}>• {eq}</li>
                    ))}
                  </ul>
                </div>

                {selectedRoom.notes && (
                  <p className="text-slate-600 bg-blue-50/50 border border-blue-200 rounded-lg p-2.5">
                    {selectedRoom.notes}
                  </p>
                )}

                {/* Room Occupants / Desk Phones / Wall Jacks & Switch Ports Builder */}
                <div className="pt-2 border-t border-slate-200 space-y-3">
                  {/* 1. People inside room */}
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">
                      الأفراد داخل الغرفة ({selectedRoom.occupants?.length || 0})
                    </p>
                    <div className="space-y-1">
                      {(selectedRoom.occupants || []).map((occ) => (
                        <div
                          key={occ.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200"
                        >
                          <div>
                            <strong className="text-slate-900">{occ.name}</strong>
                            {occ.role && <span className="text-slate-500"> · {occ.role}</span>}
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRoomOccupant(occ.id)}
                              className="text-red-500 hover:text-red-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {canEdit && (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <input
                          type="text"
                          placeholder="الاسم"
                          value={newOccupant.name}
                          onChange={(e) => setNewOccupant({ ...newOccupant, name: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="الإدارة"
                          value={newOccupant.role}
                          onChange={(e) => setNewOccupant({ ...newOccupant, role: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={handleAddRoomOccupant}
                          className="px-2 py-1 bg-[#1E3A5F] text-white rounded text-[11px] font-semibold cursor-pointer"
                        >
                          + إضافة فرد
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 2. Desk Phones */}
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">
                      هواتف المكتب والسنترال ({selectedRoom.deskPhones?.length || 0})
                    </p>
                    <div className="space-y-1">
                      {(selectedRoom.deskPhones || []).map((ph) => (
                        <div
                          key={ph.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-emerald-50/60 border border-emerald-200"
                        >
                          <div>
                            <strong className="font-mono text-emerald-800">{ph.ext}</strong>
                            <span className="text-slate-700"> · {ph.model}</span>
                            {ph.ipAddress && <span className="font-mono text-slate-500"> · {ph.ipAddress}</span>}
                            {ph.switchPort != null && <span className="font-mono text-blue-700"> · Gi1/0/{ph.switchPort}</span>}
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRoomPhone(ph.id)}
                              className="text-red-500 hover:text-red-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {canEdit && (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <input
                          type="text"
                          placeholder="تحويلة (400)"
                          value={newPhone.ext}
                          onChange={(e) => setNewPhone({ ...newPhone, ext: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="منفذ سويتش"
                          value={newPhone.switchPort}
                          onChange={(e) => setNewPhone({ ...newPhone, switchPort: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={handleAddRoomPhone}
                          className="px-2 py-1 bg-emerald-700 text-white rounded text-[11px] font-semibold cursor-pointer"
                        >
                          + هاتف مكتب
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 3. Wall Jacks & Switch Port Mapping */}
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">
                      مخارج الحائط والـ IP ومنفذ السويتش ({selectedRoom.wallJacks?.length || 0})
                    </p>
                    <div className="space-y-1">
                      {(selectedRoom.wallJacks || []).map((jk) => (
                        <div
                          key={jk.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-blue-50/50 border border-blue-200 font-mono text-[11px]"
                        >
                          <div dir="ltr" className="text-left">
                            <strong className="text-blue-800">{jk.jackCode}</strong>
                            <span className="text-slate-700"> · {jk.ipAddress}</span>
                            <span className="text-slate-500"> · VLAN {jk.vlanId}</span>
                            <span className="text-orange-700"> → {jk.switchPort != null ? `Gi1/0/${jk.switchPort}` : 'غير مربوط'}</span>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRoomJack(jk.id)}
                              className="text-red-500 hover:text-red-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {canEdit && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <input
                          type="text"
                          placeholder="كود المخرج (RJ-09)"
                          value={newJack.jackCode}
                          onChange={(e) => setNewJack({ ...newJack, jackCode: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="IP (192.168.10.x)"
                          value={newJack.ipAddress}
                          onChange={(e) => setNewJack({ ...newJack, ipAddress: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px] font-mono"
                        />
                        <input
                          type="text"
                          placeholder="منفذ السويتش (Gi1/0/x)"
                          value={newJack.switchPort}
                          onChange={(e) => setNewJack({ ...newJack, switchPort: e.target.value })}
                          className="px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={handleAddRoomJack}
                          className="px-2 py-1 bg-blue-700 text-white rounded text-[11px] font-semibold cursor-pointer"
                        >
                          + مخرج شبكة
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {canEdit && editMode && roomDraft && (
                  <form onSubmit={handleSaveRoomDraft} className="pt-3 border-t border-slate-200 space-y-2.5">
                    <p className="font-bold text-[#1E3A5F]">تعديل بيانات الغرفة وحفظها:</p>
                    <div>
                      <label htmlFor="fp-room-owner" className="block font-semibold text-slate-700 mb-1">
                        شاغل الغرفة / المسؤول
                      </label>
                      <input
                        id="fp-room-owner"
                        type="text"
                        value={roomDraft.owner}
                        onChange={(e) => setRoomDraft({ ...roomDraft, owner: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="fp-room-drops" className="block font-semibold text-slate-700 mb-1">
                          مخارج Cat6
                        </label>
                        <input
                          id="fp-room-drops"
                          type="number"
                          value={roomDraft.networkDrops}
                          onChange={(e) =>
                            setRoomDraft({ ...roomDraft, networkDrops: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="fp-room-power" className="block font-semibold text-slate-700 mb-1">
                          مخارج الكهرباء
                        </label>
                        <input
                          id="fp-room-power"
                          type="number"
                          value={roomDraft.powerOutlets}
                          onChange={(e) =>
                            setRoomDraft({ ...roomDraft, powerOutlets: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{saving ? 'جاري الحفظ...' : 'حفظ تعديل الغرفة'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Selected CAMERA Details */}
            {selectedCamera && (
              <div className="space-y-3 text-xs">
                <div className="pb-2 border-b border-slate-200">
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      selectedCamera.hasAudio ? 'text-orange-600' : 'text-blue-700'
                    }`}
                  >
                    {selectedCamera.code} · NVR CH{selectedCamera.nvrChannel}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedCamera.location}</h3>
                  <p className="text-slate-600 mt-0.5">{selectedCamera.model}</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">الصوت والتصنيف</span>
                    <strong className={selectedCamera.hasAudio ? 'text-orange-600' : 'text-blue-700'}>
                      {selectedCamera.hasAudio ? 'صوت وصورة (برتقالية)' : 'صورة فقط (زرقاء)'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">عنوان IP</span>
                    <strong className="font-mono text-slate-900" dir="ltr">
                      {selectedCamera.ipAddress}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">زاوية الرؤية FOV</span>
                    <strong className="font-mono tabular-nums text-slate-900">
                      {selectedCamera.fov}° (اتجاه {selectedCamera.angle}°)
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">المدى البصري</span>
                    <strong className="font-mono tabular-nums text-slate-900">
                      {selectedCamera.range}px
                    </strong>
                  </div>
                </div>

                {selectedCamera.notes && (
                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-slate-800">
                    {selectedCamera.notes}
                  </div>
                )}

                {canEdit && editMode && cameraDraft && (
                  <form onSubmit={handleSaveCameraDraft} className="pt-3 border-t border-slate-200 space-y-2.5">
                    <p className="font-bold text-[#1E3A5F]">ضبط الكاميرا على المخطط:</p>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={cameraDraft.hasAudio}
                        onChange={(e) => setCameraDraft({ ...cameraDraft, hasAudio: e.target.checked })}
                        className="accent-orange-600"
                      />
                      <span>كاميرا صوت وصورة (تظهر باللون البرتقالي)</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="fp-cam-angle" className="block font-semibold text-slate-700 mb-1">
                          زاوية الاتجاه (°)
                        </label>
                        <input
                          id="fp-cam-angle"
                          type="number"
                          min={0}
                          max={360}
                          value={cameraDraft.angle}
                          onChange={(e) =>
                            setCameraDraft({ ...cameraDraft, angle: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label htmlFor="fp-cam-range" className="block font-semibold text-slate-700 mb-1">
                          المدى (px)
                        </label>
                        <input
                          id="fp-cam-range"
                          type="number"
                          min={50}
                          max={240}
                          value={cameraDraft.range}
                          onChange={(e) =>
                            setCameraDraft({ ...cameraDraft, range: Number(e.target.value) || 100 })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{saving ? 'جاري الحفظ...' : 'حفظ تعديل الكاميرا'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Selected VOIP Point Details */}
            {selectedVoip && (
              <div className="space-y-3 text-xs">
                <div className="pb-2 border-b border-slate-200">
                  <span className="text-[11px] font-mono font-bold text-emerald-700">
                    VOIP TELEPHONY · {selectedVoip.ext}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedVoip.label}</h3>
                  <p className="text-slate-600 mt-0.5">{selectedVoip.model}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">ربط السويتش والـ VLAN:</span>
                  <strong className="font-mono text-slate-900" dir="ltr">
                    {selectedVoip.vlanPort}
                  </strong>
                </div>
                {selectedVoip.uncertainNote && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900">
                    <strong>تنبيه عدم يقين (برجاء مراجعة إدارة التكنولوجيا — سامح ياسين): </strong>
                    {selectedVoip.uncertainNote}
                  </div>
                )}
              </div>
            )}

            {/* Selected DEVICE Node Details */}
            {selectedDevice && (
              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-blue-700 flex items-center gap-1.5">
                      {selectedDevice.kind === 'printer' && <Printer className="w-3.5 h-3.5" />}
                      {selectedDevice.kind === 'wifi' && <Wifi className="w-3.5 h-3.5" />}
                      {selectedDevice.kind === 'fire' && <Flame className="w-3.5 h-3.5" />}
                      {selectedDevice.kind === 'biometric' && <Fingerprint className="w-3.5 h-3.5" />}
                      {selectedDevice.kind === 'wan' && <Globe className="w-3.5 h-3.5" />}
                      <span>HARDWARE NODE · {selectedDevice.kind.toUpperCase()}</span>
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedDevice.label}</h3>
                  </div>
                  {selectedDevice.opensRackView && onOpenRackView && (
                    <button
                      type="button"
                      onClick={onOpenRackView}
                      className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white font-semibold rounded-lg cursor-pointer shrink-0"
                    >
                      عرض في الراك
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">عنوان IP / المنفذ</span>
                    <strong className="font-mono text-slate-900" dir="ltr">
                      {selectedDevice.ip || '—'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">المرجع / الفاتورة</span>
                    <strong className="text-slate-900">{selectedDevice.invoiceRef || 'أصل بالمقر'}</strong>
                  </div>
                </div>

                <p className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed">
                  {selectedDevice.detail}
                </p>

                {canEdit && editMode && deviceDraft && (
                  <form onSubmit={handleSaveDeviceDraft} className="pt-3 border-t border-slate-200 space-y-2.5">
                    <p className="font-bold text-[#1E3A5F]">تعديل بيانات الجهاز / محطة العمل:</p>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">اسم الجهاز / الوصف</label>
                      <input
                        type="text"
                        required
                        value={deviceDraft.label}
                        onChange={(e) => setDeviceDraft({ ...deviceDraft, label: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">عنوان IP / المنفذ</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={deviceDraft.ip || ''}
                          onChange={(e) => setDeviceDraft({ ...deviceDraft, ip: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-left"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">المرجع / الفاتورة</label>
                        <input
                          type="text"
                          value={deviceDraft.invoiceRef || ''}
                          onChange={(e) => setDeviceDraft({ ...deviceDraft, invoiceRef: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">تفاصيل وملاحظات التشغيل</label>
                      <textarea
                        rows={2}
                        value={deviceDraft.detail}
                        onChange={(e) => setDeviceDraft({ ...deviceDraft, detail: e.target.value })}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{saving ? 'جاري الحفظ...' : 'حفظ تعديل الجهاز'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Floorplan Device Modal */}
      {addingNode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddDeviceNode}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">إضافة جهاز أو نقطة على مخطط المعادي</h3>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setAddingNode(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="fp-new-label" className="block font-semibold text-slate-700 mb-1">اسم الجهاز / النقطة</label>
              <input
                id="fp-new-label"
                type="text"
                required
                value={newNode.label}
                onChange={(e) => setNewNode({ ...newNode, label: e.target.value })}
                placeholder="مثال: طابعة جديدة أو شاشة مراقبة إضافية"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="fp-new-room" className="block font-semibold text-slate-700 mb-1">الغرفة / المنطقة</label>
                <select
                  id="fp-new-room"
                  value={newNode.roomId}
                  onChange={(e) => setNewNode({ ...newNode, roomId: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  {state.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fp-new-kind" className="block font-semibold text-slate-700 mb-1">النوع</label>
                <select
                  id="fp-new-kind"
                  value={newNode.kind}
                  onChange={(e) => setNewNode({ ...newNode, kind: e.target.value as FloorPlanDeviceNode['kind'] })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="workstation">محطة عمل / PC</option>
                  <option value="printer">طابعة شبكة</option>
                  <option value="wifi">نقطة Wi-Fi</option>
                  <option value="biometric">بصمة / أمن</option>
                  <option value="fire">إنذار حريق</option>
                  <option value="server">سيرفر</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="fp-new-ip" className="block font-semibold text-slate-700 mb-1">IP Address (اختياري)</label>
              <input
                id="fp-new-ip"
                type="text"
                dir="ltr"
                value={newNode.ip}
                onChange={(e) => setNewNode({ ...newNode, ip: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono text-left"
              />
            </div>
            <div>
              <label htmlFor="fp-new-detail" className="block font-semibold text-slate-700 mb-1">التفاصيل الفنية</label>
              <input
                id="fp-new-detail"
                type="text"
                value={newNode.detail}
                onChange={(e) => setNewNode({ ...newNode, detail: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingNode(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-semibold rounded-lg cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'إضافة للمخطط'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
