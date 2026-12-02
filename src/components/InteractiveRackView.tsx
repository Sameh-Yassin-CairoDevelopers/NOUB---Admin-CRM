import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Box,
  Sun,
  Cable,
  Activity,
  Search,
  Server,
  HardDrive,
  Shield,
  PhoneCall,
  Camera,
  Edit3,
  Plus,
  Check,
  X,
  Fan,
  Zap,
  Lock,
  ExternalLink,
  Copy,
  Maximize2,
  Minimize2,
  ArrowUpDown,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  AlertTriangle,
  Network,
  MoveHorizontal,
} from 'lucide-react';
import { PerlaRack3DView } from './PerlaRack3DView';
import {
  MESHAWIR_RACK_META,
  NETWORK_VPN_WAVE_SPEC,
  RACK_EXTRA_SPECS,
  VLAN_DEFINITIONS,
  type RackDevice,
  type RackPort,
} from '../data/meshawirMasterData';
import {
  addRackDeviceItem,
  loadRackDevices,
  loadRackPorts,
  saveRackDeviceUpdate,
  saveRackPortUpdate,
} from '../lib/dataService';

const getVlanColorHex = (vlanId: number): string => {
  if (vlanId >= 90 && vlanId <= 92) return '#f59e0b';
  const found = VLAN_DEFINITIONS.find((v) => v.id === vlanId);
  return found ? found.colorHex : '#64748b';
};

export interface InteractiveRackViewProps {
  canEdit?: boolean;
  onOpenFloorPlan?: () => void;
}

interface ExtraInspectorInfo {
  title: string;
  subtitle: string;
  detail: string;
  statusNote?: string;
}

const PATCH_CORD_DEFS = [
  { id: 'cord-pp1-sw1', label: 'PP1-01..06 → Gi1/0/1..6 (إدارة ومكاتب)', d: 'M 140 52 C 120 82, 120 100, 145 122', stroke: '#3b82f6', width: 2.5 },
  { id: 'cord-pp1-m404n', label: 'PP1-07 → Gi1/0/7 (طابعة HP M404n · 192.168.10.45)', d: 'M 210 52 C 195 82, 195 100, 215 122', stroke: '#f97316', width: 2.8 },
  { id: 'cord-pp1-cc', label: 'PP1-13..16 → Gi1/0/13..16 (كول سنتر & VoIP)', d: 'M 320 52 C 305 82, 305 100, 325 122', stroke: '#6366f1', width: 2.5 },
  { id: 'cord-sw-pp2-cam', label: 'Gi1/0/17..24 → PP2-01..08 (كاميرات Hikvision PoE)', d: 'M 480 158 C 495 182, 495 202, 480 226', stroke: '#a855f7', width: 2.5 },
  { id: 'cord-sw-pp2-srv', label: 'Gi1/0/25..30 → PP2-09..14 (R640 4×LACP + iDRAC9 + Z440)', d: 'M 600 158 C 618 182, 618 202, 600 226', stroke: '#06b6d4', width: 2.5 },
  { id: 'cord-er-trunk', label: 'ER8411 LAN SFP+ → Cisco Te1/1/1 (10G Trunk Uplink)', d: 'M 730 612 C 778 475, 778 275, 725 148', stroke: '#f59e0b', width: 3.2, dashed: '6 3' },
  { id: 'cord-pbx-lan', label: 'Grandstream 604A LAN → Gi1/0/13 (VLAN 30 VoIP)', d: 'M 695 530 C 745 405, 745 255, 680 154', stroke: '#22c55e', width: 2.5 },
];

