(function(){
  "use strict";

  // ---------------------------------------------------------------------
  // Menu data, prices, categories, and operational config (phone number,
  // UPI ID, delivery settings) all live in menu.json — NOT in this file.
  // Edit menu.json to change anything about what's for sale; you should
  // never need to touch this script for a routine menu update.
  // These start empty/undefined and get filled in by init() at the
  // bottom of this file, once menu.json has loaded.
  // ---------------------------------------------------------------------
  let PHONE;
  let UPI_ID;
  let PAYEE_NAME;
  let FREE_DELIVERY_THRESHOLD;
  let DELIVERY_CHARGE_ENABLED;
  let DELIVERY_CHARGE;
  let MENU = [];

  // state: id -> qty (0 = unchecked)
  const state = {};

  
function buildMenuHTML(){
  let html = "";

  MENU.forEach(cat => {
    // Show only available items
    const visibleItems = cat.items.filter(
      item => item.available !== false
    );

    // Hide the category if no items are available
    if (visibleItems.length === 0) return;

    html += `<div class="cat">
      <div class="cat-head">
        <span class="cat-icon">${cat.icon}</span>
        <span class="cat-title ${cat.colorClass}">${cat.title}</span>
      </div>`;

    visibleItems.forEach(item => {
      html += renderItem(item);
    });

    html += `</div>`;
  });

  return html;
}


  function renderItem(it){
    const isAvailable = it.available !== false; // menu.json can mark an item "available": false to 86 it
    const variantHtml = it.variantGroups
      ? it.variantGroups.map(group => `
        <div class="variant-group">
          <div class="variant-group-label">${group.label}</div>
          <select class="variant-select" data-role="variant" data-id="${it.id}" data-group="${group.id}" ${isAvailable ? '' : 'disabled'}>
            ${group.options.map(opt => {
              const priceText = opt.priceDelta ? ` (+₹${opt.priceDelta})` : '';
              return `<option value="${opt.id}">${opt.label}${priceText}</option>`;
            }).join('')}
          </select>
        </div>`).join('')
      : '';
    const extrasHtml = it.extraAddOns
      ? `<div class="extras-group">
          <div class="variant-group-label">Add-ons (optional, pick any)</div>
          <div class="extras-list">
            ${it.extraAddOns.map(ex => `
              <div class="extra-row" data-role="extraRow" data-id="${it.id}" data-extra="${ex.id}">
                <div class="chk-mini" data-role="extraChk">✓</div>
                <span class="extra-name">${ex.label}</span>
                <span class="extra-price">+₹${ex.price}</span>
              </div>`).join('')}
          </div>
        </div>`
      : '';
    const soldOutBadge = isAvailable ? '' : '<span class="sold-out-badge">Sold Out</span>';
    return `<div class="item${isAvailable ? '' : ' unavailable'}" data-id="${it.id}">
      <div class="chk-wrap"><div class="chk" data-role="chk" data-id="${it.id}">✓</div></div>
      <div class="item-body">
        <div class="item-name">${it.name}${soldOutBadge}</div>
        <div class="item-desc">${it.desc}</div>
        <div class="item-price" data-role="unitPrice" data-id="${it.id}">₹${it.price}</div>
        ${variantHtml}
        ${extrasHtml}
        <div class="qty-stepper">
          <button class="qty-btn" data-role="dec" data-id="${it.id}">−</button>
          <span class="qty-val" data-role="qty" data-id="${it.id}">1</span>
          <button class="qty-btn" data-role="inc" data-id="${it.id}">+</button>
        </div>
      </div>
    </div>`;
  }

  function getAllProducts(){
    const all = [];
    MENU.forEach(cat=>cat.items.forEach(i=>all.push(i)));
    return all;
  }
  let PRODUCTS_BY_ID = {};

  function getUnitPrice(it){
    let total = it.price;
    if(it.variantGroups){
      it.variantGroups.forEach(group => {
        const selectedId = (variantState[it.id] || {})[group.id];
        const chosen = group.options.find(o => o.id === selectedId) || group.options[0];
        total += (chosen.priceDelta || 0);
      });
    }
    if(it.extraAddOns){
      const selectedExtras = extrasState[it.id] || {};
      it.extraAddOns.forEach(ex => {
        if(selectedExtras[ex.id]) total += ex.price;
      });
    }
    return total;
  }

  const variantState = {}; // itemId -> { groupId: selectedOptionId }
  const extrasState = {}; // itemId -> { extraId: true } for each selected extra

  function toggleExtra(id, extraId){
    if(!state[id]) return; // item must be in the cart first
    if(!extrasState[id]) extrasState[id] = {};
    extrasState[id][extraId] = !extrasState[id][extraId];
    renderState();
  }

  function toggleItem(id){
    const product = PRODUCTS_BY_ID[id];
    if(product && product.available === false) return; // Sold Out — can't be added
    if(state[id]){
      delete state[id];
      delete variantState[id];
      delete extrasState[id];
    } else {
      state[id] = 1;
      if(product && product.variantGroups){
        variantState[id] = {};
        product.variantGroups.forEach(group => {
          variantState[id][group.id] = group.options[0].id;
        });
      }
    }
    renderState();
  }

  function changeQty(id, delta){
    if(!state[id]) return;
    state[id] = Math.max(1, Math.min(5, state[id] + delta));
    renderState();
  }

  function setVariant(id, groupId, optionId){
    if(!variantState[id]) variantState[id] = {};
    variantState[id][groupId] = optionId;
  }

  function renderState(){
    document.querySelectorAll('[data-role="chk"]').forEach(el=>{
      const id = el.getAttribute('data-id');
      const on = !!state[id];
      el.classList.toggle('on', on);
      const container = el.closest('.item') || el.closest('.addon-item');
      if(container) container.classList.toggle('checked', on);
      const stepper = container ? container.querySelector('.qty-stepper') : null;
      if(stepper) stepper.style.display = on ? 'flex' : 'none';
    });
    document.querySelectorAll('[data-role="qty"]').forEach(el=>{
      const id = el.getAttribute('data-id');
      const qty = state[id] || 1;
      el.textContent = qty;
      const stepperEl = el.closest('.qty-stepper');
      if(stepperEl){
        const incBtn = stepperEl.querySelector('[data-role="inc"]');
        const decBtn = stepperEl.querySelector('[data-role="dec"]');
        if(incBtn) incBtn.disabled = qty >= 5;
        if(decBtn) decBtn.disabled = qty <= 1;
      }
    });
    document.querySelectorAll('[data-role="variant"]').forEach(el=>{
      const id = el.getAttribute('data-id');
      const groupId = el.getAttribute('data-group');
      const selected = (variantState[id] || {})[groupId];
      if(selected) el.value = selected;
    });
    document.querySelectorAll('[data-role="extraRow"]').forEach(el=>{
      const id = el.getAttribute('data-id');
      const extraId = el.getAttribute('data-extra');
      const isOn = !!((extrasState[id] || {})[extraId]);
      el.classList.toggle('selected', isOn);
      const chk = el.querySelector('[data-role="extraChk"]');
      if(chk) chk.classList.toggle('on', isOn);
    });
    document.querySelectorAll('[data-role="unitPrice"]').forEach(el=>{
      const id = el.getAttribute('data-id');
      const product = PRODUCTS_BY_ID[id];
      if(product) el.textContent = '₹' + getUnitPrice(product);
    });
    updateBar();
  }

  function getFieldValues(){
    return {
      address: document.getElementById('addressInput').value.trim(),
      maps: document.getElementById('mapsInput').value.trim(),
      phone: document.getElementById('phoneInput').value.trim(),
      cookingRequest: document.getElementById('cookingRequestInput').value.trim()
    };
  }

  function isPhoneValid(phone){
    return /^[6-9]\d{9}$/.test(phone);
  }

  // ---- Customer type: Previous customers skip address/phone entirely,
  // since the restaurant already has those details from earlier WhatsApp chats. ----
  let customerType = null; // 'new' | 'returning'

  function setCustomerType(type){
    customerType = type;
    const addressEl = document.getElementById('addressInput');
    const mapsEl = document.getElementById('mapsInput');
    const phoneEl = document.getElementById('phoneInput');
    const detailsFields = document.getElementById('detailsFields');
    const savedHint = document.getElementById('savedHint');
    const newBtn = document.getElementById('newCustomerBtn');
    const prevBtn = document.getElementById('prevCustomerBtn');

    newBtn.classList.toggle('active', type === 'new');
    prevBtn.classList.toggle('active', type === 'returning');

    if(type === 'new'){
      detailsFields.style.display = 'block';
      addressEl.disabled = false;
      mapsEl.disabled = false;
      phoneEl.disabled = false;
      savedHint.textContent = '';
      addressEl.focus();
    } else {
      detailsFields.style.display = 'none';
      addressEl.value = '';
      mapsEl.value = '';
      phoneEl.value = '';
      addressEl.disabled = true;
      mapsEl.disabled = true;
      phoneEl.disabled = true;
      savedHint.textContent = "No need to re-enter your details — we already have your address and number from your last order on WhatsApp.";
    }
    updateBar();
  }

  function getCartTotals(){
    let subtotal = 0;
    let count = 0;
    Object.keys(state).forEach(id=>{
      const qty = state[id];
      const p = PRODUCTS_BY_ID[id];
      if(p){ subtotal += getUnitPrice(p) * qty; count += qty; }
    });
    const delivery = !DELIVERY_CHARGE_ENABLED ? 0 : (subtotal === 0 ? 0 : (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE));
    return { subtotal, delivery, total: subtotal + delivery, count };
  }

  // ---- UPI payment and manual verification submission ----
  const PAYMENT_API = 'https://ninja-treats-publisher.order-ninjatreats.workers.dev';
  let qrCodeInstance = null;

  function buildUpiPayUrl(){
    const { total } = getCartTotals();
    const amount = total > 0 ? total.toFixed(2) : '1.00';
    const note = encodeURIComponent('Ninja Treats Order');
    return `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(PAYEE_NAME || 'Ninja Treats')}&am=${amount}&cu=INR&tn=${note}`;
  }

  function generateQrCode(){
    const box = document.getElementById('qrcodeDiv');
    box.innerHTML = '';
    qrCodeInstance = new QRCode(box, {
      text: buildUpiPayUrl(),
      width: 200,
      height: 200,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.H
    });
  }

  function downloadQr(){
    const box = document.getElementById('qrcodeDiv');
    const canvas = box.querySelector('canvas');
    const img = box.querySelector('img');
    const dataUrl = canvas ? canvas.toDataURL('image/png') : (img ? img.src : null);
    if(!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'NinjaTreats-Payment-QR.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function copyUpiId(){
    const text = UPI_ID;
    const btn = document.getElementById('copyUpiBtn');
    if(!text){ return; }
    function markCopied(){
      btn.textContent = 'Copied!';
      btn.classList.add('copied');
      setTimeout(()=>{ btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1600);
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy(){
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try{ document.execCommand('copy'); markCopied(); }catch(e){ /* ignore */ }
      document.body.removeChild(ta);
    }
  }

  // ---- Sticky bottom bar: shared between Menu step and Details step ----
  function updateBar(){
    const { subtotal, delivery, total, count } = getCartTotals();

    const clearBtn = document.getElementById('clearCartBtn');
    if(clearBtn) clearBtn.style.display = count > 0 ? 'inline-block' : 'none';

    document.getElementById('subtotalVal').textContent = '₹' + subtotal;
    document.getElementById('deliveryVal').textContent = subtotal===0 ? '₹0' : (delivery===0 ? 'FREE' : '₹'+delivery);
    document.getElementById('totalVal').textContent = '₹' + total;

    const deliveryHint = document.getElementById('deliveryHint');
    if(subtotal === 0){
      deliveryHint.textContent = '';
      deliveryHint.className = 'delivery-hint';
    } else if(!DELIVERY_CHARGE_ENABLED){
      deliveryHint.textContent = `🎉 Free delivery on all orders!`;
      deliveryHint.className = 'delivery-hint unlocked';
    } else if(subtotal < FREE_DELIVERY_THRESHOLD){
      const remaining = FREE_DELIVERY_THRESHOLD - subtotal;
      deliveryHint.textContent = `🛵 Add ₹${remaining} more to get FREE delivery!`;
      deliveryHint.className = 'delivery-hint progress';
    } else {
      deliveryHint.textContent = `🎉 You've unlocked FREE delivery!`;
      deliveryHint.className = 'delivery-hint unlocked';
    }

    const bar = document.getElementById('cartBar');
    const actionBtn = document.getElementById('actionBtn');
    const emptyHint = document.getElementById('emptyHint');

    if(currentScreen === 'payment'){
      bar.style.display = 'none';
      document.getElementById('paymentAmount').textContent = '₹' + total;
      const launchButton = document.getElementById('launchUpiBtn');
      if(launchButton) launchButton.textContent = 'Make Payment · ₹' + total;
      return;
    }
    bar.style.display = 'block';

    if(currentScreen === 'menu'){
      actionBtn.textContent = 'Continue';
      let missing = count === 0 ? 'Select at least one item to continue' : null;
      actionBtn.disabled = !!missing;
      emptyHint.textContent = missing || '';
      emptyHint.style.display = missing ? 'block' : 'none';
    } else if(currentScreen === 'details'){
      actionBtn.textContent = 'Continue to Payment';
      const { address, phone } = getFieldValues();
      let missing = null;
      if(!customerType) missing = 'Choose New Customer or Previous Customer';
      else if(customerType === 'new' && !address) missing = 'Enter your delivery address';
      else if(customerType === 'new' && !phone) missing = 'Enter your contact number';
      else if(customerType === 'new' && !isPhoneValid(phone)) missing = 'Enter a valid 10-digit mobile number';
      actionBtn.disabled = !!missing;
      emptyHint.textContent = missing || '';
      emptyHint.style.display = missing ? 'block' : 'none';

      document.getElementById('summarySubtotal').textContent = '₹' + subtotal;
      document.getElementById('summaryDelivery').textContent = delivery===0 ? 'FREE' : '₹'+delivery;
      document.getElementById('summaryTotal').textContent = '₹' + total;
    }
  }

  function buildOrderMessage(paymentStatus, utr){
    let subtotal = 0;
    const lines = [];

    MENU.forEach(cat=>{
      cat.items.forEach(it=>{
        const qty = state[it.id];
        if(qty){
          const unitPrice = getUnitPrice(it);
          const lineTotal = unitPrice * qty;
          subtotal += lineTotal;
          let variantLabel = '';
          if(it.variantGroups){
            const chosenLabels = it.variantGroups.map(group => {
              const selectedId = (variantState[it.id] || {})[group.id];
              const chosen = group.options.find(o => o.id === selectedId) || group.options[0];
              return chosen.label;
            });
            variantLabel = ` [${chosenLabels.join(', ')}]`;
          }
          let extrasLabel = '';
          if(it.extraAddOns){
            const selectedExtras = extrasState[it.id] || {};
            const chosenExtras = it.extraAddOns.filter(ex => selectedExtras[ex.id]).map(ex => ex.label);
            if(chosenExtras.length) extrasLabel = ` + ${chosenExtras.join(', ')}`;
          }
          lines.push(`• ${it.name}${variantLabel}${extrasLabel} x${qty} — ₹${lineTotal}`);
        }
      });
    });

    const delivery = !DELIVERY_CHARGE_ENABLED ? 0 : (subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE);
    const total = subtotal + delivery;
    const { address, maps, phone, cookingRequest } = getFieldValues();

    let msg = `🥷 *Ninja Treats — New Order*\n\n`;
    msg += lines.join("\n");
    msg += `\n\nSubtotal: ₹${subtotal}`;
    msg += `\nDelivery: ${delivery===0 ? 'FREE' : '₹'+delivery}`;
    msg += `\n*Total: ₹${total}*`;

    if(cookingRequest){
      msg += `\n\n👨‍🍳 *Cooking Request:* ${cookingRequest}`;
    }

    if(customerType === 'returning'){
      msg += `\n\n🔁 *Returning customer* — please use my address & number from my last order.`;
    } else {
      msg += `\n\n📍 *Delivery Address:*\n${address}`;
      if(maps){
        msg += `\n\n🗺️ *Location Link:*\n${maps}`;
      }
      msg += `\n\n📞 *Contact Number:* ${phone}`;
    }

    msg += `\n\n💳 *Payment:* ${paymentStatus || 'Not yet verified'}`;
    if(utr) msg += `\n*UTR / Reference:* ${utr}`;

    msg += `\n\nPlease confirm my order. Thank you! 🙏`;
    return msg;
  }

  function sendOrder(paymentStatus, utr){
    const msg = buildOrderMessage(paymentStatus, utr);
    const url = `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`;
    const win = window.open(url, '_blank');
    if(!win){
      // popup blocked — fall back to an anchor click, which some
      // sandboxed/webview contexts allow even when window.open is blocked
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }

  // ---- Event delegation ----
  document.addEventListener('click', function(e){
    const inc = e.target.closest('[data-role="inc"]');
    if(inc){ changeQty(inc.getAttribute('data-id'), 1); return; }

    const dec = e.target.closest('[data-role="dec"]');
    if(dec){ changeQty(dec.getAttribute('data-id'), -1); return; }

    if(e.target.closest('.qty-stepper')) return;
    if(e.target.closest('.variant-select')) return;

    const extraRow = e.target.closest('[data-role="extraRow"]');
    if(extraRow){ toggleExtra(extraRow.getAttribute('data-id'), extraRow.getAttribute('data-extra')); return; }

    const row = e.target.closest('.item, .addon-item');
    if(row){ toggleItem(row.getAttribute('data-id')); return; }
  });

  document.addEventListener('change', function(e){
    const variant = e.target.closest('[data-role="variant"]');
    if(variant){
      setVariant(variant.getAttribute('data-id'), variant.getAttribute('data-group'), variant.value);
      renderState();
    }
  });

  document.getElementById('actionBtn').addEventListener('click', function(){
    if(this.disabled) return;
    if(currentScreen === 'menu'){
      goToDetails();
    } else if(currentScreen === 'details'){
      goToPayment();
    } else if(currentScreen === 'payment'){
      sendOrder();
    }
  });

  document.getElementById('downloadQrBtn').addEventListener('click', downloadQr);

  // UPI Intent opens the Android chooser for installed UPI apps.
  function selectPaymentMethod(method){
    document.querySelectorAll('[data-payment-method]').forEach(btn=>{
      btn.classList.toggle('active', btn.getAttribute('data-payment-method') === method);
    });
    document.getElementById('upiLaunchPanel').style.display = method === 'upi' ? 'block' : 'none';
    document.getElementById('qrPaymentPanel').style.display = method === 'qr' ? 'block' : 'none';
    document.getElementById('upiIdPanel').style.display = method === 'id' ? 'block' : 'none';
  }

  document.querySelectorAll('[data-payment-method]').forEach(btn=>{
    btn.addEventListener('click', ()=>selectPaymentMethod(btn.getAttribute('data-payment-method')));
  });

  document.getElementById('launchUpiBtn').addEventListener('click', function(){
    if(!UPI_ID){ document.getElementById('paymentError').textContent = 'UPI ID is not configured.'; return; }
    // A standard UPI URI lets Android display the chooser for compatible installed apps.
    window.location.href = buildUpiPayUrl();
  });
  document.getElementById('copyUpiBtn').addEventListener('click', copyUpiId);

  const utrField = document.getElementById('utrInput');
  const orderButton = document.getElementById('confirmPaidBtn');
  function updateUtrReadyState(){
    const value = utrField.value.trim().replace(/\s+/g, '');
    const valid = /^[A-Za-z0-9]{8,24}$/.test(value);
    orderButton.disabled = !valid;
    if(value.length > 0 && !valid){
      document.getElementById('paymentError').textContent = 'Enter a valid UTR / reference (8–24 letters or numbers).';
    } else {
      document.getElementById('paymentError').textContent = '';
    }
  }
  utrField.addEventListener('input', updateUtrReadyState);

  document.getElementById('confirmPaidBtn').addEventListener('click', async function(){
    const button = this;
    const utrInput = document.getElementById('utrInput');
    const errorEl = document.getElementById('paymentError');
    const utr = utrInput.value.trim().replace(/\s+/g, '');
    const { total } = getCartTotals();
    errorEl.textContent = '';

    if(!/^[A-Za-z0-9]{8,24}$/.test(utr)){
      errorEl.textContent = 'Enter a valid UTR / transaction reference (8–24 letters or numbers).';
      utrInput.focus();
      return;
    }
    if(!total || total <= 0){
      errorEl.textContent = 'Your cart total is invalid. Please return to the menu and check your order.';
      return;
    }

    const fields = getFieldValues();
    const orderId = 'NT-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,7).toUpperCase();
    const orderSummary = buildOrderMessage('Payment submitted — pending manual verification', utr);

    button.disabled = true;
    button.textContent = 'Submitting…';
    try{
      const response = await fetch(PAYMENT_API + '/payment/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          utr,
          amount: total,
          customerName: 'Ninja Treats Customer',
          customerPhone: fields.phone || '',
          orderSummary
        })
      });
      const result = await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(result.error || result.message || 'Could not submit payment reference. Please try again.');
      document.getElementById('payQrStep').style.display = 'none';
      document.getElementById('paySuccessStep').style.display = 'block';
      document.getElementById('pendingReference').textContent = 'Order reference: ' + orderId + ' · UTR: ' + utr + ' · Status: Pending verification';
      setTimeout(()=>sendOrder('Submitted — pending manual verification', utr), 500);
    }catch(err){
      errorEl.textContent = err.message || 'Network error. Please try again.';
      button.disabled = false;
      button.textContent = 'Order Now!';
      button.disabled = !/^[A-Za-z0-9]{8,24}$/.test(utrInput.value.trim().replace(/\s+/g, ''));
    }
  });

  document.getElementById('goHomeAfterOrderBtn').addEventListener('click', function(){
    // Return to the app's launch/home screen after the customer has seen the confirmation.
    clearCart();
    document.getElementById('paymentScreen').classList.remove('active');
    document.getElementById('detailsScreen').classList.remove('active');
    document.getElementById('menuScreen').classList.remove('active');
    document.getElementById('launchScreen').classList.remove('hidden');
    document.getElementById('payQrStep').style.display = 'block';
    document.getElementById('paySuccessStep').style.display = 'none';
    currentScreen = 'menu';
    window.scrollTo(0,0);
  });

  document.getElementById('newCustomerBtn').addEventListener('click', function(){ setCustomerType('new'); });
  document.getElementById('prevCustomerBtn').addEventListener('click', function(){ setCustomerType('returning'); });

  ['addressInput','mapsInput','phoneInput'].forEach(function(id){
    document.getElementById(id).addEventListener('input', updateBar);
  });

  document.getElementById('phoneInput').addEventListener('input', function(){
    this.value = this.value.replace(/\D/g,'').slice(0,10);
  });

  // ---- Screen transition ----
  let currentScreen = 'menu'; // 'menu' | 'details'

  function openMenu(){
    document.getElementById('launchScreen').classList.add('hidden');
    document.getElementById('menuScreen').classList.add('active');
    currentScreen = 'menu';
    updateBar();
    window.scrollTo(0,0);
  }
  function backToLaunch(){
    document.getElementById('menuScreen').classList.remove('active');
    document.getElementById('launchScreen').classList.remove('hidden');
  }
  function goToDetails(){
    document.getElementById('menuScreen').classList.remove('active');
    document.getElementById('detailsScreen').classList.add('active');
    currentScreen = 'details';

    customerType = null;
    document.getElementById('newCustomerBtn').classList.remove('active');
    document.getElementById('prevCustomerBtn').classList.remove('active');
    document.getElementById('detailsFields').style.display = 'none';
    document.getElementById('addressInput').value = '';
    document.getElementById('mapsInput').value = '';
    document.getElementById('phoneInput').value = '';
    document.getElementById('cookingRequestInput').value = '';
    document.getElementById('savedHint').textContent = '';

    updateBar();
    window.scrollTo(0,0);
  }
  function backToMenu(){
    document.getElementById('detailsScreen').classList.remove('active');
    document.getElementById('menuScreen').classList.add('active');
    currentScreen = 'menu';
    updateBar();
    window.scrollTo(0,0);
  }
  function goToPayment(){
    document.getElementById('detailsScreen').classList.remove('active');
    document.getElementById('paymentScreen').classList.add('active');
    currentScreen = 'payment';

    document.getElementById('payQrStep').style.display = 'block';
    document.getElementById('paySuccessStep').style.display = 'none';
    document.getElementById('confirmPaidBtn').disabled = true;
    document.getElementById('confirmPaidBtn').textContent = 'Order Now!';
    document.getElementById('utrInput').value = '';
    document.getElementById('paymentError').textContent = '';
    document.getElementById('confirmPaidBtn').disabled = true;
    document.getElementById('confirmPaidBtn').textContent = 'Order Now!';
    selectPaymentMethod('upi');
    generateQrCode();

    updateBar();
    // Set the launch CTA from the same total shown in the amount card.
    const paymentTotal = getCartTotals().total;
    document.getElementById('paymentAmount').textContent = '₹' + paymentTotal;
    document.getElementById('launchUpiBtn').textContent = 'Make Payment · ₹' + paymentTotal;
    window.scrollTo(0,0);
  }
  function backToDetails(){
    document.getElementById('paymentScreen').classList.remove('active');
    document.getElementById('detailsScreen').classList.add('active');
    currentScreen = 'details';
    updateBar();
    window.scrollTo(0,0);
  }

  document.getElementById('launchScreen').addEventListener('click', openMenu);
  document.getElementById('launchScreen').addEventListener('keydown', function(e){
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openMenu(); }
  });
  document.getElementById('backBtn').addEventListener('click', backToLaunch);

  function clearCart(){
    Object.keys(state).forEach(id => delete state[id]);
    Object.keys(variantState).forEach(id => delete variantState[id]);
    Object.keys(extrasState).forEach(id => delete extrasState[id]);
    renderState();
  }

  (function initClearCartBtn(){
    const btn = document.getElementById('clearCartBtn');
    let confirming = false;
    let resetTimer = null;

    btn.addEventListener('click', function(e){
      e.stopPropagation();
      if(!confirming){
        confirming = true;
        btn.textContent = 'Tap again to confirm';
        resetTimer = setTimeout(function(){
          confirming = false;
          btn.textContent = '🗑 Clear Cart';
        }, 3000);
      } else {
        clearTimeout(resetTimer);
        confirming = false;
        btn.textContent = '🗑 Clear Cart';
        clearCart();
      }
    });
  })();
  document.getElementById('backToMenuBtn').addEventListener('click', backToMenu);
  document.getElementById('backToDetailsBtn').addEventListener('click', backToDetails);

  // ---- Add to Home Screen ----

  
  
  // ---- PWA Installation and Service Worker ----
  (function initInstallPrompt() {
    const INSTALL_DISMISSED_KEY = 'ntInstallDismissed';

    const installBtn = document.getElementById('installBtn');
    const iosToast = document.getElementById('iosInstallToast');

    const isStandalone =
      (window.matchMedia &&
       window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;

    if (isStandalone) {
      if (installBtn) installBtn.style.display = 'none';
      return;
    }

    // Register external Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', {
          scope: './'
        })
        .then(registration => {
          console.log(
            'Ninja Treats PWA registered:',
            registration.scope
          );
        })
        .catch(error => {
          console.error(
            'Service Worker registration failed:',
            error
          );
        });
      });
    }

    if (!installBtn || !iosToast) return;

    let dismissed = false;

    try {
      dismissed =
        localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
    } catch (e) {}

    if (dismissed) return;

    const isIOS =
      /iphone|ipad|ipod/i.test(navigator.userAgent) &&
      !window.MSStream;

    let deferredPrompt = null;

    // Android / Chromium installation prompt
    window.addEventListener('beforeinstallprompt', function(e) {
      e.preventDefault();
      deferredPrompt = e;
      installBtn.style.display = 'flex';
    });

    // Installation completed
    window.addEventListener('appinstalled', function() {
      installBtn.style.display = 'none';

      try {
        localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
      } catch (e) {}

      deferredPrompt = null;
    });

    // iPhone installation instructions
    if (isIOS) {
      installBtn.style.display = 'flex';
    }

    installBtn.addEventListener('click', async function(e) {
      e.stopPropagation();

      if (deferredPrompt) {
        deferredPrompt.prompt();

        const result = await deferredPrompt.userChoice;

        if (result.outcome === 'accepted') {
          installBtn.style.display = 'none';
        }

        deferredPrompt = null;

      } else if (isIOS) {
        iosToast.style.display =
          iosToast.style.display === 'block' ? 'none' : 'block';
      }
    });

    // Close iOS instructions when tapping outside
    document.addEventListener('click', function(e) {
      if (
        iosToast.style.display === 'block' &&
        !e.target.closest('#iosInstallToast') &&
        !e.target.closest('#installBtn')
      ) {
        iosToast.style.display = 'none';
      }
    });

    iosToast.addEventListener('click', function(e) {
      e.stopPropagation();
    });

  })();


  // ---- Load menu data and boot the app ----
  // Everything above this point only *defines* functions/listeners; nothing
  // runs against real data until menu.json has loaded. This is the one
  // function you'd touch if you ever rename menu.json or move it elsewhere.
  async function init(){
    const menuContentEl = document.getElementById('menuContent');
    try{
      const res = await fetch('menu.json', {cache:'no-store'});
      if(!res.ok) throw new Error('menu.json returned HTTP ' + res.status);
      const data = await res.json();

      // Populate config (falls back to safe defaults if a field is missing)
      const cfg = data.config || {};
      PHONE = cfg.phone || '';
      UPI_ID = cfg.upiId || '';
      PAYEE_NAME = cfg.payeeName || 'Ninja Treats';
      FREE_DELIVERY_THRESHOLD = cfg.freeDeliveryThreshold ?? 149;
      DELIVERY_CHARGE_ENABLED = !!cfg.deliveryChargeEnabled;
      DELIVERY_CHARGE = cfg.deliveryCharge ?? 29;

      // Populate menu
      MENU = data.categories || [];

      // Build the id -> product lookup used everywhere else in the app
      PRODUCTS_BY_ID = {};
      getAllProducts().forEach(p => PRODUCTS_BY_ID[p.id] = p);

      // Render and go
      menuContentEl.innerHTML = buildMenuHTML();
      updateBar();
    } catch(err){
      console.error('Failed to load menu.json:', err);
      menuContentEl.innerHTML = `<div class="menu-load-error">
        ⚠️ Couldn't load the menu right now.<br>
        Please check your connection and reload the page.
      </div>`;
    }
  }

  init();

})();
