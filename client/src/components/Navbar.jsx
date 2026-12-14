import React, { useState } from 'react';
import { 
  Building2, 
  ShoppingCart, 
  Package, 
  Users, 
  Truck, 
  Receipt, 
  BarChart3, 
  Settings, 
  Store, 
  Lock, 
  ShieldCheck, 
  Bell,
  ChevronDown,
  FileText,
  Boxes,
  LogOut,
  Sparkles,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  X,
  HardDrive,
  LayoutDashboard,
  Menu,
  ChevronLeft,
  ChevronRight,
  Wallet
} from 'lucide-react';

export default function Navbar({
  shops,
  currentShopId,
  onSelectShop,
  activeTab,
  onSelectTab,
  currentUser,
  onOpenUserModal,
  onLogout,
  cartCount,
  lowStockCount,
  proformasCount,
  deliveriesCount,
  isOnline = true,
  pendingCount = 0,
  isSyncing = false,
  queueItems = [],
  onTriggerSync,
  isSidebarCollapsed = false,
  onToggleSidebar
}) {
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const currentShop = shops.find(s => s.id === currentShopId);
  const isOwner = currentUser?.role === 'admin';

  // All available system modules
  const allNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, ownerOnly: false },
    { id: 'pos', label: 'Point of Sale (POS)', icon: ShoppingCart, badge: cartCount > 0 ? cartCount : null, color: 'bg-emerald-500', ownerOnly: false },
    { id: 'proformas', label: 'Proforma Invoices', icon: FileText, badge: proformasCount > 0 ? proformasCount : null, color: 'bg-amber-500', ownerOnly: false },
    { id: 'deliveries', label: 'Delivery Notes', icon: Truck, badge: deliveriesCount > 0 ? deliveriesCount : null, color: 'bg-blue-500', ownerOnly: false },
    { id: 'debtors', label: 'Customer Debtors & Credit', icon: Users, ownerOnly: false },
    { id: 'inventory', label: 'Inventory & Stock', icon: Package, badge: lowStockCount > 0 ? `${lowStockCount} Low` : null, color: 'bg-amber-500', ownerOnly: true },
    { id: 'procurement', label: 'Suppliers & POs', icon: Boxes, ownerOnly: true },
    { id: 'expenses', label: 'Daily Expenses', icon: Receipt, ownerOnly: true },
    { id: 'capital', label: 'Available Capital', icon: Wallet, ownerOnly: true },
    { id: 'analytics', label: 'Reports & P&L', icon: BarChart3, ownerOnly: true },
    { id: 'settings', label: 'Settings', icon: Settings, ownerOnly: true },
  ];

  // Restrict items if logged in as employee / cashier
  const navItems = isOwner ? allNavItems : allNavItems.filter(item => !item.ownerOnly);

  const SidebarContent = ({ collapsed = false }) => (
    <div className="flex flex-col h-full bg-slate-900 text-white select-none">
      {/* Brand & Logo + Collapse Toggle */}
      <div className={`p-3 border-b border-slate-800 flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {!collapsed && (
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="h-9 px-2 rounded-xl bg-[#082825] border border-slate-700/70 flex items-center justify-center overflow-hidden shadow-sm shrink-0">
              <img
                src="/logo.png"
                alt="Jenga Kwanza Logo"
                className="h-6 w-auto max-w-[90px] object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-xs tracking-wide text-white uppercase truncate">
                Jenga Kwanza
              </div>
              <span className="inline-block text-[9px] font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.2 rounded-full uppercase tracking-wider mt-0.5">
                {isOwner ? '👑 Owner' : '👷 Staff'}
              </span>
            </div>
          </div>
        )}
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden md:flex p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            title={collapsed ? 'Show Menu' : 'Hide Menu'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Shop Switcher */}
      {!collapsed && shops.length > 0 && (
        <div className="px-3 py-3 border-b border-slate-800/80">
          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 px-1">
            Active Branch
          </label>
          <select
            value={currentShopId}
            onChange={(e) => onSelectShop(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {isOwner && <option value="all">All Branches</option>}
            {shops.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Vertical Left Navigation Menu */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                setIsMobileMenuOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </div>
              {!collapsed && item.badge && (
                <span className={`ml-2 text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                  isActive ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Status & User */}
      <div className="p-2.5 border-t border-slate-800 space-y-2 bg-slate-950/50">
        <button
          onClick={() => setIsSyncModalOpen(true)}
          title={!isOnline ? 'Offline Mode' : 'Online'}
          className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
            !isOnline
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              : pendingCount > 0
              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
              : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
          }`}
        >
          <span className="flex items-center space-x-2">
            {!isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            {!collapsed && <span>{!isOnline ? 'Offline Mode' : isSyncing ? 'Syncing...' : 'Online'}</span>}
          </span>
          {!collapsed && pendingCount > 0 && (
            <span className="bg-amber-500 text-slate-950 text-[10px] px-1.5 rounded-full font-black">
              {pendingCount}
            </span>
          )}
        </button>

        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1'}`}>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{currentUser?.name || 'User'}</div>
              <div className="text-[10px] text-slate-400 uppercase">{isOwner ? 'Store Owner' : currentUser?.role || 'Staff'}</div>
            </div>
          )}
          <button
            onClick={onLogout}
            className="p-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white transition cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / iPad Fixed Left Sidebar */}
      <aside className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-40 border-r border-slate-800 shadow-xl transition-all duration-200 ${isSidebarCollapsed ? 'md:w-16' : 'md:w-64'}`}>
        <SidebarContent collapsed={isSidebarCollapsed} />
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden bg-slate-900 text-white sticky top-0 z-40 px-3 py-2.5 border-b border-slate-800 flex items-center justify-between shadow-md">
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-extrabold text-sm tracking-wide uppercase">Jenga Kwanza</span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsSyncModalOpen(true)}
            className={`p-2 rounded-lg border ${
              !isOnline ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {!isOnline ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
          </button>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Left Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl">
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white z-20"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}
      {/* Offline Status & Sync Management Modal */}
      {isSyncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl text-white relative">
            <button
              onClick={() => setIsSyncModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                !isOnline 
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
              }`}>
                {!isOnline ? <WifiOff className="w-5 h-5" /> : <Wifi className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-extrabold text-base">Network & Offline Sync</h3>
                <p className="text-xs text-slate-400">Local data cache & synchronization status</p>
              </div>
            </div>

            {/* Connection Status Card */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 mb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Connection State:</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center space-x-1.5 ${
                  isOnline 
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                  <span>{isOnline ? 'Online (Connected)' : 'Offline (Working Locally)'}</span>
                </span>
              </div>
              <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-slate-800/80">
                <span className="text-xs text-slate-400">Pending Local Transactions:</span>
                <span className="text-xs font-black font-mono text-amber-400">{pendingCount} actions</span>
              </div>
            </div>

            {/* Queue Items Preview */}
            <div className="mb-4">
              <div className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>Pending Queue ({queueItems.length})</span>
                {pendingCount > 0 && isOnline && (
                  <button
                    onClick={() => {
                      if (onTriggerSync) onTriggerSync();
                    }}
                    disabled={isSyncing}
                    className="text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center space-x-1 transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Sync All Now</span>
                  </button>
                )}
              </div>

              {queueItems.length === 0 ? (
                <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-4 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-emerald-300">All data is fully synchronized</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">No offline sales or adjustments waiting in queue</p>
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 text-xs">
                  {queueItems.map((item, idx) => (
                    <div key={item.id || idx} className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-white">{item.description || item.type}</div>
                        <div className="text-[10px] text-slate-400 flex items-center space-x-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{new Date(item.createdAt).toLocaleTimeString()}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-md">
                        {item.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Offline Engine Explanation */}
            <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-400 mb-4 flex items-start space-x-2.5">
              <HardDrive className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Zero Downtime Guarantee:</strong> You can create sales, print receipts, register customers, and issue quotes without any internet connection. All actions will automatically synchronize as soon as connection is restored.
              </p>
            </div>

            {/* Owner & Management Contact Info */}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 space-y-1 mb-4">
              <div className="font-extrabold text-[11px] uppercase tracking-wider text-amber-400">
                Owner & Management Contacts
              </div>
              <div className="flex items-center space-x-1.5 text-slate-300">
                <span>📍 Address: <strong>P.O.BOX 14991 ARUSHA</strong></span>
              </div>
              <div className="flex items-center space-x-1.5 text-slate-300">
                <span>📞 Tel: <strong className="text-amber-400">0788989889 / 0713550104</strong></span>
              </div>
              <div className="flex items-center space-x-1.5 text-slate-400">
                <span>✉️ Email: <a href="mailto:jengakwanzaltd@gmail.com" className="text-white hover:text-amber-400 underline font-medium">jengakwanzaltd@gmail.com</a></span>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {isOnline && pendingCount > 0 && (
                <button
                  onClick={() => {
                    if (onTriggerSync) onTriggerSync();
                  }}
                  disabled={isSyncing}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing...' : 'Sync Transactions Now'}</span>
                </button>
              )}
              <button
                onClick={() => setIsSyncModalOpen(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
