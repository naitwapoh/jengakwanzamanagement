const assert=require('node:assert/strict');
const http=require('node:http');
const seed={shops:[{id:'shop-main',name:'Main'}]};
const ownerId=require('node:crypto').randomUUID();
const profiles=[{id:ownerId,name:'Owner',role:'admin',username:'admin'}];
let revision=0;
let workerLogin;
const fake=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const path=url.pathname;
 let raw='';for await(const chunk of req)raw+=chunk;
 const body=raw?JSON.parse(raw):{};
 function send(data){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
 if(path==='/auth/v1/user')return send({id:req.headers.authorization.slice(7)});
 if(path==='/auth/v1/admin/users/'+ownerId)return send({id:ownerId,email:'owner@example.test'});
 if(req.method==='DELETE' && path.startsWith('/auth/v1/admin/users/')){
   const id=path.split('/').pop();
   const index=profiles.findIndex(p=>p.id===id);
   if(index>=0)profiles.splice(index,1);
   return send({id});
 }
 if(path==='/auth/v1/admin/users'){
   workerLogin=body;
   return send({id:'worker'});
 }
 if(path==='/auth/v1/token'){
   const id=body.email==='owner@example.test' && body.password==='owner-test-only'?ownerId:
     workerLogin?.email_confirm && body.email===workerLogin.email && body.password===workerLogin.password?'worker':null;
   if(!id){res.statusCode=400;return send({message:'Invalid credentials'});}
   return send({user:{id},access_token:id,refresh_token:'test-refresh',expires_in:3600,token_type:'bearer'});
 }
 if(path==='/rest/v1/profiles' && req.method==='POST'){profiles.push(body);return send(null)}
 if(path==='/rest/v1/rpc/store_read')return send({revision,...Object.fromEntries(body.names.map(k=>[k,seed[k]||[]]))});
 if(path==='/rest/v1/rpc/store_write'){
  if(body.expected!==revision)return send(false);
  for(const [key,{removed,saved}] of Object.entries(body.changes)){
   seed[key]=[...saved,...(seed[key]||[]).filter(row=>!removed.includes(row.id)&&!saved.some(x=>x.id===row.id))];
  }
  revision++;return send(true);
 }
 if(path==='/rest/v1/worker_shifts'){
   const shifts=seed.worker_shifts ||= [];
   if(req.method==='POST'){shifts.push({...body,id:'shift1',ended_at:null});return send(null)}
   const rows=shifts.filter(r=>['worker_id','id','shop_id'].every(k=>!url.searchParams.has(k)||r[k]===url.searchParams.get(k).slice(3)));
   if(req.method==='PATCH'){const open=rows.filter(r=>!r.ended_at);open.forEach(r=>Object.assign(r,body));return send(open)}
   return send(rows);
 }
 let rows=path.endsWith('profiles')?profiles:seed[path.split('/').at(-1)]||[];
 for(const k of ['username','role'])if(url.searchParams.has(k))rows=rows.filter(r=>r[k]===url.searchParams.get(k).slice(3));
 if(url.searchParams.has('id'))rows=rows.filter(r=>r.id===url.searchParams.get('id').slice(3));
 send(rows);
});
fake.listen(0,'127.0.0.1',async()=>{
 process.env.SUPABASE_URL='http://127.0.0.1:'+fake.address().port;
 process.env.VITE_SUPABASE_ANON_KEY='test-publishable';
 process.env.SUPABASE_SECRET_KEY='test-only';
 const app=require('../server');
 const server=app.listen(0,'127.0.0.1',async()=>{
 const call=async(path,data,user=ownerId,method=data?'POST':'GET',expected=null)=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method,headers:{authorization:'Bearer '+user,'content-type':'application/json'},body:data?JSON.stringify(data):undefined});
  const result=await r.text();
  if(expected)assert.equal(r.status,expected,path+result);else assert.ok(r.ok,path+' '+r.status+' '+result);
  return r.ok?JSON.parse(result):null;
 };
 try{
  for(const endpoint of ['health','me','shops','products','customers','users','proformas','delivery-notes','settings','analytics/summary','sales','expenses','transfers','suppliers','purchases','categories'])await call(endpoint);
  const branch=await call('shops',{name:'Second'});
  const worker=await call('users',{name:'Cashier',username:'teststaff',password:'test-only',role:'cashier',assignedShopId:branch.id});
  assert.equal(worker.assignedShopId,branch.id);
  const {signIn}=await import('../client/src/signIn.js');
  const request=(path,options)=>fetch('http://127.0.0.1:'+server.address().port+path,options);
  const {createClient}=require('@supabase/supabase-js');
  const {auth}=createClient(process.env.SUPABASE_URL,'test-publishable',{auth:{persistSession:false,autoRefreshToken:false}});
  let session;
  await signIn({setSession:tokens=>{session=tokens;return {error:null}}},' ADMIN ','owner-test-only',request);
  assert.deepEqual(session,{access_token:ownerId,refresh_token:'test-refresh'});
  assert.equal((await call('me',null,session.access_token)).role,'admin');
  await assert.rejects(signIn(auth,'admin','wrong',request),/Incorrect/);
  await assert.rejects(signIn(auth,'someone@example.test','test-only',request),/username/);
  await call('users',{username:'ADMIN',name:'Reserved',password:'test-only',role:'cashier',assignedShopId:branch.id},ownerId,'POST',400);
  await signIn(auth,' TestStaff ','test-only',request);
  const staffSession=(await auth.getSession()).data.session;
  const staffProfile=await call('me',null,staffSession.access_token);
  assert.equal(staffProfile.assignedShopId,branch.id);
  assert.equal(staffProfile.role,'cashier');
  await call('users',null,staffSession.access_token,'GET',403);
  await assert.rejects(signIn(auth,'TestStaff','wrong',request));
  const start=await call('bootstrap',null,'worker');
  assert.equal(start.shops.length,1);
  assert.equal(start.users.length,1);
  assert.equal(start.expenses,undefined);
  assert.equal((await call('bootstrap')).shops.length,2);
  await call('shifts',{action:'start'},ownerId,'POST',403);
  await call('shifts?day=2026-02-30',null,ownerId,'GET',400);
  await call('shifts',{action:'start',worker_id:ownerId,shop_id:'shop-main'},'worker');
  const shift=(await call('shifts')).rows[0];
  assert.equal(shift.worker_id,'worker');
  assert.equal(shift.shop_id,branch.id);
  await call('shifts',{action:'end',id:shift.id},'worker');
  assert.ok((await call('shifts')).rows[0].ended_at);
  await call('shifts',{action:'end',id:shift.id},'worker','POST',409);
  assert.equal((await call('shops',null,'worker')).length,1);
  await call('settings',{taxRate:0},'worker','POST',403);
  await call('sales',{shopId:'shop-main'},'worker','POST',403);
  await call('settings',{taxRate:18});
  const product=await call('products',{name:'Test',stock:{[branch.id]:2,'shop-main':6},retailPrice:55});
  const customer=await call('customers',{name:'Customer'},'worker');
  const sale={id:'sale-test',items:[{productId:product.id,quantity:2,unitPrice:55,total:100,discount:10}],subtotal:110,discountTotal:10,taxRate:18,taxAmount:18,grandTotal:118,paymentMethod:'credit',customerId:customer.id};
  await call('sales',{...sale,taxAmount:1},'worker','POST',400);
  await Promise.all([call('sales',sale,'worker'),call('sales',sale,'worker')]);
  assert.equal(seed.sales.length,1);assert.equal(seed.customers[0].currentDebt,118);
  assert.equal(seed.products[0].stock[branch.id],0);
  await call('sales',{...sale,id:'another'},'worker','POST',409);
  await call('customers/'+customer.id+'/pay-debt',{amount:18,id:'repay'},'worker');
  assert.equal(seed.customers[0].currentDebt,100);
  const tr=await call('transfers',{fromShopId:'shop-main',toShopId:branch.id,items:[{productId:product.id,quantity:3}]});
  for(const status of ['received','received','cancelled'])await call('transfers/'+tr.id+'/status',{status},ownerId,'PUT');
  assert.equal(seed.products[0].stock[branch.id],3);
  assert.equal(seed.products[0].stock['shop-main'],3);
  const report=await call('analytics/summary');
  assert.equal(report.totalRevenue,118);
  assert.equal(report.totalVAT,18);
  assert.equal(report.register.length,seed.sales.length);
  const filtered=await call('analytics/summary?shopId='+branch.id);
  assert.ok(filtered.register.every(r=>r.shopId===branch.id));
  const timed=(createdAt,shopId='shop-main')=>({createdAt,shopId,grandTotal:118,taxAmount:18,paymentMethod:'cash',items:[{name:'Test',costPrice:50,quantity:1,total:100}]});
  seed.sales=['2023-12-31T20:59:59Z','2023-12-31T21:00:00Z','2024-02-28T21:00:00Z','2024-02-29T20:59:59Z','2024-02-29T21:00:00Z','2024-12-29T21:00:00Z','2024-12-31T21:00:00Z','2025-01-05T21:00:00Z'].map(t=>timed(t));
  seed.sales.push(timed('2024-02-29T10:00:00Z',branch.id));
  seed.expenses=['2024-02-01','2024-02-29','2024-03-01'].map(date=>({id:'expense-'+date,date,amount:10,shopId:'shop-main'}));
  for(const [period,date,count,expenses] of [
    ['daily','2024-02-29',2,10],['monthly','2024-02-01',2,20],
    ['weekly','2025-01-01',2,0],['yearly','2024-04-30',5,30],['daily','2024-04-01',0,0]
  ]){
    const a=await call('analytics/summary?shopId=shop-main&period='+period+'&date='+date);
    assert.equal(a.register.length,count,period);
    assert.equal(a.totalRevenue,count*118);
    assert.equal(a.totalVAT,count*18);
    assert.equal(a.totalExpenses,expenses);
    assert.equal(a.netProfit,count*50-expenses);
    assert.equal(a.paymentBreakdown.cash,count*118);
    assert.ok(a.periodLabel.includes('EAT'));
  }
  await call('analytics/summary?period=weekly&date=2025-02-29',null,ownerId,'GET',400);
  await call('analytics/summary?period=bad',null,ownerId,'GET',400);
  const manager=require('node:crypto').randomUUID();
  profiles.push({id:manager,role:'manager',shop_id:branch.id,name:'Supervisor',username:'manager'});
  await call('analytics/summary',null,'worker','GET',403);
  await call('expenses',{amount:2,shopId:'shop-main'},manager,'POST',403);
  await call('categories',{name:'Test'},manager,'POST',403);
  const expense=await call('expenses',{amount:5,shopId:branch.id},manager);
  assert.equal(expense.approvedBy,'Supervisor');
  assert.equal((await call('bootstrap',null,manager)).expenses.length,1);
  const branchReport=await call('analytics/summary?shopId=all',null,manager);
  assert.equal(branchReport.totalExpenses,5);
  assert.equal(branchReport.totalPayables,null);
  assert.ok(branchReport.register.every(s=>s.shopId===branch.id));
  seed.worker_shifts.push({worker_id:'other',shop_id:'shop-main'});
  assert.equal((await call('shifts?team=1',null,manager)).rows.length,1);
  await call('expenses/'+expense.id,null,manager,'DELETE',403);
  await call('expenses/'+expense.id,null,ownerId,'DELETE',200);
  const category=await call('categories',{name:'  PVC   Pipes '});
  assert.equal(category.name,'PVC Pipes');
  await call('categories',{name:'pvc pipes'},ownerId,'POST',409);
  const item=await call('products',{name:'Pipe',category:category.name,stock:{'shop-main':5}});
  await call('categories/'+category.id,null,ownerId,'DELETE',409);
  const changed=await call('products/'+item.id,{...item,name:'Long Pipe',originalStock:{'shop-main':3},stock:{'shop-main':3}},ownerId,'PUT');
  assert.equal(changed.stock['shop-main'],5);
  assert.equal(changed.name,'Long Pipe');
  await call('products/'+item.id,null,ownerId,'DELETE');
  await call('products/'+item.id,null,ownerId,'DELETE',404);
  await call('categories/'+category.id,null,ownerId,'DELETE');
  assert.ok(!(await call('bootstrap')).products.some(p=>p.id===item.id));
  for(const [key,route] of [['delivery_notes','delivery-notes'],['proformas','proformas']]){
    seed[key]=[{id:'foreign',shopId:'shop-main'},{id:'mine',shopId:branch.id}];
    await call(route+'/foreign',null,'worker','DELETE',404);
    await call(route+'/mine',null,'worker','DELETE');
    assert.deepEqual(seed[key].map(r=>r.id),['foreign']);
    await call(route+'/foreign',null,ownerId,'DELETE');
    assert.equal(seed[key].length,0);
  }
  await call('users/'+ownerId,null,ownerId,'DELETE',403);
  await call('users/'+manager,null,ownerId,'DELETE');
  assert.ok(!profiles.some(p=>p.id===manager));
  console.log('PASS: categories, edit, deletes, manager isolation, admin and worker sign-in, daily, weekly, monthly, yearly reports, shifts, bootstrap, API reads, staff creation, role and branch restrictions, VAT, duplicate checkout, stock, debt payment, transfer and reporting');
 }catch(e){console.error(e.message);process.exitCode=1}finally{server.close();fake.close()}
 });
});

