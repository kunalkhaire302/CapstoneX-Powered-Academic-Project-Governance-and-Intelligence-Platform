'use client';

import { FormEvent, useEffect, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

type Group = { id: string; name: string };
type Meeting = { id: string; title: string; scheduled_at: string; duration_minutes: number; group: Group };
function weekStart(date: Date) {
  const monday = new Date(date);
  monday.setDate(date.getDate() - (date.getDay() + 6) % 7);
  monday.setHours(0,0,0,0);
  return monday;
}
function plusDays(day: Date, n: number) { const d = new Date(day); d.setDate(d.getDate()+n); return d; }

export default function MentorSchedulePage() {
  const [week, setWeek] = useState(() => weekStart(new Date()));
  const [groups, setGroups] = useState<Group[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    const load = async () => {
      const response = await api.get('/meetings',{ params: { from: week.toISOString(), to: plusDays(week,7).toISOString() } });
      const choices: Group[] = [];
      let page = 1;
      while (active) {
        const { data } = await api.get('/groups', { params: { page, limit: 100 } });
        choices.push(...data.data);
        if (!data.pagination.hasNext) break;
        page++;
      }
      if (active) { setMeetings(response.data.data); setGroups(choices); }
    };
    load().catch(() => { if (active) setError('Could not load your schedule.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [week,revision]);

  async function schedule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const start = new Date(String(values.get('scheduled_at')));
    setSaving(true); setNotice(''); setError('');
    try {
      await api.post('/meetings',{ group_id: values.get('group_id'), title: values.get('title'),
        scheduled_at: start.toISOString(), duration_minutes: Number(values.get('duration_minutes')) });
      form.reset(); setWeek(weekStart(start)); setNotice('Meeting scheduled.');
    } catch (err: any) { setError(err.response?.data?.error || 'Could not schedule this meeting.'); }
    finally { setSaving(false); }
  }
  const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base';
  return <DashboardLayout role="mentor" title="Schedule">
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-semibold">Week of {week.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}</h2>
        <Button variant="secondary" onClick={() => setWeek(plusDays(week,-7))}>Previous week</Button>
        <Button variant="secondary" onClick={() => setWeek(plusDays(week,7))}>Next week</Button>
      </div>
      {error && <div role="alert">{error} <Button variant="ghost" onClick={() => setRevision(n=>n+1)}>Reload</Button></div>}
      {notice && <p role="status">{notice}</p>}
      {loading ? <p role="status">Loading schedule…</p> : !error && <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {Array.from({length:7},(_,i) => {
          const day = plusDays(week,i);
          const items = meetings.filter(m => new Date(m.scheduled_at).toDateString() === day.toDateString());
          return <Card key={i}><h3 className="font-semibold">{day.toLocaleDateString(undefined,{weekday:'short',day:'numeric'})}</h3>
            {items.length === 0 && <p className="mt-2 text-sm text-slate-500">No meetings</p>}
            {items.map(m => <article className="mt-3 border-t pt-2 text-sm" key={m.id}><time dateTime={m.scheduled_at}>{new Date(m.scheduled_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time><h4 className="font-semibold">{m.title}</h4><p>{m.group.name} · {m.duration_minutes} min</p></article>)}</Card>;
        })}
      </div>}
      <Card><h2 className="font-semibold">Schedule a group meeting</h2>
        {!groups.length ? <p className="mt-2">{loading ? 'Loading assigned groups…' : 'An assigned group is required to schedule a meeting.'}</p> :
          <form onSubmit={schedule} className="mt-4 grid gap-4 md:grid-cols-2">
            <label>Group<select required className={input} name="group_id">{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
            <label>Meeting title<input className={input} name="title" required minLength={2} maxLength={255}/></label>
            <label>Start time ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input className={input} name="scheduled_at" type="datetime-local" required/></label>
            <label>Duration in minutes<input className={input} type="number" name="duration_minutes" min={5} max={240} defaultValue={30} required/></label>
            <div><Button type="submit" loading={saving}>Schedule meeting</Button></div>
          </form>}
      </Card>
    </div>
  </DashboardLayout>;
}
