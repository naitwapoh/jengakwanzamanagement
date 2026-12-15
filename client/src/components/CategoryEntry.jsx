import {useState} from 'react';

export default function CategoryEntry({onCreate,onAdded}){
  const [name,setName]=useState('');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  async function save(){
    if(!name.trim() || saving) return;
    setSaving(true);
    setError('');
    try{
      const category=await onCreate(name);
      setName('');
      onAdded?.(category);
    }catch(e){setError(e.message);}
    finally{setSaving(false);}
  }
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <input className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        placeholder="New category name" aria-label="New category name" maxLength={80}
        value={name} disabled={saving} onChange={e=>{setName(e.target.value);setError('')}}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();save()}}}/>
      <button type="button" disabled={!name.trim()||saving} onClick={save}
        className="rounded-lg bg-teal-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{saving?'Adding…':'Add category'}</button>
    </div>
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </div>
}