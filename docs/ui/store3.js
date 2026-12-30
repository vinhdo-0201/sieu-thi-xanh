import {engine,exchange,disableNavigation} from './plan3.js?v=20261230-cart3';
import {createChecks,restoreLog,valid} from './checks3.js?v=20261230-cart3';
import { samples as basics } from './sample3.js?v=20261230-cart3';
import {range} from './assortment3.js?v=20261230-cart3';
const samples=[...basics,...range];

// This session has no connection to shop accounts, payment, or the order API.
const key = 'thuc-pham-sach:practice:v1';
const statuses = ['pending', 'confirmed', 'completed', 'cancelled'];
const next = { pending: ['confirmed','cancelled'], confirmed: ['completed','cancelled'] };
const empty = () => ({
  role: 'buyer',
  catalog: samples.map(p => ({ ...p, qty: 0, picked: 0 })),
  orders: [],
  ledger: [], book: [], serial: 0, sales: 0, revenue: 0,
});

function restore(storage) {
  const state = empty();
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null');
    if (!saved || !Array.isArray(saved.orders)) return state;
    const known = new Set(samples.map(p => p.sku));
    state.role = saved.role === 'seller' ? 'seller' : 'buyer';
    for (const p of state.catalog) {
      const row = saved.items?.[p.sku];
      if (!row || !valid(row.available,9999) || !valid(row.qty,row.available)) continue;
      p.qty = row.qty;
      p.available = row.available;
    }
    state.orders = saved.orders.map((order, i) => {
      if (order.id !== i+1 || !statuses.includes(order.status) ||
          !Array.isArray(order.lines) || !order.lines.length || order.lines.length > known.size ||
          !['cash','card'].includes(order.payment)) throw Error('Invalid practice order');
      const lines = order.lines.map(({sku, qty, price}) => {
        if (!known.has(sku) || !valid(qty,9999) || !qty || !valid(price,99999999)) throw Error('Invalid line');
        return {sku,qty,price};
      });
      return { id:i+1, status:order.status, payment:order.payment, lines, total:sum(lines) };
    });
    // Old tabs have no ledger. Bad history must not wipe a valid shopping cart.
    if (valid(saved.serial,1e9) && valid(saved.sales,saved.serial) &&
        valid(saved.revenue,Number.MAX_SAFE_INTEGER) && Array.isArray(saved.ledger)) {
      state.serial=saved.serial; state.sales=saved.sales; state.revenue=saved.revenue;
      state.ledger=restoreLog(saved.ledger.slice(-60),state.serial,known);
      state.book=restoreLog(saved.book??saved.ledger,state.serial,known).filter(e=>e.type!=='sale'&&e.type!=='restock');
    }
    return state;
  } catch { return empty(); }
}
const sum = lines => lines.reduce((n,p) => n + p.price*p.qty, 0);

