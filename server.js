const {reportPeriod,today}=require('./report-period');
const express = require('express');
const {randomUUID}=require('node:crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL && fs.existsSync(path.join(__dirname,'.env'))) process.loadEnvFile(path.join(__dirname,'.env'));
app.use(express.json({limit:'4mb'}));
const {install,withStore}=require('./store');
install(app);
app.get('/api/shops', withStore((req, res, db) => {
  res.json(db.get('shops'));
}));

app.post('/api/shops', withStore((req, res, db) => {
  const shops = db.get('shops');
  const newShop = {
    id: `shop-${Date.now()}`,
    name: req.body.name,
    type: req.body.type || 'hardware',
    location: req.body.location || '',
    phone: req.body.phone || '',
    email: req.body.email || '',
    isMain: req.body.isMain || (shops.length === 0),
    active: true,
    created_at: new Date().toISOString()
  };
  shops.push(newShop);
  db.set('shops', shops);
  res.status(201).json(newShop);
}));

app.put('/api/shops/:id', withStore((req, res, db) => {
  const shops = db.get('shops');
  const index = shops.findIndex(s => s.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Shop not found' });
  shops[index] = { ...shops[index], ...req.body };
  db.set('shops', shops);
  res.json(shops[index]);
}));

// --- Categories ---
app.get('/api/categories', withStore((req, res, db) => {
  res.json(db.get('categories'));
}));

app.post('/api/categories', withStore((req, res, db) => {
  const categories = db.get('categories');
  const name=typeof req.body?.name==='string' ? req.body.name.trim().replace(/\s+/g,' ') : '';
  if(!name || name.length>80 || name.toLowerCase()==='all')
    return res.status(400).json({error:'Use a category name of 1–80 characters other than All.'});
  const existing=categories.find(c=>c.name.toLowerCase()===name.toLowerCase());
  if(existing) return res.status(409).json({error:'This category already exists.'});
  const newCat={id:'cat-'+randomUUID(),name,icon:'Folder'};
  categories.push(newCat);
  db.set('categories', categories);
  res.status(201).json(newCat);
}));

app.delete('/api/categories/:id',withStore((req,res,db)=>{
  const categories=db.get('categories');
  const category=categories.find(c=>String(c.id)===req.params.id);
  if(db.get('products').some(p=>p.category?.trim().toLowerCase()===category.name.toLowerCase()))
    return res.status(409).json({error:'Move all products in this category to another category before deleting it.'});
  db.set('categories',categories.filter(c=>c!==category));
  res.json({success:true});
}));

// --- Products & Inventory ---
app.get('/api/products', withStore((req, res, db) => {
  const { category, search } = req.query;
  let products = db.get('products');

  if (category && category !== 'All') {
    products = products.filter(p => p.category === category);
  }

  if (search) {
    const s = search.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(s) ||
      (p.sku && p.sku.toLowerCase().includes(s)) ||
      (p.barcode && p.barcode.toLowerCase().includes(s)) ||
      (p.brand && p.brand.toLowerCase().includes(s))
    );
  }

  res.json(products);
}));

app.post('/api/products', withStore((req, res, db) => {
  const products = db.get('products');
  const shops = db.get('shops');

  const stockObj = {};
  shops.forEach(s => {
    stockObj[s.id] = (req.body.stock && req.body.stock[s.id] !== undefined)
      ? Number(req.body.stock[s.id])
      : 0;
  });

  const newProduct = {
    id: `prod-${Date.now()}`,
    sku: req.body.sku || `SKU-${randomUUID().slice(0,12)}`,
    barcode: req.body.barcode || `${Math.floor(6001000000 + Math.random() * 999999)}`,
    name: req.body.name,
    category: req.body.category || 'General Hardware',
    brand: req.body.brand || 'General',
    unit: req.body.unit || 'Pcs',
    costPrice: Number(req.body.costPrice) || 0,
    retailPrice: Number(req.body.retailPrice) || 0,
    wholesalePrice: Number(req.body.wholesalePrice) || Number(req.body.retailPrice) || 0,
    minStockAlert: Number(req.body.minStockAlert) || 10,
    stock: stockObj,
    description: req.body.description || '',
    image: req.body.image || ''
  };

  products.unshift(newProduct);
  db.set('products', products);
  res.status(201).json(newProduct);
}));

// Bulk Import Products (From CSV / Excel)
app.post('/api/products/bulk', withStore((req, res, db) => {
  const incoming = req.body.products;
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return res.status(400).json({ error: 'No products provided for bulk import' });
  }

  const products = db.get('products');
  const shops = db.get('shops');
  const primaryShopId = shops[0]?.id || 'shop-main';

  let addedCount = 0;
  incoming.forEach(item => {
    if (!item.name || !item.name.trim()) return;

    const stockObj = {};
    shops.forEach(s => {
      stockObj[s.id] = Number(item.stock?.[s.id] ?? (s.id === primaryShopId ? (item.initialStock || 0) : 0));
    });

    const newProd = {
      id: `prod-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      sku: item.sku || `SKU-${randomUUID().slice(0,12)}`,
      barcode: item.barcode || `${Math.floor(6001000000 + Math.random() * 999999)}`,
      name: item.name.trim(),
      category: item.category || 'General Hardware',
      brand: item.brand || 'General',
      unit: item.unit || 'Pcs',
      costPrice: Number(item.costPrice) || 0,
      retailPrice: Number(item.retailPrice) || 0,
      wholesalePrice: Number(item.wholesalePrice) || Number(item.retailPrice) || 0,
      minStockAlert: Number(item.minStockAlert) || 10,
      stock: stockObj,
      description: item.description || '',
      image: item.image || ''
    };

    products.push(newProd);
    addedCount++;
  });

  db.set('products', products);
  res.json({ success: true, count: addedCount, products });
}));

// Clear All Products
app.post('/api/products/clear-all', withStore((req, res, db) => {
  db.set('products', []);
  res.json({ success: true, message: 'Inventory cleared' });
}));

app.put('/api/products/:id', withStore((req, res, db) => {
  const products = db.get('products');
  const index = products.findIndex(p => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Product not found' });

  const {originalStock,...updates}=req.body;
  if(originalStock && updates.stock){
    const stock={...products[index].stock};
    for(const [id,qty] of Object.entries(updates.stock)){
      if(Number(qty)===Number(originalStock[id]??0))continue;
      if(Number(stock[id]??0)!==Number(originalStock[id]??0))return res.status(409).json({error:'Stock changed while you were editing. Refresh and try again.'});
      if(!Number.isFinite(Number(qty)) || Number(qty)<0)return res.status(400).json({error:'Invalid stock quantity.'});
      stock[id]=Number(qty);
    }
    updates.stock=stock;
  }
  products[index] = {
    ...products[index],
    ...updates,
    costPrice: Number(req.body.costPrice ?? products[index].costPrice),
    retailPrice: Number(req.body.retailPrice ?? products[index].retailPrice),
    wholesalePrice: Number(req.body.wholesalePrice ?? products[index].wholesalePrice),
    minStockAlert: Number(req.body.minStockAlert ?? products[index].minStockAlert)
  };

  db.set('products', products);
  res.json(products[index]);
}));

app.delete('/api/products/:id', withStore((req, res, db) => {
  const products=db.get('products').filter(p=>String(p.id)!==req.params.id);
  db.set('products',products);
  res.json({success:true,count:products.length,deletedCount:1});
}));

// Stock adjustment
app.post('/api/products/:id/adjust', withStore((req, res, db) => {
  const { shopId, newQty, reason, notes, performedBy } = req.body;
  if (!db.get('shops').some(s=>s.id===shopId) || !Number.isFinite(Number(newQty)) || Number(newQty)<0) return res.status(400).json({error:'Invalid stock quantity or branch.'});
  const products = db.get('products');
  const adjustments = db.get('stockAdjustments');

  const product = products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const prev = Number(product.stock[shopId] || 0);
  const updated = Number(newQty);
  product.stock[shopId] = updated;

  const adjRecord = {
    id: `ADJ-${Date.now()}`,
    shopId,
    productId: product.id,
    productName: product.name,
    previousQty: prev,
    newQty: updated,
    difference: updated - prev,
    reason: reason || 'audit',
    notes: notes || '',
    performedBy: performedBy || 'Staff',
    date: new Date().toISOString()
  };

  adjustments.unshift(adjRecord);
  db.set('products', products);
  db.set('stockAdjustments', adjustments);

  res.json({ product, adjustment: adjRecord });
}));

// --- Customers & Debts (Customer Credit) ---
app.get('/api/customers', withStore((req, res, db) => {
  res.json(db.get('customers'));
}));

app.post('/api/customers', withStore((req, res, db) => {
  const customers = db.get('customers');
  const newCustomer = {
    id: 'cust-'+randomUUID(),
    shopId: req.body.shopId || 'shop-main',
    name: req.body.name,
    phone: req.body.phone || '',
    email: req.body.email || '',
    idNumber: req.body.idNumber || '',
    type: req.body.type || 'retail',
    creditLimit: Number(req.body.creditLimit) || 0,
    currentDebt: Number(req.body.currentDebt) || 0,
    notes: req.body.notes || ''
  };
  customers.push(newCustomer);
  db.set('customers', customers);
  res.status(201).json(newCustomer);
}));

app.put('/api/customers/:id', withStore((req, res, db) => {
  const customers = db.get('customers');
  const index = customers.findIndex(c => c.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Customer not found' });

  customers[index] = { ...customers[index], ...req.body };
  db.set('customers', customers);
  res.json(customers[index]);
}));

// Customer Debt Payment
app.post('/api/customers/:id/pay-debt', withStore((req, res, db) => {
  const { amount, paymentMethod, reference, receivedBy } = req.body;
  const payAmt = Number(amount);
  if (!Number.isFinite(payAmt) || payAmt <= 0) {
    return res.status(400).json({ error: 'Invalid payment amount' });
  }

  const customers = db.get('customers');
  const custIndex = customers.findIndex(c => c.id === req.params.id);
  if (custIndex === -1) return res.status(404).json({ error: 'Customer not found' });

  const customer = customers[custIndex];
  const sales = db.get('sales');

  // Idempotency: if this payment was already recorded, return immediately
  if (req.body.id) {
    const existing = sales.find(s => s.id === req.body.id);
    if (existing) {
      return res.json({ customer, receipt: existing });
    }
  }

  if (payAmt > Number(customer.currentDebt)) return res.status(400).json({error:'Payment exceeds outstanding balance.'});
  customer.currentDebt = Math.max(0, customer.currentDebt - payAmt);

  const debtPaymentRecord = {
    id: req.body.id || `RCT-DEBT-${Date.now()}`,
    shopId: req.body.shopId || 'shop-main',
    shopName: req.body.shopName || 'Main Store',
    cashierId: req.body.cashierId || 'usr-cashier',
    cashierName: receivedBy || 'Cashier',
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    items: [
      {
        productId: 'debt-repayment',
        sku: 'DEBT-PAY',
        name: `Credit Account Repayment - ${customer.name}`,
        unit: 'Pcs',
        quantity: 1,
        unitPrice: payAmt,
        costPrice: 0,
        discount: 0,
        priceType: 'credit_pay',
        total: payAmt
      }
    ],
    subtotal: payAmt,
    discountTotal: 0,
    taxRate: 0,
    taxAmount: 0,
    grandTotal: payAmt,
    paymentMethod: paymentMethod || 'cash',
    paymentDetails: {
      isDebtRepayment: true,
      reference: reference || '',
      remainingBalance: customer.currentDebt
    },
    status: 'completed',
    createdAt: req.body.createdAt || new Date().toISOString()
  };

  sales.unshift(debtPaymentRecord);
  db.set('customers', customers);
  db.set('sales', sales);

  res.json({
    customer,
    receipt: debtPaymentRecord
  });
}));

// --- POS Sales ---
app.get('/api/sales', withStore((req, res, db) => {
  const { shopId, date, limit } = req.query;
  let sales = db.get('sales');

  if (shopId && shopId !== 'all') {
    sales = sales.filter(s => s.shopId === shopId);
  }

  if (date) {
    sales = sales.filter(s => s.createdAt.startsWith(date));
  }

  res.json(limit ? sales.slice(0, Number(limit)) : sales);
}));

app.post('/api/sales', withStore((req, res, db) => {
  const {
    shopId,
    shopName,
    cashierId,
    cashierName,
    customerId,
    customerName,
    customerPhone,
    items,
    subtotal,
    discountTotal,
    taxRate,
    taxAmount,
    grandTotal,
    paymentMethod,
    paymentDetails
  } = req.body;

  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: 'Cannot checkout with empty items' });
  }

  const products = db.get('products');
  const customers = db.get('customers');
  const sales = db.get('sales');

  // Idempotency: If this sale was already processed (e.g. from previous sync attempt), return it immediately
  if (req.body.id) {
    const existing = sales.find(s => s.id === req.body.id);
    if (existing) {
      return res.status(200).json(existing);
    }
  }

  if (!db.get('shops').some(shop => shop.id === shopId)) return res.status(400).json({error:'Select a valid branch.'});
  if (paymentMethod === 'credit' && !customers.some(customer => customer.id === customerId)) {
    return res.status(400).json({error:'Select a registered customer for a credit sale.'});
  }
  let netTotal = 0;
  const quantities = new Map();
  for (const item of items) {
    const quantity = Number(item.quantity);
    const product = products.find(p => p.id === item.productId);
    if (!product || !Number.isFinite(quantity) || quantity <= 0) return res.status(400).json({error:'Invalid sale item or quantity.'});
    const lineGross = quantity * Number(item.unitPrice);
    const lineNet = Number(item.total);
    if (!Number.isFinite(lineGross) || !Number.isFinite(lineNet) || lineNet < 0 || lineNet > lineGross + 0.001) {
      return res.status(400).json({error:'Check item prices and discounts.'});
    }
    item.costPrice = Number(product.costPrice || 0);
    netTotal += lineNet;
    const requested = quantity + (quantities.get(product.id) || 0);
    if (requested > Number(product.stock?.[shopId] || 0)) return res.status(409).json({error:'Insufficient branch stock for ' + product.name});
    quantities.set(product.id,requested);
  }
  const rate = Number(taxRate ?? 0);
  if (rate && rate!==Number(db.data.settings.taxRate ?? 18)) return res.status(400).json({error:'VAT rate changed. Refresh the sale.'});
  const expectedVat = Math.round(netTotal * rate / 100);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100 ||
      Number(taxAmount ?? 0) !== expectedVat || !Number.isFinite(Number(grandTotal)) ||
      Math.abs(Number(grandTotal) - netTotal - expectedVat) > 0.005) {
    return res.status(400).json({error:'The receipt total or VAT differs from the cart. Review the sale.'});
  }
  if (paymentMethod==='split' && Math.abs(Number(paymentDetails?.splitCash)+Number(paymentDetails?.splitMpesa)-Number(grandTotal))>0.005) return res.status(400).json({error:'Split payments must match the receipt total.'});
  // Decrement inventory
  items.forEach(cartItem => {
    const prod = products.find(p => p.id === cartItem.productId);
    if (prod && prod.stock) {
      const current = Number(prod.stock[shopId] || 0);
      prod.stock[shopId] = Math.max(0, current - Number(cartItem.quantity));
    }
  });

  // Credit sales increment debtor balance
  if (paymentMethod === 'credit' && customerId) {
    const cust = customers.find(c => c.id === customerId);
    if (cust) {
      cust.currentDebt = (Number(cust.currentDebt) || 0) + Number(grandTotal);
    }
  }

  const invNumber = req.body.id || `INV-${new Date().getFullYear()}-${randomUUID().slice(0,12)}`;
  const newSale = {
    id: invNumber,
    shopId,
    shopName: shopName || 'Main Store',
    cashierId: cashierId || 'cashier',
    cashierName: cashierName || 'Cashier',
    customerId: customerId || null,
    customerName: customerName || 'Walk-in Retail Customer',
    customerPhone: customerPhone || '',
    items,
    subtotal: Number(subtotal),
    discountTotal: Number(discountTotal) || 0,
    taxRate: Number(taxRate) || 0,
    taxAmount: Number(taxAmount) || 0,
    grandTotal: Number(grandTotal),
    paymentMethod,
    paymentDetails: paymentDetails || {},
    status: 'completed',
    createdAt: req.body.createdAt || new Date().toISOString()
  };

  if (req.body.proformaId) {
    const quote=db.get('proformas').find(q=>q.id===req.body.proformaId);
    if (!quote || quote.status==='converted' || quote.shopId!==shopId) return res.status(409).json({error:'Check quotation status and branch.'});
    quote.status='converted';
    quote.convertedSaleId=newSale.id;
  }
  sales.unshift(newSale);

  db.set('products', products);
  db.set('customers', customers);
  db.set('sales', sales);

  res.status(201).json(newSale);
}));

// --- Proforma Invoices ---
app.get('/api/proformas', withStore((req, res, db) => {
  const { shopId, status } = req.query;
  let proformas = db.get('proformas');
  if (shopId && shopId !== 'all') {
    proformas = proformas.filter(p => p.shopId === shopId);
  }
  if (status) {
    proformas = proformas.filter(p => p.status === status);
  }
  res.json(proformas);
}));

app.post('/api/proformas', withStore((req, res, db) => {
  const {
    shopId,
    shopName,
    creatorId,
    creatorName,
    customerId,
    customerName,
    customerPhone,
    customerAddress,
    customerTin,
    items,
    subtotal,
    discountTotal,
    taxRate,
    taxAmount,
    grandTotal,
    validUntil,
    notes,
    status = 'issued'
  } = req.body;

  if (!items || !items.length) {
    return res.status(400).json({ error: 'Cannot create proforma invoice without items' });
  }

  const proformas = db.get('proformas');
  const proformaNumber = `PROF-${new Date().getFullYear()}-${randomUUID().slice(0,12)}`;

  // Default validUntil to 14 days ahead if not specified
  const expiryDate = validUntil || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const newProforma = {
    id: proformaNumber,
    proformaNumber,
    shopId: shopId || 'shop-main',
    shopName: shopName || 'Main Hardware Store',
    creatorId: creatorId || 'staff',
    creatorName: creatorName || 'Sales Officer',
    customerId: customerId || null,
    customerName: customerName || 'Valued Customer',
    customerPhone: customerPhone || '',
    customerAddress: customerAddress || '',
    customerTin: customerTin || '',
    items: items.map(it => ({
      productId: it.productId || '',
      sku: it.sku || '',
      name: it.name,
      unit: it.unit || 'Pcs',
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      discount: Number(it.discount) || 0,
      priceType: it.priceType || 'retail',
      total: it.total != null ? Number(it.total) : ((Number(it.unitPrice) || 0) * (Number(it.quantity) || 1))
    })),
    subtotal: Number(subtotal) || 0,
    discountTotal: Number(discountTotal) || 0,
    taxRate: Number(taxRate) || 0,
    taxAmount: Number(taxAmount) || 0,
    grandTotal: Number(grandTotal) || 0,
    validUntil: expiryDate,
    notes: notes || '',
    status, // 'issued', 'converted', 'cancelled', 'draft'
    convertedSaleId: null,
    createdAt: new Date().toISOString()
  };

  proformas.unshift(newProforma);
  db.set('proformas', proformas);
  res.status(201).json(newProforma);
}));

app.put('/api/proformas/:id', withStore((req, res, db) => {
  const proformas = db.get('proformas');
  const index = proformas.findIndex(p => p.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Proforma invoice not found' });
  }

  proformas[index] = {
    ...proformas[index],
    ...req.body,
    updatedAt: new Date().toISOString()
  };

  db.set('proformas', proformas);
  res.json(proformas[index]);
}));

app.delete('/api/proformas/:id', withStore((req, res, db) => {
  const proformas = db.get('proformas').filter(p => String(p.id) !== req.params.id);
  db.set('proformas', proformas);
  res.json({ success: true, message: 'Proforma invoice deleted' });
}));

// --- Delivery Notes / Dispatch Manifests ---
app.get('/api/delivery-notes', withStore((req, res, db) => {
  const { shopId, status } = req.query;
  let deliveryNotes = db.get('deliveryNotes');
  if (shopId && shopId !== 'all') {
    deliveryNotes = deliveryNotes.filter(d => d.shopId === shopId);
  }
  if (status) {
    deliveryNotes = deliveryNotes.filter(d => d.status === status);
  }
  res.json(deliveryNotes);
}));

app.post('/api/delivery-notes', withStore((req, res, db) => {
  const {
    orderRef,
    shopId,
    shopName,
    dispatcherId,
    dispatcherName,
    customerId,
    customerName,
    customerPhone,
    deliveryAddress,
    vehicleReg,
    driverName,
    driverPhone,
    dispatchDate,
    items,
    notes,
    status = 'dispatched'
  } = req.body;

  if (!items || !items.length) {
    return res.status(400).json({ error: 'Cannot create delivery note without goods items' });
  }

  const deliveryNotes = db.get('deliveryNotes');
  const deliveryNumber = `DN-${new Date().getFullYear()}-${randomUUID().slice(0,12)}`;

  const newDeliveryNote = {
    id: deliveryNumber,
    deliveryNumber,
    orderRef: orderRef || '',
    shopId: shopId || 'shop-main',
    shopName: shopName || 'Main Hardware Store',
    dispatcherId: dispatcherId || 'staff',
    dispatcherName: dispatcherName || 'Store Dispatcher',
    customerId: customerId || null,
    customerName: customerName || 'Valued Customer',
    customerPhone: customerPhone || '',
    deliveryAddress: deliveryAddress || 'Store Pickup / On-Site Delivery',
    vehicleReg: (vehicleReg || '').toUpperCase().trim(),
    driverName: driverName || '',
    driverPhone: driverPhone || '',
    dispatchDate: dispatchDate || new Date().toISOString().split('T')[0],
    items: items.map(it => ({
      productId: it.productId || '',
      sku: it.sku || '',
      name: it.name,
      unit: it.unit || 'Pcs',
      quantity: Number(it.quantity) || 1,
      notes: it.notes || ''
    })),
    notes: notes || '',
    status, // 'dispatched', 'in_transit', 'delivered', 'returned'
    deliveredAt: status === 'delivered' ? new Date().toISOString() : null,
    createdAt: new Date().toISOString()
  };

  deliveryNotes.unshift(newDeliveryNote);
  db.set('deliveryNotes', deliveryNotes);
  res.status(201).json(newDeliveryNote);
}));

app.put('/api/delivery-notes/:id', withStore((req, res, db) => {
  const deliveryNotes = db.get('deliveryNotes');
  const index = deliveryNotes.findIndex(d => d.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Delivery note not found' });
  }

  const updated = {
    ...deliveryNotes[index],
    ...req.body,
    updatedAt: new Date().toISOString()
  };

  if (req.body.status === 'delivered' && !updated.deliveredAt) {
    updated.deliveredAt = new Date().toISOString();
  }

  deliveryNotes[index] = updated;
  db.set('deliveryNotes', deliveryNotes);
  res.json(updated);
}));

app.delete('/api/delivery-notes/:id', withStore((req, res, db) => {
  const deliveryNotes = db.get('deliveryNotes').filter(d => String(d.id) !== req.params.id);
  db.set('deliveryNotes', deliveryNotes);
  res.json({ success: true, message: 'Delivery note deleted' });
}));

// --- Suppliers & Purchases ---
app.get('/api/suppliers', withStore((req, res, db) => {
  res.json(db.get('suppliers'));
}));

app.post('/api/suppliers', withStore((req, res, db) => {
  const suppliers = db.get('suppliers');
  const newSup = {
    id: `sup-${Date.now()}`,
    name: req.body.name,
    contactPerson: req.body.contactPerson || '',
    phone: req.body.phone || '',
    email: req.body.email || '',
    address: req.body.address || '',
    category: req.body.category || 'General',
    outstandingBalance: Number(req.body.outstandingBalance) || 0
  };
  suppliers.push(newSup);
  db.set('suppliers', suppliers);
  res.status(201).json(newSup);
}));

app.get('/api/purchases', withStore((req, res, db) => {
  res.json(db.get('purchases'));
}));

app.post('/api/purchases', withStore((req, res, db) => {
  const purchases = db.get('purchases');
  const products = db.get('products');
  const suppliers = db.get('suppliers');

  const {
    supplierId,
    supplierName,
    shopId,
    shopName,
    items,
    grandTotal,
    amountPaid,
    status = 'received',
    notes
  } = req.body;

  const newPO = {
    id: `PO-${new Date().getFullYear()}-${randomUUID().slice(0,12)}`,
    supplierId,
    supplierName,
    shopId,
    shopName,
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: new Date().toISOString().split('T')[0],
    items: items || [],
    grandTotal: Number(grandTotal),
    amountPaid: Number(amountPaid) || 0,
    paymentStatus: (Number(amountPaid) >= Number(grandTotal)) ? 'paid' : (Number(amountPaid) > 0 ? 'partial' : 'unpaid'),
    status,
    notes: notes || ''
  };

  if (status === 'received' && items && items.length) {
    items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (prod) {
        if (!prod.stock) prod.stock = {};
        prod.stock[shopId] = (Number(prod.stock[shopId]) || 0) + Number(item.qtyReceived || item.qtyOrdered || 0);
        if (item.costPrice) {
          prod.costPrice = Number(item.costPrice);
        }
      }
    });
    db.set('products', products);
  }

  if (supplierId) {
    const sup = suppliers.find(s => s.id === supplierId);
    if (sup) {
      const balanceDiff = Number(grandTotal) - (Number(amountPaid) || 0);
      sup.outstandingBalance = (Number(sup.outstandingBalance) || 0) + balanceDiff;
      db.set('suppliers', suppliers);
    }
  }

  purchases.unshift(newPO);
  db.set('purchases', purchases);
  res.status(201).json(newPO);
}));

// --- Inter-Shop Transfers ---
app.get('/api/transfers', withStore((req, res, db) => {
  res.json(db.get('transfers'));
}));

app.post('/api/transfers', withStore((req, res, db) => {
  const transfers = db.get('transfers');
  const products = db.get('products');
  const { fromShopId, fromShopName, toShopId, toShopName, items, notes, dispatchedBy } = req.body;

  if (fromShopId === toShopId) {
    return res.status(400).json({ error: 'Source and destination branches cannot be the same' });
  }

  if (!Array.isArray(items) || !items.length || ![fromShopId,toShopId].every(id=>db.get('shops').some(shop=>shop.id===id))) return res.status(400).json({error:'Select branches and products.'});
  for (const item of items) {
    const prod = products.find(p => p.id === item.productId);
    if (!(Number(item.quantity)>0) || !(Number(prod?.stock?.[fromShopId])>=Number(item.quantity))) return res.status(409).json({error:'Insufficient source stock.'});
    if (prod && prod.stock) {
      const cur = Number(prod.stock[fromShopId] || 0);
      prod.stock[fromShopId] = Math.max(0, cur - Number(item.quantity));
    }
  }

  const newTransfer = {
    id: `TRF-${randomUUID().slice(0,12)}`,
    fromShopId,
    fromShopName,
    toShopId,
    toShopName,
    items,
    status: 'in_transit',
    dispatchedBy: dispatchedBy || 'Storekeeper',
    receivedBy: '',
    notes: notes || '',
    date: new Date().toISOString()
  };

  transfers.unshift(newTransfer);
  db.set('products', products);
  db.set('transfers', transfers);

  res.status(201).json(newTransfer);
}));

app.put('/api/transfers/:id/status', withStore((req, res, db) => {
  const { status, receivedBy } = req.body;
  const transfers = db.get('transfers');
  const products = db.get('products');
  const trf = transfers.find(t => t.id === req.params.id);

  if (!trf) return res.status(404).json({ error: 'Transfer not found' });

  if (trf.status !== 'in_transit') return res.json(trf);
  if (status === 'received' && trf.status !== 'received') {
    trf.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (prod && prod.stock) {
        prod.stock[trf.toShopId] = (Number(prod.stock[trf.toShopId]) || 0) + Number(item.quantity);
      }
    });
    trf.status = 'received';
    trf.receivedBy = receivedBy || 'Branch Manager';
  } else if (status === 'cancelled' && trf.status !== 'cancelled') {
    trf.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (prod && prod.stock) {
        prod.stock[trf.fromShopId] = (Number(prod.stock[trf.fromShopId]) || 0) + Number(item.quantity);
      }
    });
    trf.status = 'cancelled';
  }

  db.set('products', products);
  db.set('transfers', transfers);
  res.json(trf);
}));

// --- Expenses ---
app.get('/api/expenses', withStore((req, res, db) => {
  const { shopId } = req.query;
  let expenses = db.get('expenses');
  if (shopId && shopId !== 'all') {
    expenses = expenses.filter(e => e.shopId === shopId);
  }
  res.json(expenses);
}));

app.post('/api/expenses', withStore((req, res, db) => {
  const expenses = db.get('expenses');
  const shop=db.get('shops').find(s=>s.id===req.body.shopId);
  if(!shop || !(Number(req.body.amount)>0) || !Number.isFinite(Number(req.body.amount)))
    return res.status(400).json({error:'Choose a valid branch and positive expense amount.'});
  const newExp = {
    id:'exp-'+randomUUID(),
    shopId:shop.id,
    shopName:shop.name,
    category: req.body.category || 'General',
    amount: Number(req.body.amount),
    paymentMethod: req.body.paymentMethod || 'cash',
    paidTo: req.body.paidTo || '',
    description: req.body.description || '',
    date: req.body.date || today(),
    approvedBy:req.actor.name
  };

  expenses.unshift(newExp);
  db.set('expenses', expenses);
  res.status(201).json(newExp);
}));

app.delete('/api/expenses/:id', withStore((req, res, db) => {
  let expenses = db.get('expenses');
  expenses = expenses.filter(e => String(e.id) !== req.params.id);
  db.set('expenses', expenses);
  res.json({ success: true });
}));

// --- Users & Auth ---
app.get('/api/settings', withStore((req, res, db) => {
  const current = db.data.settings || {};
  if (!current.currencySymbol || current.currencySymbol === 'KSh' || current.currencySymbol === 'Ksh' || current.currencySymbol === 'TSh') {
    current.currencySymbol = 'Tsh';
    current.currency = 'TZS';
  }
  if (!current.logo) {
    current.logo = '/logo.png';
  }
  if (!current.tagline || current.tagline.includes('Ubora wa Vifaa')) {
    current.tagline = 'OUR DUTY IS TO DELIGHT YOU.';
  }
  res.json(current);
}));

app.post('/api/settings', withStore((req, res, db) => {
  if (req.body.taxRate != null && !(Number(req.body.taxRate)>=0 && Number(req.body.taxRate)<=100)) return res.status(400).json({error:'Invalid VAT rate.'});
  db.data.settings = { ...db.data.settings, ...req.body };
  if (!db.data.settings.currencySymbol || db.data.settings.currencySymbol === 'KSh' || db.data.settings.currencySymbol === 'Ksh' || db.data.settings.currencySymbol === 'TSh') {
    db.data.settings.currencySymbol = 'Tsh';
    db.data.settings.currency = 'TZS';
  }
  if (!db.data.settings.logo) {
    db.data.settings.logo = '/logo.png';
  }
  db.save();
  res.json(db.data.settings);
}));

// --- Financial Analytics Summary ---
app.get('/api/analytics/summary', withStore((req, res, db) => {
  const shopId=req.actor.role==='manager' ? req.actor.assignedShopId : req.query.shopId;
  const range=reportPeriod(req.query.period,req.query.date);
  if(!range) return res.status(400).json({error:'Invalid report period or date.'});
  const inShop=row=>!shopId || shopId==='all' || row.shopId===shopId;
  const register=db.get('sales').filter(s=>inShop(s) && range.includes(s.createdAt));
  const sales=register.filter(s=>!s.paymentDetails?.isDebtRepayment);
  const expenses = db.get('expenses').filter(e=>inShop(e) && range.includes(e.date));
  const products = db.get('products');
  const customers = db.get('customers');
  const suppliers = db.get('suppliers');

  const totalRevenue = sales.reduce((sum, s) => sum + (Number(s.grandTotal) || 0), 0);

  let totalCOGS = 0;
  sales.forEach(s => {
    (s.items || []).forEach(item => {
      totalCOGS += (Number(item.costPrice) || 0) * (Number(item.quantity) || 0);
    });
  });
  const grossProfit = totalRevenue - totalCOGS - sales.reduce((sum,s)=>sum+Number(s.taxAmount || 0),0);

  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netProfit = grossProfit - totalExpenses;

  let totalInventoryValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  products.forEach(p => {
    const shopQty = (shopId && shopId !== 'all')
      ? Number(p.stock?.[shopId] || 0)
      : Object.values(p.stock || {}).reduce((a, b) => a + Number(b), 0);

    totalInventoryValuation += shopQty * (Number(p.costPrice) || 0);
    if (shopQty <= 0) {
      outOfStockCount++;
    } else if (shopQty <= Number(p.minStockAlert || 10)) {
      lowStockCount++;
    }
  });

  const totalReceivables = customers.filter(c=>!shopId || shopId==='all' || c.shopId===shopId).reduce((sum, c) => sum + (Number(c.currentDebt) || 0), 0);
  const totalPayables = suppliers.reduce((sum, s) => sum + (Number(s.outstandingBalance) || 0), 0);

  const paymentBreakdown = {
    cash: 0,
    mpesa: 0,
    credit: 0,
    card: 0,
    bank: 0
  };
  sales.forEach(s => {
    const m = (s.paymentMethod || 'cash').toLowerCase();
    if (m==='split') {
      paymentBreakdown.cash+=Number(s.paymentDetails?.splitCash || 0);
      paymentBreakdown.mpesa+=Number(s.paymentDetails?.splitMpesa || 0);
    } else if (Object.hasOwn(paymentBreakdown,m)) {
      paymentBreakdown[m] += Number(s.grandTotal) || 0;
    } else {
      paymentBreakdown.cash += Number(s.grandTotal) || 0;
    }
  });

  const productSalesMap = Object.create(null);
  sales.forEach(s => {
    (s.items || []).forEach(i => {
      if (!productSalesMap[i.name]) {
        productSalesMap[i.name] = { name: i.name, qty: 0, revenue: 0 };
      }
      productSalesMap[i.name].qty += Number(i.quantity) || 0;
      productSalesMap[i.name].revenue += Number(i.total) || 0;
    });
  });

  const topSelling = Object.values(productSalesMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  res.json({
    periodLabel:range.label,
    register,
    totalVAT:sales.reduce((sum,s)=>sum+Number(s.taxAmount || 0),0),
    totalRevenue,
    totalCOGS,
    grossProfit,
    totalExpenses,
    netProfit,
    totalInventoryValuation,
    lowStockCount,
    outOfStockCount,
    totalReceivables,
    totalPayables:req.actor.role==='manager' ? null : totalPayables,
    totalOrders: sales.length,
    paymentBreakdown,
    topSelling
  });
}));

// --- System Wipe / Reset to Clean Production ---
app.use('/api', (error,req,res,next) => {
  console.error('Store operation failed',error.code || error.name);
  res.status(500).json({error:'Unable to complete the request. Refresh to check the saved records.'});
});
// Serve frontend in production
const CLIENT_DIST = path.join(__dirname, 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    }
    next();
  });
}

// Start server
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`===================================================`);
    console.log(`  JENGA KWANZA BUSINESS MANAGEMENT & POS SYSTEM    `);
    console.log(`  Server running at: http://localhost:${PORT}      `);
    console.log(`===================================================`);
  });
}

module.exports = app;
