import { getSupabase } from './supabase';

export async function cloudRequest(path, method = 'GET', body) {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) throw new Error('Sign in to continue.');
  const response = await fetch('/api/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + data.session.access_token, ...(body===undefined ? {} : {'Content-Type':'application/json'}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const details = await response.json().catch(() => ({}));
    throw new Error(details.error || 'Request failed (' + response.status + ')');
  }
  if(response.status===204) return {success:true};
  const result=await response.json();
  if(method==='DELETE' && result.success!==true) throw new Error('Deletion was not confirmed. Refresh and try again.');
  return result;
}

export const api = {};
const collections = [
  ['Shops','Shop','shops'], ['Categories','Category','categories'], ['Products','Product','products'],
  ['Customers','Customer','customers'], ['Sales','Sale','sales'], ['Proformas','Proforma','proformas'],
  ['DeliveryNotes','DeliveryNote','delivery-notes'], ['Suppliers','Supplier','suppliers'],
  ['Purchases','Purchase','purchases'], ['Transfers','Transfer','transfers'], ['Expenses','Expense','expenses'],
  ['Users','User','users']
];
for (const [plural,singular,path] of collections) {
  api['get'+plural] = (params={}) => cloudRequest(path+'?'+new URLSearchParams(params));
  api['create'+singular] = data => cloudRequest(path,'POST',data);
  api['update'+singular] = (id,data) => cloudRequest(path+'/'+encodeURIComponent(id),'PUT',data);
  api['delete'+singular] = id => cloudRequest(path+'/'+encodeURIComponent(id),'DELETE');
}
Object.assign(api,{
  adjustStock:(id,data)=>cloudRequest('products/'+encodeURIComponent(id)+'/adjust','POST',data),
  payDebt:(id,data)=>cloudRequest('customers/'+encodeURIComponent(id)+'/pay-debt','POST',data),
  updateTransferStatus:(id,data)=>cloudRequest('transfers/'+encodeURIComponent(id)+'/status','PUT',data),
  bulkImportProducts:products=>cloudRequest('products/bulk','POST',{products}),
  clearAllProducts:()=>cloudRequest('products/clear-all','POST'),
  getAnalyticsSummary:(params={})=>cloudRequest('analytics/summary?'+new URLSearchParams(params)),
  getSettings:()=>cloudRequest('settings'),
  saveSettings:data=>cloudRequest('settings','POST',data),
  me:()=>cloudRequest('me'),
});

export default api;
