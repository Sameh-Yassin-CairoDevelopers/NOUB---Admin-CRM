import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Box,
  Cable,
  Cpu,
  DoorClosed,
  Droplets,
  Fan,
  Flame,
  HardDrive,
  Lightbulb,
  MapPin,
  MoveHorizontal,
  Network,
  Plus,
  Power,
  Server,
  Shield,
  Thermometer,
  Wrench,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  canPlaceDeviceInRack,
  computeRackEnvironmentTelemetry,
  computeRackUtilization,
  traceCablePath,
} from '../../core/logic';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  StatusLabel,
} from '../../shared/components/DesignSystem';
import {
  CableConnection,
  DevicePort,
  NetworkRack,
  RackDevice,
  RackDeviceType,
  RackStatus,
} from '../../types/platform';
import { Rack3DView } from './Rack3DView';

type RackViewMode = '3d' | '2d' | 'cabling';

const STATUS_META: Record<
  RackStatus,
  { labelAr: string; bg: string; border: string; led: string }
> = {
  normal: {
    labelAr: 'تشغيل طبيعي (Normal)',
    bg: 'bg-slate-900',
    border: 'border-emerald-500/60',
    led: 'bg-emerald-400',
  },
  warning: {
    labelAr: 'تحذير (Warning)',
    bg: 'bg-amber-950/60',
    border: 'border-amber-500',
    led: 'bg-amber-400',
  },
  critical: {
    labelAr: 'حرج (Critical)',
    bg: 'bg-red-950/60',
    border: 'border-red-500',
    led: 'bg-red-500',
  },
  offline: {
    labelAr: 'غير متصل (Offline)',
    bg: 'bg-slate-950',
    border: 'border-slate-600',
    led: 'bg-slate-500',
  },
  maintenance: {
    labelAr: 'صيانة (Maintenance)',
    bg: 'bg-sky-950/60',
    border: 'border-sky-500',
    led: 'bg-sky-400',
  },
  empty: {
    labelAr: 'فارغ (Empty)',
    bg: 'bg-slate-950/50',
    border: 'border-slate-800',
    led: 'bg-slate-700',
  },
  reserved: {
    labelAr: 'محجوز (Reserved)',
    bg: 'bg-violet-950/40',
    border: 'border-violet-500/60',
    led: 'bg-violet-400',
  },
};

const DEVICE_TYPE_LABEL: Record<RackDeviceType, string> = {
  patch_panel: 'Patch Panel',
  switch: 'Network Switch',
  router: 'Router',
  server: 'Rack Server',
  storage: 'Storage Unit',
  nvr: 'NVR Recorder',
  pbx: 'VoIP PBX',
  firewall: 'Firewall',
  ups: 'UPS Battery',
  pdu: 'Power PDU',
  cable_management: 'Cable Manager',
};

function CircularResourceGauge({
  label,
  percent,
  subline1,
  subline2,
  color,
}: {
  label: string;
  percent: number;
  subline1: string;
  subline2: string;
  color: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 30;
  const c = 2 * Math.PI * r;
  const arcLen = c * 0.78; // 280deg open arc gauge matching digital twin cockpit
  const offset = arcLen - (clamped / 100) * arcLen;

  return (
    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#041024] border border-cyan-900/50">
      <div className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="#0f2744"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${c}`}
            transform="rotate(130 40 40)"
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${c}`}
            strokeDashoffset={offset}
            transform="rotate(130 40 40)"
          />
        </svg>
        <span className="absolute text-xs font-mono font-bold text-white tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="text-xs font-semibold text-cyan-200">{label}</div>
        <div className="text-[11px] font-mono text-slate-300 tabular-nums truncate">{subline1}</div>
        <div className="text-[10px] font-mono text-slate-400 tabular-nums truncate">{subline2}</div>
      </div>
    </div>
  );
}

