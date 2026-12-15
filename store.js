const { createClient } = require('@supabase/supabase-js');


const tables = {
  shops:'shops', categories:'categories', products:'products', customers:'customers',
  suppliers:'suppliers', sales:'sales', expenses:'expenses', transfers:'transfers',
  purchases:'purchases', stockAdjustments:'stock_adjustments', proformas:'proformas',
  deliveryNotes:'delivery_notes', settings:'settings'
};
const related = {
  categories:['products'], products:['shops','stockAdjustments'], sales:['shops','customers','products','proformas','settings'],
  customers:['sales','shops'], transfers:['products','shops'], purchases:['products','suppliers','shops'],
  analytics:['sales','expenses','products','customers','suppliers'], proformas:['shops'],
  deliveryNotes:['shops','products'], expenses:['shops']
};
const adminOnly = new Set(['expenses','transfers','purchases','suppliers','analytics','stockAdjustments']);
const scoped = new Set(['expenses','customers','sales','proformas','deliveryNotes']);
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const service = url && secret ? createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}}) : null;
async function unwrap(request) {
  const {data,error} = await request;
  if (error) throw error;
  return data;
}
function profile(user) {
  return {id:user.id, username:user.username, role:user.role, name:user.name,
    assignedShopId:user.shop_id || 'all', active:true};
}
function install(app) {
  app.post('/api/login/admin',async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    const key=process.env.VITE_SUPABASE_ANON_KEY;
    if(!service || !key) return res.status(503).json({error:'Sign-in is unavailable.'});
    const password=req.body?.password;
    const denied=()=>res.status(401).json({error:'Incorrect username or password.'});
    if(typeof password!=='string' || !password || password.length>4096) return denied();
    const account=await unwrap(service.from('profiles').select('id')
      .eq('username','admin').eq('role','admin').maybeSingle());
    if(!account) return denied();
    const {user}=await unwrap(service.auth.admin.getUserById(account.id));
    if(!user?.email) return denied();
    // Keep sign-in sessions isolated from the privileged service client.
    const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const {data,error}=await client.auth.signInWithPassword({email:user.email,password});
    if(error?.status===429) return res.status(429).json({error:'Too many attempts. Please wait before trying again.'});
    if(error || !data.session || data.user?.id!==account.id) return denied();
    const {access_token,refresh_token}=data.session;
    res.json({access_token,refresh_token});
  });
  app.use('/api', async (req,res,next) => {
    res.set('Cache-Control','private, no-store');
    if (!service) return res.status(503).json({error:'Missing Supabase server configuration.'});
    if (req.path === '/health') {
      await unwrap(service.rpc('store_read',{names:[]}));
      return res.json({status:'ok'});
    }
    const token = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return res.status(401).json({error:'Sign in first.'});
    const {data,error} = await service.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({error:'Session expired.'});
    const account = await unwrap(service.from('profiles').select('*').eq('id',data.user.id).maybeSingle());
    if (!account) return res.status(403).json({error:'This account has no store profile.'});
    req.actor = profile(account);
    next();
  });
  require('./shifts')(app,service,unwrap);
  app.get('/api/bootstrap',async(req,res)=>{
    const actor=req.actor;
    const staff=actor.role!=='admin';
    const keys=Object.keys(tables).filter(k=>k!=='stockAdjustments' && (!staff || !adminOnly.has(k) || (actor.role==='manager' && k==='expenses')));
    const [data,users]=await Promise.all([
      unwrap(service.rpc('store_read',{names:keys.map(k=>tables[k])})),
      staff ? [actor] : unwrap(service.from('profiles').select('*').order('name')).then(rows=>rows.map(profile))
    ]);
    const result={users};
    for(const k of keys){
      let rows=data[tables[k]];
      if(staff && scoped.has(k)) rows=rows.filter(r=>r.shopId===actor.assignedShopId);
      if(staff && k==='shops') rows=rows.filter(r=>r.id===actor.assignedShopId);
      if(staff && k==='products') rows=rows.map(p=>({...p,stock:{[actor.assignedShopId]:p.stock?.[actor.assignedShopId]||0}}));
      result[k]=k==='settings' ? rows[0]||{taxRate:18,taxEnabled:false,currencySymbol:'Tsh'} : rows;
    }
    res.json(result);
  });
  app.get('/api/me',(req,res)=>res.json(req.actor));
  app.use('/api/users',(req,res,next)=>req.actor.role==='admin' ? next() : res.sendStatus(403));
  app.get('/api/users',async(req,res)=>{
    const rows = await unwrap(service.from('profiles').select('*').order('name'));
    res.json(rows.map(profile));
  });
  app.post('/api/users',async(req,res)=>{
    const {name,password,role,assignedShopId}=req.body;
    const username=String(req.body.username || '').trim().toLowerCase();
    if(username==='admin') return res.status(400).json({error:'The username admin is reserved for the store owner.'});
    if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username) || !name?.trim() || !['manager','cashier'].includes(role) || !assignedShopId || typeof password !== 'string' || password.length<8) {
      return res.status(400).json({error:'Use a unique username (3–40 letters, digits, dots, underscores or hyphens), a branch and a password of at least 8 characters.'});
    }
    const shop=await unwrap(service.from('shops').select('id').eq('id',assignedShopId).maybeSingle());
    if (!shop) return res.status(400).json({error:'Select an existing branch.'});
    const {data,error}=await service.auth.admin.createUser({email:username+'@staff.jenga.invalid',password,email_confirm:true,app_metadata:{role,assignedShopId}});
    if(error) return res.status(400).json({error:error.message});
    const row={id:data.user.id,username,name:name.trim(),role,shop_id:assignedShopId};
    const saved=await service.from('profiles').insert(row);
    if(saved.error) {
      await service.auth.admin.deleteUser(row.id);
      return res.status(409).json({error:'Worker profile could not be saved. Check the username and branch.'});
    }
    res.status(201).json(profile(row));
  });
  app.delete('/api/users/:id',async(req,res)=>{
    const row=await unwrap(service.from('profiles').select('role').eq('id',req.params.id).maybeSingle());
    if(!row) return res.status(404).json({error:'Worker no longer exists. Refresh the worker list.'});
    if(row.role==='admin') return res.status(403).json({error:'An administrator cannot be removed here.'});
    await unwrap(service.auth.admin.deleteUser(req.params.id));
    res.json({success:true});
  });
}