export function createPractice(storage) {
  let state = restore(storage);
  // Customers' baskets live only during a visit. Restore unpurchased units on reload.
  const baskets=new Map();
  const save = () => {
    const items = Object.fromEntries(state.catalog.map(({sku,available,picked,qty}) => [sku,{available:available+picked,qty}]));
    try { storage?.setItem(key,JSON.stringify({items,role:state.role,orders:state.orders,ledger:state.ledger,book:state.book,serial:state.serial,sales:state.sales,revenue:state.revenue})); }
    catch { /* Private browsing may only allow in-memory play. */ }
  };
  let lookup;
  const product = sku => (lookup??=new Map(state.catalog.map(p=>[p.sku,p]))).get(sku);
  // Work on a copy. Commit only when all rows pass, so a bad line or a trap
  // cannot double-apply an earlier item when switching to the fallback.
  function transact(action,items,lines){
    if(!engine)return;
    try{
      const s=exchange(4*items.length);
      for(let i=0;i<items.length;i++){
        const p=items[i],j=4*i;
        s[j]=p.available;s[j+1]=lines?lines[i].qty:p.qty;s[j+2]=p.price;s[j+3]=p.picked;
      }
      const total=engine.transact(action,items.length);
      if(total<0)return null;
      for(let i=0;i<items.length;i++){
        const p=items[i],j=4*i;
        p.available=s[j];p.picked=s[j+3];
        if(action===0)p.qty=s[j+1];
      }
      return total;
    }catch(error){disableNavigation(error)}
  }
  const cart = () => state.catalog.filter(p => p.qty);
  const room = sku => {
    const p=product(sku);
    if(!p)return 0;
    // Leave room for cancelled orders and returns from uncompleted baskets.
    let n=9999-p.available-p.picked;
    for(const o of state.orders)if(next[o.status])
      for(const l of o.lines)if(l.sku===sku)n-=l.qty;
    return Math.max(0,n);
  };
  function record(type,lines,detail={}){
    const entry={id:++state.serial,type,time:Date.now(),lines,...detail};
    if(type!=='sale'&&type!=='restock')state.book.push(entry);
    state.ledger.push(entry);
    if(state.ledger.length>60)state.ledger.shift();
    save();
    return entry;
  }
  function canReceive(lines){
    const first=product(lines?.[0]?.sku);
    return state.role==='seller' && first && Array.isArray(lines) && lines.length>0 &&
      lines.length<=state.catalog.length && new Set(lines.map(l=>l?.sku)).size===lines.length &&
      lines.every(l=>l && product(l.sku)?.category===first.category && valid(l.qty,room(l.sku)) && l.qty>0);
  }
  return {
    product, cart, room, canReceive,
    ...createChecks(()=>state,product,room,record),
    get book(){return state.book},
    get ledger(){return state.ledger},
    get sales(){return state.sales},
    get revenue(){return state.revenue},
    // The recurring 3D visits use a small simulated supply. Record it in
    // the tab journal separately from staff deliveries and never modify orders.
    restock(sku){
      const p=product(sku);
      if(!p||p.available||p.picked||p.qty)return null;
      const qty=Math.min(5,room(sku));
      if(!qty)return null;
      const result=transact(1,[p],[{qty}]);
      if(result===null)return null;
      if(result===undefined)p.available+=qty;
      return record('restock',[{sku,qty,before:0,after:p.available}]);
    },
    pick(customer,sku){
      const p=product(sku);
      if(!p)return false;
      const bag=baskets.get(customer)||new Set();
      if(bag.has(sku))return false;
      const result=transact(3,[p]);
      if(result===null)return false;
      if(result===undefined){if(p.available<=p.qty)return false;p.available--;p.picked++}
      bag.add(sku);baskets.set(customer,bag);
      return true;
    },
    drop(customer){
      const items=Array.from(baskets.get(customer)||[],product);
      if(transact(4,items)===undefined)for(const p of items){p.available++;p.picked--}
      baskets.delete(customer);
    },
    pay(customer){
      const bag=baskets.get(customer);
      if(!bag?.size)return null;
      const items=Array.from(bag,product);
      const lines=items.map(p=>{
        const before=p.available+p.picked;
        return {sku:p.sku,qty:1,before,after:before-1};
      });
      const total=transact(5,items);
      if(total===null)return null;
      if(total===undefined)for(const p of items){p.picked--;state.revenue+=p.price}
      else state.revenue+=total;
      baskets.delete(customer);
      state.sales++;
      return record('sale',lines,valid(customer?.id)?{customerId:customer.id}:{});
    },
    get role() { return state.role; },
    get products() { return state.catalog; },
    get orders() { return state.orders; },
    count: () => state.catalog.reduce((n,p) => n+p.qty,0),
    total: () => sum(state.catalog),
    switchRole(role) {
      if (role !== 'buyer' && role !== 'seller') return false;
      state.role = role;
      save();
      return true;
    },
    change(sku,delta) {
      const p = product(sku);
      if(!p||!Number.isInteger(delta))return false;
      let qty;
      if(engine)try{
        qty=engine.change_quantity(p.qty,p.available,delta,+(state.role==='buyer'));
        if(qty<0)return false;
      }catch(error){disableNavigation(error)}
      if(!engine&&(state.role!=='buyer'||!valid(p.qty+delta,p.available)))return false;
      p.qty=qty??p.qty+delta;
      save();
      return true;
    },
    receive(lines){
      if(!canReceive(lines))return false;
      const items=lines.map(l=>product(l.sku)),before=items.map(p=>p.available);
      const result=transact(1,items,lines);
      if(result===null)return false;
      return record('in',lines.map(({sku,qty},i)=>{
        if(result===undefined)items[i].available+=qty;
        return {sku,qty,before:before[i],after:items[i].available};
      }));
    },
    checkout(payment) {
      const items = cart();
      if (state.role !== 'buyer' || !items.length || !['cash','card'].includes(payment) ||
          items.some(p => p.qty > p.available)) return null;
      const lines = items.map(({sku,qty,price}) => ({sku,qty,price}));
      const total=transact(0,items);
      if(total===null)return null;
      const order = {id:state.orders.length+1, status:'pending', lines, payment, total:total??sum(lines)};
      if(total===undefined)for (const p of items) {
        p.available -= p.qty;
        p.qty = 0;
      }
      state.orders.push(order);
      save();
      return order;
    },
    process(id,status) {
      const order = state.orders.find(o => o.id === id);
      if(engine)try{
        if(!engine.order_state(+(state.role==='seller'),statuses.indexOf(order?.status),statuses.indexOf(status)))return false;
      }catch(error){disableNavigation(error)}
      if(!engine&&(state.role!=='seller'||!next[order?.status]?.includes(status)))return false;
      if (status === 'cancelled') {
        const result=transact(2,order.lines.map(l=>product(l.sku)),order.lines);
        if(result===null)return false;
        if(result===undefined)for (const {sku,qty} of order.lines) {
          const p = product(sku);
          p.available = Math.min(9999,p.available+qty);
        }
      }
      order.status = status;
      save();
      return true;
    },
    reset() {
      baskets.clear();
      state = empty();lookup=null;
      save();
    },
  };
}
