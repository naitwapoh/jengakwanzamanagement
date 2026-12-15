const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Africa/Dar_es_Salaam'}).format(new Date());

module.exports = function shifts(app, service, unwrap) {
  app.get('/api/shifts', async (req,res) => {
    const admin=req.actor.role==='admin';
    const date=today();
    const team=req.actor.role==='manager' && req.query.team==='1';
    const day=(admin || team) && req.query.day || date;
    if (typeof day!=='string' || !/^\d{4}-\d\d-\d\d$/.test(day) ||
        !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day)
      return res.status(400).json({error:'Invalid date'});
    let query=service.from('worker_shifts').select('*').eq('work_day',day);
    if(team) query=query.eq('shop_id',req.actor.assignedShopId);
    else if (!admin) query=query.eq('worker_id',req.actor.id);
    res.json({day,today:date,rows:await unwrap(query.order('started_at',{ascending:false}))});
  });

  app.post('/api/shifts', async (req,res) => {
    const user=req.actor;
    if(user.role==='admin') return res.sendStatus(403);
    const table=service.from('worker_shifts');
    if(req.body?.action==='start') {
      const result=await table.insert({worker_id:user.id,worker_name:user.name,shop_id:user.assignedShopId});
      if(result.error && result.error.code!=='23505') throw result.error;
    } else if(req.body?.action==='end' && typeof req.body.id==='string') {
      const rows=await unwrap(table.update({ended_at:new Date().toISOString()})
        .eq('worker_id',user.id).eq('id',req.body.id).eq('work_day',today()).is('ended_at',null).select('id'));
      if(!rows.length) return res.status(409).json({error:'Shift already closed or no longer available.'});
    } else return res.status(400).json({error:'Invalid shift action.'});
    res.json({ok:true});
  });
};