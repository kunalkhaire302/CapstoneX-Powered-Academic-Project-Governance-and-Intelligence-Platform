'use client';

import { useEffect, useState, FormEvent } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Deliverables, { type Deliverable } from './Deliverables';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

type Role = 'admin'|'mentor'|'student';
type Group = {id:string;name:string;status:string;mentor?:{name:string}};
type Topic = {id:string;title:string;abstract:string;status:string;rejection_reason?:string};
type Grade = {id:string;type:string;total_score:number;max_score:number;published_at:string|null;evaluated_student?:{name:string}};
type RecordData = {group:Group;deliverables:Deliverable[];topics:Topic[];evaluations:Grade[];deadlines:{week_number:number;due_at:string}[];
  meetings:{id:string;title:string;scheduled_at:string}[];logbooks:{id:string;title:string;week_number:number;status:string}[];
  events:{id:string;action:string;createdAt:string}[]};
const field='mt-1 block w-full rounded-md border border-slate-300 p-2 text-base';
const date=(s:string)=>new Date(s).toLocaleString();
export default function ProjectWorkspace({role}:{role:Role}) {
  const [groups,setGroups]=useState<Group[]>([]);
  const [id,setId]=useState('');
  const [record,setRecord]=useState<RecordData|null>(null);
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  useEffect(()=>{
    let active=true;
    async function list(){
      const rows:Group[]=[];
      for(let page=1;active;page++){
        const {data}=await api.get('/groups',{params:{page,limit:100}});
        rows.push(...data.data);
        if(!data.pagination.hasNext) break;
      }
      if(active){setGroups(rows);setId(prev=>prev || rows[0]?.id || '');if(!rows.length)setLoading(false);}
    }
    list().catch(()=>{if(active){setError('Could not load projects.');setLoading(false);}});
    return ()=>{active=false;};
  },[refresh]);
  useEffect(()=>{
    if(!id)return;
    let active=true;
    setLoading(true);setError('');setRecord(null);
    api.get(`/groups/${id}/workspace`).then(({data})=>{if(active)setRecord(data);})
      .catch(()=>{if(active)setError('Could not open this project.');}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[id,refresh]);
  async function act(operation:()=>Promise<unknown>,message:string){
    setBusy(true);setError('');setFeedback('');
    try {await operation();setFeedback(message);setRefresh(v=>v+1);}
    catch(err:any){setError(err.response?.data?.error || 'Could not save the change.');}
    finally{setBusy(false);}
  }
  function revise(e:FormEvent<HTMLFormElement>,topic:Topic){
    e.preventDefault();
    const payload=Object.fromEntries(new FormData(e.currentTarget));
    void act(()=>api.put(`/topics/${topic.id}/revise`,payload),'Revised proposal submitted.');
  }
  return <DashboardLayout role={role} title="Project workspace"><main className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="text-2xl font-semibold">Project workspace</h1>
      {groups.length>0 && <label>Project<select className={field} value={id} onChange={e=>{setFeedback('');setId(e.target.value);}}>{groups.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}</select></label>}</div>
    {error && <p role="alert">{error} <Button variant="ghost" onClick={()=>setRefresh(v=>v+1)}>Reload</Button></p>}
    {feedback && <p role="status">{feedback}</p>}
    {loading ? <p role="status">Loading project…</p> : !record && !error ? <Card>No projects available.</Card> : null}
    {record && <>
      <Card><h2 className="text-xl font-semibold">{record.group.name}</h2><p className="mt-2">Status · {record.group.status.replace(/_/g,' ')}　 Mentor · {record.group.mentor?.name || 'Unassigned'}</p></Card>
      <div className="grid gap-4 lg:grid-cols-2"><Card><h2 className="font-semibold">Proposals</h2>
        {!record.topics.length && <p className="mt-2">No proposals submitted.</p>}
        {record.topics.map(t=><article key={t.id} className="mt-4 space-y-2 border-t pt-3"><h3 className="font-semibold">{t.title}</h3><p>{t.abstract}</p><p>{t.status.replace(/_/g,' ')}</p>
          {t.rejection_reason && <p>Reviewer feedback · {t.rejection_reason}</p>}
          {role==='student' && t.status==='revision_requested' && <form onSubmit={e=>revise(e,t)} className="space-y-2">
            <label>Revised title<input className={field} name="title" defaultValue={t.title} minLength={5} maxLength={300} required/></label>
            <label>Revised abstract<textarea className={field} name="abstract" defaultValue={t.abstract} minLength={20} maxLength={10000} required/></label>
            <Button disabled={busy}>Submit revision</Button></form>}
          {role!=='student' && ['submitted','pending'].includes(t.status) && <form className="space-y-2" onSubmit={e=>{
            e.preventDefault();const f=new FormData(e.currentTarget);const revise=f.get('decision')==='revision';
            void act(()=>api.put(`/topics/${t.id}/reject`,{reason:f.get('reason'),request_revision:revise}),revise?'Revision requested.':'Proposal rejected.');
          }}><Button type="button" disabled={busy} onClick={()=>act(()=>api.put(`/topics/${t.id}/approve`),'Proposal approved.')}>Approve proposal</Button>
            <label>Review decision<select name="decision" className={field}><option value="revision">Request revision</option><option value="reject">Reject</option></select></label>
            <label>Feedback<textarea name="reason" className={field} required maxLength={4000}/></label><Button variant="secondary" disabled={busy}>Send review</Button></form>}
        </article>)}</Card>
        <Card><h2 className="font-semibold">Calendar and logbooks</h2>
          {!record.meetings.length&&!record.deadlines.length && <p className="mt-2">No meetings or deadlines scheduled.</p>}
          {record.meetings.map(m=><p className="mt-2" key={m.id}>{m.title} · {date(m.scheduled_at)}</p>)}
          {record.deadlines.map(d=><p className="mt-2" key={d.week_number}>Week {d.week_number} logbook due · {date(d.due_at)}</p>)}
          {record.logbooks.map(l=><p className="mt-2 border-t pt-2" key={l.id}>Week {l.week_number} · {l.title} · {l.status.replace(/_/g,' ')}</p>)}</Card></div>
      <Deliverables rows={record.deliverables || []} group={id} archived={record.group.status==='archived'} busy={busy} act={act}/>
      <Card><h2 className="font-semibold">Assessment results</h2>
        {!record.evaluations.length && <p className="mt-2">No results available.</p>}
        {record.evaluations.map(g=><div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2" key={g.id}>
          <p>{g.type.replace(/_/g,' ')} · {g.evaluated_student?.name || 'Whole group'} · {g.total_score}/{g.max_score} · {g.published_at ? 'Published' : 'Awaiting publication'}</p>
          {role==='admin'&&!g.published_at && <Button disabled={busy} onClick={()=>act(()=>api.post(`/assessment/evaluations/${g.id}/publish`),'Result published.')}>Publish result</Button>}</div>)}
        {role==='admin'&&record.group.status==='project_active'&&<details className="mt-5"><summary>Archive project</summary><p className="my-2">Archiving preserves the approved proposal, membership and published results as a permanent record.</p>
          <Button variant="secondary" disabled={busy} onClick={()=>act(()=>api.post(`/assessment/groups/${id}/archive`),'Project archived.')}>Confirm archival</Button></details>}</Card>
      <Card><h2 className="font-semibold">Workflow timeline</h2>{!record.events.length && <p className="mt-2">No recorded events.</p>}
        <ol className="mt-3 space-y-2">{record.events.map(event=><li key={event.id}>{event.action.replace(/[._]/g,' ')} · <time dateTime={event.createdAt}>{date(event.createdAt)}</time></li>)}</ol></Card>
    </>}
  </main></DashboardLayout>;
}
