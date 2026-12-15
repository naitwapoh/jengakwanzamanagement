import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Trash2} from 'lucide-react';

export default function DeleteButton({label,onDelete,verb='Delete',detail='This cannot be undone.'}){
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const running=useRef(false);
  async function submit(){
    if(running.current) return;
    running.current=true;
    setBusy(true);
    setError('');
    try{
      await onDelete();
      setOpen(false);
    } catch(e){
      setError(e.message || 'Could not complete the request. Refresh before retrying.');
    } finally{
      running.current=false;
      setBusy(false);
    }
  }
  return <>
    <button type="button" title={verb+' '+label} aria-label={verb+' '+label}
      onClick={()=>{setError('');setOpen(true)}}
      className="inline-flex items-center gap-1 rounded-lg p-2 text-red-700 hover:bg-red-50">
      <Trash2 size={16}/>{verb==='Remove' && <span>Remove</span>}
    </button>
    {open && createPortal(
      <div className="fixed inset-0 z-[200] grid place-items-center bg-black/60 p-4"
        onKeyDown={e=>{if(e.key==='Escape'&&!busy)setOpen(false)}}>
        <section role="alertdialog" aria-modal="true" aria-label={verb+' '+label}
          className="w-full max-w-sm rounded-2xl bg-white p-6 text-left text-slate-900 shadow-xl">
          <h2 className="break-words text-lg font-bold">{verb} {label}?</h2>
          <p className="mt-2 text-sm text-slate-600">{detail}</p>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex justify-end gap-3 text-sm font-bold">
            <button type="button" autoFocus disabled={busy} onClick={()=>setOpen(false)} className="px-3 py-2">Cancel</button>
            <button type="button" disabled={busy} onClick={submit} className="rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-50">{busy?'Saving…':verb}</button>
          </div>
        </section>
      </div>,document.body)}
  </>;
}
