'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

type Item = { id: string; name: string };
type Unit = Item & { kind: string; parent_id: string | null; term_id: string | null };
type Person = Item & { role: string; mentor_capacity: number | null };
type Group = Item & { status: string; mentor_id: string | null };
type Enrollment = { student_id: string; cohort_id: string; name: string };
type Deadline = { group_id: string; week_number: number; due_at: string };
type Catalogue = { team_policy:{minimum:number;default_capacity:number}; assignments: {id:string;mentor:string;unit:string}[]; units: Unit[]; enrollments: Enrollment[]; deadlines: Deadline[] };
const parents: Record<string,string | null> = { campus:null, department:'campus', program:'department', term:null, cohort:'program' };
const field = 'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base';
function Choice({label,name,items}:{label:string;name:string;items:Item[]}) {
  return <label>{label}<select name={name} required className={field} defaultValue=""><option value="" disabled>Select {label.toLowerCase()}</option>
    {items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>;
}
async function allPages<T>(path:string):Promise<T[]> {
  const rows:T[]=[];
  for(let page=1;;page++){
    const {data}=await api.get(path,{params:{page,limit:100}});
    rows.push(...data.data);
    if (!data.pagination.hasNext) return rows;
  }
}
export default function Academics() {
  const [catalogue,setCatalogue]=useState<Catalogue>({team_policy:{minimum:2,default_capacity:4},assignments:[],units:[],enrollments:[],deadlines:[]});
  const [users,setUsers]=useState<Person[]>([]);
  const [groups,setGroups]=useState<Group[]>([]);
  const [invitation,setInvitation]=useState('');
  const [kind,setKind]=useState('campus');
  const [loading,setLoading]=useState(true);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const load=useCallback(async()=>{
    const [directory,people,teams]=await Promise.all([api.get('/academic'),allPages<Person>('/users?is_active=true'),allPages<Group>('/groups')]);
    setCatalogue(directory.data);setUsers(people);setGroups(teams);
  },[]);
  useEffect(()=>{load().catch(()=>setError('Could not load academic settings.')).finally(()=>setLoading(false));},[load]);
  async function submit(event:FormEvent<HTMLFormElement>,action:(form:FormData)=>Promise<unknown>,message:string){
    event.preventDefault();
    const form=event.currentTarget;
    setPending(true);setError('');setNotice('');
    try { await action(new FormData(form)); setNotice(message); form.reset(); await load(); }
    catch(err:any){setError(err.response?.data?.error || 'Could not update the academic settings.');}
    finally{setPending(false);}
  }
  const [criteria,setCriteria]=useState([{label:'',maximum:''}]);
  const mentors=users.filter(u=>u.role==='mentor');
  const units=catalogue.units;
  const findName=(id:string|null)=>units.find(u=>u.id===id)?.name || '—';
  const formStyle='mt-4 grid gap-3';
  return <DashboardLayout role="admin" title="Academic settings"><div className="space-y-5">
    <h1 className="text-2xl font-semibold">Academic settings</h1>
    {error && <p role="alert">{error} <Button variant="ghost" onClick={()=>{setError('');load().catch(()=>setError('Could not reload settings.'));}}>Reload</Button></p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Loading academic settings…</p> : <>
      <div className="grid gap-4 lg:grid-cols-2"><Card><h2 className="font-semibold">Academic structure</h2>
        <form className={formStyle} onSubmit={e=>submit(e,f=>api.post('/academic/units',{kind,name:f.get('name'),parent_id:f.get('parent_id'),term_id:f.get('term_id')}),'Academic unit added.')}>
          <label>Unit type<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{Object.keys(parents).map(k=><option key={k}>{k}</option>)}</select></label>
          <label>Unit name<input name="name" className={field} required maxLength={160}/></label>
          {parents[kind] && <Choice key={kind} label={parents[kind]!} name="parent_id" items={units.filter(u=>u.kind===parents[kind])}/>}
          {kind==='cohort' && <Choice label="Term" name="term_id" items={units.filter(u=>u.kind==='term')}/>}
          <div><Button disabled={pending}>Add unit</Button></div>
        </form></Card>
      <Card><h2 className="font-semibold">Cohort enrollment</h2><form className={formStyle} onSubmit={e=>submit(e,f=>api.post('/academic/enrollments',Object.fromEntries(f)),'Student enrolled.')}>
        <Choice label="Student" name="student_id" items={users.filter(u=>u.role==='student'&&!catalogue.enrollments.some(row=>row.student_id===u.id))}/>
        <Choice label="Cohort" name="cohort_id" items={units.filter(u=>u.kind==='cohort')}/>
        <div><Button disabled={pending}>Enroll student</Button></div></form>
        {catalogue.enrollments.map(e=><p key={e.student_id} className="mt-3">{e.name} · {findName(e.cohort_id)}</p>)}</Card></div>
      <Card><h2 className="font-semibold">Team formation policy</h2><p>Changes apply to newly created teams.</p>
        <form key={catalogue.team_policy.minimum+'-'+catalogue.team_policy.default_capacity} className={formStyle} onSubmit={e=>submit(e,f=>api.put('/academic/team-policy',{minimum:Number(f.get('minimum')),default_capacity:Number(f.get('capacity'))}),'Team policy saved.')}>
          <label>Minimum accepted members<input className={field} type="number" min={1} max={10} required name="minimum" defaultValue={catalogue.team_policy.minimum}/></label>
          <label>Default team capacity<input className={field} type="number" min={1} max={10} required name="capacity" defaultValue={catalogue.team_policy.default_capacity}/></label>
          <div><Button disabled={pending}>Save team policy</Button></div></form></Card>
      <Card><h2 className="font-semibold">Invite a student to the institution</h2>
        <form className={formStyle} onSubmit={e=>submit(e,async f=>{setInvitation('');const {data}=await api.post('/academic/invitations',{email:f.get('email')});setInvitation(data.code);},'Invitation created.')}>
          <label>Student sign-in email<input className={field} name="email" type="email" required/></label><div><Button disabled={pending}>Create invitation</Button></div></form>
        {invitation&&<div className="mt-3"><p>Send this code privately to the student. It expires in 24 hours.</p>
          <label>Enrollment code<input readOnly className={field} value={invitation}/></label>
          <Button variant="ghost" onClick={()=>setInvitation('')}>Hide code</Button></div>}</Card>
      <Card><h2 className="font-semibold">Proposal review permissions</h2>
        <form className={formStyle} onSubmit={e=>submit(e,f=>api.post('/academic/review-assignments',Object.fromEntries(f)),'Review permission granted.')}>
          <Choice label="Proposal reviewer" name="mentor_id" items={mentors}/>
          <Choice label="Academic scope" name="unit_id" items={units.map(u=>({...u,name:u.name+' · '+u.kind}))}/>
          <div><Button disabled={pending}>Grant review permission</Button></div></form>
        {catalogue.assignments.map(a=><form key={a.id} className="mt-3 flex items-center gap-3" onSubmit={e=>submit(e,()=>api.delete('/academic/review-assignments/'+a.id),'Review permission revoked.')}>
          <span>{a.mentor} · {a.unit}</span><Button variant="secondary" disabled={pending} aria-label={'Revoke '+a.mentor+' review permission for '+a.unit}>Revoke</Button></form>)}</Card>
      <Card><h2 className="font-semibold">Assessment rubric</h2>
        <form className={formStyle} onSubmit={e=>submit(e,f=>api.post('/assessment/rubrics',{name:f.get('rubric'),criteria:criteria.map(c=>({...c,maximum:Number(c.maximum)}))}),'Rubric version saved.')}>
          <label>Rubric name<input className={field} name="rubric" required minLength={2} maxLength={120}/></label>
          {criteria.map((c,i)=><div key={i} className="grid gap-3 sm:grid-cols-2"><label>Criterion {i+1}<input className={field} value={c.label} required maxLength={120} onChange={e=>setCriteria(values=>values.map((v,n)=>n===i?{...v,label:e.target.value}:v))}/></label>
            <label>Maximum points<input type="number" min={1} max={1000} required className={field} value={c.maximum} onChange={e=>setCriteria(values=>values.map((v,n)=>n===i?{...v,maximum:e.target.value}:v))}/></label></div>)}
          <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" disabled={criteria.length>=30} onClick={()=>setCriteria(v=>[...v,{label:'',maximum:''}])}>Add criterion</Button>
            {criteria.length>1 && <Button variant="ghost" type="button" onClick={()=>setCriteria(v=>v.slice(0,-1))}>Remove last criterion</Button>}
            <Button disabled={pending}>Save rubric version</Button></div>
        </form></Card>
      <Card><h2 className="font-semibold">Institution directory</h2>{!units.length ? <p className="mt-3">No academic units yet.</p> :
        <div className="overflow-x-auto"><table className="mt-3 w-full text-left"><thead><tr>{['Name','Type','Parent','Term'].map(h=><th scope="col" key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{units.map(u=><tr key={u.id} className="border-t">{[u.name,u.kind,findName(u.parent_id),findName(u.term_id)].map((v,i)=><td key={i} className="p-2">{v}</td>)}</tr>)}</tbody></table></div>}</Card>
      <div className="grid gap-4 lg:grid-cols-2"><Card><h2 className="font-semibold">Mentor allocations</h2>
        <form className={formStyle} onSubmit={e=>submit(e,f=>api.put(`/academic/mentors/${f.get('mentor')}/capacity`,{capacity:Number(f.get('capacity'))}),'Capacity updated.')}>
          <Choice label="Mentor" name="mentor" items={mentors.map(m=>({...m,name:`${m.name} · ${m.mentor_capacity ?? 'No set'} limit`}))}/>
          <label>Maximum active groups<input type="number" className={field} name="capacity" min={0} max={1000} required/></label><div><Button disabled={pending}>Set capacity</Button></div>
        </form><form className={formStyle} onSubmit={e=>submit(e,f=>api.post(`/groups/${f.get('group')}/allocate-mentor`,{mentor_id:f.get('mentor_id')}),'Mentor assigned.')}>
          <Choice label="Group awaiting review" name="group" items={groups.filter(g=>g.status==='topics_submitted')}/><Choice label="Assigned mentor" name="mentor_id" items={mentors}/>
          <div><Button disabled={pending}>Assign mentor</Button></div></form></Card>
      <Card><h2 className="font-semibold">Weekly logbook deadlines</h2>
        <form className={formStyle} onSubmit={e=>submit(e,f=>api.put(`/academic/groups/${f.get('group')}/deadlines`,{week_number:Number(f.get('week')),due_at:new Date(String(f.get('due'))).toISOString()}),'Deadline saved.')}>
          <Choice label="Project group" name="group" items={groups}/><label>Week<input className={field} name="week" type="number" min={1} max={20} required/></label>
          <label>Due at ({Intl.DateTimeFormat().resolvedOptions().timeZone})<input className={field} type="datetime-local" name="due" required/></label>
          <div><Button disabled={pending}>Save deadline</Button></div></form>
        {catalogue.deadlines.map(d=><p key={d.group_id+d.week_number} className="mt-3">{groups.find(g=>g.id===d.group_id)?.name} · Week {d.week_number} · {new Date(d.due_at).toLocaleString()}</p>)}</Card></div>
    </>}
  </div></DashboardLayout>;
}
