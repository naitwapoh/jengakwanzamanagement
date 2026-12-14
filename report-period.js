const dayMs=86400000;
const eatOffset=3*3600000;
const isoDay=ms=>new Date(ms).toISOString().slice(0,10);
const today=()=>isoDay(Date.now()+eatOffset);

function reportPeriod(period='all',date=today()){
  if(period==='all') return {label:'All dates',includes:()=>true};
  if(typeof date!=='string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return null;
  const anchor=Date.parse(date);
  if(!Number.isFinite(anchor) || isoDay(anchor)!==date) return null;
  const d=new Date(anchor);
  const year=d.getUTCFullYear(), month=d.getUTCMonth();
  let start=anchor,end=anchor+dayMs;
  switch(period){
    case 'daily': break;
    case 'weekly':
      start-=((d.getUTCDay()+6)%7)*dayMs;
      end=start+7*dayMs;
      break;
    case 'monthly':
      start=Date.UTC(year,month,1);
      end=Date.UTC(year,month+1,1);
      break;
    case 'yearly':
      start=Date.UTC(year,0,1);
      end=Date.UTC(year+1,0,1);
      break;
    default: return null;
  }
  const format=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',dateStyle:'medium'});
  const range=period==='daily'?format.format(start):format.format(start)+' – '+format.format(end-dayMs);
  return {
    label:period[0].toUpperCase()+period.slice(1)+' · '+range+' EAT',
    includes(value){
      // Expenses store a local calendar date. Sales store an absolute instant.
      const ms=typeof value==='string' && value.length===10 ? Date.parse(value) : Date.parse(value)+eatOffset;
      return ms>=start && ms<end;
    }
  };
}
module.exports={reportPeriod,today};
