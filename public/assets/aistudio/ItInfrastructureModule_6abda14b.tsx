import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Server,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { BarChart, PieChart } from '../../shared/components/Charts';
import { DataGrid, DataGridColumn } from '../../shared/components/DataGrid';
import {
  Button,
  Card,
  Drawer,
  Input,
  KpiCard,
  Modal,
  Select,
  StatusLabel,
  Tabs,
} from '../../shared/components/DesignSystem';
import {
  CableConnection,
  IntegrationSecretEntry,
  ItAsset,
  LanguageCode,
  NetworkRack,
  RackDevice,
} from '../../types/platform';
import { InteractiveRackView } from './InteractiveRackView';

const CATEGORY_LABEL: Record<ItAsset['category'], string> = {
  workstation: 'محطة عمل / كمبيوتر',
  server: 'خادم (Server)',
  storage: 'وحدة تخزين',
  switch: 'سويتش شبكة',
  router: 'راوتر',
  access_point: 'نقطة Wi-Fi',
  printer: 'طابعة',
  camera: 'كاميرا مراقبة',
  voip: 'اتصالات VoIP',
  license: 'ترخيص برمجي',
  subscription: 'اشتراك خدمة تقنية',
  isp: 'مزود إنترنت واتصالات',
  domain: 'دومين وشهادة SSL',
};

