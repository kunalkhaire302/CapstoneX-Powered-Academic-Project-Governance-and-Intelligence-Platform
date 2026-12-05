'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { useCurrentUser } from '@/lib/hooks';
import api from '@/lib/api';

export default function MentorReportsPage() {
  const user = useCurrentUser();
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const download = async (format: 'excel' | 'pdf') => {
    setDownloading(true); setError('');
    try {
      const response = await api.get(`/export/groups/${format}`, { responseType: 'blob', headers: { Accept: format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } });
      const url = URL.createObjectURL(new Blob([response.data], { type: String(response.headers['content-type'] || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') }));
      const link = document.createElement('a'); link.href = url; link.download = `capstonex_groups.${format === 'pdf' ? 'pdf' : 'xlsx'}`; link.click(); URL.revokeObjectURL(url);
    } catch (requestError: any) { setError(requestError.response?.data?.error || 'The group export could not be downloaded.'); }
    finally { setDownloading(false); }
  };
  return <DashboardLayout role="mentor" title="Reports" userName={user?.name || 'Mentor'}>
    <div className="space-y-5">{error && <Alert title="Export unavailable" tone="danger">{error}</Alert>}<Card><h2 className="font-display text-xl text-thunder">Group export</h2><p className="mt-2 text-sm text-slate">Download the current groups, members, topics and allocation data as an Excel workbook.</p><Button className="mt-5" onClick={() => download('excel')} loading={downloading}>Download Excel export</Button></Card><Card><h2 className="font-display text-xl text-thunder">PDF reports</h2><p className="mt-2 text-sm text-slate">Download a printable report of your assigned groups.</p><Button className="mt-5" variant="secondary" loading={downloading} onClick={() => download('pdf')}>Download PDF report</Button></Card></div>
  </DashboardLayout>;
}
