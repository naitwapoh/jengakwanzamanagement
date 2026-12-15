import {useEffect,useState,useRef,useCallback} from 'react';
import {cloudRequest} from './api';
import {printSheet} from './printSheet';

const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Dar_es_Salaam',hour:'2-digit',minute:'2-digit'});
const clock=value=>time.format(new Date(value));

export default function ShiftPanel({user,shops,team=false}) {
  const admin=user.role==='admin'||team;
  const scope=team?shops.find(shop=>shop.id===user.assignedShopId)?.name||'Your branch':'All branches';
  const [day,setDay]=useState('');
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const seq=useRef(0);
  const sheet=useRef(null);
  const load=useCallback(async ()=>{
    const id=++seq.current;
    try {
      const result=await cloudRequest('shifts?day='+day+(team?'&team=1':''));
      if(id===seq.current){setData(result);setError('');}
    } catch(e){if(id===seq.current)setError(e.message);}
  },[day,team]);
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)load()};
    refresh();
    const timer=setInterval(refresh,admin?60000:180000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[admin,load]);
  const rows=data?.rows || [];
  const active=rows.filter(r=>!r.ended_at);
  const current=data?.day===data?.today;
  const branch=id=>shops.find(s=>s.id===id)?.name || id;
  async function toggle(){
    setBusy(true);
    try {
      await cloudRequest('shifts','POST',active.length?{action:'end',id:active[0].id}:{action:'start'});
      await load();
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const btn='rounded-lg bg-teal-950 px-3 py-2 font-semibold text-white disabled:opacity-50';
  return <section className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
    <div className="flex flex-wrap gap-2 items-center">
      <strong className="mr-auto">{admin?'Worker shifts · '+scope:error?'Shift status unavailable':!data?'Checking shift…':active.length?'On shift since '+clock(active[0].started_at)+' EAT':'Off shift'}</strong>
      {admin && <>
        <input className="rounded border border-slate-300 p-1" type="date" aria-label="Shift date" value={day||data?.day||''} max={data?.today} onChange={e=>{seq.current++;setDay(e.target.value);setData(null)}}/>
        {day && <button onClick={()=>{seq.current++;setDay('');setData(null)}}>Today</button>}
        <button className={btn} disabled={!data || !!error} onClick={()=>printSheet(sheet.current)}>Print shifts</button>
      </>}
      {(!admin || error || data) && <button className="px-2 underline" onClick={load}>Refresh</button>}
      {!admin && <button className={btn} disabled={!data||busy||!!error} onClick={toggle}>{busy?'Saving…':active.length?'End shift':'Start shift'}</button>}
    </div>
    {error && <p role="alert" className="text-red-700">Unable to verify shifts. {error} Refresh before retrying.</p>}
    {admin && data && !error && <div ref={sheet} className="mt-2 max-h-56 overflow-auto">
      <h3 className="font-semibold text-teal-800">{data.day} · EAT · {current?active.length+' on shift':rows.length+' shifts'} · {scope}</h3>
      {!rows.length ? <p>No shifts recorded.</p> : <table className="w-full text-left text-xs">
        <thead><tr>{['Worker','Branch','Start','End'].map(x=><th className="py-2" key={x}>{x}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr className="border-t border-slate-100" key={r.id}>
          <td className="py-2 font-semibold">{r.worker_name}</td><td>{branch(r.shop_id)}</td><td>{clock(r.started_at)}</td>
          <td className={!r.ended_at?'text-teal-700 font-bold':''}>{r.ended_at?clock(r.ended_at):current?'On shift':'No clock-out'}</td>
        </tr>)}</tbody>
      </table>}
    </div>}
  </section>
}