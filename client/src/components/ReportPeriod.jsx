import {todayEAT} from '../todayEAT';

export default function ReportPeriod({value,onChange}){
  const {period,date}=value;
  const thisYear=Number(todayEAT().slice(0,4));
  const year=Number(date.slice(0,4));
  const input='rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
  return <section className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-slate-800">
    <strong className="text-sm">Report period</strong>
    <div className="flex flex-wrap gap-1">
      {['daily','weekly','monthly','yearly','all'].map(key=>
        <button key={key} aria-pressed={period===key} onClick={()=>onChange({date,period:key})}
          className={'rounded-lg px-3 py-2 text-sm font-semibold capitalize '+(period===key?'bg-teal-950 text-white':'bg-slate-100 hover:bg-teal-50')}>
          {key==='all'?'All dates':key}
        </button>)}
    </div>
    {period!=='all' && <>
      <label className="flex flex-wrap items-center gap-2 text-xs font-medium">
        {{daily:'Date',weekly:'Week containing (Mon–Sun)',monthly:'Month',yearly:'Year'}[period]}
        {period==='yearly' ?
          <select className={input} value={year} onChange={e=>onChange({period,date:e.target.value+'-01-01'})}>
            {Array.from({length:thisYear-Math.min(2000,year)+1},(_,i)=>thisYear-i).map(y=><option key={y}>{y}</option>)}
          </select> :
          <input className={input} type={period==='monthly'?'month':'date'} max={todayEAT().slice(0,period==='monthly'?7:10)}
            value={date.slice(0,period==='monthly'?7:10)}
            onChange={e=>{if(e.target.value && e.target.validity.valid)onChange({period,date:e.target.value+(period==='monthly'?'-01':'')})}}/>}
      </label>
      <button className="text-sm font-bold text-teal-800 underline" onClick={()=>onChange({period,date:todayEAT()})}>
        {{daily:'Today',weekly:'This week',monthly:'This month',yearly:'This year'}[period]}
      </button>
    </>}
  </section>;
}