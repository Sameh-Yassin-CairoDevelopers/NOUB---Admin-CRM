import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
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
  ExternalLink,
  Copy,
  Maximize2,
  Minimize2,
  ArrowUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  AlertTriangle,
  Network,
  MoveHorizontal,
  SlidersHorizontal,
} from 'lucide-react';
import {
  RACK_EXTRA_SPECS,
  VLAN_DEFINITIONS,
} from '../data/rackSpecs';
import type { RackDevice, RackPort } from '../types/crm';

const RACK_META = {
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

const NETWORK_VPN_WAVE_SPEC = {
  staticPublicIpDecision: 'شراء عنوان Static Public IP وتأمينه عبر الجدار الناري للأنظمة.',
  staticIpStatus: 'مؤكد',
  remoteWorkPlanTitle: 'دراسة وتنفيذ اتصال VPN للعمل الآمن عن بُعد',
  remoteWorkStatus: 'جاري',
  concurrentUsersTarget: 'دعم المستخدمين عن بُعد بعزل صارم للشبكة دون فتح منافذ حساسة للإنترنت العام.',
};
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

  // Interactive 2D rack view toggles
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
  const [sideTab, setSideTab] = useState<'inspector' | 'devices' | 'network'>('inspector');
  const [selectedPortalId, setSelectedPortalId] = useState<string>(
    RACK_EXTRA_SPECS.directAdminLinks[0]?.deviceId || ''
  );
  const [copiedUser, setCopiedUser] = useState<string | null>(null);
  const [hoveredControlLabel, setHoveredControlLabel] = useState<string | null>(null);

  const [rackMode, setRackMode] = useState<'simple' | 'schematic'>('simple');
  const [simpleDeviceFilter, setSimpleDeviceFilter] = useState<string>('all');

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

  const simpleFilteredPorts = useMemo(() => {
    return ports.filter((p) => {
      if (simpleDeviceFilter !== 'all' && p.device_id !== simpleDeviceFilter) return false;
      return matchesFilter(p);
    });
  }, [ports, simpleDeviceFilter, activeVlanFilter, searchQuery]);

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
    setSideTab('inspector');
  };

  const selectPortItem = (port: RackPort) => {
    setSelectedPort(port);
    setSelectedExtraInfo(null);
    const parent = devices.find((d) => d.id === port.device_id) || null;
    if (parent) setSelectedDevice(parent);
    setEditingPort(null);
    setInspectorCollapsed(false);
    setSideTab('inspector');
  };

  const selectDeviceOnly = (deviceId: string) => {
    const dev = devices.find((d) => d.id === deviceId) || null;
    setSelectedDevice(dev);
    setSelectedExtraInfo(null);
    const devFirstPort = ports.find((p) => p.device_id === deviceId) || null;
    if (devFirstPort) setSelectedPort(devFirstPort);
    setEditingPort(null);
    setInspectorCollapsed(false);
    setSideTab('inspector');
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
        manufacturer: newDev.manufacturer.trim() || 'IT Dept',
        u_position_start: Number(newDev.u_position_start) || 16,
        u_height: Number(newDev.u_height) || 1,
        device_category: newDev.device_category,
        serial_number: `DEV-${Math.floor(1000 + Math.random() * 9000)}`,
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

  const activePortal =
    RACK_EXTRA_SPECS.directAdminLinks.find((l) => l.deviceId === selectedPortalId) ||
    RACK_EXTRA_SPECS.directAdminLinks[0];

  const activeVlanMeta =
    activeVlanFilter === 'all'
      ? null
      : VLAN_DEFINITIONS.find((v) => v.groupKey === activeVlanFilter) || null;

  return (
    <div className="space-y-3">
      {/* Compact Rack Header + Simple / 2D Toggle */}
      <div className="card-2027 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Server className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <h2 className="text-sm font-bold text-[var(--app-heading)] truncate">
            {MESHAWIR_RACK_META.name}
          </h2>
          <span className="text-[11px] font-mono text-[var(--app-muted)] hidden lg:inline" dir="ltr">
            · {stats.activePorts}/{stats.totalPorts} Ports · {stats.totalPower}W · {stats.usedU}/{MESHAWIR_RACK_META.total_units}U
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setRackMode('simple')}
              className={`ui-tab-btn ${rackMode === 'simple' ? 'ui-tab-btn-active' : ''}`}
            >
              <span>عرض مبسط</span>
            </button>
            <button
              type="button"
              onClick={() => setRackMode('schematic')}
              className={`ui-tab-btn ${rackMode === 'schematic' ? 'ui-tab-btn-active' : ''}`}
            >
              <span>المخطط 2D</span>
            </button>
          </div>

          {onOpenFloorPlan && (
            <button
              type="button"
              onClick={onOpenFloorPlan}
              className="inline-flex items-center gap-1 px-3 py-2 bg-[var(--app-surface-2)] hover:opacity-90 border border-[var(--app-border)] text-[var(--app-text)] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <span>مخطط المقر</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => setAddingDevice(true)}
              title="إضافة جهاز"
              aria-label="إضافة جهاز"
              className="inline-flex items-center gap-1 px-3 py-2 bg-[var(--app-accent)] hover:opacity-90 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">إضافة جهاز</span>
            </button>
          )}

          {rackMode === 'schematic' && (
            <button
              type="button"
              onClick={() => setInspectorCollapsed((v) => !v)}
              title={inspectorCollapsed ? 'إظهار لوحة التحكم' : 'توسيع الراك'}
              aria-label={inspectorCollapsed ? 'إظهار لوحة التحكم' : 'توسيع الراك'}
              className="w-9 h-9 inline-flex items-center justify-center border border-[var(--app-border)] bg-[var(--app-surface-2)] rounded-lg text-[var(--app-text)] cursor-pointer"
            >
              {inspectorCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {quickFlashMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{quickFlashMsg}</span>
          <button
            type="button"
            onClick={() => setQuickFlashMsg(null)}
            className="p-1 text-emerald-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {rackMode === 'simple' ? (
        <div className="space-y-3">
          {/* Clean Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="royal-kpi-card royal-kpi-blue">
              <div className="royal-kpi-bar" />
              <div className="p-3">
                <p className="text-[11px] font-semibold text-[var(--app-muted)]">الأجهزة المثبتة</p>
                <p className="text-lg sm:text-xl font-black royal-kpi-value tabular-nums mt-0.5">
                  {stats.deviceCount}
                </p>
              </div>
            </div>
            <div className="royal-kpi-card royal-kpi-green">
              <div className="royal-kpi-bar" />
              <div className="p-3">
                <p className="text-[11px] font-semibold text-[var(--app-muted)]">المنافذ النشطة</p>
                <p className="text-lg sm:text-xl font-black royal-kpi-value tabular-nums mt-0.5" dir="ltr">
                  {stats.allActivePorts} / {stats.allTotalPorts}
                </p>
              </div>
            </div>
            <div className="royal-kpi-card royal-kpi-sand">
              <div className="royal-kpi-bar" />
              <div className="p-3">
                <p className="text-[11px] font-semibold text-[var(--app-muted)]">الوحدات المشغولة</p>
                <p className="text-lg sm:text-xl font-black royal-kpi-value tabular-nums mt-0.5" dir="ltr">
                  {stats.usedU}U / {MESHAWIR_RACK_META.total_units}U
                </p>
              </div>
            </div>
            <div className="royal-kpi-card royal-kpi-sand">
              <div className="royal-kpi-bar" />
              <div className="p-3">
                <p className="text-[11px] font-semibold text-[var(--app-muted)]">القدرة الكهربائية</p>
                <p className="text-lg sm:text-xl font-black royal-kpi-value tabular-nums mt-0.5" dir="ltr">
                  {stats.totalPower} W
                </p>
              </div>
            </div>
          </div>

          {/* Search & Filters Bar */}
          <div className="card-2027 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="بحث في منافذ وأجهزة الراك"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بمنفذ، IP، أو جهاز..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
            </div>

            <select
              aria-label="تصفية حسب الجهاز"
              value={simpleDeviceFilter}
              onChange={(e) => setSimpleDeviceFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            >
              <option value="all">كل الأجهزة ({devices.length})</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  U{d.u_position_start} · {d.arabic_name}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب شبكة VLAN"
              value={activeVlanFilter}
              onChange={(e) => setActiveVlanFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            >
              <option value="all">كل شبكات VLAN</option>
              {VLAN_DEFINITIONS.map((v) => (
                <option key={v.groupKey} value={v.groupKey}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          {/* Simplified Devices List */}
          <div className="card-2027 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-[var(--app-heading)]">
                أجهزة الكابينة ({devices.length})
              </h3>
              {simpleDeviceFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSimpleDeviceFilter('all')}
                  className="text-xs font-semibold text-[var(--app-accent)] cursor-pointer"
                >
                  عرض كل المنافذ
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {devices.map((dev) => {
                const devPortsCount = ports.filter((p) => p.device_id === dev.id).length;
                const isSelectedDev = simpleDeviceFilter === dev.id;
                return (
                  <div
                    key={dev.id}
                    className={`rounded-xl border p-3 transition-colors space-y-2 ${
                      isSelectedDev
                        ? 'border-[var(--app-accent)] bg-[var(--app-surface-2)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[var(--app-sidebar)] text-[var(--app-gold)] font-mono text-[10px] font-bold" dir="ltr">
                          U{dev.u_position_start}
                          {dev.u_height > 1 ? `–U${dev.u_position_start + dev.u_height - 1}` : ''}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-[var(--app-heading)] mt-1 truncate">
                          {dev.arabic_name}
                        </h4>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-emerald-700 shrink-0">
                        {dev.power_watts}W
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--app-muted)]" dir="ltr">
                      <span className="truncate">{dev.model}</span>
                      <span>{dev.ip_management || '—'}</span>
                    </div>

                    <div className="pt-2 border-t border-[var(--app-border)] flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setSimpleDeviceFilter((cur) => (cur === dev.id ? 'all' : dev.id))
                        }
                        className="text-xs font-semibold text-[var(--app-accent)] cursor-pointer"
                      >
                        {devPortsCount > 0
                          ? isSelectedDev
                            ? 'عرض كل المنافذ'
                            : `منافذ الجهاز (${devPortsCount})`
                          : 'تفاصيل الجهاز'}
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setEditingDevice({ ...dev })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Simplified Ports Directory: Cards on Mobile, Clean Table on Desktop */}
          <div className="card-2027 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-[var(--app-heading)]">
                دليل المنافذ والوصلات ({simpleFilteredPorts.length})
              </h3>
            </div>

            {simpleFilteredPorts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--app-muted)]">
                لا توجد منافذ مطابقة للبحث الحالي.
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-[var(--app-border)]">
                  {simpleFilteredPorts.map((port) => {
                    const statusLabel =
                      port.status === 'active'
                        ? 'نشط'
                        : port.status === 'standby'
                          ? 'احتياطي'
                          : 'متاح';
                    return (
                      <div key={port.id} className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[var(--app-accent)]" dir="ltr">
                            {port.label}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              port.status === 'active'
                                ? 'text-emerald-700'
                                : port.status === 'standby'
                                  ? 'text-amber-700'
                                  : 'text-[var(--app-muted)]'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[var(--app-heading)]">
                          {port.connected_device || 'منفذ متاح'}
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-xs text-[var(--app-muted)]">
                          <span className="truncate">{port.user_endpoint || '—'}</span>
                          <span className="font-mono text-left" dir="ltr">
                            {port.ip_address || '—'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                          <span className="font-mono text-[11px] text-[var(--app-muted)]">
                            {port.vlan_name}
                          </span>
                          {canEdit && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickPortPatch(
                                    {
                                      ...port,
                                      status: port.status === 'active' ? 'free' : 'active',
                                    },
                                    `تم تحديث ${port.label}`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                              >
                                {port.status === 'active' ? 'تعطيل' : 'تفعيل'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPort({ ...port })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block table-responsive-container">
                  <table className="ui-table-compact">
                    <thead>
                      <tr className="bg-[var(--app-surface-2)] text-right">
                        <th>المنفذ</th>
                        <th>الجهاز المتصل</th>
                        <th>المستخدم / الموقع</th>
                        <th>VLAN</th>
                        <th>IP</th>
                        <th>الحالة</th>
                        {canEdit && <th>إجراء</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {simpleFilteredPorts.map((port) => (
                        <tr key={port.id}>
                          <td className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                            {port.label}
                          </td>
                          <td className="font-semibold">{port.connected_device || '—'}</td>
                          <td className="text-[var(--app-muted)]">{port.user_endpoint || '—'}</td>
                          <td className="font-mono text-[11px]">{port.vlan_name}</td>
                          <td className="font-mono" dir="ltr">
                            {port.ip_address || '—'}
                          </td>
                          <td>
                            <span
                              className={`font-bold ${
                                port.status === 'active'
                                  ? 'text-emerald-700'
                                  : port.status === 'standby'
                                    ? 'text-amber-700'
                                    : 'text-[var(--app-muted)]'
                              }`}
                            >
                              {port.status === 'active'
                                ? 'نشط'
                                : port.status === 'standby'
                                  ? 'احتياطي'
                                  : 'متاح'}
                            </span>
                          </td>
                          {canEdit && (
                            <td className="whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingPort({ ...port })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>تعديل</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Main Split View: Interactive 2D Rack + Docked Side Controls, Inspector & Network Info Panel */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
          <div
            className={`${
              inspectorCollapsed ? 'xl:col-span-12' : 'xl:col-span-8'
            } bg-slate-950 border border-slate-800 rounded-xl overflow-hidden relative select-none flex flex-col`}
          style={{ height: '636px', cursor: dragging ? 'grabbing' : 'grab' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* In-Rack 2D Compact Toolbar: 3 Tiny Zoom/Reset Icons (No +/- signs) */}
          <div className="px-3 py-1.5 border-b border-slate-800 bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <span className="text-[11px] font-semibold text-slate-300 truncate">
              المخطط التفصيلي 2D للمنافذ الـ 48 — اسحب للتحريك أو دبل كليك على أي منفذ
            </span>
            <div className="flex items-center gap-1">
              <div className="relative group">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                  onMouseEnter={() => setHoveredControlLabel('تصغير الراك')}
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  className="w-7 h-7 inline-flex items-center justify-center bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md text-slate-300 cursor-pointer"
                  title="تصغير"
                  aria-label="تصغير"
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
                  onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                  onMouseEnter={() => setHoveredControlLabel('تكبير الراك')}
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  className="w-7 h-7 inline-flex items-center justify-center bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md text-slate-300 cursor-pointer"
                  title="تكبير"
                  aria-label="تكبير"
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
                  onClick={resetView}
                  onMouseEnter={() => setHoveredControlLabel('إعادة ضبط العرض')}
                  onMouseLeave={() => setHoveredControlLabel(null)}
                  className="w-7 h-7 inline-flex items-center justify-center bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md text-slate-300 cursor-pointer"
                  title="إعادة ضبط"
                  aria-label="إعادة ضبط"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded bg-slate-900 border border-slate-600 text-[10px] font-semibold text-white whitespace-nowrap shadow-lg">
                  إعادة ضبط
                </span>
              </div>
            </div>
          </div>

          {/* Ambient Rack Light */}
          {rackLight && (
            <div
              className="pointer-events-none absolute inset-x-0 top-10 h-56 opacity-35"
              style={{
                background:
                  'radial-gradient(ellipse at top, rgba(56, 189, 248, 0.35), transparent 70%)',
              }}
            />
          )}

          <div className="flex-1 overflow-auto">
          <div
            className="p-3 sm:p-4 transition-transform duration-150 origin-top"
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
                              statusNote: 'تأكيد المواصفات مع إدارة تكنولوجيا المعلومات',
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
                    <span className="text-slate-400">الكاميرات · البصمة · Wi-Fi · السيرفرات</span>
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
                        <strong className="text-amber-300">تأكيد متطلبات ترقية الذاكرة مع إدارة تكنولوجيا المعلومات</strong>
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
        </div>

        {/* RIGHT: Unified Side-Docked Rack Controls, Live Inspector & Network Console */}
        {!inspectorCollapsed && (
          <div
            className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            style={{ height: '636px' }}
          >
            {/* Docked Rack Controls Header */}
            <div className="bg-slate-950 text-slate-100 p-2.5 space-y-2 border-b border-slate-800 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>التحكم السريع بالراك</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400" dir="ltr">
                  {stats.allActivePorts}/{stats.allTotalPorts} Ports Up
                </span>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="بحث في منافذ وأجهزة الراك"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بمنفذ، IP، أو جهاز (مثال M404n)..."
                  className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Combo-boxes: VLAN Filter & Device Focus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                <div>
                  <label htmlFor="rack-vlan-select" className="block text-[10px] font-semibold text-slate-400 mb-1">
                    فلتر الشبكة (VLAN)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                      style={{ backgroundColor: activeVlanMeta ? activeVlanMeta.colorHex : '#22d3ee' }}
                    />
                    <select
                      id="rack-vlan-select"
                      value={activeVlanFilter}
                      onChange={(e) => setActiveVlanFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="all">كل الشبكات (48 منفذ + الراوتر والسنترال)</option>
                      {VLAN_DEFINITIONS.map((v) => (
                        <option key={v.groupKey} value={v.groupKey}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="rack-device-select" className="block text-[10px] font-semibold text-slate-400 mb-1">
                    الانتقال السريع لجهاز بالراك (U1–U27)
                  </label>
                  <select
                    id="rack-device-select"
                    value={selectedDevice?.id || ''}
                    onChange={(e) => {
                      if (e.target.value) selectDeviceOnly(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {devices.map((dev) => (
                      <option key={dev.id} value={dev.id}>
                        U{dev.u_position_start} · {dev.arabic_name} ({dev.ip_management})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Direct Admin Portals Combo-box */}
              <div>
                <label htmlFor="rack-portal-select" className="block text-[10px] font-semibold text-slate-400 mb-1">
                  دخول مباشر للإدارة (Portals)
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    id="rack-portal-select"
                    value={selectedPortalId}
                    onChange={(e) => setSelectedPortalId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {RACK_EXTRA_SPECS.directAdminLinks.map((lnk) => (
                      <option key={lnk.deviceId} value={lnk.deviceId}>
                        {lnk.label} ({lnk.username})
                      </option>
                    ))}
                  </select>
                  {activePortal && (
                    <>
                      <a
                        href={activePortal.url}
                        target="_blank"
                        rel="noreferrer"
                        title={`${activePortal.protocolNote} (${activePortal.url})`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold shrink-0"
                      >
                        <span>فتح</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyUsername(activePortal.deviceId, activePortal.username)}
                        title={`نسخ اسم المستخدم: ${activePortal.username}`}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-mono cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedUser === activePortal.deviceId ? 'تم' : activePortal.username}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Interactive Hardware Checkboxes Grid inside the Rack Console */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={glassDoor}
                    onChange={(e) => setGlassDoor(e.target.checked)}
                    className="accent-cyan-500 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">الباب الزجاجي</span>
                </label>

                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rackLight}
                    onChange={(e) => setRackLight(e.target.checked)}
                    className="accent-amber-400 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">إضاءة الراك</span>
                </label>

                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showPatchCables}
                    onChange={(e) => setShowPatchCables(e.target.checked)}
                    className="accent-purple-400 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">كابلات الباتش</span>
                </label>

                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={ledBlink}
                    onChange={(e) => setLedBlink(e.target.checked)}
                    className="accent-emerald-400 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">نبض LED</span>
                </label>

                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rearView}
                    onChange={(e) => setRearView(e.target.checked)}
                    className="accent-orange-400 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">المنظور الخلفي</span>
                </label>

                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={r640SlidOut}
                    onChange={(e) => setR640SlidOut(e.target.checked)}
                    className="accent-cyan-400 rounded cursor-pointer"
                  />
                  <span className="text-slate-200">سحب R640</span>
                </label>

                {canEdit && (
                  <label className="col-span-2 flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-slate-900 border border-slate-800 hover:border-slate-600 cursor-pointer select-none">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={doubleClickMode === 'toggle'}
                        onChange={(e) =>
                          setDoubleClickMode(e.target.checked ? 'toggle' : 'quickedit')
                        }
                        className="accent-emerald-400 rounded cursor-pointer"
                      />
                      <span className="text-slate-200">دبل كليك: تبديل ON/OFF فوري</span>
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {doubleClickMode === 'toggle' ? 'نشط/متاح' : 'نافذة تعديل'}
                    </span>
                  </label>
                )}
              </div>
            </div>

            {/* Side Panel Navigation Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => setSideTab('inspector')}
                className={`py-2 px-2 border-b-2 transition-colors cursor-pointer ${
                  sideTab === 'inspector'
                    ? 'border-[#1E3A5F] text-[#1E3A5F] bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                الفاحص
              </button>
              <button
                type="button"
                onClick={() => setSideTab('devices')}
                className={`py-2 px-2 border-b-2 transition-colors cursor-pointer ${
                  sideTab === 'devices'
                    ? 'border-[#1E3A5F] text-[#1E3A5F] bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                الأجهزة ({devices.length})
              </button>
              <button
                type="button"
                onClick={() => setSideTab('network')}
                className={`py-2 px-2 border-b-2 transition-colors cursor-pointer ${
                  sideTab === 'network'
                    ? 'border-[#1E3A5F] text-[#1E3A5F] bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                الشبكة والأمان
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {sideTab === 'network' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">Static Public IP (WAN1)</span>
                      <span className="font-semibold text-emerald-700">{NETWORK_VPN_WAVE_SPEC.staticIpStatus}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {NETWORK_VPN_WAVE_SPEC.staticPublicIpDecision}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">اتصال VPN المشفر للعمل عن بُعد</span>
                      <span className="font-semibold text-amber-700">{NETWORK_VPN_WAVE_SPEC.remoteWorkStatus}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {NETWORK_VPN_WAVE_SPEC.concurrentUsersTarget}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">أمن الشبكة والامتثال المعياري</span>
                      <span className="font-semibold text-emerald-700">مفعل</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      عزل شبكات الـ VLAN ومراقبة حركة البيانات والنسخ الاحتياطي الدوري لضمان استمرارية الأعمال وحماية البنية التحتية.
                    </p>
                  </div>
                </div>
              )}

              {sideTab === 'devices' && (
                <div className="space-y-2 text-xs">
                  {devices.map((dev) => {
                    const isSel = selectedDevice?.id === dev.id;
                    return (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => selectDeviceOnly(dev.id)}
                        className={`w-full text-right p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-cyan-50 border-[#1E3A5F] text-slate-900'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold truncate">{dev.arabic_name}</span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 shrink-0" dir="ltr">
                            U{dev.u_position_start}
                            {dev.u_height > 1 ? `-${dev.u_position_start + dev.u_height - 1}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] font-mono text-slate-500" dir="ltr">
                          <span className="truncate">{dev.model}</span>
                          <span>{dev.ip_management} · {dev.power_watts}W</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {sideTab === 'inspector' && (
                <>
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
                </>
              )}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Simple Mode Modals for Port & Device Editing */}
      {rackMode === 'simple' && editingPort && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSavePortEdit}
            className="card-2027 w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                تعديل منفذ {editingPort.label}
              </h3>
              <button
                type="button"
                aria-label="إغلاق تعديل المنفذ"
                onClick={() => setEditingPort(null)}
                className="p-1 text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الجهاز المتصل</label>
              <input
                type="text"
                required
                value={editingPort.connected_device}
                onChange={(e) => setEditingPort({ ...editingPort, connected_device: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingPort.status}
                  onChange={(e) =>
                    setEditingPort({ ...editingPort, status: e.target.value as RackPort['status'] })
                  }
                  className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                >
                  <option value="active">نشط</option>
                  <option value="standby">احتياطي</option>
                  <option value="free">متاح</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">IP Address</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingPort.ip_address}
                  onChange={(e) => setEditingPort({ ...editingPort, ip_address: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الموقع / المستخدم</label>
              <input
                type="text"
                value={editingPort.user_endpoint}
                onChange={(e) => setEditingPort({ ...editingPort, user_endpoint: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPort(null)}
                className="px-4 py-2 border border-[var(--app-border)] rounded-lg text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[var(--app-accent)] text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ المنفذ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {rackMode === 'simple' && editingDevice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDeviceEdit}
            className="card-2027 w-full max-w-md p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                تعديل جهاز: {editingDevice.arabic_name}
              </h3>
              <button
                type="button"
                aria-label="إغلاق تعديل الجهاز"
                onClick={() => setEditingDevice(null)}
                className="p-1 text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الاسم العربي</label>
              <input
                type="text"
                required
                value={editingDevice.arabic_name}
                onChange={(e) => setEditingDevice({ ...editingDevice, arabic_name: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الموديل</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingDevice.model}
                  onChange={(e) => setEditingDevice({ ...editingDevice, model: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">IP الإدارة</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingDevice.ip_management}
                  onChange={(e) => setEditingDevice({ ...editingDevice, ip_management: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">بداية U</label>
                <input
                  type="number"
                  min={1}
                  max={27}
                  value={editingDevice.u_position_start}
                  onChange={(e) =>
                    setEditingDevice({ ...editingDevice, u_position_start: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">القدرة (W)</label>
                <input
                  type="number"
                  value={editingDevice.power_watts}
                  onChange={(e) =>
                    setEditingDevice({ ...editingDevice, power_watts: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDevice(null)}
                className="px-4 py-2 border border-[var(--app-border)] rounded-lg text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[var(--app-accent)] text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الجهاز'}
              </button>
            </div>
          </form>
        </div>
      )}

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
