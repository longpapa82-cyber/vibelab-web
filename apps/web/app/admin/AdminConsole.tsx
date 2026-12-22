'use client';

import { useState, useTransition } from 'react';
import type { UsageStats, ErrorStats, AdminReport } from '@vibelab/core/adminService';
import { dismissReportAction, resolveReportAction } from './actions';
import './admin.css';

type Tab = 'overview' | 'reports';

const TARGET_LABEL: Record<AdminReport['target_type'], string> = {
  post: '작품',
  comment: '댓글',
  user: '유저',
};

export function AdminConsole({
  usage,
  errors,
  reports: initialReports,
}: {
  usage: UsageStats | null;
  errors: ErrorStats | null;
  reports: AdminReport[];
}) {
  const [tab, setTab] = useState<Tab>('overview');
  const [reports, setReports] = useState(initialReports);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState('');

  function handle(id: string, action: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        setReports((r) => r.filter((x) => x.id !== id));
        setMsg('처리되었어요.');
      } else {
        setMsg(res.error ?? '처리에 실패했어요.');
      }
    });
  }

  return (
    <div className="adm">
      <div className="adm-tabs" role="tablist">
        {(
          [
            ['overview', '현황'],
            ['reports', `신고${reports.length > 0 ? ` (${reports.length})` : ''}`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={`adm-tab${tab === k ? ' adm-tab-on' : ''}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="adm-stats">
          <StatCard label="총 회원" value={usage?.total_users} />
          <StatCard label="오늘 가입" value={usage?.today_signups} />
          <StatCard label="DAU" value={usage?.dau} />
          <StatCard label="WAU" value={usage?.wau} />
          <StatCard label="미해결 에러" value={errors?.unresolved} danger={!!errors?.unresolved} />
          <StatCard label="오늘 에러" value={errors?.today} />
        </div>
      ) : (
        <div className="adm-reports">
          {msg ? <p className="adm-msg">{msg}</p> : null}
          {reports.length === 0 ? (
            <p className="adm-empty">처리 대기 중인 신고가 없어요. 👍</p>
          ) : (
            <ul className="adm-report-list">
              {reports.map((r) => (
                <li key={r.id} className="adm-report">
                  <div className="adm-report-head">
                    <span className="adm-report-type">{TARGET_LABEL[r.target_type]}</span>
                    <span className="adm-report-date">
                      {new Date(r.created_at).toLocaleDateString('ko-KR', {
                        timeZone: 'Asia/Seoul',
                      })}
                    </span>
                  </div>
                  <p className="adm-report-reason">{r.reason}</p>
                  <div className="adm-report-actions">
                    <button
                      type="button"
                      className="adm-btn-ghost"
                      disabled={pending}
                      onClick={() => handle(r.id, () => dismissReportAction(r.id))}
                    >
                      기각
                    </button>
                    <button
                      type="button"
                      className="adm-btn-danger"
                      disabled={pending}
                      onClick={() =>
                        handle(r.id, () =>
                          resolveReportAction({
                            id: r.id,
                            target_type: r.target_type,
                            target_id: r.target_id,
                          }),
                        )
                      }
                    >
                      숨김 처리
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, danger }: { label: string; value?: number; danger?: boolean }) {
  return (
    <div className={`adm-stat${danger ? ' adm-stat-danger' : ''}`}>
      <span className="adm-stat-value">{value ?? '—'}</span>
      <span className="adm-stat-label">{label}</span>
    </div>
  );
}
