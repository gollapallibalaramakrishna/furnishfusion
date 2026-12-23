const req=async(p,o={})=>{let r=await fetch('/api'+p,{...o,credentials:'same-origin',headers:{'Content-Type':'application/json',...(o.headers||{})}});let d=await r.json();if(!r.ok)throw Error(d.message||'Request failed');return d};const panel=document.getElementById('panel'),msg=document.getElementById('msg');const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function init(){try{const d=await req('/admin/overview');document.getElementById('stats').innerHTML=Object.entries({Products:d.products,Orders:d.orders,Customers:d.customers,'Sales ₹':d.sales,'Low stock':d.low_stock}).map(([k,v])=>`<div class="stat">${k}<b>${v}</b></div>`).join('');msg.textContent='Administrator access active.';await tab('products')}catch(e){msg.textContent=e.message+' Use Admin Login after creating an admin account.'}}
document.getElementById('admin-login').onclick=async()=>{const email=prompt('Admin email');if(!email)return;const password=prompt('Password');if(password===null)return;try{await req('/auth/login',{method:'POST',body:JSON.stringify({email,password})});await init()
if(t==='coupons'){
 let d=await req('/admin/coupons');
 panel.innerHTML=`<h2>Coupon Management</h2><form id="coupon-form" class="formrow">
 <input name="code" placeholder="Code e.g. HOME10" required>
 <select name="discount_type"><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select>
 <input name="discount_value" type="number" min="1" step="0.01" placeholder="Discount value" required>
 <input name="min_order" type="number" min="0" placeholder="Minimum order" value="0">
 <input name="max_discount" type="number" min="0" placeholder="Maximum discount (0 = none)" value="0">
 <input name="expires_at" type="date"><input name="usage_limit" type="number" min="0" placeholder="Usage limit (0 = unlimited)" value="0">
 <button>Create Coupon</button></form>`+d.coupons.map(c=>`<div class="item"><div><b>${esc(c.code)}</b><div class="muted">${c.discount_value} ${c.discount_type} · Min ₹${c.min_order} · Used ${c.used_count}/${c.usage_limit||'∞'}</div></div><button data-coupon="${c.id}" data-active="${c.active?0:1}">${c.active?'Deactivate':'Activate'}</button></div>`).join('');
 document.getElementById('coupon-form').onsubmit=async e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target));await req('/admin/coupons',{method:'POST',body:JSON.stringify(data)});tab('coupons')};
 panel.querySelectorAll('[data-coupon]').forEach(b=>b.onclick=async()=>{await req('/admin/coupons/'+b.dataset.coupon,{method:'PUT',body:JSON.stringify({active:b.dataset.active==='1'})});tab('coupons')});
}
if(t==='analytics'){
 let d=await req('/admin/analytics');
 panel.innerHTML=`<h2>Advanced Analytics</h2><h3>Monthly Revenue & Orders</h3><div class="item"><b>Month</b><b>Orders</b><b>Revenue</b></div>`+
 d.monthly.map(x=>`<div class="item"><span>${esc(x.month)}</span><span>${x.orders}</span><b>₹${Number(x.revenue||0).toLocaleString('en-IN')}</b></div>`).join('')+
 `<h3>Top Selling Products</h3>`+d.top_products.map(x=>`<div class="item"><span>${esc(x.name)}</span><span>${x.quantity} sold</span><b>₹${Number(x.revenue||0).toLocaleString('en-IN')}</b></div>`).join('')+
 `<h3>Order Status</h3>`+d.order_status.map(x=>`<div class="item">${esc(x.status)} <b>${x.count}</b></div>`).join('')+
 `<h3>Payment Status</h3>`+d.payment_status.map(x=>`<div class="item">${esc(x.status)} <b>${x.count}</b></div>`).join('');
}
}catch(e){msg.textContent=e.message}};
async function tab(t){try{if(t==='products'){let d=await req('/admin/products');panel.innerHTML=`<div class="panel"><h2>Add New Furniture</h2><form id="addp" class="formrow"><input name="name" placeholder="Product name" required><input name="price" type="number" min="0" step="0.01" placeholder="Price" required><input name="stock" type="number" min="0" placeholder="Stock" required><input name="category_id" type="number" value="1" placeholder="Category ID"><input name="image" placeholder="Image URL"><input name="model_url" placeholder="3D GLB model URL (HTTPS)"><input name="description" placeholder="Description"><button>Add Product</button></form></div>`+d.products.map(p=>`<div class="item"><div><b>${esc(p.name)}</b><div class="muted">₹${p.price} · Stock ${p.stock} · ${esc(p.category||'')}</div></div><div><button data-edit="${p.id}">Edit</button> <button data-delete="${p.id}">Delete</button></div></div>`).join('');document.getElementById('addp').onsubmit=async e=>{e.preventDefault();let d=Object.fromEntries(new FormData(e.target));await req('/admin/products',{method:'POST',body:JSON.stringify(d)});tab('products')};panel.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this product?')){await req('/admin/products/'+b.dataset.delete,{method:'DELETE'});tab('products')}});panel.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{let n=prompt('New product name');if(!n)return;let pr=prompt('New price');let st=prompt('New stock quantity');let p=d.products.find(x=>x.id==b.dataset.edit);await req('/admin/products/'+p.id,{method:'PUT',body:JSON.stringify({...p,name:n,price:Number(pr),stock:Number(st)})});tab('products')});}
if(t==='orders'){let d=await req('/admin/orders');panel.innerHTML='<h2>Manage Orders & Tracking</h2>'+d.orders.map(o=>`<div class="item"><div><b>Order #${o.id}</b><div>${esc(o.customer)} · ₹${o.total}</div><small>${esc(o.email)} · ${esc(o.address)}</small></div><div><select id="st-${o.id}">${['Placed','Processing','Shipped','Delivered','Cancelled'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select><input id="tr-${o.id}" placeholder="Tracking number" value="${esc(o.tracking_number)}"><button data-order="${o.id}">Save</button> <button data-notify="${o.id}">Email customer</button></div></div>`).join('');panel.querySelectorAll('[data-order]').forEach(b=>b.onclick=async()=>{let id=b.dataset.order;await req('/admin/orders',{method:'PUT',body:JSON.stringify({id,status:document.getElementById('st-'+id).value,tracking_number:document.getElementById('tr-'+id).value})});msg.textContent='Order updated.'});panel.querySelectorAll('[data-notify]').forEach(b=>b.onclick=async()=>{try{await req('/admin/orders/'+b.dataset.notify+'/notify',{method:'POST',body:'{}'});msg.textContent='Customer email sent.'}catch(e){msg.textContent=e.message}})}
if(t==='customers'){let d=await req('/admin/customers');panel.innerHTML='<h2>Customers</h2>'+d.customers.map(c=>`<div class="item"><b>${esc(c.name)}</b><span>${esc(c.email)} · ${esc(c.phone)}</span></div>`).join('')}
if(t==='categories'){let d=await req('/admin/categories');panel.innerHTML=`<h2>Manage Categories</h2><form id="cat"><input name="name" required placeholder="New category"><button>Add Category</button></form>`+d.categories.map(c=>`<div class="item">${esc(c.name)} <span class="muted">ID ${c.id}</span></div>`).join('');document.getElementById('cat').onsubmit=async e=>{e.preventDefault();await req('/admin/categories',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});tab('categories')}}
if(t==='payments'){let d=await req('/admin/payments');panel.innerHTML='<h2>Manage Payments</h2><p class="muted">Payment status from Cash on Delivery and Razorpay integrations.</p>'+d.payments.map(p=>`<div class="item"><b>Payment #${p.id} · Order #${p.order_id} · ₹${p.amount}</b><select id="pay-${p.id}"><option ${p.status==='Pending'?'selected':''}>Pending</option><option ${p.status==='Paid'?'selected':''}>Paid</option><option ${p.status==='Failed'?'selected':''}>Failed</option></select><button data-pay="${p.id}">Update</button></div>`).join('');panel.querySelectorAll('[data-pay]').forEach(b=>b.onclick=async()=>{let id=b.dataset.pay;await req('/admin/payments',{method:'PUT',body:JSON.stringify({id,status:document.getElementById('pay-'+id).value})});msg.textContent='Payment status updated.'})}

if(t==='coupons'){
 let d=await req('/admin/coupons');
 panel.innerHTML=`<h2>Coupon Management</h2><form id="coupon-form" class="formrow">
 <input name="code" placeholder="Code e.g. HOME10" required>
 <select name="discount_type"><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select>
 <input name="discount_value" type="number" min="1" step="0.01" placeholder="Discount value" required>
 <input name="min_order" type="number" min="0" placeholder="Minimum order" value="0">
 <input name="max_discount" type="number" min="0" placeholder="Maximum discount (0 = none)" value="0">
 <input name="expires_at" type="date"><input name="usage_limit" type="number" min="0" placeholder="Usage limit (0 = unlimited)" value="0">
 <button>Create Coupon</button></form>`+d.coupons.map(c=>`<div class="item"><div><b>${esc(c.code)}</b><div class="muted">${c.discount_value} ${c.discount_type} · Min ₹${c.min_order} · Used ${c.used_count}/${c.usage_limit||'∞'}</div></div><button data-coupon="${c.id}" data-active="${c.active?0:1}">${c.active?'Deactivate':'Activate'}</button></div>`).join('');
 document.getElementById('coupon-form').onsubmit=async e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target));await req('/admin/coupons',{method:'POST',body:JSON.stringify(data)});tab('coupons')};
 panel.querySelectorAll('[data-coupon]').forEach(b=>b.onclick=async()=>{await req('/admin/coupons/'+b.dataset.coupon,{method:'PUT',body:JSON.stringify({active:b.dataset.active==='1'})});tab('coupons')});
}
if(t==='analytics'){
 let d=await req('/admin/analytics');
 panel.innerHTML=`<h2>Advanced Analytics</h2><h3>Monthly Revenue & Orders</h3><div class="item"><b>Month</b><b>Orders</b><b>Revenue</b></div>`+
 d.monthly.map(x=>`<div class="item"><span>${esc(x.month)}</span><span>${x.orders}</span><b>₹${Number(x.revenue||0).toLocaleString('en-IN')}</b></div>`).join('')+
 `<h3>Top Selling Products</h3>`+d.top_products.map(x=>`<div class="item"><span>${esc(x.name)}</span><span>${x.quantity} sold</span><b>₹${Number(x.revenue||0).toLocaleString('en-IN')}</b></div>`).join('')+
 `<h3>Order Status</h3>`+d.order_status.map(x=>`<div class="item">${esc(x.status)} <b>${x.count}</b></div>`).join('')+
 `<h3>Payment Status</h3>`+d.payment_status.map(x=>`<div class="item">${esc(x.status)} <b>${x.count}</b></div>`).join('');
}
}catch(e){msg.textContent=e.message}}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));init();