export const InteractiveRackView: React.FC<InteractiveRackViewProps> = ({
  canEdit = true,
  onOpenFloorPlan,
}) => {
  const [devices, setDevices] = useState<RackDevice[]>([]);
  const [ports, setPorts] = useState<RackPort[]>([]);
  const [loading, setLoading] = useState(true);

  // Interactive viewport controls
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // View toggles (default to 3D WebGL view)
  const [is3D, setIs3D] = useState(true);
  const [glassDoor, setGlassDoor] = useState(false);
  const [rackLight, setRackLight] = useState(true);
  const [showPatchCables, setShowPatchCables] = useState(true);
  const [ledBlink, setLedBlink] = useState(true);

  // Extended Perla 27U Fidelity Controls
  const [selectedExtraInfo, setSelectedExtraInfo] = useState<ExtraInspectorInfo | null>(null);
  const [r640SlidOut, setR640SlidOut] = useState(false);
  const [rearView, setRearView] = useState(false);
  const [activeCableId, setActiveCableId] = useState<string | null>(null);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [copiedUser, setCopiedUser] = useState<string | null>(null);

  // Filters & selection
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVlanFilter, setActiveVlanFilter] = useState<string>('all');
  const [selectedPort, setSelectedPort] = useState<RackPort | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<RackDevice | null>(null);

  // Edit port & device + add device state
  const [editingPort, setEditingPort] = useState<RackPort | null>(null);
  const [editingDevice, setEditingDevice] = useState<RackDevice | null>(null);
  const [doubleClickMode, setDoubleClickMode] = useState<'toggle' | 'quickedit'>('toggle');
  const [quickFlashMsg, setQuickFlashMsg] = useState<string | null>(null);
  const [addingDevice, setAddingDevice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newDev, setNewDev] = useState({
    name: '',
    arabic_name: '',
    model: '',
    manufacturer: '',
    u_position_start: 16,
    u_height: 1,
    device_category: 'server' as RackDevice['device_category'],
    ip_management: '192.168.10.',
    power_watts: 120,
    notes: '',
  });

  useEffect(() => {
    let mounted = true;
    Promise.all([loadRackDevices(), loadRackPorts()]).then(([devs, prts]) => {
      if (!mounted) return;
      setDevices(devs);
      setPorts(prts);
      // Default selection: Gi1/0/7 HP LaserJet Pro M404n
      const defaultPort =
        prts.find((p) => p.id === 'c3850-p7') ||
        prts.find((p) => p.port_number === 7) ||
        prts[0] ||
        null;
      setSelectedPort(defaultPort);
      setSelectedDevice(devs.find((d) => d.id === 'cisco-switch-48') || devs[0] || null);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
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

  const matchesFilter = (port: RackPort): boolean => {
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
  };

  const ciscoPorts = useMemo(
    () =>
      ports
        .filter((p) => p.device_id === 'cisco-switch-48')
        .sort((a, b) => a.port_number - b.port_number),
    [ports]
  );

  const er8411Ports = useMemo(
    () =>
      ports
        .filter((p) => p.device_id === 'tplink-er8411-fw')
        .sort((a, b) => a.port_number - b.port_number),
    [ports]
  );

  const pbxPorts = useMemo(
    () =>
      ports
        .filter((p) => p.device_id === 'grandstream-pbx-604a')
        .sort((a, b) => a.port_number - b.port_number),
    [ports]
  );

  const customExtraDevices = useMemo(() => {
    const coreIds = new Set([
      'patch-panel-1',
      'cisco-switch-48',
      'patch-panel-2',
      'dell-r640',
      'rack-spacer-empty',
      'nvr-16-ch',
      'grandstream-pbx-604a',
      'tplink-er8411-fw',
    ]);
    return devices.filter((d) => !coreIds.has(d.id));
  }, [devices]);

  const stats = useMemo(() => {
    const activePorts = ciscoPorts.filter((p) => p.status === 'active').length;
    const allActivePorts = ports.filter((p) => p.status === 'active').length;
    const totalPower = devices.reduce((s, d) => s + Number(d.power_watts || 0), 0);
    const usedU = devices.reduce((s, d) => s + Number(d.u_height || 1), 0) + 2; // +2U PDU/UPS
    return {
      totalPorts: ciscoPorts.length,
      activePorts,
      allActivePorts,
      allTotalPorts: ports.length,
      freePorts: ciscoPorts.filter((p) => p.status === 'free').length,
      totalPower,
      usedU: Math.min(MESHAWIR_RACK_META.total_units, usedU),
      deviceCount: devices.length,
    };
  }, [ciscoPorts, ports, devices]);

  const handleCopyUsername = (deviceId: string, username: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(username).catch(() => {});
    }
    setCopiedUser(deviceId);
    window.setTimeout(() => {
      setCopiedUser((cur) => (cur === deviceId ? null : cur));
    }, 1800);
  };

  const inspectExtra = (info: ExtraInspectorInfo) => {
    setSelectedExtraInfo(info);
    setInspectorCollapsed(false);
  };

  const selectPortItem = (port: RackPort) => {
    setSelectedPort(port);
    setSelectedExtraInfo(null);
    const parent = devices.find((d) => d.id === port.device_id) || null;
    if (parent) setSelectedDevice(parent);
    setEditingPort(null);
    setInspectorCollapsed(false);
  };

  const selectDeviceOnly = (deviceId: string) => {
    const dev = devices.find((d) => d.id === deviceId) || null;
    setSelectedDevice(dev);
    setSelectedExtraInfo(null);
    const devFirstPort = ports.find((p) => p.device_id === deviceId) || null;
    if (devFirstPort) setSelectedPort(devFirstPort);
    setEditingPort(null);
    setInspectorCollapsed(false);
  };

  const handleSavePortEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPort) return;
    setSaving(true);
    try {
      const updated = await saveRackPortUpdate(editingPort);
      setPorts(updated);
      setSelectedPort(editingPort);
      setEditingPort(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDeviceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice) return;
    setSaving(true);
    try {
      const updated = await saveRackDeviceUpdate(editingDevice);
      setDevices(updated);
      setSelectedDevice(editingDevice);
      setEditingDevice(null);
      setQuickFlashMsg(`تم حفظ تعديلات ${editingDevice.arabic_name}`);
      window.setTimeout(() => setQuickFlashMsg(null), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPortPatch = async (patchPort: RackPort, msg?: string) => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const updated = await saveRackPortUpdate(patchPort);
      setPorts(updated);
      setSelectedPort(patchPort);
      if (msg) {
        setQuickFlashMsg(msg);
        window.setTimeout(() => setQuickFlashMsg(null), 2200);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePortDoubleClick = async (port: RackPort) => {
    selectPortItem(port);
    if (!canEdit) return;
    if (doubleClickMode === 'quickedit') {
      setEditingPort({ ...port });
      return;
    }
    const nextStatus: RackPort['status'] =
      port.status === 'active' ? 'free' : port.status === 'free' ? 'active' : 'active';
    const nextPort: RackPort = { ...port, status: nextStatus };
    await handleQuickPortPatch(
      nextPort,
      `تم تبديل ${port.label} إلى ${nextStatus === 'active' ? 'نشط' : 'متاح'}`
    );
  };

  const handleCreateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDev.name.trim()) return;
    setSaving(true);
    try {
      const created: RackDevice = {
        id: `custom-dev-${Date.now()}`,
        rack_id: MESHAWIR_RACK_META.id,
        name: newDev.name.trim(),
        arabic_name: newDev.arabic_name.trim() || newDev.name.trim(),
        model: newDev.model.trim() || 'Rackmount 1U',
        manufacturer: newDev.manufacturer.trim() || 'Mashawir IT',
        u_position_start: Number(newDev.u_position_start) || 16,
        u_height: Number(newDev.u_height) || 1,
        device_category: newDev.device_category,
        serial_number: `MSH-${Math.floor(1000 + Math.random() * 9000)}`,
        ip_management: newDev.ip_management,
        mac_address: '00:1A:2B:3C:4D:5E',
        power_watts: Number(newDev.power_watts) || 80,
        operating_temp_c: 26,
        status: 'online',
        notes: newDev.notes,
      };
      const updated = await addRackDeviceItem(created);
      setDevices(updated);
      setSelectedDevice(created);
      setAddingDevice(false);
      setNewDev({
        name: '',
        arabic_name: '',
        model: '',
        manufacturer: '',
        u_position_start: 15,
        u_height: 1,
        device_category: 'server',
        ip_management: '192.168.10.',
        power_watts: 120,
        notes: '',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-10 text-center text-slate-300 text-sm">
        جاري تحميل مخطط كابينة راك Perla 27U والمنافذ الـ 48...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Dark Control & Telemetry Header */}
      <div className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Server className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                {MESHAWIR_RACK_META.name}
              </h2>
              <span className="text-[11px] font-mono text-cyan-300 border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 rounded">
                1000mm × 19&quot; · 27U
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {MESHAWIR_RACK_META.location} — {MESHAWIR_RACK_META.lock_status}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-400">منافذ نشطة:</span>
              <span className="font-mono font-bold text-emerald-400">
                {stats.activePorts}/{stats.totalPorts}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-400">القدرة:</span>
              <span className="font-mono font-bold text-amber-300">{stats.totalPower}W</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">الإشغال:</span>
              <span className="font-mono font-bold text-cyan-300" dir="ltr">
                {stats.usedU}/{MESHAWIR_RACK_META.total_units}U
              </span>
            </div>
            {onOpenFloorPlan && (
              <button
                type="button"
                onClick={onOpenFloorPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <span>مخطط المعادي</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setAddingDevice(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة جهاز للراك</span>
              </button>
            )}
          </div>
        </div>

        {/* Control Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 cursor-pointer"
              title="تصغير"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-slate-300 px-1.5 min-w-[46px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 cursor-pointer"
              title="تكبير"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-xs text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الضبط</span>
            </button>

            <div className="h-5 w-px bg-slate-800 mx-1 hidden sm:block" />

            <button
              type="button"
              onClick={() => setIs3D((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                is3D
                  ? 'bg-cyan-600/25 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{is3D ? 'عرض ثلاثي الأبعاد (3D)' : 'المخطط التفصيلي (2D)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setGlassDoor((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                glassDoor
                  ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>الباب الزجاجي</span>
            </button>

            <button
              type="button"
              onClick={() => setRackLight((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                rackLight
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>إضاءة الراك</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPatchCables((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                showPatchCables
                  ? 'bg-purple-600/20 border-purple-500 text-purple-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>كابلات الباتش</span>
            </button>

            <button
              type="button"
              onClick={() => setLedBlink((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                ledBlink
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>نبض LED</span>
            </button>

            <button
              type="button"
              onClick={() => setRearView((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                rearView
                  ? 'bg-orange-500/25 border-orange-400 text-orange-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{rearView ? 'المنظور الأمامي' : 'المنظور الخلفي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorCollapsed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-700 bg-slate-900 hover:bg-slate-800 rounded-md text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {inspectorCollapsed ? (
                <>
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  <span>إظهار الفاحص</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="w-3.5 h-3.5" />
                  <span>توسيع الراك</span>
                </>
              )}
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  setDoubleClickMode((m) => (m === 'toggle' ? 'quickedit' : 'toggle'))
                }
                title="تحديد سلوك الضغط المزدوج (Double Click) على أي منفذ بالراك"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  doubleClickMode === 'toggle'
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                    : 'bg-cyan-600/20 border-cyan-500 text-cyan-300'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>
                  {doubleClickMode === 'toggle'
                    ? 'دبل كليك: تبديل ON/OFF فوري'
                    : 'دبل كليك: فتح تعبئة سريعة'}
                </span>
              </button>
            )}
            {quickFlashMsg && (
              <span className="text-[11px] font-semibold text-emerald-300 px-2">
                {quickFlashMsg}
              </span>
            )}
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="بحث في منافذ وأجهزة الراك"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بمنفذ، IP، أو جهاز (مثال M404n)..."
              className="w-full pr-8 pl-3 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* VLAN Legend Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setActiveVlanFilter('all')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
              activeVlanFilter === 'all'
                ? 'bg-white text-slate-950 border-white'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
            }`}
          >
            كل الشبكات (48 منفذ + الراوتر والسنترال)
          </button>
          {VLAN_DEFINITIONS.map((v) => (
            <button
              key={v.groupKey}
              type="button"
              onClick={() =>
                setActiveVlanFilter((prev) => (prev === v.groupKey ? 'all' : v.groupKey))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-opacity ${
                activeVlanFilter === v.groupKey ? 'ring-1 ring-white' : 'opacity-85 hover:opacity-100'
              } ${v.badgeClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: v.colorHex }}
              />
              <span>{v.name}</span>
            </button>
          ))}
        </div>

        {/* Direct Admin Portals Quick-Jump Bar */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400">دخول مباشر للإدارة:</span>
          {RACK_EXTRA_SPECS.directAdminLinks.map((lnk) => (
            <div
              key={lnk.deviceId}
              className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 overflow-hidden text-[11px]"
            >
              <a
                href={lnk.url}
                target="_blank"
                rel="noreferrer"
                title={`${lnk.protocolNote} (${lnk.url})`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-cyan-300 hover:bg-slate-800 font-semibold whitespace-nowrap"
              >
                <span>{lnk.label}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyUsername(lnk.deviceId, lnk.username)}
                title={`نسخ اسم المستخدم: ${lnk.username}`}
                className="px-2 py-1.5 border-r border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1 font-mono"
              >
                <Copy className="w-3 h-3 shrink-0" />
                <span>{copiedUser === lnk.deviceId ? 'تم النسخ' : lnk.username}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ER8411 Network Policy, Static Public IP, WireGuard VPN + Grandstream Wave Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="border-r-2 border-emerald-600 pr-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900">Static Public IP (WAN1)</span>
            <span className="font-semibold text-emerald-700">{NETWORK_VPN_WAVE_SPEC.staticIpStatus}</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            {NETWORK_VPN_WAVE_SPEC.staticPublicIpDecision}
          </p>
        </div>

        <div className="border-r-2 border-amber-500 pr-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900">WireGuard VPN + Grandstream Wave</span>
            <span className="font-semibold text-amber-700">{NETWORK_VPN_WAVE_SPEC.remoteWorkStatus}</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            دعم <strong className="font-mono tabular-nums text-slate-900">25–30</strong> مستخدماً عن بُعد على <span className="font-mono text-slate-800">ER8411</span> بعزل صارم لنفق <span className="font-mono text-slate-800">VLAN 30 (192.168.30.1)</span> دون فتح SIP/RTP للإنترنت العام.
          </p>
        </div>

        <div className="border-r-2 border-slate-400 pr-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900">تنبيه الجرد والأمان (R730 / ISO)</span>
            <span className="font-semibold text-slate-600">يحتاج تحققاً</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            الشركة غير حاصلة على <span className="font-mono text-slate-800">ISO 27001</span> حتى الآن (هدف مستقبلي). وسجل <span className="font-mono text-slate-800">Dell R730 + 20 CALs</span> مرجع تاريخي منفصل عن R640 وZ440 الفعليين بالراك.
          </p>
        </div>
      </div>

      {/* Main Split View: Unified 8/4 Layout (3D WebGL Rack or Precision 2D Rack + Collapsible Port & Device Inspector Drawer) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {is3D ? (
          <div
            className={`${
              inspectorCollapsed ? 'xl:col-span-12' : 'xl:col-span-8'
            } bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-3 text-slate-100`}
          >
            <PerlaRack3DView
              devices={devices}
              ports={ports}
              selectedDeviceId={selectedDevice?.id ?? null}
              selectedPortId={selectedPort?.id ?? null}
              r640SlidOut={r640SlidOut}
              glassDoorClosed={glassDoor}
              rackLightOn={rackLight}
              showPatchCables={showPatchCables}
              rearView={rearView}
              activeVlanFilter={activeVlanFilter}
              searchQuery={searchQuery}
              onSelectDevice={(devId) => selectDeviceOnly(devId)}
              onSelectPort={(port) => selectPortItem(port)}
              onPortDoubleClick={(port) => handlePortDoubleClick(port)}
              onInspectExtra={(info) => inspectExtra(info)}
              onSelectCable={(cableId, info) => {
                setActiveCableId(cableId);
                inspectExtra(info);
              }}
              onToggleSlideOut={() => setR640SlidOut((v) => !v)}
              onToggleGlassDoor={() => setGlassDoor((v) => !v)}
              onToggleRackLight={() => setRackLight((v) => !v)}
              onTogglePatchCables={() => setShowPatchCables((v) => !v)}
              onRearViewChange={(isRear) => setRearView(isRear)}
            />

            {/* Compact Device Navigation & Selected Unit Summary */}
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-slate-800">
                {devices.map((dev) => (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => selectDeviceOnly(dev.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                      selectedDevice?.id === dev.id
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-500/60'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80 ml-1">U{dev.u_position_start}</span>
                    {dev.name}
                  </button>
                ))}
              </div>

              {selectedDevice && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                      <HardDrive className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {selectedDevice.arabic_name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate" dir="ltr">
                        U{selectedDevice.u_position_start}
                        {selectedDevice.u_height > 1
                          ? `-U${selectedDevice.u_position_start + selectedDevice.u_height - 1}`
                          : ''}{' '}
                        · {selectedDevice.model} · {selectedDevice.ip_management} · {selectedDevice.power_watts}W
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedDevice.id === 'dell-r640' && (
                      <button
                        type="button"
                        onClick={() => setR640SlidOut((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                          r640SlidOut
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-slate-950 border-slate-700 text-cyan-200 hover:border-cyan-400'
                        }`}
                      >
                        <MoveHorizontal className="w-3.5 h-3.5" />
                        <span>{r640SlidOut ? 'إدخال R640' : 'سحب R640 للخارج'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIs3D(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Network className="w-3.5 h-3.5" />
                      <span>المخطط التفصيلي (2D)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
        <div
          className={`${
            inspectorCollapsed ? 'xl:col-span-12' : 'xl:col-span-8'
          } bg-slate-950 border border-slate-800 rounded-xl overflow-hidden relative select-none`}
          style={{ minHeight: '780px', cursor: dragging ? 'grabbing' : 'grab' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Ambient Rack Light */}
          {rackLight && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-35"
              style={{
                background:
                  'radial-gradient(ellipse at top, rgba(56, 189, 248, 0.35), transparent 70%)',
              }}
            />
          )}

          <div
            className="p-4 sm:p-6 transition-transform duration-150 origin-top"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {/* Steel Enclosure Frame */}
            <div className="max-w-3xl mx-auto rounded-xl border-4 border-slate-700 bg-slate-900 shadow-2xl overflow-hidden relative">
              {/* Top Roof Fan Bar (Clickable F1..F4) */}
              <div className="bg-slate-800 px-4 py-2 border-b border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-white tracking-wider">PERLA 27U</span>
                  <span className="text-slate-400">1000mm Deep · Room 5.74×1.96m</span>
                </div>
                <div className="flex items-center gap-2">
                  {RACK_EXTRA_SPECS.roofFans.map((fan, idx) => (
                    <button
                      key={fan.id}
                      type="button"
                      onClick={() =>
                        inspectExtra({
                          title: fan.label,
                          subtitle: `${fan.rpm} RPM · ${fan.airflowCfm} CFM`,
                          detail: fan.notes,
                          statusNote: 'مروحة سقفية نشطة على PDU الكابينة',
                        })
                      }
                      title={`${fan.label} — ${fan.rpm} RPM`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-300 font-mono cursor-pointer"
                    >
                      <Fan
                        className={`w-3.5 h-3.5 ${ledBlink ? 'animate-spin' : ''}`}
                        style={{ animationDuration: '3s' }}
                      />
                      <span>F{idx + 1}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rack Inner Body with Clickable Patch Cables SVG Overlay */}
              <div className="p-3 space-y-2 relative">
                {showPatchCables && (
                  <svg
                    className="pointer-events-none absolute inset-0 w-full h-full z-10"
                    viewBox="0 0 800 740"
                    preserveAspectRatio="none"
                  >
                    {PATCH_CORD_DEFS.map((cord) => {
                      const isActive = activeCableId === cord.id;
                      return (
                        <path
                          key={cord.id}
                          d={cord.d}
                          stroke={cord.stroke}
                          strokeWidth={isActive ? cord.width + 2 : cord.width}
                          strokeDasharray={cord.dashed}
                          strokeOpacity={isActive ? 1 : 0.5}
                          fill="none"
                          className="pointer-events-auto cursor-pointer transition-opacity hover:opacity-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveCableId(cord.id);
                            inspectExtra({
                              title: 'تتبع كابل الباتش الفيزيائي',
                              subtitle: cord.id.toUpperCase(),
                              detail: cord.label,
                              statusNote: 'Cat6 / 10G Twinax Patch Cord موثق على المخطط',
                            });
                          }}
                        />
                      );
                    })}
                  </svg>
                )}

                {/* U27: Patch Panel 1 (6-6-6-6 Grouped Banks) */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U27 Patch Panel 1"
                  onClick={() => selectDeviceOnly('patch-panel-1')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('patch-panel-1');
                    }
                  }}
                  className={`rounded-lg border p-2.5 bg-slate-950/90 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'patch-panel-1' ? 'border-cyan-400' : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className="font-mono font-bold text-slate-300">U27 · PATCH PANEL #1 (24-PORT CAT6 · 6-6-6-6)</span>
                    <span className="text-slate-400">المكاتب 1–7 · الكول سنتر · PP1-07 طابعة M404n</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir="ltr">
                    {[0, 6, 12, 18].map((start) => (
                      <div key={start} className="grid grid-cols-6 gap-1 bg-slate-900/70 p-1 rounded border border-slate-800">
                        {Array.from({ length: 6 }, (_, offset) => {
                          const pNum = start + offset + 1;
                          const linked = ciscoPorts.find((p) => p.port_number === pNum);
                          const isPrinter = pNum === 7;
                          const active = linked?.status === 'active';
                          return (
                            <button
                              key={pNum}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (linked) selectPortItem(linked);
                              }}
                              title={`PP1-${String(pNum).padStart(2, '0')} → ${linked?.connected_device || ''}`}
                              className={`h-5 rounded-[3px] border text-[9px] font-mono flex items-center justify-center cursor-pointer ${
                                selectedPort?.port_number === pNum && selectedPort.device_id === 'cisco-switch-48'
                                  ? 'ring-2 ring-white border-white bg-amber-500 text-slate-950 font-bold'
                                  : isPrinter
                                    ? 'bg-orange-500/30 border-orange-400 text-orange-200 font-bold'
                                    : active
                                      ? 'bg-slate-800 border-blue-500/60 text-blue-300'
                                      : 'bg-slate-900 border-slate-700 text-slate-500'
                              }`}
                            >
                              {pNum}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* U26: Cisco Catalyst 3850-48P PoE+ (Staggered Odd Top / Even Bottom + SFP+ + Clickable PSUs) */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U26 Cisco Catalyst 3850-48P"
                  onClick={() => selectDeviceOnly('cisco-switch-48')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('cisco-switch-48');
                    }
                  }}
                  className={`rounded-lg border p-3 bg-gradient-to-b from-slate-800 to-slate-900 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'cisco-switch-48' ? 'border-cyan-400' : 'border-slate-600'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">U26</span>
                      <span className="text-xs font-bold text-white">Cisco Catalyst 3850-48P PoE+</span>
                      <span className="text-[10px] font-mono text-slate-300 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-700">
                        192.168.10.2
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono">
                      {RACK_EXTRA_SPECS.ciscoPsus.map((psu) => (
                        <button
                          key={psu.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            inspectExtra({
                              title: psu.label,
                              subtitle: `Cisco Catalyst 3850 · ${psu.watts}W`,
                              detail: psu.conflictNote,
                              statusNote: 'غير مؤكد — برجاء المراجعة مع إدارة التكنولوجيا (سامح ياسين) (-48P-S vs -48P-L)',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 border border-emerald-500/40 hover:border-amber-400 text-emerald-300 cursor-pointer"
                        >
                          <span className={`w-2 h-2 rounded-full bg-emerald-400 ${ledBlink ? 'animate-pulse' : ''}`} />
                          <span>{psu.id === 'psu-1' ? 'PSU1 715W' : 'PSU2 715W'}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 48 Copper Ports (Physical Staggered Odd Top 1,3..47 / Even Bottom 2,4..48) + 4 SFP+ */}
                  <div className="flex flex-col lg:flex-row gap-2.5 items-stretch" dir="ltr">
                    <div className="flex-1 space-y-1.5 bg-slate-950/90 p-2 rounded border border-slate-700">
                      {/* Row 1: Odd Ports 1, 3, ..., 47 */}
                      <div className="grid grid-cols-12 sm:grid-cols-24 gap-1">
                        {ciscoPorts
                          .filter((p) => p.port_number % 2 === 1)
                          .map((port) => {
                            const visible = matchesFilter(port);
                            const isSelected = selectedPort?.id === port.id;
                            const color = getVlanColorHex(port.vlan_id);
                            return (
                              <button
                                key={port.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectPortItem(port);
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  handlePortDoubleClick(port);
                                }}
                                title={`${port.label} — ${port.connected_device} (${port.ip_address}) · دبل كليك لتعديل سريع`}
                                className={`relative h-7 rounded-[3px] border flex flex-col items-center justify-center text-[9px] font-mono transition-all cursor-pointer ${
                                  isSelected
                                    ? 'ring-2 ring-white border-white scale-110 z-20 bg-slate-800'
                                    : visible
                                      ? 'bg-slate-900 border-slate-700 hover:border-slate-400'
                                      : 'opacity-20 bg-slate-950 border-slate-800'
                                }`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full mb-0.5"
                                  style={{
                                    backgroundColor:
                                      port.status === 'active'
                                        ? color
                                        : port.status === 'standby'
                                          ? '#f59e0b'
                                          : '#334155',
                                    boxShadow:
                                      port.status === 'active' && ledBlink
                                        ? `0 0 6px ${color}`
                                        : undefined,
                                  }}
                                />
                                <span className="text-slate-200 leading-none">{port.port_number}</span>
                              </button>
                            );
                          })}
                      </div>

                      {/* Row 2: Even Ports 2, 4, ..., 48 */}
                      <div className="grid grid-cols-12 sm:grid-cols-24 gap-1">
                        {ciscoPorts
                          .filter((p) => p.port_number % 2 === 0)
                          .map((port) => {
                            const visible = matchesFilter(port);
                            const isSelected = selectedPort?.id === port.id;
                            const color = getVlanColorHex(port.vlan_id);
                            return (
                              <button
                                key={port.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectPortItem(port);
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  handlePortDoubleClick(port);
                                }}
                                title={`${port.label} — ${port.connected_device} (${port.ip_address}) · دبل كليك لتعديل سريع`}
                                className={`relative h-7 rounded-[3px] border flex flex-col items-center justify-center text-[9px] font-mono transition-all cursor-pointer ${
                                  isSelected
                                    ? 'ring-2 ring-white border-white scale-110 z-20 bg-slate-800'
                                    : visible
                                      ? 'bg-slate-900 border-slate-700 hover:border-slate-400'
                                      : 'opacity-20 bg-slate-950 border-slate-800'
                                }`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full mb-0.5"
                                  style={{
                                    backgroundColor:
                                      port.status === 'active'
                                        ? color
                                        : port.status === 'standby'
                                          ? '#f59e0b'
                                          : '#334155',
                                    boxShadow:
                                      port.status === 'active' && ledBlink
                                        ? `0 0 6px ${color}`
                                        : undefined,
                                  }}
                                />
                                <span className="text-slate-200 leading-none">{port.port_number}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>

                    {/* 4x 10G SFP+ Module (Clickable Uplinks) */}
                    <div className="bg-slate-950/90 p-2 rounded border border-slate-700 flex lg:flex-col justify-center gap-1.5 shrink-0">
                      <span className="text-[9px] font-mono text-slate-400 text-center">4× 10G SFP+</span>
                      <div className="grid grid-cols-4 lg:grid-cols-2 gap-1">
                        {RACK_EXTRA_SPECS.sfpUplinks.map((sfp, idx) => (
                          <button
                            key={sfp.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              inspectExtra({
                                title: sfp.portLabel,
                                subtitle: `${sfp.transceiver} · ${sfp.speed}`,
                                detail: `${sfp.destination} — ${sfp.notes}`,
                                statusNote: sfp.status === 'active' ? 'وصلة 10G نشطة' : 'منفذ جاهز للتوسع',
                              });
                            }}
                            className={`w-7 h-5 rounded border flex items-center justify-center text-[9px] font-mono cursor-pointer ${
                              sfp.status === 'active'
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                                : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
                            }`}
                            title={`${sfp.portLabel}: ${sfp.destination}`}
                          >
                            S{idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* U25: Patch Panel 2 (6-6-6-6 Grouped Banks) */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U25 Patch Panel 2"
                  onClick={() => selectDeviceOnly('patch-panel-2')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('patch-panel-2');
                    }
                  }}
                  className={`rounded-lg border p-2.5 bg-slate-950/90 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'patch-panel-2' ? 'border-cyan-400' : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className="font-mono font-bold text-slate-300">U25 · PATCH PANEL #2 (24-PORT CAT6 · 6-6-6-6)</span>
                    <span className="text-slate-400">16 كاميرا Hikvision · ZKTeco البصمة · UniFi Wi-Fi · السيرفرات</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" dir="ltr">
                    {[0, 6, 12, 18].map((start) => (
                      <div key={start} className="grid grid-cols-6 gap-1 bg-slate-900/70 p-1 rounded border border-slate-800">
                        {Array.from({ length: 6 }, (_, offset) => {
                          const idx = start + offset;
                          const swPortNum = 17 + idx; // maps 1..24 on PP2 to switch ports 17..40
                          const linked = ciscoPorts.find((p) => p.port_number === swPortNum);
                          const isCam = linked?.vlan_id === 20;
                          const isServer = linked?.vlan_id === 50;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (linked) selectPortItem(linked);
                              }}
                              title={`PP2-${String(idx + 1).padStart(2, '0')} → ${linked?.connected_device || ''}`}
                              className={`h-5 rounded-[3px] border text-[9px] font-mono flex items-center justify-center cursor-pointer ${
                                selectedPort?.port_number === swPortNum && selectedPort.device_id === 'cisco-switch-48'
                                  ? 'ring-2 ring-white border-white bg-amber-500 text-slate-950 font-bold'
                                  : isCam
                                    ? 'bg-purple-500/20 border-purple-500/60 text-purple-200'
                                    : isServer
                                      ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                                      : 'bg-slate-900 border-slate-700 text-slate-500'
                              }`}
                            >
                              {idx + 1}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* U24: Dell PowerEdge R640 + HP Z440 (D0-D7 Clickable Bays + Slide-Out + Rear View) */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U24 Dell PowerEdge R640 & HP Z440"
                  onClick={() => selectDeviceOnly('dell-r640')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('dell-r640');
                    }
                  }}
                  className={`rounded-lg border p-3 bg-slate-900 cursor-pointer transition-all ${
                    selectedDevice?.id === 'dell-r640' ? 'border-cyan-400' : 'border-slate-700 hover:border-slate-500'
                  } ${r640SlidOut ? 'ring-2 ring-cyan-500/60 translate-x-1 shadow-xl' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">U24</span>
                      <HardDrive className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-bold text-white">
                        Dell PowerEdge R640 Platinum + HP Z440 #1 (Proxmox VE)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setR640SlidOut((v) => !v);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
                          r640SlidOut
                            ? 'bg-cyan-600 text-white border-cyan-400'
                            : 'bg-slate-950 border-slate-600 text-slate-200 hover:border-cyan-400'
                        }`}
                      >
                        {r640SlidOut ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                        <span>{r640SlidOut ? 'إدخال السيرفر' : 'سحب السيرفر للخارج'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const p29 = ciscoPorts.find((p) => p.port_number === 29);
                          if (p29) selectPortItem(p29);
                        }}
                        className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/50 text-red-200 cursor-pointer"
                      >
                        iDRAC9 .10.9
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const p25 = ciscoPorts.find((p) => p.port_number === 25);
                          if (p25) selectPortItem(p25);
                        }}
                        className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 cursor-pointer"
                      >
                        4× LACP .10.10
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const p30 = ciscoPorts.find((p) => p.port_number === 30);
                          if (p30) selectPortItem(p30);
                        }}
                        className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 cursor-pointer"
                      >
                        Proxmox Z440 .10.20
                      </button>
                    </div>
                  </div>

                  {rearView ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono bg-slate-950 border border-slate-700 rounded p-2">
                      <div className="p-1.5 rounded bg-emerald-950/60 border border-emerald-600/50 text-emerald-200">
                        PSU-1 &amp; PSU-2: Dual 750W Platinum
                      </div>
                      <div className="p-1.5 rounded bg-red-950/60 border border-red-600/50 text-red-200">
                        iDRAC9 Dedicated: 192.168.10.9
                      </div>
                      <div className="p-1.5 rounded bg-cyan-950/60 border border-cyan-600/50 text-cyan-200">
                        4× 1GbE LACP: Gi1/0/25–28
                      </div>
                      <div className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                        Rear Exhaust: 34°C Nominal
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5" dir="ltr">
                      {RACK_EXTRA_SPECS.r640DriveBays.map((drive) => (
                        <button
                          key={drive.bay}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            inspectExtra({
                              title: drive.label,
                              subtitle: `${drive.capacity} · ${drive.raidRole}`,
                              detail: `${drive.interfaceType} · Temp ${drive.tempC}°C — ${drive.notes}`,
                              statusNote: drive.status === 'hot_spare' ? 'Hot Spare جاهز للتعويض الفوري' : 'قرص نشط بالمصفوفة',
                            });
                          }}
                          title={`${drive.bay}: ${drive.capacity} (${drive.raidRole})`}
                          className="h-8 bg-slate-950 border border-slate-700 hover:border-cyan-400 rounded px-1.5 flex flex-col justify-center text-[9px] font-mono text-slate-300 cursor-pointer"
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-bold text-white">{drive.bay}</span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                drive.status === 'hot_spare' ? 'bg-amber-400' : 'bg-emerald-400'
                              } ${ledBlink ? 'animate-pulse' : ''}`}
                            />
                          </div>
                          <span className="text-[8px] text-slate-400 truncate w-full text-left">
                            {drive.capacity.replace(' Enterprise SSD', '').replace(' 10K SAS', '').replace(' HP SAS', '').replace(' SAS Spare', '')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {r640SlidOut && (
                    <div className="mt-2.5 pt-2.5 border-t border-cyan-500/30 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] bg-slate-950/90 p-2.5 rounded border border-slate-700">
                      <div>
                        <span className="text-slate-400 block">المعالجات والذاكرة:</span>
                        <strong className="font-mono text-cyan-200">2× Xeon Gold 8160 (48T) · 64GB ECC</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">متحكم RAID والـ Hypervisor:</span>
                        <strong className="font-mono text-emerald-300">PERC H730P · Proxmox / Ubuntu</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">ملاحظة حوكمة غير مؤكدة:</span>
                        <strong className="text-amber-300">تأكيد بقاء 64GB أم ترقية 128GB مع إدارة التكنولوجيا (سامح ياسين)</strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* U23–U21: Explicit 3U Airflow Bay with Side Rail Cage Nuts */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U23-U21 3U Airflow Bay"
                  onClick={() => selectDeviceOnly('rack-spacer-empty')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('rack-spacer-empty');
                    }
                  }}
                  className={`rounded-lg border border-dashed px-3 py-4 bg-slate-950/60 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                    selectedDevice?.id === 'rack-spacer-empty'
                      ? 'border-cyan-400'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {/* Right Rack Rail Mounting Holes */}
                  <div className="flex flex-col gap-1.5 shrink-0" aria-hidden="true">
                    {[1, 2, 3].map((u) => (
                      <span key={u} className="w-2.5 h-2.5 rounded-[2px] border border-slate-600 bg-slate-900" />
                    ))}
                  </div>
                  <div className="flex-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="font-mono font-bold text-slate-300 inline-flex items-center gap-1.5">
                      <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
                      U23 – U21 (3U AIRFLOW BAY &amp; CAGE RAILS)
                    </span>
                    <span>فراغ عزل حراري وتهوية سحب الهواء بين السيرفرات ومنظومة المراقبة والسنترال</span>
                  </div>
                  {/* Left Rack Rail Mounting Holes */}
                  <div className="flex flex-col gap-1.5 shrink-0" aria-hidden="true">
                    {[1, 2, 3].map((u) => (
                      <span key={u} className="w-2.5 h-2.5 rounded-[2px] border border-slate-600 bg-slate-900" />
                    ))}
                  </div>
                </div>

                {/* U20: Hikvision 16ch 4K NVR */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U20 Hikvision 16ch 4K NVR"
                  onClick={() => selectDeviceOnly('nvr-16-ch')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('nvr-16-ch');
                    }
                  }}
                  className={`rounded-lg border p-3 bg-slate-900 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'nvr-16-ch' ? 'border-purple-400' : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-purple-300">U20</span>
                      <Camera className="w-4 h-4 text-purple-400" />
                      <span className="text-xs font-bold text-white">
                        Hikvision 16-Channel 4K NVR (4TB WD Purple)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-purple-300 bg-purple-500/15 border border-purple-500/40 px-2 py-0.5 rounded">
                        VLAN 20 · 192.168.20.100
                      </span>
                      <span className="text-[10px] font-mono text-emerald-300">16/16 CAM 5MP (4/5 Audio؟)</span>
                    </div>
                  </div>
                </div>

                {/* U19: Grandstream UCM6304A ("604A") IP PBX with Clickable 128x32 Monochrome LCD */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U19 Grandstream UCM6304A IP PBX"
                  onClick={() => selectDeviceOnly('grandstream-pbx-604a')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('grandstream-pbx-604a');
                    }
                  }}
                  className={`rounded-lg border p-3 bg-slate-900 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'grandstream-pbx-604a'
                      ? 'border-emerald-400'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-300">U19</span>
                      <PhoneCall className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">
                        Grandstream UCM6304A (&quot;604A&quot;) IP PBX [شغال فعلياً]
                      </span>
                    </div>
                    {/* Clickable 128x32 Monochrome Backlit LCD */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        inspectExtra({
                          title: 'شاشة Grandstream 604A LCD (128×32)',
                          subtitle: RACK_EXTRA_SPECS.grandstreamLcd.displayLine1,
                          detail: RACK_EXTRA_SPECS.grandstreamLcd.displayLine2,
                          statusNote: RACK_EXTRA_SPECS.grandstreamLcd.conflictNote,
                        });
                      }}
                      title="انقر لفحص تفاصيل شاشة 128×32 وتنبيه عنوان IP"
                      className="px-3 py-1 rounded bg-sky-950 border border-sky-400/70 hover:border-white text-left font-mono text-sky-200 cursor-pointer shadow-inner"
                      dir="ltr"
                    >
                      <span className="block text-[9px] leading-tight text-sky-300">
                        {RACK_EXTRA_SPECS.grandstreamLcd.displayLine1}
                      </span>
                      <span className="block text-[8.5px] leading-tight text-sky-100">
                        {RACK_EXTRA_SPECS.grandstreamLcd.displayLine2}
                      </span>
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {pbxPorts.map((port) => {
                      const isSelected = selectedPort?.id === port.id;
                      const visible = matchesFilter(port);
                      return (
                        <button
                          key={port.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectPortItem(port);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handlePortDoubleClick(port);
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer transition-all ${
                            isSelected
                              ? 'ring-2 ring-white bg-emerald-600 text-white border-white font-bold'
                              : visible
                                ? port.status === 'active'
                                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/25'
                                  : 'bg-slate-950 border-slate-700 text-slate-400'
                                : 'opacity-25 bg-slate-950 border-slate-800 text-slate-500'
                          }`}
                        >
                          {port.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* U18: TP-Link ER8411 Enterprise Router & Firewall */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="U18 TP-Link ER8411 Router"
                  onClick={() => selectDeviceOnly('tplink-er8411-fw')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectDeviceOnly('tplink-er8411-fw');
                    }
                  }}
                  className={`rounded-lg border p-3 bg-slate-900 cursor-pointer transition-colors ${
                    selectedDevice?.id === 'tplink-er8411-fw'
                      ? 'border-amber-400'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-300">U18</span>
                      <Shield className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold text-white">
                        TP-Link ER8411 Enterprise Router &amp; Firewall [شغال فعلياً]
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-700">
                      192.168.10.1 · Gateway &amp; Multi-WAN Firewall
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {er8411Ports.map((port) => {
                      const isSelected = selectedPort?.id === port.id;
                      const visible = matchesFilter(port);
                      return (
                        <button
                          key={port.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectPortItem(port);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handlePortDoubleClick(port);
                          }}
                          className={`px-2.5 py-1 rounded text-[10px] font-mono border cursor-pointer transition-all ${
                            isSelected
                              ? 'ring-2 ring-white bg-amber-500 text-slate-950 border-white font-bold'
                              : visible
                                ? port.status === 'active'
                                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 hover:bg-amber-500/30'
                                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                                : 'opacity-25 bg-slate-950 border-slate-800 text-slate-500'
                          }`}
                        >
                          {port.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom / Added Rack Devices */}
                {customExtraDevices.map((dev) => (
                  <div
                    key={dev.id}
                    role="button"
                    tabIndex={0}
                    aria-label={dev.arabic_name}
                    onClick={() => selectDeviceOnly(dev.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectDeviceOnly(dev.id);
                      }
                    }}
                    className={`rounded-lg border p-2.5 bg-slate-900 cursor-pointer flex items-center justify-between ${
                      selectedDevice?.id === dev.id ? 'border-cyan-400' : 'border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        U{dev.u_position_start}
                      </span>
                      <span className="text-xs font-bold text-white">{dev.arabic_name}</span>
                      <span className="text-[11px] font-mono text-slate-400">{dev.model}</span>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-300">{dev.ip_management}</span>
                  </div>
                ))}

                {/* Bottom PDU + UPS */}
                <div className="rounded-lg border border-slate-700 bg-slate-950 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-400">U02–U01</span>
                    <span className="text-slate-200 font-semibold">
                      وحدة PDU سيرفرية 8 منافذ (موردة) + UPS 1500VA (قيد التوريد)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 8 }, (_, idx) => (
                      <span
                        key={idx}
                        className={`w-2.5 h-2.5 rounded-sm border ${
                          idx < 6
                            ? 'bg-emerald-500/40 border-emerald-400'
                            : 'bg-slate-800 border-slate-600'
                        }`}
                        title={`PDU Outlet #${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Glass Door Tint Overlay */}
              {glassDoor && (
                <div
                  className="pointer-events-none absolute inset-0 z-30 border-4 border-sky-400/20"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(186,230,253,0.08) 0%, rgba(15,23,42,0.18) 50%, rgba(186,230,253,0.06) 100%)',
                  }}
                />
              )}
            </div>
          </div>
        </div>
        )}

        {/* RIGHT: Collapsible Live Port & Device Inspector Drawer */}
        {!inspectorCollapsed && (
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 sticky top-4">
            {selectedExtraInfo && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-300 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-orange-600">
                      HARDWARE COMPONENT INSPECTOR
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 mt-0.5">{selectedExtraInfo.title}</h4>
                    <p className="font-mono text-slate-600 mt-0.5" dir="ltr">
                      {selectedExtraInfo.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedExtraInfo(null)}
                    aria-label="إغلاق تفاصيل العنصر"
                    className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-slate-700 leading-relaxed">{selectedExtraInfo.detail}</p>
                {selectedExtraInfo.statusNote && (
                  <div className="p-2 rounded bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{selectedExtraInfo.statusNote}</span>
                  </div>
                )}
              </div>
            )}

            {selectedPort && !editingPort && (
              <>
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <span className="text-[11px] font-mono font-bold text-blue-700">
                    PORT INSPECTOR · {selectedPort.label}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    {selectedPort.connected_device}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedPort.user_endpoint}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditingPort({ ...selectedPort })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل المنفذ</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">الحالة</span>
                  <span
                    className={`font-bold ${
                      selectedPort.status === 'active'
                        ? 'text-emerald-700'
                        : selectedPort.status === 'standby'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {selectedPort.status === 'active'
                      ? 'نشط ومتصل'
                      : selectedPort.status === 'standby'
                        ? 'احتياطي / جاهز'
                        : 'متاح فارغ'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">الشبكة VLAN</span>
                  <span className="font-bold text-slate-900">{selectedPort.vlan_name}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">عنوان IP</span>
                  <span className="font-mono font-bold text-slate-900" dir="ltr">
                    {selectedPort.ip_address || '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">عنوان MAC</span>
                  <span className="font-mono font-semibold text-slate-700" dir="ltr">
                    {selectedPort.mac_address || '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">السرعة والربط</span>
                  <span className="font-mono font-semibold text-slate-800" dir="ltr">
                    {selectedPort.speed_duplex}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">الباتش بانل / PoE</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedPort.patch_panel_cross_port
                      ? `PP #${selectedPort.patch_panel_cross_port}`
                      : 'مباشر'}{' '}
                    · {selectedPort.poe_watts}W
                  </span>
                </div>
              </div>

              {selectedPort.notes && (
                <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-slate-700">
                  <span className="font-bold text-slate-900 block mb-0.5">ملاحظات هندسية:</span>
                  {selectedPort.notes}
                </div>
              )}

              {canEdit && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <p className="font-bold text-slate-900">ضبط سريع بضغطة واحدة (أو دبل كليك على المنفذ):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(['active', 'standby', 'free'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          handleQuickPortPatch(
                            { ...selectedPort, status: st },
                            `تم تغيير حالة ${selectedPort.label}`
                          )
                        }
                        className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                          selectedPort.status === st
                            ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {st === 'active' ? 'نشط' : st === 'standby' ? 'احتياطي' : 'متاح'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Inline Edit Port Form */}
          {editingPort && (
            <form onSubmit={handleSavePortEdit} className="space-y-3 pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  تعديل منفذ {editingPort.label}
                </h3>
                <button
                  type="button"
                  aria-label="إغلاق تعديل المنفذ"
                  onClick={() => setEditingPort(null)}
                  className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label htmlFor="port-connected-device" className="block text-xs font-semibold text-slate-700 mb-1">الجهاز المتصل</label>
                <input
                  id="port-connected-device"
                  type="text"
                  required
                  value={editingPort.connected_device}
                  onChange={(e) =>
                    setEditingPort({ ...editingPort, connected_device: e.target.value })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="port-status" className="block text-xs font-semibold text-slate-700 mb-1">الحالة</label>
                  <select
                    id="port-status"
                    value={editingPort.status}
                    onChange={(e) =>
                      setEditingPort({
                        ...editingPort,
                        status: e.target.value as RackPort['status'],
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  >
                    <option value="active">نشط (active)</option>
                    <option value="standby">احتياطي (standby)</option>
                    <option value="free">متاح (free)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="port-ip" className="block text-xs font-semibold text-slate-700 mb-1">IP Address</label>
                  <input
                    id="port-ip"
                    type="text"
                    dir="ltr"
                    value={editingPort.ip_address}
                    onChange={(e) => setEditingPort({ ...editingPort, ip_address: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg text-left"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="port-endpoint" className="block text-xs font-semibold text-slate-700 mb-1">الموقع / المستخدم</label>
                <input
                  id="port-endpoint"
                  type="text"
                  value={editingPort.user_endpoint}
                  onChange={(e) => setEditingPort({ ...editingPort, user_endpoint: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="port-notes" className="block text-xs font-semibold text-slate-700 mb-1">ملاحظات</label>
                <input
                  id="port-notes"
                  type="text"
                  value={editingPort.notes}
                  onChange={(e) => setEditingPort({ ...editingPort, notes: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full flex items-center justify-center gap-1.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ تعديلات المنفذ'}</span>
              </button>
            </form>
          )}

          {/* Selected Rack Device Card */}
          {selectedDevice && !editingDevice && (
            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-slate-500">
                  بيانات الجهاز · U{selectedDevice.u_position_start} ({selectedDevice.u_height}U)
                </span>
                <span className="text-[11px] font-mono text-emerald-700 font-bold">
                  {selectedDevice.power_watts}W
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-900">{selectedDevice.arabic_name}</h4>
              <p className="text-xs font-mono text-slate-600" dir="ltr">
                {selectedDevice.model} · IP: {selectedDevice.ip_management}
              </p>
              {selectedDevice.notes && (
                <p className="text-xs text-slate-600 leading-relaxed">{selectedDevice.notes}</p>
              )}

              {/* In-Drawer Ports / Drives Selector for Selected Device */}
              {selectedDevice.id === 'cisco-switch-48' && ciscoPorts.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    منافذ السويتش (1–48):
                  </span>
                  <div className="grid grid-cols-12 gap-1" dir="ltr">
                    {ciscoPorts.map((port) => {
                      const isSel = selectedPort?.id === port.id;
                      const visible = matchesFilter(port);
                      return (
                        <button
                          key={port.id}
                          type="button"
                          onClick={() => selectPortItem(port)}
                          onDoubleClick={() => handlePortDoubleClick(port)}
                          title={`${port.label} — ${port.connected_device}`}
                          className={`h-6 rounded text-[9px] font-mono border cursor-pointer ${
                            isSel
                              ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] font-bold'
                              : visible
                                ? port.status === 'active'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:border-slate-500'
                                  : 'bg-slate-50 border-slate-200 text-slate-500'
                                : 'opacity-25 bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          {port.port_number}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedDevice.id === 'tplink-er8411-fw' && er8411Ports.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    منافذ الراوتر ER8411:
                  </span>
                  <div className="flex flex-wrap gap-1" dir="ltr">
                    {er8411Ports.map((port) => (
                      <button
                        key={port.id}
                        type="button"
                        onClick={() => selectPortItem(port)}
                        className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                          selectedPort?.id === port.id
                            ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] font-bold'
                            : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {port.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedDevice.id === 'grandstream-pbx-604a' && pbxPorts.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    منافذ السنترال 604A:
                  </span>
                  <div className="flex flex-wrap gap-1" dir="ltr">
                    {pbxPorts.map((port) => (
                      <button
                        key={port.id}
                        type="button"
                        onClick={() => selectPortItem(port)}
                        className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                          selectedPort?.id === port.id
                            ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] font-bold'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                        }`}
                      >
                        {port.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedDevice.id === 'dell-r640' && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    أقراص Dell R640 (D0–D7):
                  </span>
                  <div className="grid grid-cols-4 gap-1" dir="ltr">
                    {RACK_EXTRA_SPECS.r640DriveBays.map((drive) => (
                      <button
                        key={drive.bay}
                        type="button"
                        onClick={() =>
                          inspectExtra({
                            title: drive.label,
                            subtitle: `${drive.capacity} · ${drive.raidRole}`,
                            detail: `${drive.interfaceType} — ${drive.notes}`,
                            statusNote:
                              drive.status === 'hot_spare'
                                ? 'Hot Spare جاهز للتعويض'
                                : 'قرص نشط بالمصفوفة',
                          })
                        }
                        className="px-1.5 py-1 rounded text-[10px] font-mono border bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800 cursor-pointer text-left"
                      >
                        {drive.bay}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditingDevice({ ...selectedDevice })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162d4a] text-white text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل بيانات السيرفر / الجهاز</span>
                </button>
              )}
            </div>
          )}

          {editingDevice && (
            <form onSubmit={handleSaveDeviceEdit} className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#1E3A5F]">تعديل جهاز بالراك: {editingDevice.arabic_name}</h4>
                <button
                  type="button"
                  onClick={() => setEditingDevice(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">الاسم العربي للجهاز</label>
                <input
                  type="text"
                  required
                  value={editingDevice.arabic_name}
                  onChange={(e) => setEditingDevice({ ...editingDevice, arabic_name: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">الموديل</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingDevice.model}
                    onChange={(e) => setEditingDevice({ ...editingDevice, model: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">IP الإدارة / iDRAC</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editingDevice.ip_management}
                    onChange={(e) => setEditingDevice({ ...editingDevice, ip_management: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md text-left"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">بداية U</label>
                  <input
                    type="number"
                    min={1}
                    max={27}
                    value={editingDevice.u_position_start}
                    onChange={(e) => setEditingDevice({ ...editingDevice, u_position_start: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">القدرة (W)</label>
                  <input
                    type="number"
                    value={editingDevice.power_watts}
                    onChange={(e) => setEditingDevice({ ...editingDevice, power_watts: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">الحرارة (°C)</label>
                  <input
                    type="number"
                    value={editingDevice.operating_temp_c}
                    onChange={(e) => setEditingDevice({ ...editingDevice, operating_temp_c: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={editingDevice.notes || ''}
                  onChange={(e) => setEditingDevice({ ...editingDevice, notes: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ بيانات السيرفر / الجهاز'}</span>
              </button>
            </form>
          )}

          {/* Quick Jump Shortcuts */}
          <div className="pt-3 border-t border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 mb-2">وصول سريع للمنافذ المحورية:</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'c3850-p7', label: 'Gi1/0/7 طابعة M404n' },
                { id: 'er8411-p1', label: 'ER8411 WAN1 ADSL' },
                { id: 'er8411-p2', label: 'ER8411 WAN2 VF 5G' },
                { id: 'gs604a-p3', label: '604A FXO-1 خط 2' },
                { id: 'c3850-p25', label: 'Gi1/0/25 سيرفر R640' },
                { id: 'c3850-p17', label: 'Gi1/0/17 NVR 4K' },
              ].map((s) => {
                const target = ports.find((p) => p.id === s.id);
                if (!target) return null;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectPortItem(target)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                      selectedPort?.id === s.id
                        ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Add Device Modal */}
      {addingDevice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateDevice}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">إضافة جهاز جديد لكابينة Perla 27U</h3>
              <button
                type="button"
                aria-label="إغلاق نافذة إضافة جهاز"
                onClick={() => setAddingDevice(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="rack-new-name" className="block text-xs font-semibold text-slate-700 mb-1">اسم الجهاز (عربي)</label>
              <input
                id="rack-new-name"
                type="text"
                required
                value={newDev.arabic_name}
                onChange={(e) => setNewDev({ ...newDev, arabic_name: e.target.value, name: e.target.value })}
                placeholder="مثال: وحدة UPS 1500VA أو سيرفر تخزين NAS"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="rack-new-model" className="block text-xs font-semibold text-slate-700 mb-1">الموديل</label>
                <input
                  id="rack-new-model"
                  type="text"
                  dir="ltr"
                  value={newDev.model}
                  onChange={(e) => setNewDev({ ...newDev, model: e.target.value })}
                  placeholder="APC Smart-UPS 1500"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-left"
                />
              </div>
              <div>
                <label htmlFor="rack-new-u" className="block text-xs font-semibold text-slate-700 mb-1">موقع الـ U (من 3 إلى 17)</label>
                <input
                  id="rack-new-u"
                  type="number"
                  min={1}
                  max={27}
                  value={newDev.u_position_start}
                  onChange={(e) => setNewDev({ ...newDev, u_position_start: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="rack-new-ip" className="block text-xs font-semibold text-slate-700 mb-1">IP الإدارة</label>
                <input
                  id="rack-new-ip"
                  type="text"
                  dir="ltr"
                  value={newDev.ip_management}
                  onChange={(e) => setNewDev({ ...newDev, ip_management: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg text-left"
                />
              </div>
              <div>
                <label htmlFor="rack-new-watts" className="block text-xs font-semibold text-slate-700 mb-1">القدرة (Watts)</label>
                <input
                  id="rack-new-watts"
                  type="number"
                  value={newDev.power_watts}
                  onChange={(e) => setNewDev({ ...newDev, power_watts: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="rack-new-notes" className="block text-xs font-semibold text-slate-700 mb-1">ملاحظات</label>
              <input
                id="rack-new-notes"
                type="text"
                value={newDev.notes}
                onChange={(e) => setNewDev({ ...newDev, notes: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingDevice(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 bg-[#1E3A5F] hover:bg-[#162d4a] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {saving ? 'جاري الإضافة...' : 'إضافة وحفظ في الراك'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
