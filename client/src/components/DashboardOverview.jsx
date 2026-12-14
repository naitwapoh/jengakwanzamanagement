import React from 'react';
import {
  ShoppingCart,
  Package,
  Users,
  FileText,
  Truck,
  Receipt,
  Boxes,
  BarChart3,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Wallet
} from 'lucide-react';

export default function DashboardOverview({
  products = [],
  sales = [],
  customers = [],
  suppliers = [],
  expenses = [],
  proformas = [],
  deliveryNotes = [],
  purchases = [],
  currentShopId,
  currentUser,
  settings,
  onSelectTab
}) {
  const isOwner = currentUser?.role === 'admin';
  const currency = settings?.currencySymbol || 'Tsh';

  const inBranch = row => currentShopId==='all' || row.shopId===currentShopId;
  const branchSales=sales.filter(inBranch);
  const totalRevenue = branchSales.filter(s=>!s.paymentDetails?.isDebtRepayment).reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
  const cashCollected = branchSales.filter(s=>s.paymentMethod!=="credit").reduce((sum, s) => sum + Number(s.amountPaid !== undefined ? s.amountPaid : s.grandTotal || 0), 0);
  const totalExpenses = expenses.filter(inBranch).reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalDebt = customers.filter(inBranch).reduce((sum, c) => sum + Number(c.currentDebt || 0), 0);

  const inventoryCapital = products.reduce((sum, p) => {
    const total = Object.values(p.stock || {}).reduce((a, b) => a + Number(b), 0);
    const qty = currentShopId === 'all' ? total : Number(p.stock?.[currentShopId] || 0);
    return sum + Math.max(0, qty) * Number(p.costPrice || 0);
  }, 0);

  const availableCapital = inventoryCapital + cashCollected - totalExpenses;

  const lowStockCount = products.filter(p => {
    const total = Object.values(p.stock || {}).reduce((a, b) => a + Number(b), 0);
    const qty = currentShopId === 'all' ? total : Number(p.stock?.[currentShopId] || 0);
    return qty <= (p.minStockAlert || 10);
  }).length;

  const stats = [
    {
      label: 'Total Sales Revenue',
      value: `${currency} ${totalRevenue.toLocaleString()}`,
      sub: `${sales.length} completed sale${sales.length === 1 ? '' : 's'}`,
      icon: TrendingUp,
      color: 'bg-emerald-500/10 text-emerald-600 border-emerald-200',
      tab: 'pos'
    },
    {
      label: 'Inventory Products',
      value: products.length.toString(),
      sub: lowStockCount > 0 ? `${lowStockCount} low / out of stock` : 'All stock levels healthy',
      icon: Package,
      color: 'bg-amber-500/10 text-amber-600 border-amber-200',
      tab: isOwner ? 'inventory' : 'pos'
    },
    {
      label: 'Customer Debtors',
      value: `${currency} ${totalDebt.toLocaleString()}`,
      sub: `${customers.length} registered customer${customers.length === 1 ? '' : 's'}`,
      icon: Users,
      color: 'bg-blue-500/10 text-blue-600 border-blue-200',
      tab: 'debtors'
    },
    {
      label: 'Proformas & Deliveries',
      value: `${proformas.length} / ${deliveryNotes.length}`,
      sub: `${proformas.length} proformas • ${deliveryNotes.length} deliveries`,
      icon: FileText,
      color: 'bg-purple-500/10 text-purple-600 border-purple-200',
      tab: 'proformas'
    }
  ];

  if (isOwner) {
    stats.unshift({
      label: 'Available Capital',
      value: `${currency} ${availableCapital.toLocaleString()}`,
      sub: `Stock: ${currency} ${inventoryCapital.toLocaleString()} + Cash: ${currency} ${cashCollected.toLocaleString()} - Exp: ${currency} ${totalExpenses.toLocaleString()}`,
      icon: Wallet,
      color: 'bg-amber-500/15 text-amber-700 border-amber-300',
      tab: 'analytics'
    });
    stats.push(
      {
        label: 'Daily Expenses',
        value: `${currency} ${totalExpenses.toLocaleString()}`,
        sub: `${expenses.length} expense record${expenses.length === 1 ? '' : 's'}`,
        icon: Wallet,
        color: 'bg-rose-500/10 text-rose-600 border-rose-200',
        tab: 'expenses'
      },
      {
        label: 'Suppliers & POs',
        value: `${suppliers.length} / ${purchases.length}`,
        sub: `${suppliers.length} suppliers • ${purchases.length} purchase orders`,
        icon: Boxes,
        color: 'bg-cyan-500/10 text-cyan-600 border-cyan-200',
        tab: 'procurement'
      }
    );
  }

  const quickActions = [
    { id: 'pos', label: 'Open Point of Sale', desc: 'Create new cash or credit sale', icon: ShoppingCart, ownerOnly: false },
    { id: 'proformas', label: 'Proforma Invoices', desc: 'Create & print quotations', icon: FileText, ownerOnly: false },
    { id: 'deliveries', label: 'Delivery Notes', desc: 'Track & print dispatches', icon: Truck, ownerOnly: false },
    { id: 'debtors', label: 'Customer Debtors', desc: 'Manage credit & payments', icon: Users, ownerOnly: false },
    { id: 'inventory', label: 'Inventory & Stock', desc: 'Add products & adjust stock', icon: Package, ownerOnly: true },
    { id: 'procurement', label: 'Suppliers & POs', desc: 'Manage suppliers & restocks', icon: Boxes, ownerOnly: true },
    { id: 'expenses', label: 'Daily Expenses', desc: 'Record shop expenses', icon: Receipt, ownerOnly: true },
    { id: 'analytics', label: 'Reports & P&L', desc: 'View profit & loss reports', icon: BarChart3, ownerOnly: true }
  ].filter(item => isOwner || !item.ownerOnly);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">System Dashboard</h2>
          <p className="text-xs text-slate-500">
            Live overview of sales, stock, customers, proformas, deliveries{isOwner ? ', expenses & suppliers' : ''}.
          </p>
        </div>
        {lowStockCount > 0 && isOwner && (
          <button
            onClick={() => onSelectTab('inventory')}
            className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center space-x-2 hover:bg-amber-100 transition cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>{lowStockCount} Low Stock Alert{lowStockCount > 1 ? 's' : ''}</span>
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => onSelectTab(item.tab)}
              className="text-left bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-amber-300 transition group cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">{item.label}</p>
                  <p className="text-2xl font-black text-slate-900 mt-1">{item.value}</p>
                  <p className="text-xs text-slate-500 mt-1">{item.sub}</p>
                </div>
                <div className={`p-2.5 rounded-xl border ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick Access Modules */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Quick Access</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => onSelectTab(action.id)}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 transition text-left cursor-pointer group"
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-amber-500 group-hover:text-slate-950 transition">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">{action.label}</div>
                    <div className="text-[11px] text-slate-500">{action.desc}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
