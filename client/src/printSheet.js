// Isolate printed content from scrolling dialogs, sidebars and the POS screen.
export async function printSheet(source,format='a4') {
  if(!source || document.getElementById('paper')) return;
  const paper=document.createElement('section');
  paper.id='paper';
  paper.dataset.format=format;
  const sheet=source.cloneNode(true);
  sheet.removeAttribute('id');
  sheet.removeAttribute('hidden');
  paper.append(sheet);
  document.body.append(paper);
  const cleanup=()=>{paper.remove();window.removeEventListener('afterprint',cleanup);};
  try {
    await Promise.race([
      Promise.allSettled([...paper.querySelectorAll('img')].map(i=>i.decode())),
      new Promise(resolve=>setTimeout(resolve,1500))
    ]);
    window.addEventListener('afterprint',cleanup,{once:true});
    window.print();
    if(paper.isConnected) setTimeout(cleanup,60000);
  } catch(e) {
    cleanup();
    throw e;
  }
}

export function printReport({analytics:a,settings,branch,rows,search}) {
  const root=document.createElement('article');
  const add=(parent,tag,value)=>{
    const node=document.createElement(tag);
    node.textContent=value;
    parent.append(node);
    return node;
  };
  const money=n=>Number(n||0).toLocaleString('en-TZ',{maximumFractionDigits:2});
  const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Dar_es_Salaam',dateStyle:'short',timeStyle:'short'});
  const date=d=>Number.isFinite(new Date(d).getTime()) ? stamp.format(new Date(d)) : '—';
  add(root,'h1',settings.businessName);
  add(root,'h2',branch+' · Profit and loss');
  add(root,'p',(a.periodLabel || 'All dates')+' · '+settings.currencySymbol+' · Printed '+date(Date.now())+' EAT');
  const table=(headers,items)=>{
    const t=add(root,'table','');
    const head=t.createTHead().insertRow();
    headers.forEach(h=>add(head,'th',h));
    const body=t.createTBody();
    for(const row of items){
      const tr=body.insertRow();
      row.forEach(value=>add(tr,'td',value??'—'));
    }
  };
  table(['Financial summary','Amount','Orders / current balances','Value'],[
    ['Sales incl. VAT',money(a.totalRevenue),'Orders',a.totalOrders],
    ['VAT',money(a.totalVAT),'Inventory at cost',money(a.totalInventoryValuation)],
    ['Cost of goods sold',money(a.totalCOGS),'Receivables',money(a.totalReceivables)],
    ['Gross profit',money(a.grossProfit),a.totalPayables===null?'':'Payables (all branches)',a.totalPayables===null?'':money(a.totalPayables)],
    ['Expenses',money(a.totalExpenses),'Low stock',a.lowStockCount],
    ['Net profit',money(a.netProfit),'Out of stock',a.outOfStockCount]
  ]);
  add(root,'p','Stock, receivables and payables are current balances.');
  add(root,'h2','Payments');
  table(['Method','Amount'],Object.entries(a.paymentBreakdown).map(([k,v])=>[k,money(v)]));
  if(a.topSelling.length){
    add(root,'h2','Top products');
    table(['Product','Quantity','Revenue'],a.topSelling.map(p=>[p.name,p.qty,money(p.revenue)]));
  }
  add(root,'h2','Transaction register · '+rows.length);
  if(search) add(root,'p','Register filter only: '+search);
  table(['Invoice','Date (EAT) / Branch','Customer','Payment','Cashier','Total'],rows.map(s=>[
    s.id,date(s.createdAt)+' · '+(s.shopName||branch),s.customerName||'Walk-in',
    (s.paymentDetails?.isDebtRepayment?'Debt payment · ':'')+s.paymentMethod,s.cashierName,money(s.grandTotal)
  ]));
  return printSheet(root);
}