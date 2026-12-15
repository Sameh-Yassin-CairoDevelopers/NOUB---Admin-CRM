import type { VlanDefinition } from '../types/crm';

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

export interface ExtraHardwareInfo {
  title: string;
  subtitle: string;
  detail: string;
  statusNote?: string;
}
