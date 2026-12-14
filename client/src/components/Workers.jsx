import {useState} from 'react';
import {Users, Trash2, UserPlus, KeyRound} from 'lucide-react';

export default function Workers({shops,users,onCreateUser,onDeleteUser,directory=false}) {
  const [query,setQuery]=useState('');
  const [branch,setBranch]=useState('');
  const [message,setMessage]=useState('');
  const accounts=directory ? users.filter(u=>u.role!=='admin') : users;
  const visible=accounts.filter(u=>(!branch || u.assignedShopId===branch) &&
    [u.name,u.username].some(value=>String(value||'').toLowerCase().includes(query.trim().toLowerCase())));
  // Staff Management State
  const [newStaff, setNewStaff] = useState({
    name: '',
    username: '',
    password: '',
    role: 'cashier',
    assignedShopId: shops?.[0]?.id || 'shop-main'
  });
  const [staffSaving, setStaffSaving] = useState(false);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!newStaff.name.trim() || !newStaff.username.trim() || !newStaff.password.trim()) return;
    if (!onCreateUser) return;
    setStaffSaving(true);
    try {
      const created=await onCreateUser(newStaff);
      setQuery('');
      setBranch('');
      setNewStaff({
        name: '',
        username: '',
        password: '',
        role: 'cashier',
        assignedShopId: shops?.[0]?.id || 'shop-main'
      });
      setMessage('Worker added. Sign in with username '+created.username+' and the password you assigned.');

    } catch(error) { alert(error.message); } finally {
      setStaffSaving(false);
    }
  };

  return (
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center space-x-2">
              <Users className="w-4 h-4 text-amber-500" />
              <span>{directory ? 'Workers' : 'Staff & Worker Accounts'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Workers sign in on the same website with their username and assigned password. No email is needed. The username admin is reserved.
            </p>
          </div>
        </div>

        {/* Add Staff Form */}
        <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase">Full Name</label>
            <input
              type="text"
              required
              value={newStaff.name}
              onChange={(e) => setNewStaff(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. John Mwangi"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase">Username</label>
            <input
              type="text"
              required
              value={newStaff.username}
              onChange={(e) => setNewStaff(prev => ({ ...prev, username: e.target.value }))}
              placeholder="e.g. john"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase">Password</label>
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="password" autoComplete="new-password" minLength={8}
                required
                value={newStaff.password}
                onChange={(e) => setNewStaff(prev => ({ ...prev, password: e.target.value }))}
                placeholder="At least 8 characters"
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase">Role / Branch</label>
            <div className="flex space-x-1.5">
              <select
                value={newStaff.role}
                onChange={(e) => setNewStaff(prev => ({ ...prev, role: e.target.value }))}
                className="w-1/2 px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="cashier">Worker</option>
                <option value="manager">Manager</option>
              </select>
              <select
                value={newStaff.assignedShopId}
                onChange={(e) => setNewStaff(prev => ({ ...prev, assignedShopId: e.target.value }))}
                className="w-1/2 px-2 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {(shops || []).map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={staffSaving}
              className="w-full py-2 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center space-x-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{staffSaving ? 'Adding...' : 'Add Staff'}</span>
            </button>
          </div>
        </form>

        {message && <p role="status" className="text-sm text-teal-800">{message}</p>}
        {directory && <div className="flex flex-wrap items-center gap-3">
          <strong className="mr-auto text-sm text-slate-900">{visible.length} of {accounts.length} workers</strong>
          <input type="search" aria-label="Search workers" placeholder="Name or username" value={query}
            onChange={e=>setQuery(e.target.value)} className="rounded-lg border border-slate-300 p-2 text-sm text-slate-900"/>
          <select aria-label="Filter workers by branch" value={branch} onChange={e=>setBranch(e.target.value)}
            className="rounded-lg border border-slate-300 p-2 text-sm text-slate-900">
            <option value="">All branches</option>
            {shops.map(shop=><option key={shop.id} value={shop.id}>{shop.name}</option>)}
          </select>
        </div>}
        {!visible.length && <p className="text-sm text-slate-500">{accounts.length?'No workers match these filters.':'No workers yet. Add your first worker above.'}</p>}
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {visible.map((u) => {
            const isAdminUser = u.role === 'admin' || u.id === 'usr-admin';
            const shopName = isAdminUser ? 'All branches' : shops.find(s => s.id === u.assignedShopId)?.name || 'Unassigned';
            return (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-slate-50/60">
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${
                    isAdminUser ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {(u.name || u.username || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 flex items-center space-x-2">
                      <span>{u.name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        isAdminUser ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {isAdminUser ? 'Admin' : u.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Username: <span className="font-semibold text-slate-700">{u.username}</span> • Branch: {shopName}
                    </div>
                  </div>
                </div>

                {!isAdminUser && onDeleteUser && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (confirm(`Remove staff member "${u.name}" (${u.username})? They will no longer be able to log in.`)) {
                        try { await onDeleteUser(u.id); } catch(error) { setMessage(error.message); }
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs flex items-center space-x-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
  );
}
