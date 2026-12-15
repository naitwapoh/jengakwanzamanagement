import {todayEAT} from './todayEAT';
import ReportPeriod from './components/ReportPeriod';
import React, { useState, useEffect, useCallback } from 'react';
import ShiftPanel from './ShiftPanel';
import { api, cloudRequest } from './api';
import Navbar from './components/Navbar';
import PosTerminal from './components/PosTerminal';
const InventoryManager = React.lazy(() => import('./components/InventoryManager'));
const CustomerLedger = React.lazy(() => import('./components/CustomerLedger'));
const ProcurementManager = React.lazy(() => import('./components/ProcurementManager'));
const ExpenseTracker = React.lazy(() => import('./components/ExpenseTracker'));
const AnalyticsDashboard = React.lazy(() => import('./components/AnalyticsDashboard'));
const Workers = React.lazy(() => import('./components/Workers'));
const SettingsManager = React.lazy(() => import('./components/SettingsManager'));
const DocumentPrintModal = React.lazy(() => import('./components/DocumentPrintModal'));
const ProformaManager = React.lazy(() => import('./components/ProformaManager'));
const DeliveryManager = React.lazy(() => import('./components/DeliveryManager'));
import LoginPage from './components/LoginPage';
import DashboardOverview from './components/DashboardOverview';
import {getSupabase, supabaseSignOut} from './supabase';
import {getOnlineStatus,subscribeNetworkStatus,checkServerConnection} from './utils/offlineSync';
import { Loader2, WifiOff, CheckCircle2, RefreshCw } from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false); // pos | proformas | deliveries | inventory | debtors | procurement | expenses | analytics | settings
  const [currentShopId, setCurrentShopId] = useState('shop-main');
  
  // Offline & Synchronization State
  const [isOnline, setIsOnline] = useState(() => getOnlineStatus());
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState(null);

  const [currentUser,setCurrentUser]=useState(null);
  const canManage=['admin','manager'].includes(currentUser?.role);
  const isAuthenticated=Boolean(currentUser);
  const [loadError,setLoadError]=useState('');
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [sales, setSales] = useState([]);
  const [proformas, setProformas] = useState([]);
  const [deliveryNotes, setDeliveryNotes] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState(() => {
    const defaults = {
      businessName: 'JENGA KWANZA HARDWARE & STORES',
      tagline: 'OUR DUTY IS TO DELIGHT YOU.',
      currency: 'TZS',
      currencySymbol: 'Tsh',
      phone: '0788989889 / 0713550104',
      email: 'jengakwanzaltd@gmail.com',
      address: 'P.O.BOX 14991 ARUSHA',
      taxRate: 18,
      taxEnabled: false,
      logo: '/logo.png',
      receiptHeader: 'JENGA KWANZA HARDWARE & STORES',
      receiptFooter: 'Asante kwa kujenga nasi! Bidhaa zilizonunuliwa zinaweza kubadilishwa ndani ya siku 7 zikiwa katika hali nzuri na risiti halisi.',
      copyrightNotice: '© 2026 JENGA KWANZA HARDWARE & STORES. Haki Zote Zimehifadhiwa / All Rights Reserved.',
      defaultPrinterType: 'a4'
    };
    return defaults;
  });
  const [reportFilter,setReportFilter]=useState(()=>({period:'daily',date:todayEAT()}));
  const [analytics, setAnalytics] = useState(null);

  const [deliveryPrefill, setDeliveryPrefill] = useState(null);
  const [printDoc, setPrintDoc] = useState({
    isOpen: false,
    type: 'receipt', // 'receipt' | 'proforma' | 'delivery'
    data: null
  });

  // Fetch all initial data
  const loadData = async (user) => {
    setLoadError('');
    setLoading(true);
    try {
      const {shops:shopsRes,categories:catsRes,products:prodsRes,customers:custsRes,
        suppliers:supsRes=[],sales:salesRes,proformas:profRes,deliveryNotes:delivRes,
        transfers:trfsRes=[],purchases:posRes=[],expenses:expsRes=[],users:usersRes,
        settings:settRes}=await cloudRequest('bootstrap');
      if (Array.isArray(shopsRes)) { setShops(shopsRes); }
      if (Array.isArray(catsRes)) { setCategories(catsRes); }
      if (Array.isArray(prodsRes)) { setProducts(prodsRes); }
      if (Array.isArray(custsRes)) { setCustomers(custsRes); }
      if (Array.isArray(supsRes)) { setSuppliers(supsRes); }
      if (Array.isArray(salesRes)) { setSales(salesRes); }
      if (Array.isArray(profRes)) { setProformas(profRes); }
      if (Array.isArray(delivRes)) { setDeliveryNotes(delivRes); }
      if (Array.isArray(trfsRes)) { setTransfers(trfsRes); }
      if (Array.isArray(posRes)) { setPurchases(posRes); }
      if (Array.isArray(expsRes)) { setExpenses(expsRes); }
      if (Array.isArray(usersRes) && usersRes.length) {
        setUsers(usersRes);

        setCurrentUser(prev => {
          if (!prev) return null;
          const match = usersRes.find(u => u.id === prev.id);
          return match || prev;
        });
      }
      if (settRes && typeof settRes === 'object') {
        const mergedSettings = {
          ...settings,
          ...settRes,
          phone: (!settRes.phone || settRes.phone.includes('700 000')) ? '0788989889 / 0713550104' : settRes.phone,
          email: (!settRes.email || settRes.email.includes('info@') || settRes.email.includes('store@')) ? 'jengakwanzaltd@gmail.com' : settRes.email,
          address: (!settRes.address || settRes.address.includes('Kariakoo') || settRes.address.includes('Main Street')) ? 'P.O.BOX 14991 ARUSHA' : settRes.address,
          logo: settRes.logo || '/logo.png',
          currencySymbol: 'Tsh',
          currency: 'TZS'
        };
        setSettings(mergedSettings);

      }
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Refresh analytics whenever shop or tab changes
  const reportRequest=React.useRef(0);
  const refreshAnalytics = async () => {
    const request=++reportRequest.current;
    try {
      if (!canManage || activeTab!=='analytics') return;
      const summary = await api.getAnalyticsSummary({ shopId: currentShopId,...reportFilter });
      if(request===reportRequest.current) setAnalytics({...summary,shopId:currentShopId,filter:reportFilter});
    } catch (err) {
      if(request===reportRequest.current) setLoadError(err.message);
    }
  };

  const handleLogin = user => {
    setCurrentUser(user);
    setAnalytics(null);
    setCurrentShopId(user.role==='admin' ? 'shop-main' : user.assignedShopId);
    setActiveTab(user.role==='admin' ? 'dashboard' : 'pos');
    loadData(user);
  };
  const handleLogout = async () => {
    await supabaseSignOut();
    window.location.reload();
  };
  useEffect(()=>{
    let active=true;
    async function restore() {
      try {
        const client=getSupabase();
        const {data}=await client.auth.getSession();
        if(data.session) {
          const user=await api.me();
          if(active) handleLogin(user);
        } else if(active) setLoading(false);
      } catch(error) {
        if(active) { setLoading(false); setLoadError(error.message); }
      }
    }
    restore();
    const subscription=import.meta.env.VITE_SUPABASE_ANON_KEY && import.meta.env.VITE_SUPABASE_URL && getSupabase().auth.onAuthStateChange((event,session)=>{
      if (event==='SIGNED_OUT') setCurrentUser(null);
      if (event==='SIGNED_IN' && session?.user) {
        setCurrentUser(previous => previous && previous.id!==session.user.id ? null : previous);
      }
    });
    const unsubscribe=subscribeNetworkStatus(setIsOnline);
    const timer=setInterval(checkServerConnection,30000);
    return ()=>{active=false;if(subscription) subscription.data.subscription.unsubscribe();unsubscribe();clearInterval(timer);};
  },[]);
  useEffect(()=>{
    if (!loading && canManage && activeTab==='analytics') {setAnalytics(null);refreshAnalytics();}
  },[loading,currentUser?.id,currentShopId,activeTab,reportFilter]);
  const triggerSync=()=>loadData(currentUser);

  const currentShop = shops.find(s => s.id === currentShopId) || shops[0] || { id: 'shop-main', name: 'Main Hardware Hub' };

  // --- Handlers ---
  const handleCompleteSale = async (salePayload) => {
    const newSale = await api.createSale(salePayload);
    // Refresh products, customers, sales, and analytics
    const [updatedProds, updatedCusts, updatedSales] = await Promise.all([
      api.getProducts(),
      api.getCustomers(),
      api.getSales()
    ]);
    setProducts(updatedProds);
    setCustomers(updatedCusts);
    setSales(updatedSales);



    setPrintDoc({
      isOpen: true,
      type: 'receipt',
      data: newSale
    });
    refreshAnalytics();
    return newSale;
  };

  const handleSaveProduct = async (productData) => {
    const saved=productData.id ? await api.updateProduct(productData.id, productData) : await api.createProduct(productData);
    setProducts(prev=>productData.id ? prev.map(p=>p.id===saved.id?saved:p) : [saved,...prev]);

    refreshAnalytics();
  };

  const handleDeleteProduct = async (id) => {
    const targetId = String(id);
    await api.deleteProduct(targetId);
    setProducts(prev => {
      const filtered = prev.filter(p => String(p.id) !== targetId);

      return filtered;
    });
    refreshAnalytics();
  };

  const handleAdjustStock = async (id, payload) => {
    await api.adjustStock(id, payload);
    const updated = await api.getProducts();
    setProducts(updated);

    refreshAnalytics();
  };

  const handleSaveCustomer = async (custData) => {
    if (custData.id) {
      await api.updateCustomer(custData.id, custData);
    } else {
      await api.createCustomer({...custData,shopId:currentShop.id});
    }
    const updated = await api.getCustomers();
    setCustomers(updated);

  };

  const handlePayDebt = async (customerId, payload) => {
    const res = await api.payDebt(customerId, payload);
    const [updatedCusts, updatedSales] = await Promise.all([
      api.getCustomers(),
      api.getSales()
    ]);
    setCustomers(updatedCusts);
    setSales(updatedSales);


    if (res.receipt) {
      setPrintDoc({
        isOpen: true,
        type: 'receipt',
        data: res.receipt
      });
    }
    refreshAnalytics();
  };

  // --- Proforma Invoices Handlers ---
  const handleCreateProforma = async (payload) => {
    const newP = await api.createProforma(payload);
    const updated = await api.getProformas();
    setProformas(updated);

    setPrintDoc({
      isOpen: true,
      type: 'proforma',
      data: newP
    });
    return newP;
  };

  const handleUpdateProforma = async (id, payload) => {
    const updated = await api.updateProforma(id, payload);
    setProformas(prev => {
      const list = prev.map(p => p.id === id ? updated : p);

      return list;
    });
    return updated;
  };

  const handleDeleteProforma = async (id) => {
    await api.deleteProforma(id);
    setProformas(prev => {
      const list = prev.filter(p => p.id !== id);

      return list;
    });
  };

  const handleConvertToSale = async (proforma) => {
    const salePayload = {
      id: 'INV-' + proforma.id,
      proformaId: proforma.id,
      shopId: proforma.shopId || currentShop.id,
      shopName: proforma.shopName || currentShop.name,
      cashierId: currentUser.id,
      cashierName: currentUser.name,
      customerId: proforma.customerId,
      customerName: proforma.customerName,
      customerPhone: proforma.customerPhone,
      items: proforma.items,
      subtotal: proforma.subtotal,
      discountTotal: proforma.discountTotal || 0,
      taxRate: proforma.taxRate || 0,
      taxAmount: proforma.taxAmount || 0,
      grandTotal: proforma.grandTotal,
      paymentMethod: 'cash',
      paymentDetails: {
        note: `Converted from Proforma ${proforma.proformaNumber}`
      }
    };

    const newSale = await api.createSale(salePayload);


    const [updatedProds, updatedCusts, updatedSales, updatedProformas] = await Promise.all([
      api.getProducts(),
      api.getCustomers(),
      api.getSales(),
      api.getProformas()
    ]);
    setProducts(updatedProds);
    setCustomers(updatedCusts);
    setSales(updatedSales);
    setProformas(updatedProformas);




    refreshAnalytics();

    setPrintDoc({
      isOpen: true,
      type: 'receipt',
      data: newSale
    });
  };

  const handleSaveCartAsProforma = async ({ cart, subtotal, discountTotal, taxRate, taxAmount, grandTotal }) => {
    const payload = {
      shopId: currentShop.id,
      shopName: currentShop.name,
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      customerId: null,
      customerName: 'Counter Cash Customer',
      customerPhone: '',
      items: cart.map(it => ({
        productId: it.productId,
        sku: it.sku,
        name: it.name,
        unit: it.unit,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discount: it.discount || 0,
        priceType: it.priceType,
        total: it.total
      })),
      subtotal,
      discountTotal,
      taxRate,
      taxAmount,
      grandTotal,
      notes: 'Counter Quotation generated from POS'
    };

    const newP = await api.createProforma(payload);
    const updated = await api.getProformas();
    setProformas(updated);

    setPrintDoc({
      isOpen: true,
      type: 'proforma',
      data: newP
    });
  };

  // --- Delivery Notes Handlers ---
  const handleCreateDeliveryNote = async (payload) => {
    const newD = await api.createDeliveryNote(payload);
    const updated = await api.getDeliveryNotes();
    setDeliveryNotes(updated);

    setPrintDoc({
      isOpen: true,
      type: 'delivery',
      data: newD
    });
    return newD;
  };

  const handleUpdateDeliveryNote = async (id, payload) => {
    const updated = await api.updateDeliveryNote(id, payload);
    setDeliveryNotes(prev => {
      const list = prev.map(d => d.id === id ? updated : d);

      return list;
    });
    return updated;
  };

  const handleDeleteDeliveryNote = async (id) => {
    await api.deleteDeliveryNote(id);
    setDeliveryNotes(prev => {
      const list = prev.filter(d => d.id !== id);

      return list;
    });
  };

  const handleGenerateDeliveryFromDoc = (doc) => {
    setDeliveryPrefill(doc);
    setActiveTab('deliveries');
  };

  const handleCreateTransfer = async (transferData) => {
    await api.createTransfer(transferData);
    const [updatedTrfs, updatedProds] = await Promise.all([
      api.getTransfers(),
      api.getProducts()
    ]);
    setTransfers(updatedTrfs);
    setProducts(updatedProds);
  };

  const handleUpdateTransferStatus = async (id, status, receivedBy) => {
    await api.updateTransferStatus(id, { status, receivedBy });
    const [updatedTrfs, updatedProds] = await Promise.all([
      api.getTransfers(),
      api.getProducts()
    ]);
    setTransfers(updatedTrfs);
    setProducts(updatedProds);
  };

  const handleCreateSupplier = async (data) => {
    await api.createSupplier(data);
    const updated = await api.getSuppliers();
    setSuppliers(updated);
  };

  const handleCreatePurchase = async (poData) => {
    await api.createPurchase(poData);
    const [updatedPOs, updatedProds, updatedSups] = await Promise.all([
      api.getPurchases(),
      api.getProducts(),
      api.getSuppliers()
    ]);
    setPurchases(updatedPOs);
    setProducts(updatedProds);
    setSuppliers(updatedSups);
    refreshAnalytics();
  };

  const handleCreateExpense = async (expData) => {
    await api.createExpense(expData);
    const updated = await api.getExpenses();
    setExpenses(updated);
    refreshAnalytics();
  };

  const handleDeleteExpense = async (id) => {
    await api.deleteExpense(id);
    setExpenses(prev => prev.filter(e => e.id !== id));
    refreshAnalytics();
  };

  const handleSaveSettings = async (newSettings) => {
    const saved = await api.saveSettings(newSettings);
    setSettings(saved);
  };

  const handleCreateShop = async (newShop) => {
    await api.createShop(newShop);
    const updated = await api.getShops();
    setShops(updated);
  };

  const handleBulkImport = async (importedProducts) => {
    await api.bulkImportProducts(importedProducts);
    const updated = await api.getProducts();
    setProducts(updated);
    refreshAnalytics();
  };

  const handleClearAllProducts = async () => {
    await api.clearAllProducts();
    setProducts([]);
    refreshAnalytics();
  };

  // Low stock badge counter
  const lowStockCount = products.filter(p => {
    const qty = currentShopId === 'all'
      ? Object.values(p.stock || {}).reduce((a, b) => a + Number(b), 0)
      : Number(p.stock?.[currentShopId] || 0);
    return qty <= p.minStockAlert;
  }).length;

  const proformasCount = proformas.filter(p => p.status === 'issued').length;
  const deliveriesCount = deliveryNotes.filter(d => d.status === 'dispatched').length;

  if (loadError && currentUser) return <main className="p-8"><p role="alert">{loadError}</p><button onClick={triggerSync}>Retry</button> <button onClick={handleLogout}>Sign out</button></main>;
  if (loading) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <div className="p-3 bg-[#082825] rounded-2xl border border-slate-700/80 shadow-2xl flex items-center justify-center max-w-[220px]">
          <img src="/logo.png" alt="Jenga Kwanza Logo" className="h-16 w-auto object-contain" />
        </div>
        <div className="flex items-center space-x-2 text-slate-300 font-semibold text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>Starting Jenga Kwanza Enterprise ERP & POS...</span>
        </div>
      </div>
    );
  }

  const workerProps={
    users,
    async onCreateUser(data){
      const created=await api.createUser(data);
      setUsers(prev=>[...prev,created]);
      return created;
    },
    async onDeleteUser(id){
      await api.deleteUser(id);
      setUsers(prev=>prev.filter(u=>u.id!==id));
    }
  };

  // Gateway: If not authenticated, require Owner PIN or Staff selection
  if (!isAuthenticated) {
    return (
      <LoginPage
        users={users}
        settings={settings}
        shops={shops}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className={`min-h-screen min-h-[100dvh] bg-slate-100 flex flex-col font-sans select-none overflow-x-hidden transition-all duration-200 ${isSidebarCollapsed ? 'md:pl-16' : 'md:pl-64'}`}>
      
      {/* Global Navigation Bar */}
      <Navbar
        shops={shops}
        currentShopId={currentShopId}
        onSelectShop={setCurrentShopId}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentUser={currentUser}
        onLogout={handleLogout}
        cartCount={0}
        lowStockCount={lowStockCount}
        proformasCount={proformasCount}
        deliveriesCount={deliveriesCount}
        isOnline={isOnline}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed(prev => !prev)}
        pendingCount={offlineQueue.length}
        isSyncing={isSyncing}
        queueItems={offlineQueue}
        onTriggerSync={triggerSync}
      />

      {/* Sync Success Banner */}
      {syncBanner && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-md animate-in slide-in-from-top duration-200">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
            <span>{syncBanner}</span>
          </div>
          <button 
            onClick={() => setSyncBanner(null)} 
            className="text-white hover:text-emerald-200 text-xs font-black p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Offline Mode Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white px-3 sm:px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-sm border-b border-amber-700/60">
          <div className="flex items-center space-x-2">
            <WifiOff className="w-4 h-4 text-amber-200 animate-pulse shrink-0" />
            <span className="leading-tight">
              Offline. Reconnect before saving transactions.
            </span>
          </div>
          {offlineQueue.length > 0 && (
            <span className="ml-2 bg-amber-800 text-amber-100 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0">
              {offlineQueue.length} pending sync
            </span>
          )}
        </div>
      )}

      <React.Suspense fallback={<p className="p-5">Loading…</p>}>
      <main className="flex-1 overflow-x-hidden p-3 sm:p-4 max-w-[1600px] w-full mx-auto">
        {(currentUser.role !== 'admin' || ['dashboard','workers'].includes(activeTab)) &&
          <ShiftPanel key={currentUser.id} user={currentUser} shops={shops} />}
        {activeTab === 'dashboard' && (
          <DashboardOverview
            products={products}
            sales={sales}
            customers={customers}
            suppliers={suppliers}
            expenses={expenses}
            proformas={proformas}
            deliveryNotes={deliveryNotes}
            purchases={purchases}
            currentShopId={currentShopId}
            currentUser={currentUser}
            settings={settings}
            onSelectTab={setActiveTab}
          />
        )}

        {activeTab === 'pos' && (
          <PosTerminal key={currentShopId}
            products={products}
            categories={categories}
            currentShopId={currentShopId}
            currentShop={currentShop}
            settings={settings}
            currentUser={currentUser}
            customers={customers}
            onCompleteSale={handleCompleteSale}
            onSaveCartAsProforma={handleSaveCartAsProforma}
          />
        )}

        {activeTab === 'proformas' && (
          <ProformaManager
            proformas={proformas}
            products={products}
            customers={customers}
            shops={shops}
            currentShopId={currentShopId}
            currentShop={currentShop}
            currentUser={currentUser}
            settings={settings}
            onCreateProforma={handleCreateProforma}
            onUpdateProforma={handleUpdateProforma}
            onDeleteProforma={handleDeleteProforma}
            onConvertToSale={handleConvertToSale}
            onOpenPrintModal={(type, doc) => setPrintDoc({ isOpen: true, type, data: doc })}
            onGenerateDeliveryNote={handleGenerateDeliveryFromDoc}
          />
        )}

        {activeTab === 'deliveries' && (
          <DeliveryManager
            deliveryNotes={deliveryNotes}
            sales={sales}
            products={products}
            customers={customers}
            shops={shops}
            currentShopId={currentShopId}
            currentShop={currentShop}
            currentUser={currentUser}
            settings={settings}
            onCreateDeliveryNote={handleCreateDeliveryNote}
            onUpdateDeliveryNote={handleUpdateDeliveryNote}
            onDeleteDeliveryNote={handleDeleteDeliveryNote}
            onOpenPrintModal={(type, doc) => setPrintDoc({ isOpen: true, type, data: doc })}
            prefilledData={deliveryPrefill}
          />
        )}

        {activeTab === 'inventory' && currentUser?.role === 'admin' && (
          <InventoryManager
            products={products}
            categories={categories}
            shops={shops}
            currentShopId={currentShopId}
            currentShop={currentShop}
            currentUser={currentUser}
            settings={settings}
            onCreateCategory={async name=>{
              const created=await api.createCategory({name});
              setCategories(prev=>[...prev,created]);
              return created;
            }}
            onDeleteCategory={async id=>{
              await api.deleteCategory(id);
              setCategories(prev=>prev.filter(c=>c.id!==id));
            }}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onAdjustStock={handleAdjustStock}
            onBulkImport={handleBulkImport}
            onClearAll={handleClearAllProducts}
          />
        )}

        {activeTab === 'debtors' && (
          <CustomerLedger
            customers={customers}
            currentShop={currentShop}
            currentUser={currentUser}
            settings={settings}
            onSaveCustomer={handleSaveCustomer}
            onPayDebt={handlePayDebt}
          />
        )}

        {activeTab === 'procurement' && currentUser?.role === 'admin' && (
          <ProcurementManager
            suppliers={suppliers}
            purchases={purchases}
            products={products}
            shops={shops}
            currentShopId={currentShopId}
            currentUser={currentUser}
            settings={settings}
            onCreateSupplier={handleCreateSupplier}
            onCreatePurchase={handleCreatePurchase}
          />
        )}

        {activeTab === 'expenses' && canManage && (
          <ExpenseTracker
            expenses={expenses}
            shops={shops}
            currentShopId={currentShopId}
            currentShop={currentShop}
            currentUser={currentUser}
            settings={settings}
            onCreateExpense={handleCreateExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'analytics' && canManage && (
          <>
          <ReportPeriod value={reportFilter} onChange={setReportFilter}/>
          <AnalyticsDashboard key={[currentShopId,reportFilter.period,reportFilter.date].join(":")}
            analytics={analytics?.shopId===currentShopId && analytics.filter===reportFilter ? analytics : null}
            sales={analytics?.register || []}
            shops={shops}
            currentShopId={currentShopId}
            currentShop={currentShop}
            settings={settings}
            onViewReceipt={(sale) => setPrintDoc({ isOpen: true, type: 'receipt', data: sale })}
          />
          </>
        )}

        {activeTab==='team' && currentUser.role==='manager' &&
          <ShiftPanel user={currentUser} shops={shops} team />}
        {activeTab === 'workers' && currentUser.role === 'admin' && (
          <Workers directory shops={shops} {...workerProps} />
        )}

        {activeTab === 'settings' && currentUser?.role === 'admin' && (
          <SettingsManager
            settings={settings}
            shops={shops}
            {...workerProps}
            onSaveSettings={handleSaveSettings}
            onCreateShop={handleCreateShop}
          />
        )}
      </main>

      {/* Universal Multi-Printer Document Modal (Receipts, Proformas, Delivery Notes) */}
      {printDoc.isOpen && <DocumentPrintModal
        isOpen={printDoc.isOpen}
        onClose={() => setPrintDoc({ isOpen: false, type: 'receipt', data: null })}
        documentType={printDoc.type}
        documentData={printDoc.data}
        settings={settings}
      />}
      </React.Suspense>
    </div>
  );
}
