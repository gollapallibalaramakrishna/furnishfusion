/* FurnishFusion backend integration. Loaded after the original script.js. */
const FF_API = async (path, options={}) => {
  const response = await fetch(path, {credentials:'same-origin', headers:{'Content-Type':'application/json', ...(options.headers||{})}, ...options});
  const data = await response.json().catch(()=>({message:'Unexpected server response'}));
  if(!response.ok) throw new Error(data.message || 'Request failed');
  return data;
};
let ffCurrentUser = null;
function ffModal(html){ const m=document.getElementById('ff-account-modal'); if(!m)return; m.innerHTML=`<div class="ff-modal-card ff-account-card">${html}</div>`; m.classList.add('active'); document.body.classList.add('ff-no-scroll'); }
function ffMsg(t){ const el=document.getElementById('ff-auth-message'); if(el)el.textContent=t; }
function closeAccountModal(){document.getElementById('ff-account-modal')?.classList.remove('active');document.body.classList.remove('ff-no-scroll');}
function showAccountForm(mode='login'){
 const signup=mode==='signup';
 ffModal(`<button class="ff-modal-close" data-close="account">×</button><h2>${signup?'Create Account':'Welcome Back'}</h2><p>${signup?'Create your FurnishFusion account.':'Login to your FurnishFusion account.'}</p><form id="ff-auth-form">${signup?'<label>Full Name</label><input name="name" required minlength="2" placeholder="Your name">':''}<label>Email</label><input name="email" type="email" required placeholder="Email address"><label>Password</label><input name="password" type="password" required minlength="8" placeholder="At least 8 characters"><button class="ff-primary-btn">${signup?'Sign Up':'Login'}</button><p id="ff-auth-message" aria-live="polite"></p></form><p>${signup?'Already registered?':'New to FurnishFusion?'} <button id="ff-auth-switch">${signup?'Login':'Create account'}</button></p>${signup?'':'<button id="ff-forgot">Forgot Password?</button>'}`);
 document.getElementById('ff-auth-switch').onclick=()=>showAccountForm(signup?'login':'signup');
 document.getElementById('ff-forgot')?.addEventListener('click',ffForgotForm);
 document.getElementById('ff-auth-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const data=await FF_API(signup?'/api/auth/signup':'/api/auth/login',{method:'POST',body:JSON.stringify(Object.fromEntries(f))});ffCurrentUser=data.user;ffSetAccountButton();ffAccountHome();}catch(err){ffMsg(err.message);}};
}
function ffForgotForm(){ffModal(`<button class="ff-modal-close" data-close="account">×</button><h2>Reset Password</h2><p>Enter your registered email. In this local development version, a reset link is printed in the Flask terminal.</p><form id="ff-forgot-form"><label>Email</label><input name="email" type="email" required><button class="ff-primary-btn">Request reset link</button><p id="ff-auth-message"></p></form><button id="ff-back-login">Back to Login</button>`);document.getElementById('ff-back-login').onclick=()=>showAccountForm('login');document.getElementById('ff-forgot-form').onsubmit=async e=>{e.preventDefault();try{const d=await FF_API('/api/auth/forgot-password',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});ffMsg(d.message);}catch(x){ffMsg(x.message)}};}
function ffSetAccountButton(){const b=document.getElementById('ff-account-trigger');if(b)b.textContent=ffCurrentUser?`Hello, ${ffCurrentUser.name}`:'Account';}
async function ffCheckSession(){try{const d=await FF_API('/api/auth/me');ffCurrentUser=d.user;ffSetAccountButton();}catch{}}
async function ffAccountHome(){try{const [profile,orders,addresses]=await Promise.all([FF_API('/api/profile'),FF_API('/api/orders'),FF_API('/api/addresses')]);ffModal(`<button class="ff-modal-close" data-close="account">×</button><h2>My Account</h2><p>Welcome, ${ffEsc(profile.user.name)}</p><div class="ff-account-links"><button data-view="profile">My Profile</button><button data-view="orders">My Orders & Tracking (${orders.orders.length})</button><button data-view="addresses">Saved Addresses (${addresses.addresses.length})</button><button data-view="wishlist">Wishlist</button><button id="ff-logout">Logout</button></div><div id="ff-account-view"><h3>Account overview</h3><p>Email: ${ffEsc(profile.user.email)}</p><p>Orders: ${orders.orders.length}</p></div>`);document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>ffAccountSection(b.dataset.view));document.getElementById('ff-logout').onclick=async()=>{await FF_API('/api/auth/logout',{method:'POST'});ffCurrentUser=null;ffSetAccountButton();closeAccountModal();showToast('Logged out');};}catch(e){showAccountForm('login');}}
function ffEsc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function ffAccountSection(view){const box=document.getElementById('ff-account-view');if(!box)return;try{if(view==='profile'){const d=await FF_API('/api/profile');box.innerHTML=`<h3>My Profile</h3><form id="ff-profile-form"><label>Name</label><input name="name" value="${ffEsc(d.user.name)}" required><label>Phone</label><input name="phone" value="${ffEsc(d.user.phone||'')}"><button class="ff-primary-btn">Save Profile</button></form><p id="ff-view-msg"></p>`;document.getElementById('ff-profile-form').onsubmit=async e=>{e.preventDefault();try{await FF_API('/api/profile',{method:'PUT',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});document.getElementById('ff-view-msg').textContent='Profile saved.'}catch(x){document.getElementById('ff-view-msg').textContent=x.message}};}
if(view==='orders'){const d=await FF_API('/api/orders');box.innerHTML='<h3>My Orders & Tracking</h3>'+ (d.orders.length?d.orders.map(o=>`<article class="ff-order"><b>Order #${o.id}</b> · ${o.status}<p>${ffEsc(o.created_at)} · ₹${o.total}</p><small>Tracking: ${ffEsc(o.tracking_number||'Not assigned yet')}</small><p><a href="/api/orders/${o.id}/invoice" target="_blank" rel="noopener">Download Invoice PDF</a></p></article>`).join(''):'<p>No orders yet.</p>');}
if(view==='addresses'){const d=await FF_API('/api/addresses');box.innerHTML=`<h3>Saved Addresses</h3>${d.addresses.map(a=>`<p>${ffEsc(a.label)}: ${ffEsc(a.address)} <button data-del-address="${a.id}">Delete</button></p>`).join('')}<form id="ff-address-form"><input name="label" placeholder="Home / Work" required><textarea name="address" placeholder="Full address" required></textarea><button class="ff-primary-btn">Add Address</button></form>`;document.getElementById('ff-address-form').onsubmit=async e=>{e.preventDefault();await FF_API('/api/addresses',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});ffAccountSection('addresses')};box.querySelectorAll('[data-del-address]').forEach(b=>b.onclick=async()=>{await FF_API('/api/addresses/'+b.dataset.delAddress,{method:'DELETE'});ffAccountSection('addresses')});}
if(view==='wishlist'){const d=await FF_API('/api/wishlist');box.innerHTML='<h3>Wishlist</h3>'+(d.items.length?d.items.map(p=>`<p>${ffEsc(p.name)} — ₹${p.price}</p>`).join(''):'<p>Your server wishlist is empty. Use the heart buttons on products after login to save items.</p>');}
}catch(e){box.textContent=e.message}}
async function ffSaveWishlist(product){if(!ffCurrentUser)return;try{await FF_API('/api/wishlist',{method:'POST',body:JSON.stringify(product)});}catch(e){showToast(e.message)}}
// Keep original wishlist UI, and mirror changes to the database when signed in.
const ffOriginalToggleWishlist=window.toggleWishlist;
window.toggleWishlist=function(product,button){ffOriginalToggleWishlist(product,button);if(ffCurrentUser)ffSaveWishlist(product)};
async function ffCheckout(e){
 e.preventDefault();e.stopImmediatePropagation();
 if(!ffCurrentUser){showToast('Please login before placing an order');showAccountForm('login');return;}
 if(!cart.length){showToast('Your cart is empty');return;}
 const f=e.target;
 const payload={customer_name:f.querySelector('#customer-name')?.value||ffCurrentUser.name,customer_email:f.querySelector('#customer-email')?.value||ffCurrentUser.email,phone:f.querySelector('#customer-phone')?.value||'',address:f.querySelector('#customer-address')?.value||'',items:cart,coupon_code:window.ffAppliedCoupon||''};
 const msg=document.getElementById('checkout-message');
 try{
   const d=await FF_API('/api/orders',{method:'POST',body:JSON.stringify(payload)});
   const order=d.order;
   if(f.querySelector('#ff-payment-method')?.value==='Razorpay'){
     const rp=await FF_API('/api/payments/razorpay/order',{method:'POST',body:JSON.stringify({order_id:order.id})});
     if(!window.Razorpay){
       await new Promise((resolve,reject)=>{const sc=document.createElement('script');sc.src='https://checkout.razorpay.com/v1/checkout.js';sc.onload=resolve;sc.onerror=()=>reject(new Error('Could not load Razorpay checkout'));document.head.appendChild(sc);});
     }
     const checkout=new Razorpay({key:rp.key_id,amount:rp.amount,currency:rp.currency,name:'FurnishFusion',description:'Furniture order #'+order.id,order_id:rp.razorpay_order_id,
       handler:async response=>{
         try{
           await FF_API('/api/payments/razorpay/verify',{method:'POST',body:JSON.stringify({...response,order_id:order.id})});
           if(msg)msg.textContent=`Payment successful. Order #${order.id} confirmed.`;
           await window.ffFinishPaidOrder?.(order.id);f.reset();showToast('Payment successful');
         }catch(err){if(msg)msg.textContent='Payment verification issue: '+err.message;}
       },
       prefill:{name:payload.customer_name,email:payload.customer_email,contact:payload.phone},
       theme:{color:'#795735'},
       modal:{ondismiss:()=>{if(msg)msg.textContent=`Payment not completed. Order #${order.id} remains pending.`;}}
     });
     checkout.open();return;
   }
   if(msg)msg.textContent=`Order #${order.id} placed. Total: ₹${Number(order.total).toFixed(2)}. Payment: Cash on Delivery.`;
   cart=[];saveCart();renderCart();f.reset();window.ffAppliedCoupon='';
   fetch('/api/notifications/order',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:order.id})}).catch(()=>{});
   showToast('Order placed successfully');
 }catch(x){if(msg)msg.textContent=x.message;}
}
document.addEventListener('DOMContentLoaded',()=>{ffCheckSession();document.getElementById('ff-account-trigger')?.addEventListener('click',()=>ffCurrentUser?ffAccountHome():showAccountForm('login'));document.getElementById('checkout-form')?.addEventListener('submit',ffCheckout,true);});
async function ffLoadDatabaseProducts() {
    try {
        const response = await fetch('/api/products');
        if (!response.ok) throw new Error('Products could not load');

        const data = await response.json();
        const container = document.querySelector('.product-list');

        if (!container || !Array.isArray(data.products)) return;

        container.innerHTML = '';

        data.products.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.dataset.productId = product.id;
            card.dataset.modelUrl = product.model_url || '';
            card.dataset.category = (product.category || '').toLowerCase();

            const image = document.createElement('img');
            image.src = product.image || '';
            image.alt = product.name || 'Furniture';
            image.loading = 'lazy';

            const name = document.createElement('h3');
            name.textContent = product.name || 'Furniture';

            const price = document.createElement('p');
            price.className = 'price';
            price.textContent =
                '₹' + Number(product.price || 0).toLocaleString('en-IN');

            const description = document.createElement('p');
            description.className = 'product-description';
            description.textContent = product.description || '';

            const stock = document.createElement('p');
            stock.className = 'product-stock';
            stock.textContent =
                Number(product.stock) > 0 ? 'In Stock' : 'Out of Stock';

            const addButton = document.createElement('button');
            addButton.type = 'button';
            addButton.textContent = 'Add to Cart';
            addButton.disabled = Number(product.stock) <= 0;

            const wishlistButton = document.createElement('button');
            wishlistButton.type = 'button';
            wishlistButton.className = 'wishlist-btn';
            wishlistButton.textContent = '♡';
            wishlistButton.setAttribute('aria-label', 'Add to wishlist');

            const detailsButton = document.createElement('button');
            detailsButton.type = 'button';
            detailsButton.className = 'details-btn';
            detailsButton.textContent = 'View Details';

            card.append(
                image,
                name,
                price,
                description,
                stock,
                addButton,
                wishlistButton,
                detailsButton
            );

            container.appendChild(card);
        });

        // Connect all newly created product buttons
        if (typeof setupProducts === 'function') {
            setupProducts();
        }

        // Refresh search and category filtering
        if (typeof filterProducts === 'function') {
            filterProducts();
        }

    } catch (error) {
        console.error('Database products:', error);
    }
}

document.addEventListener('DOMContentLoaded', ffLoadDatabaseProducts);