function CircularTelemetryDial({
  label,
  displayValue,
  percent,
  color,
}: {
  label: string;
  displayValue: string;
  percent: number;
  color: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-[#041024] border border-cyan-900/50">
      <div className="relative w-[72px] h-[72px] flex items-center justify-center">
        <svg viewBox="0 0 74 74" className="w-full h-full">
          <circle
            cx="37"
            cy="37"
            r={r}
            fill="none"
            stroke="#0e2440"
            strokeWidth="5"
          />
          <circle
            cx="37"
            cy="37"
            r={r - 5}
            fill="none"
            stroke="#16355b"
            strokeWidth="1"
            strokeDasharray="2 3"
          />
          <circle
            cx="37"
            cy="37"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform="rotate(-90 37 37)"
          />
        </svg>
        <span className="absolute text-xs font-mono font-bold text-white tabular-nums">
          {displayValue}
        </span>
      </div>
      <span className="text-[11px] text-slate-300 mt-1 text-center">{label}</span>
    </div>
  );
}

export function InteractiveRackView({
  racks,
  rackDevices,
  cableConnections,
  selectedRackIdInitial,
  initialViewMode,
  onUpdateRacks,
  onUpdateDevices,
  onAddConnection,
  onOpenFloorPlan,
  onNotify,
}: {
  racks: NetworkRack[];
  rackDevices: RackDevice[];
  cableConnections: CableConnection[];
  selectedRackIdInitial?: string;
  initialViewMode?: RackViewMode;
  onUpdateRacks: (next: NetworkRack[]) => void;
  onUpdateDevices: (next: RackDevice[]) => void;
  onAddConnection: (conn: CableConnection) => void;
  onOpenFloorPlan?: () => void;
  onNotify: (msg: string) => void;
}) {
  const [viewMode, setViewMode] = useState<RackViewMode>(initialViewMode ?? '3d');
  useEffect(() => {
    if (initialViewMode) setViewMode(initialViewMode);
  }, [initialViewMode]);

  const [selectedRackId, setSelectedRackId] = useState<string>(
    selectedRackIdInitial || racks[0]?.id || ''
  );
  const activeRack = racks.find((r) => r.id === selectedRackId) ?? racks[0];

  const [rackSide, setRackSide] = useState<'front' | 'rear'>('front');
  const [zoom, setZoom] = useState(1);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(
    rackDevices.find((d) => d.rackId === activeRack?.id)?.id ?? null
  );
  const [slideOutDeviceId, setSlideOutDeviceId] = useState<string | null>(null);
  const [selectedPort, setSelectedPort] = useState<DevicePort | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>(
    cableConnections[0]?.id ?? ''
  );

  // Add Device Modal
  const [showAddDevice, setShowAddDevice] = useState(false);
  const [devForm, setDevForm] = useState({
    name: '',
    type: 'switch' as RackDeviceType,
    manufacturer: 'GenericNet',
    model: 'Model-X',
    uStart: '5',
    uHeight: '1',
    powerDrawWatts: '120',
  });
  const [devError, setDevError] = useState('');

  // Add Cable Modal
  const [showAddCable, setShowAddCable] = useState(false);
  const [cableForm, setCableForm] = useState({
    cableCode: '',
    roomName: 'منطقة هندسة البرمجيات',
    roomJackCode: '',
    patchPanelPortLabel: 'PP-19',
    switchPortLabel: 'Gi1/0/19',
    vlanId: '20',
    vlanName: 'ENG_DEV_NET',
    endpointName: '',
  });
  const [cableError, setCableError] = useState('');

  // Add Custom Rack Modal (supports any U size)
  const [showAddRack, setShowAddRack] = useState(false);
  const [rackForm, setRackForm] = useState({
    code: '',
    nameAr: '',
    totalU: '27',
    widthMm: '800',
    depthMm: '1000',
    locationLabel: '',
  });
  const [rackError, setRackError] = useState('');

  const utilization = useMemo(
    () => (activeRack ? computeRackUtilization(activeRack, rackDevices) : null),
    [activeRack, rackDevices]
  );

  const telemetry = useMemo(
    () => (activeRack ? computeRackEnvironmentTelemetry(activeRack, rackDevices) : null),
    [activeRack, rackDevices]
  );

  const devicesInRack = useMemo(() => {
    if (!activeRack) return [];
    return rackDevices.filter(
      (d) =>
        d.rackId === activeRack.id &&
        (viewMode === '3d' || d.side === 'both' || d.side === rackSide)
    );
  }, [activeRack, rackDevices, rackSide, viewMode]);

  const selectedDevice =
    rackDevices.find((d) => d.id === selectedDeviceId && d.rackId === activeRack?.id) ??
    devicesInRack[0] ??
    null;

  const activeConnection =
    cableConnections.find((c) => c.id === selectedConnectionId) ??
    cableConnections[0] ??
    null;

  const cableTrace = useMemo(
    () => (activeConnection ? traceCablePath(activeConnection, rackDevices) : []),
    [activeConnection, rackDevices]
  );

  // Build top-to-bottom U rows for 2D Elevation
  const uRows = useMemo(() => {
    if (!activeRack) return [];
    const rows: {
      u: number;
      deviceStart?: RackDevice;
      coveredByDevice?: RackDevice;
      isReserved: boolean;
    }[] = [];

    for (let u = activeRack.totalU; u >= 1; u--) {
      const dev = devicesInRack.find(
        (d) => u >= d.uStart && u < d.uStart + d.uHeight
      );
      const isTopOfDevice = dev ? u === dev.uStart + dev.uHeight - 1 : false;
      rows.push({
        u,
        deviceStart: isTopOfDevice ? dev : undefined,
        coveredByDevice: dev && !isTopOfDevice ? dev : undefined,
        isReserved: !dev && activeRack.reservedUnits.includes(u),
      });
    }
    return rows;
  }, [activeRack, devicesInRack]);

  const handleAddDeviceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRack) return;
    if (!devForm.name.trim()) {
      setDevError('يرجى إدخال اسم الجهاز.');
      return;
    }
    const uStart = Number(devForm.uStart);
    const uHeight = Number(devForm.uHeight);
    const check = canPlaceDeviceInRack(activeRack, rackDevices, uStart, uHeight);
    if (!check.valid) {
      setDevError(check.reason ?? 'الموضع غير صالح داخل الراك.');
      return;
    }
    const created: RackDevice = {
      id: `rdev-${Date.now()}`,
      rackId: activeRack.id,
      name: devForm.name.trim(),
      type: devForm.type,
      manufacturer: devForm.manufacturer,
      model: devForm.model,
      serialNumber: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
      uStart,
      uHeight,
      side: 'front',
      status: 'normal',
      ipExample: '192.0.2.99',
      macExample: '02:00:00:99:01:01',
      powerDrawWatts: Number(devForm.powerDrawWatts) || 100,
      temperatureC: 31,
      warrantyUntil: '2029-01-01',
      documents: [],
      maintenanceNotes: 'جهاز مضاف حديثاً.',
      ports: Array.from({ length: devForm.type === 'switch' || devForm.type === 'patch_panel' ? 24 : 8 }, (_, idx) => ({
        id: `p-${Date.now()}-${idx}`,
        portNumber: idx + 1,
        label: devForm.type === 'patch_panel' ? `PP-${idx + 1}` : `P${idx + 1}`,
        portType: 'RJ45-1G',
        speedGbps: 1,
        status: idx < 4 ? 'up' : 'down',
        vlanId: 10,
      })),
    };
    onUpdateDevices([...rackDevices, created]);
    setSelectedDeviceId(created.id);
    setDevForm({ ...devForm, name: '' });
    setDevError('');
    setShowAddDevice(false);
    onNotify(`تم تركيب ${created.name} في الوحدة U${uStart}.`);
  };

  const handleAddRackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rackForm.code.trim() || !rackForm.nameAr.trim()) {
      setRackError('رمز الراك واسمه مطلوبان.');
      return;
    }
    const totalU = Math.min(52, Math.max(6, Number(rackForm.totalU) || 27));
    const created: NetworkRack = {
      id: `rack-${Date.now()}`,
      code: rackForm.code.trim(),
      nameAr: rackForm.nameAr.trim(),
      nameEn: rackForm.nameAr.trim(),
      totalU,
      widthMm: Number(rackForm.widthMm) || 800,
      depthMm: Number(rackForm.depthMm) || 1000,
      manufacturer: 'GenericCabinets',
      model: `Custom-${totalU}U`,
      serialNumber: `DEMO-RK-${Date.now().toString().slice(-4)}`,
      roomId: 'rm-srv',
      locationLabel: rackForm.locationLabel || 'غرفة السيرفرات الرئيسية',
      powerCapacityWatts: 4500,
      coolingInfo: 'تهوية قياسية موجهة',
      reservedUnits: [],
    };
    onUpdateRacks([...racks, created]);
    setSelectedRackId(created.id);
    setRackError('');
    setShowAddRack(false);
    onNotify(`تم إنشاء الراك ${created.code} بسعة ${totalU}U.`);
  };

  const handleAddCableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cableForm.cableCode.trim() || !cableForm.roomJackCode.trim() || !cableForm.endpointName.trim()) {
      setCableError('يرجى تعبئة رمز الكابل ونقطة الغرفة واسم الجهاز الطرفي.');
      return;
    }
    const created: CableConnection = {
      id: `cbl-${Date.now()}`,
      cableCode: cableForm.cableCode.trim(),
      cableType: 'Cat6A',
      colorHex: '#0284c7',
      roomId: 'rm-eng',
      roomName: cableForm.roomName,
      roomJackCode: cableForm.roomJackCode.trim(),
      patchPanelDeviceId: devicesInRack.find((d) => d.type === 'patch_panel')?.id ?? 'rdev-01',
      patchPanelPortLabel: cableForm.patchPanelPortLabel,
      switchDeviceId: devicesInRack.find((d) => d.type === 'switch')?.id ?? 'rdev-03',
      switchPortLabel: cableForm.switchPortLabel,
      vlanId: Number(cableForm.vlanId) || 20,
      vlanName: cableForm.vlanName,
      endpointName: cableForm.endpointName.trim(),
      endpointType: 'Workstation',
      status: 'connected',
      lengthMeters: 20,
    };
    onAddConnection(created);
    setSelectedConnectionId(created.id);
    setCableError('');
    setShowAddCable(false);
    onNotify(`تم تسجيل توصيلة الكابل ${created.cableCode}.`);
  };

  if (!activeRack || !utilization || !telemetry) {
    return (
      <EmptyState
        title="لا توجد خزانات راك مسجلة"
        description="ابدأ بإنشاء أول راك شبكي وتحديد عدد وحدات U والأبعاد."
        actionLabel="إضافة راك جديد"
        onAction={() => setShowAddRack(true)}
      />
    );
  }

  const envSensors = [
    {
      id: 'smoke',
      label: 'الحرارة والدخان',
      value: 'طبيعي',
      ok: true,
      icon: Flame,
    },
    {
      id: 'power',
      label: 'تغذية الطاقة',
      value: 'متصل',
      ok: true,
      icon: Zap,
    },
    {
      id: 'light',
      label: 'الإضاءة',
      value: 'نشط',
      ok: true,
      icon: Lightbulb,
    },
    {
      id: 'door',
      label: 'حساس الباب',
      value: 'مؤمّن',
      ok: true,
      icon: DoorClosed,
    },
    {
      id: 'water',
      label: 'تسرب المياه',
      value: telemetry.alertCounts.critical > 0 ? 'تحذير' : 'آمن',
      ok: telemetry.alertCounts.critical === 0,
      icon: Droplets,
    },
    {
      id: 'fire',
      label: 'نظام الإطفاء',
      value: 'جاهز',
      ok: true,
      icon: Shield,
    },
    {
      id: 'battery',
      label: 'البطارية',
      value: 'مشحونة',
      ok: true,
      icon: BatteryCharging,
    },
    {
      id: 'ups',
      label: 'وحدة UPS',
      value: devicesInRack.some((d) => d.type === 'ups') ? 'يعمل' : 'غير مركب',
      ok: devicesInRack.some((d) => d.type === 'ups'),
      icon: Power,
    },
    {
      id: 'cooling',
      label: 'التبريد',
      value: telemetry.avgTempC > 34 ? 'جهد عالٍ' : 'طبيعي',
      ok: telemetry.avgTempC <= 34,
      icon: Fan,
    },
    {
      id: 'pdu',
      label: 'موزع PDU',
      value: 'متزن',
      ok: true,
      icon: Activity,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Cyber Command Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#06152e] text-slate-100 px-4 py-3 rounded-xl border border-cyan-900/60 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="اختيار الراك"
            value={activeRack.id}
            onChange={(e) => {
              setSelectedRackId(e.target.value);
              setSelectedPort(null);
              setSlideOutDeviceId(null);
            }}
            className="rounded-lg bg-[#040d1e] border border-cyan-800/70 px-3 py-1.5 text-xs font-medium text-cyan-100"
          >
            {racks.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} — {r.nameAr} ({r.totalU}U)
              </option>
            ))}
          </select>

          {/* Primary View Mode Switcher */}
          <div className="flex flex-wrap items-center bg-[#040d1e] border border-cyan-900/70 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1.5 rounded-md cursor-pointer font-medium transition-colors ${
                viewMode === '3d'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              التوأم ثلاثي الأبعاد 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1.5 rounded-md cursor-pointer font-medium transition-colors ${
                viewMode === '2d'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              المخطط التفصيلي 2D والمنافذ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cabling')}
              className={`px-3 py-1.5 rounded-md cursor-pointer font-medium transition-colors ${
                viewMode === 'cabling'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              تتبع الكابلات والباتش بانل
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === '2d' && (
            <>
              <div className="flex items-center bg-[#040d1e] border border-cyan-900/70 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setRackSide('front')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    rackSide === 'front' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الأمامي
                </button>
                <button
                  type="button"
                  onClick={() => setRackSide('rear')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    rackSide === 'rear' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الخلفي
                </button>
              </div>

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                aria-label="تصغير الراك"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
                aria-label="تكبير الراك"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {onOpenFloorPlan && (
            <Button size="sm" variant="outline" onClick={onOpenFloorPlan}>
              <MapPin className="w-3.5 h-3.5" />
              <span>مخطط المقر</span>
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setShowAddDevice(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>تركيب جهاز</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowAddRack(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>راك مخصص</span>
          </Button>
        </div>
      </div>

      {/* MODE 1: 3D DIGITAL TWIN COMMAND COCKPIT */}
      {viewMode === '3d' && (
        <div className="rounded-2xl bg-[#040d1e] border border-cyan-900/50 p-4 text-slate-100 space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Column 1: Cabinet Metadata + Circular Resource Gauges */}
            <div className="xl:col-span-3 flex flex-col gap-4">
              {/* Cabinet Info Card */}
              <div className="rounded-xl bg-[#06152e] border border-cyan-900/60 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-cyan-900/50 pb-2.5">
                  <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5" />
                    <span>البيانات الأساسية للكابينة</span>
                  </h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-950 border border-cyan-700/60 text-cyan-200 tabular-nums">
                    {utilization.usedU}/{activeRack.totalU}U
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">رمز الكابينة</span>
                    <span className="font-mono text-white font-semibold">{activeRack.code}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">الموديل والأبعاد</span>
                    <span className="font-mono text-[11px] text-slate-200 tabular-nums">
                      {activeRack.widthMm}×{activeRack.depthMm}mm
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">حالة المراقبة</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      نشط ومراقب
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">حالة الكابينة</span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        telemetry.alertCounts.critical > 0
                          ? 'text-red-300'
                          : telemetry.alertCounts.warning > 0
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          telemetry.alertCounts.critical > 0
                            ? 'bg-red-500'
                            : telemetry.alertCounts.warning > 0
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                      />
                      {telemetry.alertCounts.critical > 0
                        ? 'تنبيه حرج'
                        : telemetry.alertCounts.warning > 0
                        ? 'تنبيه حراري'
                        : 'تشغيل مستقر'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">المنافذ النشطة</span>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {telemetry.activePorts} / {telemetry.totalPorts} UP
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">الربط الشبكي</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      متصل
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">الموقع</span>
                    <span className="text-slate-200 truncate max-w-[140px]">
                      {activeRack.locationLabel}
                    </span>
                  </div>
                </div>

                {/* Severity Alerts Counter Strip */}
                <div className="pt-2.5 border-t border-cyan-900/50 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">ملخص الحالات</span>
                  <div className="flex items-center gap-2.5 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-red-300" title="حرج">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      {telemetry.alertCounts.critical}
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300" title="تحذير">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      {telemetry.alertCounts.warning}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-300" title="صيانة">
                      <span className="w-2 h-2 rounded-full bg-sky-400" />
                      {telemetry.alertCounts.maintenance}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300" title="طبيعي">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      {telemetry.alertCounts.normal}
                    </span>
                  </div>
                </div>
              </div>

              {/* Compute & Resource Arc Gauges */}
              <div className="rounded-xl bg-[#06152e] border border-cyan-900/60 p-4 space-y-2.5 flex-1">
                <h3 className="text-xs font-bold text-cyan-300 border-b border-cyan-900/50 pb-2 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>مؤشرات الحوسبة والموارد</span>
                </h3>
                <CircularResourceGauge
                  label="المعالج (CPU)"
                  percent={telemetry.cpuPercent}
                  subline1={`متاح ${Number((telemetry.cpuTotalGhz - telemetry.cpuUsedGhz).toFixed(1))} GHz`}
                  subline2={`${telemetry.cpuUsedGhz} / ${telemetry.cpuTotalGhz} GHz`}
                  color="#f59e0b"
                />
                <CircularResourceGauge
                  label="الذاكرة (Memory)"
                  percent={telemetry.memPercent}
                  subline1={`متاح ${Number((telemetry.memTotalGb - telemetry.memUsedGb).toFixed(1))} GB`}
                  subline2={`${telemetry.memUsedGb} / ${telemetry.memTotalGb} GB`}
                  color="#38bdf8"
                />
                <CircularResourceGauge
                  label="التخزين (Storage)"
                  percent={telemetry.storagePercent}
                  subline1={`متاح ${Number((telemetry.storageTotalTb - telemetry.storageUsedTb).toFixed(1))} TB`}
                  subline2={`${telemetry.storageUsedTb} / ${telemetry.storageTotalTb} TB`}
                  color="#2dd4bf"
                />
              </div>
            </div>

            {/* Column 2: 3D Open-Frame Rack Stage + Selected Device Quick Action Bar */}
            <div className="xl:col-span-6 flex flex-col gap-3">
              <Rack3DView
                rack={activeRack}
                devices={rackDevices}
                selectedDeviceId={selectedDevice?.id ?? null}
                slideOutDeviceId={slideOutDeviceId}
                onSelectDevice={(dev) => {
                  setSelectedDeviceId(dev.id);
                  setSelectedPort(null);
                }}
                onToggleSlideOut={(id) =>
                  setSlideOutDeviceId((prev) => (prev === id ? null : id))
                }
              />

              {selectedDevice && (
                <div className="rounded-xl bg-[#06152e] border border-cyan-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-cyan-950/90 border border-cyan-700/60 flex items-center justify-center shrink-0">
                      <HardDrive className="w-4 h-4 text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {selectedDevice.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        U{selectedDevice.uStart}
                        {selectedDevice.uHeight > 1
                          ? `-U${selectedDevice.uStart + selectedDevice.uHeight - 1}`
                          : ''}{' '}
                        · {selectedDevice.manufacturer} {selectedDevice.model} ·{' '}
                        {selectedDevice.ipExample ?? 'No IP'} · {selectedDevice.powerDrawWatts}W
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(selectedDevice.type === 'server' ||
                      selectedDevice.type === 'storage' ||
                      selectedDevice.type === 'nvr') && (
                      <button
                        type="button"
                        onClick={() =>
                          setSlideOutDeviceId((prev) =>
                            prev === selectedDevice.id ? null : selectedDevice.id
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                          slideOutDeviceId === selectedDevice.id
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-[#040d1e] border-cyan-800 text-cyan-200 hover:border-cyan-400'
                        }`}
                      >
                        <MoveHorizontal className="w-3.5 h-3.5" />
                        <span>
                          {slideOutDeviceId === selectedDevice.id ? 'إدخال الوحدة' : 'سحب للخارج'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setViewMode('2d')}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Network className="w-3.5 h-3.5" />
                      <span>فحص المنافذ 2D ({selectedDevice.ports.length})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Column 3: Environment Sensors Matrix (10 tiles) + Dynamic Telemetry Dials (4 rings) */}
            <div className="xl:col-span-3 flex flex-col gap-4">
              {/* 10 Environment Sensor Tiles */}
              <div className="rounded-xl bg-[#06152e] border border-cyan-900/60 p-4 space-y-3">
                <h3 className="text-xs font-bold text-cyan-300 border-b border-cyan-900/50 pb-2 flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5" />
                  <span>مصفوفة بيئة الكابينة</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {envSensors.map((sensor) => {
                    const Icon = sensor.icon;
                    return (
                      <div
                        key={sensor.id}
                        className="flex items-center gap-2 p-2 rounded-lg bg-[#041024] border border-cyan-900/50"
                      >
                        <div className="w-7 h-7 rounded-md bg-cyan-950/90 border border-cyan-800/60 flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5 text-cyan-300" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-300 truncate">{sensor.label}</div>
                          <div className="flex items-center gap-1 text-[10px] font-medium">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                sensor.ok ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                            />
                            <span className={sensor.ok ? 'text-emerald-300' : 'text-amber-300'}>
                              {sensor.value}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 Dynamic Circular Telemetry Dials */}
              <div className="rounded-xl bg-[#06152e] border border-cyan-900/60 p-4 space-y-3 flex-1">
                <h3 className="text-xs font-bold text-cyan-300 border-b border-cyan-900/50 pb-2 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  <span>القياسات الديناميكية</span>
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <CircularTelemetryDial
                    label="درجة الحرارة"
                    displayValue={`${telemetry.avgTempC}°C`}
                    percent={Math.min(100, Math.round((telemetry.avgTempC / 50) * 100))}
                    color={telemetry.avgTempC > 34 ? '#f59e0b' : '#38bdf8'}
                  />
                  <CircularTelemetryDial
                    label="نسبة الرطوبة"
                    displayValue={`${telemetry.humidityPercent}%`}
                    percent={telemetry.humidityPercent}
                    color="#0ea5e9"
                  />
                  <CircularTelemetryDial
                    label="كفاءة التبريد"
                    displayValue={`${telemetry.efficiencyPercent}%`}
                    percent={telemetry.efficiencyPercent}
                    color="#2dd4bf"
                  />
                  <CircularTelemetryDial
                    label="حمل الطاقة"
                    displayValue={`${telemetry.powerLoadPercent}%`}
                    percent={telemetry.powerLoadPercent}
                    color="#f59e0b"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: 2D PRECISION ELEVATION & PORT INSPECTOR */}
      {viewMode === '2d' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left: Rack Structural Metadata & Legend */}
          <div className="xl:col-span-3 space-y-4">
            <Card variant="technical" className="space-y-3" padding="p-4">
              <h3 className="text-xs font-semibold text-sky-400">مواصفات هيكل الراك</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">السعة الكلية</span>
                  <span className="font-mono tabular-nums">{activeRack.totalU}U</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">الأبعاد (عرض × عمق)</span>
                  <span className="font-mono tabular-nums">
                    {activeRack.widthMm} × {activeRack.depthMm} mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">الشركة والموديل</span>
                  <span className="font-mono">
                    {activeRack.manufacturer} / {activeRack.model}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">الرقم التسلسلي</span>
                  <span className="font-mono">{activeRack.serialNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">الموقع</span>
                  <span>{activeRack.locationLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">التبريد</span>
                  <span>{activeRack.coolingInfo}</span>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">استغلال وحدات U</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    {utilization.usedU} مستخدم · {utilization.emptyU} متاح ({utilization.utilizationPercent}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-500"
                    style={{ width: `${utilization.utilizationPercent}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs pt-1">
                  <span className="text-slate-400">استهلاك الطاقة</span>
                  <span className="font-mono tabular-nums">
                    {utilization.totalPowerWatts}W / {activeRack.powerCapacityWatts}W (
                    {utilization.powerUtilizationPercent}%)
                  </span>
                </div>
              </div>
            </Card>

            <Card variant="technical" className="space-y-2.5" padding="p-4">
              <h4 className="text-xs font-semibold text-slate-300">دليل حالات الوحدات</h4>
              <div className="space-y-1.5">
                {(Object.keys(STATUS_META) as RackStatus[]).map((st) => (
                  <div key={st} className="flex items-center gap-2 text-xs">
                    <span className={`w-2.5 h-2.5 rounded-sm ${STATUS_META[st].led}`} />
                    <span className="text-slate-300">{STATUS_META[st].labelAr}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Center: Precision Data-Center Rack Chassis */}
          <div className="xl:col-span-5 flex justify-center bg-[#080d1a] border border-slate-800 rounded-xl p-4 overflow-auto max-h-[760px]">
            <div
              data-testid="interactive-rack-chassis"
              className="w-full max-w-[460px] border-4 border-slate-700 rounded-lg bg-[#0b1120] p-2.5 shadow-2xl origin-top transition-transform"
              style={{ transform: `scale(${zoom})` }}
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 mb-2 bg-slate-900 rounded border border-slate-800 text-[11px] font-mono text-slate-300">
                <span>{activeRack.code}</span>
                <span className="text-cyan-300">
                  {rackSide === 'front' ? 'FRONT ELEVATION' : 'REAR ELEVATION'}
                </span>
                <span>{activeRack.totalU}U</span>
              </div>

              <div className="space-y-0.5">
                {uRows.map((row) => {
                  if (row.coveredByDevice) return null;

                  if (row.deviceStart) {
                    const dev = row.deviceStart;
                    const meta = STATUS_META[dev.status];
                    const isSel = selectedDevice?.id === dev.id;
                    const isSlid = slideOutDeviceId === dev.id;
                    const heightPx = Math.max(30, dev.uHeight * 28 + (dev.uHeight - 1) * 2);

                    return (
                      <div
                        key={`u-${row.u}`}
                        onClick={() => {
                          setSelectedDeviceId(dev.id);
                          setSelectedPort(null);
                        }}
                        style={{ minHeight: `${heightPx}px` }}
                        className={`w-full flex flex-col justify-center gap-1.5 px-2.5 py-1.5 rounded border text-start transition-all cursor-pointer ${
                          meta.bg
                        } ${
                          isSel
                            ? 'ring-2 ring-cyan-400 border-cyan-400'
                            : meta.border
                        } ${isSlid ? 'translate-x-2 border-emerald-400' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-slate-400 w-9 shrink-0 tabular-nums">
                              U{dev.uStart}
                              {dev.uHeight > 1 ? `-${dev.uStart + dev.uHeight - 1}` : ''}
                            </span>
                            <span className={`w-2 h-2 rounded-full shrink-0 ${meta.led}`} />
                            <div className="truncate">
                              <span className="text-xs font-medium text-white block truncate">
                                {dev.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {DEVICE_TYPE_LABEL[dev.type]}
                                {dev.ipExample ? ` · ${dev.ipExample}` : ''}
                              </span>
                            </div>
                          </div>

                          {isSlid && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-900/80 text-emerald-200 border border-emerald-600/60 shrink-0">
                              SLID OUT
                            </span>
                          )}
                        </div>

                        {/* Realistic Front-Plate Hardware Detail */}
                        {rackSide === 'front' && dev.type === 'patch_panel' && (
                          <div className="grid grid-cols-4 gap-1.5 ps-9">
                            {[0, 6, 12, 18].map((bankStart) => (
                              <div
                                key={bankStart}
                                className="flex items-center justify-between bg-slate-950/90 border border-slate-800 rounded px-1 py-0.5"
                              >
                                {Array.from({ length: 6 }, (_, i) => {
                                  const port = dev.ports[bankStart + i];
                                  return (
                                    <button
                                      key={i}
                                      type="button"
                                      title={port?.label ?? `P${bankStart + i + 1}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedDeviceId(dev.id);
                                        if (port) setSelectedPort(port);
                                      }}
                                      className={`w-2 h-2.5 rounded-[1px] cursor-pointer ${
                                        port?.status === 'up'
                                          ? 'bg-emerald-400'
                                          : port?.status === 'warning'
                                          ? 'bg-amber-400'
                                          : 'bg-slate-700 hover:bg-slate-500'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        )}

                        {rackSide === 'front' && dev.type === 'switch' && (
                          <div className="flex items-center justify-between gap-2 ps-9">
                            <div className="grid grid-cols-12 gap-0.5 bg-slate-950/90 border border-slate-800 rounded p-1 flex-1">
                              {Array.from({ length: Math.min(24, dev.ports.length) }, (_, idx) => {
                                const port = dev.ports[idx];
                                return (
                                  <button
                                    key={port.id}
                                    type="button"
                                    title={`${port.label} (${port.status})`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedDeviceId(dev.id);
                                      setSelectedPort(port);
                                    }}
                                    className={`w-2 h-2 rounded-[1px] cursor-pointer ${
                                      port.status === 'up'
                                        ? 'bg-emerald-400'
                                        : port.status === 'warning'
                                        ? 'bg-amber-400'
                                        : 'bg-slate-700 hover:bg-slate-500'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                            <span className="text-[9px] font-mono text-cyan-400 shrink-0">SFP+</span>
                          </div>
                        )}

                        {rackSide === 'front' &&
                          (dev.type === 'server' || dev.type === 'storage' || dev.type === 'nvr') && (
                            <div className="grid grid-cols-8 gap-1 ps-9">
                              {Array.from({ length: 8 }, (_, b) => (
                                <div
                                  key={b}
                                  className="h-3 rounded-[2px] bg-slate-950 border border-slate-700 flex items-center justify-end px-0.5"
                                >
                                  <span
                                    className={`w-1 h-1.5 rounded-full ${
                                      b === 7 && dev.status === 'warning'
                                        ? 'bg-amber-400'
                                        : 'bg-cyan-400'
                                    }`}
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                        {rackSide === 'rear' && (
                          <div className="flex items-center justify-between ps-9 text-[10px] font-mono text-slate-400">
                            <span>PSU A/B: Active</span>
                            <span>{dev.powerDrawWatts}W Rear Exhaust</span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Empty or Reserved U slot
                  const slotStatus: RackStatus = row.isReserved ? 'reserved' : 'empty';
                  const meta = STATUS_META[slotStatus];
                  return (
                    <div
                      key={`u-${row.u}`}
                      className={`h-[26px] flex items-center justify-between px-2.5 rounded border text-[10px] font-mono ${meta.bg} ${meta.border} text-slate-500`}
                    >
                      <span className="tabular-nums">U{row.u}</span>
                      <span>{row.isReserved ? 'محجوز (Reserved)' : 'مساحة فارغة (Empty U)'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Device Inspector & Port Inspector */}
          <div className="xl:col-span-4 space-y-4">
            {selectedDevice ? (
              <Card className="space-y-4" padding="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono text-sky-600">
                      DEVICE INSPECTOR · U{selectedDevice.uStart}
                      {selectedDevice.uHeight > 1
                        ? `–U${selectedDevice.uStart + selectedDevice.uHeight - 1}`
                        : ''}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedDevice.name}
                    </h3>
                  </div>
                  <StatusLabel
                    status={
                      selectedDevice.status === 'warning'
                        ? 'warning'
                        : selectedDevice.status === 'critical'
                        ? 'critical'
                        : selectedDevice.status === 'maintenance'
                        ? 'info'
                        : 'normal'
                    }
                    label={STATUS_META[selectedDevice.status].labelAr}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 block">الشركة والموديل</span>
                    <span className="font-medium">
                      {selectedDevice.manufacturer} · {selectedDevice.model}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 block">الرقم التسلسلي</span>
                    <span className="font-mono">{selectedDevice.serialNumber}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 block">IP / MAC (تجريبي)</span>
                    <span className="font-mono text-[11px]">
                      {selectedDevice.ipExample ?? 'N/A'} · {selectedDevice.macExample ?? 'N/A'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 block">الطاقة والحرارة</span>
                    <span className="font-mono tabular-nums">
                      {selectedDevice.powerDrawWatts}W
                      {selectedDevice.temperatureC ? ` · ${selectedDevice.temperatureC}°C` : ''}
                    </span>
                  </div>
                </div>

                {(selectedDevice.type === 'server' ||
                  selectedDevice.type === 'storage' ||
                  selectedDevice.type === 'nvr') && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      setSlideOutDeviceId((prev) =>
                        prev === selectedDevice.id ? null : selectedDevice.id
                      )
                    }
                  >
                    <MoveHorizontal className="w-3.5 h-3.5" />
                    <span>
                      {slideOutDeviceId === selectedDevice.id
                        ? 'إرجاع السيرفر داخل الراك'
                        : 'سحب السيرفر على القضبان (Slide-Out)'}
                    </span>
                  </Button>
                )}

                <div className="text-xs space-y-1.5">
                  {selectedDevice.vlanSummary && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">الشبكات الافتراضية VLAN</span>
                      <span className="font-mono">{selectedDevice.vlanSummary}</span>
                    </div>
                  )}
                  {selectedDevice.poeBudgetWatts !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">ميزانية PoE</span>
                      <span className="font-mono">{selectedDevice.poeBudgetWatts}W</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">الضمان سارٍ حتى</span>
                    <span className="font-mono">{selectedDevice.warrantyUntil}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 pt-1">
                    <Wrench className="w-3.5 h-3.5 inline me-1 text-slate-400" />
                    {selectedDevice.maintenanceNotes}
                  </p>
                </div>

                {/* Port Matrix & Port Inspector */}
                {selectedDevice.ports.length > 0 && (
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        مصفوفة المنافذ (Port Inspector)
                      </span>
                      <span className="text-slate-500 font-mono">
                        {selectedDevice.ports.filter((p) => p.status === 'up').length}/
                        {selectedDevice.ports.length} Up
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {selectedDevice.ports.map((port) => {
                        const isP = selectedPort?.id === port.id;
                        const colorClass =
                          port.status === 'up'
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                            : port.status === 'warning'
                            ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500';
                        return (
                          <button
                            key={port.id}
                            type="button"
                            onClick={() => setSelectedPort(port)}
                            className={`px-1.5 py-1.5 rounded border text-[10px] font-mono text-center cursor-pointer transition-all ${colorClass} ${
                              isP ? 'ring-2 ring-sky-500 font-bold' : ''
                            }`}
                          >
                            {port.portNumber}
                          </button>
                        );
                      })}
                    </div>

                    {selectedPort && (
                      <div
                        data-testid="port-inspector-panel"
                        className="p-3 rounded-lg bg-[#0f172a] text-slate-200 text-xs space-y-1.5 border border-slate-700"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-sky-400">
                            {selectedPort.label} ({selectedPort.portType})
                          </span>
                          <span className="font-mono">{selectedPort.speedGbps} Gbps</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-[11px]">
                          <span>الحالة: {selectedPort.status.toUpperCase()}</span>
                          <span>VLAN: {selectedPort.vlanId ?? '—'}</span>
                          <span>PoE: {selectedPort.poeWatts ?? 0}W</span>
                          <span>الكابل: {selectedPort.cableId ?? 'غير متصل'}</span>
                        </div>
                        {selectedPort.connectedDeviceName && (
                          <div className="pt-1 border-t border-slate-800 text-[11px] text-emerald-300">
                            متصل بـ: {selectedPort.connectedDeviceName} (
                            {selectedPort.connectedPortLabel})
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            ) : (
              <EmptyState
                title="اختر جهازاً داخل الراك"
                description="انقر على أي وحدة في الراك لاستعراض مواصفات الجهاز ومنافذه."
              />
            )}
          </div>
        </div>
      )}

      {/* MODE 3: PATCH PANEL & END-TO-END CABLE TRACE EXPLORER */}
      {viewMode === 'cabling' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Cable className="w-4 h-4 text-sky-600" />
                <span>مستكشف مسار الكابلات والباتش بانل (Patch Panel & Cable Trace)</span>
              </h3>
              <p className="text-xs text-slate-500">
                استكشاف المسار الكامل: Room Jack → Patch Panel Port → Switch Port → VLAN → Endpoint
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setShowAddCable(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>تسجيل توصيلة كابل</span>
            </Button>
          </div>

          {activeConnection && (
            <div className="p-4 rounded-xl bg-[#0b1120] border border-slate-800 text-slate-100">
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="font-mono text-sky-400">
                  {activeConnection.cableCode} · {activeConnection.cableType} ·{' '}
                  {activeConnection.lengthMeters}m
                </span>
                <span
                  className={
                    activeConnection.status === 'degraded' ? 'text-amber-400' : 'text-emerald-400'
                  }
                >
                  {activeConnection.status === 'degraded' ? 'إشارة متدهورة' : 'متصل وسليم'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                {cableTrace.map((hop, idx) => (
                  <div
                    key={hop.stage}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-700/80 relative"
                  >
                    <span className="text-[10px] font-mono text-slate-400 block">
                      0{idx + 1}. {hop.stage.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-semibold text-white block mt-0.5 truncate">
                      {hop.label}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5 truncate">
                      {hop.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-3 text-start">الكابل</th>
                  <th className="py-2 px-3 text-start">نقطة الغرفة</th>
                  <th className="py-2 px-3 text-start">منفذ الباتش بانل</th>
                  <th className="py-2 px-3 text-start">منفذ السويتش</th>
                  <th className="py-2 px-3 text-start">VLAN</th>
                  <th className="py-2 px-3 text-start">الجهاز الطرفي</th>
                  <th className="py-2 px-3 text-start">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cableConnections.map((conn) => (
                  <tr
                    key={conn.id}
                    onClick={() => setSelectedConnectionId(conn.id)}
                    className={`cursor-pointer ${
                      conn.id === activeConnection?.id
                        ? 'bg-sky-50 dark:bg-sky-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-semibold">{conn.cableCode}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono">{conn.roomJackCode}</span> · {conn.roomName}
                    </td>
                    <td className="py-2.5 px-3 font-mono">{conn.patchPanelPortLabel}</td>
                    <td className="py-2.5 px-3 font-mono">{conn.switchPortLabel}</td>
                    <td className="py-2.5 px-3 font-mono">
                      VLAN {conn.vlanId} ({conn.vlanName})
                    </td>
                    <td className="py-2.5 px-3">{conn.endpointName}</td>
                    <td className="py-2.5 px-3">
                      <StatusLabel
                        status={conn.status === 'degraded' ? 'warning' : 'normal'}
                        label={conn.status === 'degraded' ? 'تدهور إشارة' : 'متصل'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modals */}
      <Modal
        open={showAddDevice}
        onClose={() => setShowAddDevice(false)}
        title="تركيب جهاز داخل الراك"
      >
        <form onSubmit={handleAddDeviceSubmit} className="space-y-4">
          <Input
            label="اسم الجهاز"
            required
            value={devForm.name}
            onChange={(e) => setDevForm({ ...devForm, name: e.target.value })}
            error={devError}
            placeholder="مثال: Branch Access Switch 24P"
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="نوع الجهاز"
              value={devForm.type}
              onChange={(e) =>
                setDevForm({ ...devForm, type: e.target.value as RackDeviceType })
              }
              options={Object.entries(DEVICE_TYPE_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <Input
              label="الاستهلاك الكهربائي (W)"
              type="number"
              value={devForm.powerDrawWatts}
              onChange={(e) => setDevForm({ ...devForm, powerDrawWatts: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="موضع البداية (U Start)"
              type="number"
              min={1}
              max={activeRack.totalU}
              value={devForm.uStart}
              onChange={(e) => setDevForm({ ...devForm, uStart: e.target.value })}
            />
            <Input
              label="الارتفاع (U Height)"
              type="number"
              min={1}
              max={12}
              value={devForm.uHeight}
              onChange={(e) => setDevForm({ ...devForm, uHeight: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAddDevice(false)}>
              إلغاء
            </Button>
            <Button type="submit">تركيب الجهاز</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showAddRack}
        onClose={() => setShowAddRack(false)}
        title="إضافة راك بمواصفات مخصصة"
      >
        <form onSubmit={handleAddRackSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="رمز الراك"
              required
              value={rackForm.code}
              onChange={(e) => setRackForm({ ...rackForm, code: e.target.value })}
              error={rackError}
              placeholder="RK-LAB-03"
            />
            <Input
              label="الاسم"
              required
              value={rackForm.nameAr}
              onChange={(e) => setRackForm({ ...rackForm, nameAr: e.target.value })}
              placeholder="راك مختبر الشبكات"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input
              label="عدد وحدات U"
              type="number"
              min={6}
              max={52}
              value={rackForm.totalU}
              onChange={(e) => setRackForm({ ...rackForm, totalU: e.target.value })}
            />
            <Input
              label="العرض (mm)"
              type="number"
              value={rackForm.widthMm}
              onChange={(e) => setRackForm({ ...rackForm, widthMm: e.target.value })}
            />
            <Input
              label="العمق (mm)"
              type="number"
              value={rackForm.depthMm}
              onChange={(e) => setRackForm({ ...rackForm, depthMm: e.target.value })}
            />
          </div>
          <Input
            label="الموقع"
            value={rackForm.locationLabel}
            onChange={(e) => setRackForm({ ...rackForm, locationLabel: e.target.value })}
            placeholder="الطابق 1 · غرفة الاختبار"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAddRack(false)}>
              إلغاء
            </Button>
            <Button type="submit">إنشاء الراك</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showAddCable}
        onClose={() => setShowAddCable(false)}
        title="تسجيل توصيلة كابل جديدة"
      >
        <form onSubmit={handleAddCableSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="رمز الكابل"
              required
              value={cableForm.cableCode}
              onChange={(e) => setCableForm({ ...cableForm, cableCode: e.target.value })}
              error={cableError}
              placeholder="CBL-119"
            />
            <Input
              label="نقطة الغرفة (Room Jack)"
              required
              value={cableForm.roomJackCode}
              onChange={(e) => setCableForm({ ...cableForm, roomJackCode: e.target.value })}
              placeholder="RJ-119"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="منفذ الباتش بانل"
              value={cableForm.patchPanelPortLabel}
              onChange={(e) =>
                setCableForm({ ...cableForm, patchPanelPortLabel: e.target.value })
              }
            />
            <Input
              label="منفذ السويتش"
              value={cableForm.switchPortLabel}
              onChange={(e) => setCableForm({ ...cableForm, switchPortLabel: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="رقم VLAN"
              type="number"
              value={cableForm.vlanId}
              onChange={(e) => setCableForm({ ...cableForm, vlanId: e.target.value })}
            />
            <Input
              label="الجهاز الطرفي (Endpoint)"
              required
              value={cableForm.endpointName}
              onChange={(e) => setCableForm({ ...cableForm, endpointName: e.target.value })}
              placeholder="WS-ENG-19"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAddCable(false)}>
              إلغاء
            </Button>
            <Button type="submit">حفظ التوصيلة</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
