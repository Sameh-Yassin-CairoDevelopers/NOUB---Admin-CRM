import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Globe,
  KeyRound,
  Monitor,
  Phone,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { TABLES } from '../data/tables';
import {
  canUserAccessView,
  canUserExportView,
  getUserViewAccess,
} from '../lib/authPermissions';
import { listTableRows, subscribeLocalDataChanged } from '../lib/dataService';
import { daysLeft } from '../lib/supabase';
import type { AnyRecord, AppUserAccount, TableId, ViewId } from '../types/crm';
import { DataGridView } from './DataGridView';

export type TechSubTab =
  | 'domains'
  | 'wanted_domains'
  | 'telecom_lines'
  | 'providers'
  | 'sites'
  | 'api_keys';

interface TechSubscriptionsWorkspaceProps {
  initialTab?: TechSubTab;
  currentUser: AppUserAccount;
  canViewCosts: boolean;
  canViewAdminDetails: boolean;
  refreshTick?: number;
}

export const TechSubscriptionsWorkspace: React.FC<TechSubscriptionsWorkspaceProps> = ({
  initialTab = 'domains',
  currentUser,
  canViewCosts,
  canViewAdminDetails,
  refreshTick = 0,
}) => {
  const [mainTab, setMainTab] = useState<'domains_hub' | 'telecom_lines' | 'providers' | 'sites' | 'api_keys'>(() => {
    if (initialTab === 'telecom_lines') return 'telecom_lines';
    if (initialTab === 'providers') return 'providers';
    if (initialTab === 'sites') return 'sites';
    if (initialTab === 'api_keys') return 'api_keys';
    return 'domains_hub';
  });
  const [domainSubTab, setDomainSubTab] = useState<'domains' | 'wanted_domains'>(() =>
    initialTab === 'wanted_domains' ? 'wanted_domains' : 'domains'
  );
  const [domainsRows, setDomainsRows] = useState<AnyRecord[]>([]);
  const [wantedRows, setWantedRows] = useState<AnyRecord[]>([]);

  useEffect(() => {
    if (initialTab === 'wanted_domains') {
      setMainTab('domains_hub');
      setDomainSubTab('wanted_domains');
    } else if (initialTab === 'domains') {
      setMainTab('domains_hub');
      setDomainSubTab('domains');
    } else {
      setMainTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    let mounted = true;
    const loadSummary = async () => {
      try {
        const [doms, wanted] = await Promise.all([
          listTableRows('domains'),
          listTableRows('wanted_domains'),
        ]);
        if (!mounted) return;
        setDomainsRows(doms);
        setWantedRows(wanted);
      } catch {
        // ignore summary fallback
      }
    };
    loadSummary();
    const unsub = subscribeLocalDataChanged(loadSummary);
    return () => {
      mounted = false;
      unsub();
    };
  }, [refreshTick]);

  const tabOptions = useMemo(() => {
    const list: Array<{
      id: 'domains_hub' | 'telecom_lines' | 'providers' | 'sites' | 'api_keys';
      viewId: ViewId;
      label: string;
      icon: React.ReactNode;
    }> = [
      {
        id: 'domains_hub',
        viewId: 'domains',
        label: 'الدومينات والاستضافة (+ المطلوبة)',
        icon: <Globe className="w-3.5 h-3.5" />,
      },
      {
        id: 'telecom_lines',
        viewId: 'telecom_lines',
        label: 'خطوط الاتصالات',
        icon: <Phone className="w-3.5 h-3.5" />,
      },
      {
        id: 'providers',
        viewId: 'providers',
        label: 'المزودون والاشتراكات',
        icon: <Server className="w-3.5 h-3.5" />,
      },
      {
        id: 'sites',
        viewId: 'sites',
        label: 'المواقع والروابط',
        icon: <Monitor className="w-3.5 h-3.5" />,
      },
      {
        id: 'api_keys',
        viewId: 'api_keys',
        label: 'مفاتيح API',
        icon: <KeyRound className="w-3.5 h-3.5" />,
      },
    ];
    return list.filter((opt) => canUserAccessView(currentUser, opt.viewId));
  }, [currentUser]);

  const activeMainTab = useMemo(() => {
    if (tabOptions.some((t) => t.id === mainTab)) return mainTab;
    return tabOptions[0]?.id || 'domains_hub';
  }, [tabOptions, mainTab]);

  const activeTableId: TableId =
    activeMainTab === 'domains_hub' ? domainSubTab : activeMainTab;

  const activeTableDef = useMemo(
    () => TABLES.find((t) => t.id === activeTableId) || TABLES.find((t) => t.id === 'domains')!,
    [activeTableId]
  );

  const access = getUserViewAccess(currentUser, activeTableId);
  const canExport = canUserExportView(currentUser, activeTableId);

  const domainMetrics = useMemo(() => {
    const active = domainsRows.filter((d) => {
      const left = daysLeft(d.due_date);
      return left === null || left >= 0;
    });
    const domainOnly = active.filter((d) => d.kind === 'دومين').length;
    const sslOrHosting = active.filter((d) => d.kind !== 'دومين').length;
    return {
      activeCount: active.length,
      totalCount: domainsRows.length,
      domainOnly,
      sslOrHosting,
      wantedCount: wantedRows.length,
    };
  }, [domainsRows, wantedRows]);

  const canAccessWanted = canUserAccessView(currentUser, 'wanted_domains') || canUserAccessView(currentUser, 'domains');

  return (
    <div className="space-y-4">
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar">
          {tabOptions.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMainTab(tab.id)}
              className={`ui-tab-btn ${activeMainTab === tab.id ? 'ui-tab-btn-active' : ''}`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {activeMainTab === 'domains_hub' && canAccessWanted && (
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setDomainSubTab('domains')}
              className={`ui-tab-btn ${domainSubTab === 'domains' ? 'ui-tab-btn-active' : ''}`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>النشطة ({domainMetrics.totalCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setDomainSubTab('wanted_domains')}
              className={`ui-tab-btn ${domainSubTab === 'wanted_domains' ? 'ui-tab-btn-active' : ''}`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>الدومينات المطلوبة ({domainMetrics.wantedCount})</span>
            </button>
          </div>
        )}
      </div>

      {activeMainTab === 'domains_hub' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="royal-kpi-card royal-kpi-green">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                  الدومينات والاستضافة النشطة
                </p>
                <Globe className="w-4 h-4 royal-kpi-icon shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {domainMetrics.activeCount}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                من إجمالي {domainMetrics.totalCount} مسجلة ({domainMetrics.domainOnly} نطاقات)
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>

          <div className="royal-kpi-card royal-kpi-blue">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                  الاستضافة وشهادات الأمان (SSL)
                </p>
                <ShieldCheck className="w-4 h-4 royal-kpi-icon shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {domainMetrics.sslOrHosting}
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>

          <div className="royal-kpi-card royal-kpi-sand">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                  نطاقات مطلوبة / محجوزة
                </p>
                <Bookmark className="w-4 h-4 royal-kpi-icon shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {domainMetrics.wantedCount}
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>
        </div>
      )}

      <DataGridView
        key={activeTableDef.id}
        table={activeTableDef}
        canAdd={access.add}
        canEdit={access.edit}
        canExport={canExport}
        canViewCosts={canViewCosts}
        canViewAdminDetails={canViewAdminDetails}
        refreshTick={refreshTick}
      />
    </div>
  );
};