export function ItInfrastructureModule({
  lang,
  assets,
  secrets,
  racks,
  rackDevices,
  cableConnections,
  initialSubView,
  initialRackId,
  onUpdateAssets,
  onUpdateRacks,
  onUpdateRackDevices,
  onAddConnection,
  onOpenFloorPlan,
  onNotify,
}: {
  lang: LanguageCode;
  assets: ItAsset[];
  secrets: IntegrationSecretEntry[];
  racks: NetworkRack[];
  rackDevices: RackDevice[];
  cableConnections: CableConnection[];
  initialSubView?: string;
  initialRackId?: string;
  onUpdateAssets: (next: ItAsset[]) => void;
  onUpdateRacks: (next: NetworkRack[]) => void;
  onUpdateRackDevices: (next: RackDevice[]) => void;
  onAddConnection: (conn: CableConnection) => void;
  onOpenFloorPlan?: () => void;
  onNotify: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'overview' | 'rack' | 'services'>(
    initialSubView === 'rack' || initialSubView === 'cabling'
      ? 'rack'
      : initialSubView === 'services'
      ? 'services'
      : 'overview'
  );

  React.useEffect(() => {
    setTab(
      initialSubView === 'rack' || initialSubView === 'cabling'
        ? 'rack'
        : initialSubView === 'services'
        ? 'services'
        : 'overview'
    );
  }, [initialSubView]);
  const [selectedAsset, setSelectedAsset] = useState<ItAsset | null>(null);
  const [revealedSecretIds, setRevealedSecretIds] = useState<Set<string>>(new Set());
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [assetForm, setAssetForm] = useState({
    assetTag: '',
    nameAr: '',
    category: 'workstation' as ItAsset['category'],
    manufacturer: 'GenericTech',
    model: 'Series-1',
    locationCode: 'F1-ENG',
    assignedTo: 'فريق التطوير',
  });
  const [formError, setFormError] = useState('');

  const handleCreateAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.assetTag.trim() || !assetForm.nameAr.trim()) {
      setFormError('رمز الأصل واسمه مطلوبان.');
      return;
    }
    const created: ItAsset = {
      id: `ast-${Date.now()}`,
      assetTag: assetForm.assetTag.trim(),
      category: assetForm.category,
      nameAr: assetForm.nameAr.trim(),
      nameEn: assetForm.nameAr.trim(),
      manufacturer: assetForm.manufacturer,
      model: assetForm.model,
      serialNumber: `DEMO-${Date.now().toString().slice(-5)}`,
      locationCode: assetForm.locationCode,
      assignedTo: assetForm.assignedTo,
      ipExample: '192.0.2.150',
      macExample: '02:00:00:aa:bb:10',
      warrantyUntil: '2028-12-31',
      status: 'normal',
      lifecycleStage: 'deployed',
      maintenanceLogs: [],
    };
    onUpdateAssets([created, ...assets]);
    setAssetForm({ ...assetForm, assetTag: '', nameAr: '' });
    setFormError('');
    setShowAddAsset(false);
    onNotify(`تم تسجيل الأصل ${created.assetTag}.`);
  };

  const columns: DataGridColumn<ItAsset>[] = [
    { key: 'assetTag', label: 'رمز الأصل' },
    {
      key: 'nameAr',
      label: 'الاسم',
      render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.nameAr}</span>,
    },
    {
      key: 'category',
      label: 'التصنيف',
      render: (r) => CATEGORY_LABEL[r.category],
    },
    { key: 'locationCode', label: 'الموقع' },
    { key: 'assignedTo', label: 'المسؤول' },
    { key: 'ipExample', label: 'IP (تجريبي)' },
    {
      key: 'status',
      label: 'الحالة',
      render: (r) => (
        <StatusLabel
          status={
            r.status === 'warning'
              ? 'warning'
              : r.status === 'critical'
              ? 'critical'
              : 'normal'
          }
          label={r.status === 'warning' ? 'تحذير' : r.status === 'critical' ? 'حرج' : 'سليم'}
        />
      ),
    },
  ];

  const warningCount = assets.filter((a) => a.status === 'warning' || a.status === 'critical').length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title={lang === 'ar' ? 'إجمالي أصول IT' : 'Total IT Assets'}
          value={assets.length}
          subtitle="أجهزة · شبكات · تراخيص"
          icon={<Server className="w-4 h-4" />}
        />
        <KpiCard
          title={lang === 'ar' ? 'أجهزة داخل الراك' : 'Rack-Mounted Devices'}
          value={rackDevices.length}
          subtitle={`موزعة على ${racks.length} خزانات راك`}
        />
        <KpiCard
          title={lang === 'ar' ? 'مسارات الكابلات الموثقة' : 'Documented Cables'}
          value={cableConnections.length}
          subtitle="Jack → Patch → Switch → Endpoint"
        />
        <KpiCard
          title={lang === 'ar' ? 'تنبيهات الصيانة والحالة' : 'Health Warnings'}
          value={warningCount}
          subtitle="تتطلب مراجعة فنية"
          trend={{ label: warningCount > 0 ? 'مراقبة نشطة' : 'مستقر', positive: warningCount === 0 }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          activeTab={tab}
          onChange={(id) => setTab(id as 'overview' | 'rack' | 'services')}
          tabs={[
            { id: 'overview', label: 'سجل الأصول والأجهزة', count: assets.length },
            { id: 'rack', label: 'الراك التفاعلي والمنافذ والباتش بانل', count: racks.length },
            { id: 'services', label: 'التراخيص والأسرار والضمانات', count: secrets.length },
          ]}
        />
        {tab === 'overview' && (
          <Button size="sm" onClick={() => setShowAddAsset(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>تسجيل أصل تقني</span>
          </Button>
        )}
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <h3 className="text-sm font-semibold mb-3">توزيع الأصول حسب الحالة</h3>
              <PieChart
                data={[
                  {
                    label: 'سليم',
                    value: assets.filter((a) => a.status === 'normal').length,
                    color: '#16a34a',
                  },
                  {
                    label: 'تحذير / صيانة',
                    value: assets.filter((a) => a.status !== 'normal').length,
                    color: '#d97706',
                  },
                ]}
              />
            </Card>
            <Card>
              <h3 className="text-sm font-semibold mb-3">أحمال الطاقة حسب الراك (Watts)</h3>
              <BarChart
                unit="W"
                data={racks.map((rk) => ({
                  label: rk.code,
                  value: rackDevices
                    .filter((d) => d.rackId === rk.id)
                    .reduce((s, d) => s + d.powerDrawWatts, 0),
                  secondaryValue: rk.powerCapacityWatts,
                  color: '#0284c7',
                }))}
              />
            </Card>
          </div>

          <DataGrid
            gridId="it-assets-grid"
            columns={columns}
            rows={assets}
            filterKey="status"
            filterOptions={[
              { value: 'normal', label: 'سليم' },
              { value: 'warning', label: 'تحذير' },
              { value: 'maintenance', label: 'صيانة' },
            ]}
            searchPlaceholder="ابحث برمز الأصل أو IP أو المسؤول..."
            onRowClick={(row) => setSelectedAsset(row)}
            onCreateNew={() => setShowAddAsset(true)}
          />
        </div>
      )}

      {tab === 'rack' && (
        <InteractiveRackView
          racks={racks}
          rackDevices={rackDevices}
          cableConnections={cableConnections}
          selectedRackIdInitial={initialRackId}
          initialViewMode={initialSubView === 'cabling' ? 'cabling' : undefined}
          onUpdateRacks={onUpdateRacks}
          onUpdateDevices={onUpdateRackDevices}
          onAddConnection={onAddConnection}
          onOpenFloorPlan={onOpenFloorPlan}
          onNotify={onNotify}
        />
      )}

      {tab === 'services' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-sky-600" />
                <span>خزنة مفاتيح وتكامل الخدمات (مخفية افتراضياً)</span>
              </h3>
              <span className="text-xs text-slate-500">محاكاة إخفاء الأسرار</span>
            </div>
            <div className="space-y-2.5">
              {secrets.map((sec) => {
                const shown = revealedSecretIds.has(sec.id);
                return (
                  <div
                    key={sec.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {sec.serviceName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        {sec.keyIdentifier}:{' '}
                        {shown ? 'DEMO-MASKED-PREVIEW-ONLY' : sec.maskedValue}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {sec.environment} · {sec.ownerTeam} · آخر تدوير: {sec.lastRotated}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = new Set(revealedSecretIds);
                        if (next.has(sec.id)) next.delete(sec.id);
                        else next.add(sec.id);
                        setRevealedSecretIds(next);
                        onNotify('تم تسجيل حدث عرض/إخفاء معرف التكامل في سجل المراجعة.');
                      }}
                    >
                      {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{shown ? 'إخفاء' : 'معاينة'}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>سجل الضمانات وعقود الصيانة ودورة الحياة</span>
            </h3>
            <div className="space-y-2.5">
              {assets.map((ast) => (
                <div
                  key={ast.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{ast.nameAr}</p>
                    <p className="text-slate-500">
                      {ast.assetTag} · الضمان حتى {ast.warrantyUntil}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">{ast.lifecycleStage}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Asset Inspector Drawer */}
      <Drawer
        open={!!selectedAsset}
        onClose={() => setSelectedAsset(null)}
        title={selectedAsset?.nameAr ?? ''}
        subtitle={selectedAsset ? `${selectedAsset.assetTag} · ${selectedAsset.model}` : undefined}
      >
        {selectedAsset && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 block">التصنيف</span>
                <span className="font-semibold">{CATEGORY_LABEL[selectedAsset.category]}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 block">دورة الحياة</span>
                <span className="font-semibold">{selectedAsset.lifecycleStage}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 block">IP (تجريبي)</span>
                <span className="font-mono">{selectedAsset.ipExample ?? '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-500 block">MAC (تجريبي)</span>
                <span className="font-mono">{selectedAsset.macExample ?? '—'}</span>
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                <span>سجل الصيانة</span>
              </h4>
              {selectedAsset.maintenanceLogs.length === 0 ? (
                <p className="text-slate-500">لا توجد أعمال صيانة مسجلة.</p>
              ) : (
                selectedAsset.maintenanceLogs.map((m, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-mono text-slate-400">{m.date}</span> · {m.summary} (
                    {m.technician})
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Asset Modal */}
      <Modal
        open={showAddAsset}
        onClose={() => setShowAddAsset(false)}
        title="تسجيل أصل أو جهاز تقني جديد"
      >
        <form onSubmit={handleCreateAsset} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="رمز الأصل (Asset Tag)"
              required
              value={assetForm.assetTag}
              onChange={(e) => setAssetForm({ ...assetForm, assetTag: e.target.value })}
              error={formError}
              placeholder="IT-WS-109"
            />
            <Select
              label="التصنيف"
              value={assetForm.category}
              onChange={(e) =>
                setAssetForm({ ...assetForm, category: e.target.value as ItAsset['category'] })
              }
              options={Object.entries(CATEGORY_LABEL).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </div>
          <Input
            label="الاسم"
            required
            value={assetForm.nameAr}
            onChange={(e) => setAssetForm({ ...assetForm, nameAr: e.target.value })}
            placeholder="محطة عمل تطوير 09"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="الموقع"
              value={assetForm.locationCode}
              onChange={(e) => setAssetForm({ ...assetForm, locationCode: e.target.value })}
            />
            <Input
              label="الجهة / الموظف المسؤول"
              value={assetForm.assignedTo}
              onChange={(e) => setAssetForm({ ...assetForm, assignedTo: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAddAsset(false)}>
              إلغاء
            </Button>
            <Button type="submit">حفظ الأصل</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
