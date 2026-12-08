'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import api from '@/lib/api';

type Proposal = { id:string; title:string; abstract:string; group_name:string };
export default function ReviewInbox() {
  const [rows,setRows]=useState<Proposal[]>([]);
  const [page,setPage]=useState(1);
  const [more,setMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const load=useCallback(async(signal?:AbortSignal)=>{
    setLoading(true);setError('');
    try{
      const {data}=await api.get('/topics/review-inbox',{params:{page},signal});
      if(!signal?.aborted){setRows(data.data);setMore(data.pagination.hasNext);}
    }catch{if(!signal?.aborted){setRows([]);setMore(false);setError('Could not load proposals.');}}
    finally{if(!signal?.aborted)setLoading(false);}
  },[page]);
  useEffect(()=>{const controller=new AbortController();void load(controller.signal);return ()=>controller.abort();},[load]);
  async function decide(event:FormEvent<HTMLFormElement>,id:string){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const decision=form.get('decision');
    const reason=String(form.get('reason') || '').trim();
    setNotice('');setError('');
    if(decision!=='approve'&&!reason){setError('Enter feedback for the student.');return;}
    setSaving(true);
    try{
      if(decision==='approve')await api.put('/topics/'+id+'/approve');
      else await api.put('/topics/'+id+'/reject',{reason,request_revision:decision==='revise'});
      setNotice('Decision recorded.');await load();
    }catch{setError('Could not record the decision. Reload to check your assignment and the current proposal.');}
    finally{setSaving(false);}
  }
  return <DashboardLayout role="mentor" title="Proposal review"><div className="max-w-3xl space-y-4">
    <h1 className="text-2xl font-semibold">Proposal review</h1>
    {error&&<div role="alert">{error} <Button variant="ghost" onClick={()=>load()}>Reload</Button></div>}
    {notice&&<p role="status">{notice}</p>}
    {loading?<p role="status">Loading proposals…</p>:rows.map(row=><Card key={row.id}><p>{row.group_name}</p>
      <h2 className="mt-1 text-lg font-semibold">{row.title}</h2><p className="my-3">{row.abstract}</p>
      <form className="grid gap-3" onSubmit={e=>decide(e,row.id)}><label>Decision<select name="decision" required defaultValue="" className="block w-full rounded border p-2">
        <option value="" disabled>Choose a decision</option><option value="approve">Approve</option><option value="revise">Request revision</option><option value="reject">Reject</option></select></label>
        <label>Feedback for the student<textarea name="reason" maxLength={4000} className="block w-full rounded border p-2"/></label>
        <div><Button disabled={saving}>Record decision</Button></div></form></Card>)}
    {!loading&&!rows.length&&!error&&<p>No proposals awaiting your review.</p>}
    {(page>1||more)&&<nav aria-label="Review pages" className="flex gap-3">
      <Button disabled={page===1||saving||loading} onClick={()=>setPage(p=>p-1)}>Previous</Button>
      <Button disabled={!more||saving||loading} onClick={()=>setPage(p=>p+1)}>Next</Button></nav>}
  </div></DashboardLayout>;
}
