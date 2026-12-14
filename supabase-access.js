const { createClient } = require('@supabase/supabase-js');

function installSupabase(app) {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, DATABASE_URL } = process.env;
  if (!process.env.VERCEL && !SUPABASE_URL && !SUPABASE_SECRET_KEY && process.env.VITE_STORAGE_BACKEND !== 'supabase') return;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !DATABASE_URL) {
    app.use('/api', (_req, res) => res.status(503).json({ error: 'Supabase server configuration is incomplete.' }));
    return;
  }
  const service = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
    const { data, error } = await service.auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Session expired. Sign in again.' });
    const role = data.user.app_metadata.role;
    if (!['admin','cashier','manager'].includes(role)) return res.status(403).json({ error: 'A store owner must assign your account.' });
    if (req.path === '/users/login' || req.path === '/users/register') return res.sendStatus(404);
    const staffRead = ['/shops','/settings','/categories','/products','/customers','/sales','/proformas','/delivery-notes'];
    const staffWrite = ['/sales','/customers','/proformas','/delivery-notes'];
    if (role !== 'admin' && !(req.method === 'GET' && staffRead.includes(req.path)) && !(req.method === 'POST' && staffWrite.includes(req.path))) return res.status(403).json({error:'Owner access required.'});
    if (role !== 'admin' && ['/sales','/proformas','/delivery-notes'].includes(req.path)) {
      const shop = data.user.app_metadata.assignedShopId;
      if (!shop) return res.status(403).json({ error: 'Shop assignment required.' });
      if (req.method === 'GET') req.url = req.path + '?' + new URLSearchParams({...req.query,shopId:shop});
      else { req.body.shopId = shop; req.body.cashierId = data.user.id; req.body.creatorId = data.user.id; }
    }
    next();
  });
  app.post('/api/users', async (req,res) => {
    const { email, password, name, assignedShopId } = req.body;
    if (![email,password,name,assignedShopId].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ error:'Enter an email, password, name and shop.' });
    const { data,error } = await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name},app_metadata:{role:'cashier',assignedShopId}});
    if (error) return res.status(400).json({error:error.message});
    res.status(201).json({id:data.user.id});
  });
  app.get('/api/users', async (req,res) => {
    const profiles = [];
    for (let page=1;;page++) {
      const {data,error} = await service.auth.admin.listUsers({page,perPage:200});
      if (error) throw error;
      for (const u of data.users) profiles.push({id:u.id,email:u.email,name:u.user_metadata.name,role:u.app_metadata.role,assignedShopId:u.app_metadata.assignedShopId});
      if (data.users.length < 200) break;
    }
    res.json(profiles);
  });
}
module.exports = installSupabase;