function changesFor(before,after) {
  const changes={};
  for(const key of Object.keys(after)) {
    const records=value=>key==='settings' ? [{...value,id:'store'}] : value;
    const old=new Map(records(before[key]).map(row=>[row.id,JSON.stringify(row)]));
    const saved=[];
    for(const row of records(after[key])) {
      if(!row.id) throw new Error('Missing record identifier');
      if(old.get(row.id)!==JSON.stringify(row)) saved.push(row);
      old.delete(row.id);
    }
    if(saved.length || old.size) changes[tables[key]]={saved,removed:[...old.keys()]};
  }
  return changes;
}

function withStore(handler) {
  return async (req,res)=>{
    const actor=req.actor;
    const staff=actor.role!=='admin';
    const key=req.path.split('/')[2].replace('delivery-notes','deliveryNotes');
    const writing=req.method!=='GET' && req.method!=='HEAD';
    const manager=actor.role==='manager';
    const managerAccess=manager && ((key==='analytics' && !writing) ||
      (key==='expenses' && (!writing || req.method==='POST')));
    if(staff && !managerAccess && (adminOnly.has(key) || (writing && !scoped.has(key)))) return res.sendStatus(403);
    if(staff && !actor.assignedShopId) return res.sendStatus(403);
    if (req.method==='PUT' && req.params.id && req.body && Object.hasOwn(req.body,'id') && req.body.id!==req.params.id) return res.sendStatus(400);
    if (writing && req.body && Object.hasOwn(req.body,'id') && (typeof req.body.id!=='string' || !req.body.id.trim())) return res.sendStatus(400);
    const keys=[...new Set([key,...(related[key] || [])])].filter(k=>tables[k]);
    const names=req.method==='DELETE' && key!=='categories' ? [tables[key]] :
      writing || key==='analytics' ? keys.filter(k=>!staff || k!=='suppliers').map(k=>tables[k]) : [tables[key]];
    for(let attempt=0;attempt<4;attempt++) {
      const snapshot=await unwrap(service.rpc('store_read',{names}));
      const data={};
      for(const k of keys.filter(k=>names.includes(tables[k]))) {
        const rows=snapshot[tables[k]];
        if(k==='settings') data.settings=rows[0] || {taxRate:18,taxEnabled:false,currencySymbol:'Tsh'};
        else if(staff && scoped.has(k)) data[k]=rows.filter(r=>r.shopId===actor.assignedShopId);
        else if(staff && k==='shops') data.shops=rows.filter(r=>r.id===actor.assignedShopId);
        else data[k]=rows;
      }
      if (manager && key==='analytics') data.suppliers=[];
      if (req.method==='DELETE' && !data[key].some(row=>String(row.id)===req.params.id))
        return res.status(404).json({error:'Record not found in this branch. Refresh to see the latest records.'});
      if (writing && req.method==='POST' && req.body?.id && (key==='sales' || req.path.endsWith('/pay-debt'))) {
        const otherBranch=snapshot.sales.some(row=>row.id===req.body.id && staff && row.shopId!==actor.assignedShopId);
        if (otherBranch) return res.sendStatus(409);
      }
      const before=writing ? structuredClone(data) : null;
      if(staff && writing && req.method!=='DELETE') {
        if(req.body.shopId && req.body.shopId!==actor.assignedShopId) return res.sendStatus(403);
        Object.assign(req.body,{shopId:actor.assignedShopId,cashierId:actor.id,cashierName:actor.name,creatorId:actor.id,creatorName:actor.name});
        if(key==='customers' && !req.path.endsWith('/pay-debt')) delete req.body.currentDebt;
      }
      let status=200, body;
      const reply={status(code){status=code;return this;},json(value){body=value;}};
      const db={data,get:k=>data[k],set:(k,v)=>{data[k]=v;},save(){}};
      handler(req,reply,db);
      if(status>=400) return res.status(status).json(body);
      if (writing) {
        const changes=changesFor(before,data);
        if(Object.keys(changes).length && !await unwrap(service.rpc('store_write',{expected:snapshot.revision,changes}))) continue;
      }
      if(staff && key==='products' && Array.isArray(body)) body=body.map(p=>({...p,stock:{[actor.assignedShopId]:p.stock?.[actor.assignedShopId] || 0}}));
      return res.status(status).json(body);
    }
    res.status(409).json({error:'Inventory changed during checkout. Please retry.'});
  };
}
module.exports={install,withStore};
