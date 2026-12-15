import {createServer} from 'vite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';

const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const shops=[{id:'a',name:'First'},{id:'b',name:'Second'}];
  const users=[{id:'1',name:'Owner',role:'admin'},{id:'2',name:'Alice',username:'alice',role:'manager',assignedShopId:'a'},{id:'3',name:'Brian',username:'brian',role:'cashier',assignedShopId:'b'}];
  async function render(name,currentUser){
    const {default:Component}=await server.ssrLoadModule('/src/components/'+name+'.jsx');
    return renderToStaticMarkup(createElement(Component,{currentUser,shops,users,directory:true,settings:{},currentShopId:'a'}));
  }
  for(const user of users){
    const menu=await render('Navbar',user);
    assert.equal(menu.includes('Workers'),user.role==='admin');
    assert.ok(!menu.includes('Available Capital'));
    assert.equal(menu.includes('Branch shifts'),user.role==='manager');
    assert.equal(menu.includes('Daily Expenses'),user.role!=='cashier');
    assert.equal(menu.includes('Reports &amp; P&amp;L'),user.role!=='cashier');
    assert.equal((await render('DashboardOverview',user)).includes('Available Capital'),user.role==='admin');
  }
  const page=await render('Workers',users[0]);
  assert.ok(page.includes('Alice') && page.includes('Brian') && !page.includes('Owner'));
  assert.ok(page.includes('2 of 2 workers'));
  console.log('PASS admin menu, staff restrictions, capital card, worker directory');
} finally {await server.close()}
