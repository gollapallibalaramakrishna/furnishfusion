/* FurnishFusion advanced storefront features */
(() => {
  const $ = (id) => document.getElementById(id);
  let products = [];
  let appliedCoupon = '';
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', {maximumFractionDigits:2});

  async function loadCompareProducts() {
    try {
      const r=await fetch('/api/products'); const d=await r.json(); products=d.products||[];
      const box=$('ff-compare-list'); if(!box)return;
      box.innerHTML=products.map(p=>`<label class="ff-compare-option"><input type="checkbox" value="${p.id}"><span>${escapeHtml(p.name)} <b>${money(p.price)}</b></span></label>`).join('');
    } catch(e) { console.error('Comparison products',e); }
  }
  function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  $('ff-compare-btn')?.addEventListener('click',()=>{
    const ids=[...document.querySelectorAll('#ff-compare-list input:checked')].map(x=>Number(x.value));
    const selected=products.filter(p=>ids.includes(Number(p.id)));
    const out=$('ff-compare-result');
    if(ids.length<2){out.textContent='Select at least two products.';return;}
    if(ids.length>4){out.textContent='Select up to four products.';return;}
    out.innerHTML=`<div class="ff-compare-table"><table><thead><tr><th>Feature</th>${selected.map(p=>`<th>${escapeHtml(p.name)}</th>`).join('')}</tr></thead><tbody>
      <tr><th>Price</th>${selected.map(p=>`<td>${money(p.price)}</td>`).join('')}</tr>
      <tr><th>Category</th>${selected.map(p=>`<td>${escapeHtml(p.category||'—')}</td>`).join('')}</tr>
      <tr><th>Availability</th>${selected.map(p=>`<td>${Number(p.stock)>0?'In stock':'Out of stock'}</td>`).join('')}</tr>
      <tr><th>Description</th>${selected.map(p=>`<td>${escapeHtml(p.description||'—')}</td>`).join('')}</tr>
    </tbody></table></div>`;
  });

  $('ff-ai-form')?.addEventListener('submit',async e=>{
    e.preventDefault(); const input=$('ff-ai-message'), chat=$('ff-ai-chat'), status=$('ff-ai-status');
    const message=input.value.trim(); if(!message)return;
    chat.insertAdjacentHTML('beforeend',`<p class="ff-user-bubble">${escapeHtml(message)}</p>`); input.value=''; status.textContent='Thinking…';
    try {
      const r=await fetch('/api/ai/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
      const d=await r.json(); if(!r.ok)throw new Error(d.message||'AI request failed');
      chat.insertAdjacentHTML('beforeend',`<p class="ff-ai-bubble">${escapeHtml(d.answer).replace(/\n/g,'<br>')}</p>`); status.textContent='';
    } catch(err){status.textContent=err.message;}
    chat.scrollTop=chat.scrollHeight;
  });

  $('ff-load-model')?.addEventListener('click',()=>{
    const url=$('ff-model-url').value.trim(), wrap=$('ff-model-viewer-wrap');
    if(!/^https:\/\/.+\.glb(\?.*)?$/i.test(url)){wrap.textContent='Enter a valid HTTPS .glb model URL.';return;}
    wrap.innerHTML='';
    const model=document.createElement('model-viewer');
    model.setAttribute('src',url); model.setAttribute('camera-controls',''); model.setAttribute('auto-rotate','');
    model.setAttribute('ar',''); model.setAttribute('ar-modes','webxr scene-viewer quick-look');
    model.setAttribute('shadow-intensity','1'); model.setAttribute('exposure','1');
    model.style.cssText='width:100%;height:360px;background:#eee;border-radius:14px;';
    wrap.appendChild(model);
  });

  $('ff-apply-coupon')?.addEventListener('click',async()=>{
    const code=$('ff-coupon-code').value.trim(), msg=$('ff-coupon-message');
    const subtotal=Array.isArray(window.cart)?window.cart.reduce((n,p)=>n+Number(p.price||0)*Number(p.quantity||1),0):0;
    if(!code){msg.textContent='Enter a coupon code.';return;}
    try{
      const r=await fetch('/api/coupons/validate',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,subtotal})});
      const d=await r.json();if(!r.ok)throw new Error(d.message||'Coupon invalid');
      appliedCoupon=d.code;window.ffAppliedCoupon=appliedCoupon;
      msg.textContent=`Coupon applied: discount ${money(d.discount)}. Final total ${money(d.total)}.`;
    }catch(e){appliedCoupon='';window.ffAppliedCoupon='';msg.textContent=e.message;}
  });

  // Expose an order-completion helper for the checkout handler.
  window.ffFinishPaidOrder = async (orderId) => {
    try { await fetch('/api/notifications/order',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:orderId})}); } catch(e) {}
    window.ffAppliedCoupon=''; appliedCoupon='';
    if(Array.isArray(window.cart)){window.cart=[];window.saveCart?.();window.renderCart?.();}
  };
  document.addEventListener('DOMContentLoaded',loadCompareProducts);
})();
