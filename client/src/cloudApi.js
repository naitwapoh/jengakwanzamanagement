import { getSupabase } from './supabase';

export async function cloudRequest(path, method = 'GET', body) {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) throw new Error('Sign in to continue.');
  const response = await fetch('/api/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type':'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const details = await response.json().catch(() => ({}));
    throw new Error(details.error || 'Request failed (' + response.status + ')');
  }
  return response.json();
}

export const cloudApi = {};
const collections = [
  ['Shops','Shop','shops'], ['Categories','Category','categories'], ['Products','Product','products'],
  ['Customers','Customer','customers'], ['Sales','Sale','sales'], ['Proformas','Proforma','proformas'],
  ['DeliveryNotes','DeliveryNote','delivery-notes'], ['Suppliers','Supplier','suppliers'],
  ['Purchases','Purchase','purchases'], ['Transfers','Transfer','transfers'], ['Expenses','Expense','expenses'],
  ['Users','User','users']
];
for (const [plural,singular,path] of collections) {
  cloudApi['get'+plural] = (params={}) => cloudRequest(path+'?'+new URLSearchParams(params));
  cloudApi['create'+singular] = data => cloudRequest(path,'POST',data);
  cloudApi['update'+singular] = (id,data) => cloudRequest(path+'/'+encodeURIComponent(id),'PUT',data);
  cloudApi['delete'+singular] = id => cloudRequest(path+'/'+encodeURIComponent(id),'DELETE');
}
Object.assign(cloudApi,{
  adjustStock:(id,data)=>cloudRequest('products/'+encodeURIComponent(id)+'/adjust','POST',data),
  payDebt:(id,data)=>cloudRequest('customers/'+encodeURIComponent(id)+'/pay-debt','POST',data),
  updateTransferStatus:(id,data)=>cloudRequest('transfers/'+encodeURIComponent(id)+'/status','PUT',data),
  bulkImportProducts:products=>cloudRequest('products/bulk','POST',{products}),
  clearAllProducts:()=>cloudRequest('products/clear-all','POST'),
  getAnalyticsSummary:(params={})=>cloudRequest('analytics/summary?'+new URLSearchParams(params)),
  getSettings:()=>cloudRequest('settings'),
  saveSettings:data=>cloudRequest('settings','POST',data),
  resetClean:()=>cloudRequest('system/reset-clean','POST'),
  clearTransactions:()=>cloudRequest('system/clear-transactions','POST'),
  importBackup:data=>cloudRequest('system/import','POST',data)
});
