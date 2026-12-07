import React, { useEffect, useState } from 'react';
import { Server, ShieldCheck, Globe, PhoneCall } from 'lucide-react';
import { fetchApprovedCompanyRecords, subscribeLocalDataChanged } from '../lib/dataService';
import type { CompanyApprovedRecord } from '../types/crm';

type HandoverTab = 'overview' | 'portals' | 'pbx' | 'infrastructure';

export const HandoverView: React.FC = () => {
  const [tab, setTab] = useState<HandoverTab>('overview');
  const [approvedInfra, setApprovedInfra] = useState<CompanyApprovedRecord[]>([]);

  useEffect(() => {
    const load = () => {
      fetchApprovedCompanyRecords()
        .then((rows) =>
          setApprovedInfra(
            rows.filter((r) =>
              ['infrastructure', 'assets', 'identity', 'operations'].includes(r.section)
            )
          )
        )
        .catch(() => {});
    };
    load();
    return subscribeLocalDataChanged(load);
  }, []);

  return (
    <div className="space-y-5">
      <div className="ui-tab-bar flex-wrap">
        {[
          { id: 'overview', label: 'ملخص حزمة التسليم المعتمدة', icon: ShieldCheck },
          { id: 'portals', label: 'البوابات والحسابات التقنية', icon: Globe },
          { id: 'pbx', label: 'التحويلات والاتصالات الداخلية', icon: PhoneCall },
          { id: 'infrastructure', label: 'الأصول والخوادم والشبكة', icon: Server },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as HandoverTab)}
              className={`ui-tab-btn ${tab === item.id ? 'ui-tab-btn-active' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="card-2027 p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--app-text)]">
              سجلات البنية التحتية والتسليم المعتمدة للشركة
            </h3>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              تُعرض هنا فقط السجلات التقنية التي يعتمدها المشرف العام كجزء من ملف الشركة الحالي.
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)]">
            السجلات المعتمدة: {approvedInfra.length}
          </span>
        </div>

        {approvedInfra.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-[var(--app-border)] space-y-1.5">
            <p className="text-sm font-bold text-[var(--app-text)]">
              لا توجد عناصر بنية تحتية معتمدة للشركة بعد
            </p>
            <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto">
              تم عزل جميع بيانات التسليم القديمة في الأرشيف المركزي (البيانات الأصلية C) الخاص بالمشرف العام لحين اعتماد ما يخص الشركة الجديدة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {approvedInfra.map((rec) => (
              <div key={rec.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[var(--app-text)]">{rec.title}</p>
                  <p className="text-[var(--app-muted)] mt-0.5">{rec.valueSummary}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] font-mono text-[10px]">
                  {rec.section}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
