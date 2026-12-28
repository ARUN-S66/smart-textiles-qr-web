/* =========================================================
   SMART TEXTILES — Application Logic & Interactive Flows
   Covers:
   - View Routing & Bilingual EN/Tamil Toggle
   - Live Camera QR Scanner (getUserMedia + jsQR)
   - QR Image Upload Decoder (canvas + jsQR)
   - 50 Real Project QR Deck + Downloadable QR Tags
   - Match Results (4 Pants + Skin-Tone Highlight + Rate Card)
   - Shopping Cart, Combo Discount & Indian Apparel GST Engine
   - UPI/GPay (with live QR), Net Banking, Card & Counter Billing
   - Printable GST Tax Invoice
   - Owner Admin Login, Scan Analytics, Orders, Trial Requests & CRUD
   ========================================================= */

(function () {
  let currentRoute = 'home';
  let currentDeckCat = 'all';
  let currentCatalogCat = 'all';
  let selectedTopSize = null;
  let selectedBottomSizes = {};
  let selectedBottomIds = new Set();
  let selectedPayMethod = 'upi';
  let selectedUpiApp = 'Google Pay (GPay)';
  let selectedBank = 'HDFC Bank';
  let lastInvoiceOrder = null;
  let currentAdminTab = 'overview';
  let cameraStream = null;
  let cameraRaf = null;
  let cameraScanning = false;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

  function timeAgo(ts) {
    const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
    if (mins < 60) return mins + ' min ago';
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + ' hr ago';
    return Math.round(hrs / 24) + 'd ago';
  }

  function showToast(msg) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* =========================================================
     QR Code Generator Helper (uses bundled qrcode-generator)
     ========================================================= */
  function generateQRDataURL(text, cellSize = 6) {
    try {
      if (typeof window.qrcode !== 'function') return '';
      const qr = window.qrcode(0, 'M');
      qr.addData(String(text));
      qr.make();
      return qr.createDataURL(cellSize, 2);
    } catch (err) {
      console.warn('QR generation error:', err);
      return '';
    }
  }

  function getItemQRImage(item) {
    if (item && item.qrImage) return item.qrImage;
    return generateQRDataURL(item.qrPayload || item.id, 6);
  }

  /* =========================================================
     Language Toggle (English / Tamil)
     ========================================================= */
  function applyI18n() {
    const lang = SmartStore.get().lang || 'en';
    const dict = window.SMART_I18N[lang] || window.SMART_I18N.en;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    $('lang-en').classList.toggle('active', lang === 'en');
    $('lang-ta').classList.toggle('active', lang === 'ta');
    document.body.classList.toggle('lang-ta', lang === 'ta');
    document.documentElement.lang = lang;
  }

  window.setLanguage = function (lang) {
    SmartStore.setLang(lang);
    applyI18n();
    if (currentRoute === 'match') renderMatchView();
    if (currentRoute === 'cart') renderCartView();
    if (currentRoute === 'checkout') renderCheckoutView();
    showToast(lang === 'ta' ? 'தமிழ் மொழி மாற்றப்பட்டது' : 'Switched to English');
  };

  /* =========================================================
     Navigation & Header Updates
     ========================================================= */
  function updateCartBadge() {
    const totals = SmartStore.calcTotals();
    const badge = $('header-cart-count');
    if (badge) badge.textContent = totals.itemCount;
  }

  window.toggleMobileNav = function () {
    $('main-nav').classList.toggle('open');
  };

  window.navigate = function (route, subTab) {
    const valid = ['home', 'scan', 'match', 'catalog', 'cart', 'checkout', 'admin'];
    if (!valid.includes(route)) route = 'home';

    if (currentRoute === 'scan' && route !== 'scan') stopCameraScanner();

    currentRoute = route;
    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
    const target = $('view-' + route);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-route') === route);
    });

    $('main-nav').classList.remove('open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    updateCartBadge();

    if (route === 'scan') {
      if (subTab) switchScannerTab(subTab);
      renderQRDeck();
    } else if (route === 'match') {
      renderMatchView();
    } else if (route === 'catalog') {
      renderCatalog();
    } else if (route === 'cart') {
      renderCartView();
    } else if (route === 'checkout') {
      renderCheckoutView();
    } else if (route === 'admin') {
      renderAdminView();
    }

    if (window.location.hash !== '#' + route) {
      history.replaceState(null, '', '#' + route);
    }
  };

  /* =========================================================
     HOME — Team Credits & Quick Flagship Demo
     ========================================================= */
  function renderTeamCredits() {
    const grid = $('team-credits-grid');
    if (!grid) return;
    grid.innerHTML = SmartStore.TEAM.map((m) => `
      <div class="team-card">
        <strong>${esc(m.name)}</strong>
        <span>${esc(m.role)}</span>
      </div>
    `).join('');
  }

  window.launchYellowTopDemo = function (method) {
    const st = SmartStore.get();
    const yellow = st.products.find((p) => (p.slug || '').includes('yellow-girls-printer')) ||
                   st.products.find((p) => p.color.toLowerCase().includes('yellow')) ||
                   st.products[0];
    if (!yellow) return;
    SmartStore.recordScan(yellow, method || 'Demo');
    selectedTopSize = yellow.sizes ? yellow.sizes[2] || yellow.sizes[0] : 'M';
    selectedBottomIds = new Set();
    selectedBottomSizes = {};
    showToast('QR Scanned: ' + yellow.name + ' → 4 Matches Found!');
    navigate('match');
  };

  window.openCatalogFilter = function (cat) {
    currentCatalogCat = cat;
    navigate('catalog');
  };

  /* =========================================================
     QR SCANNER — Tabs, Live Camera, Image Upload & 50-QR Deck
     ========================================================= */
  window.switchScannerTab = function (tab) {
    ['camera', 'upload', 'deck'].forEach((t) => {
      const btn = $('tab-btn-' + t);
      const panel = $('panel-' + t);
      if (btn) btn.classList.toggle('active', t === tab);
      if (panel) panel.classList.toggle('active', t === tab);
    });
    if (tab !== 'camera') stopCameraScanner();
    if (tab === 'deck') renderQRDeck();
  };

  function processDecodedQR(rawText, method, statusElId) {
    const statusEl = $(statusElId);
    const match = SmartStore.findByQRPayload(rawText);
    if (!match || !match.item) {
      if (statusEl) {
        statusEl.className = 'scan-status err';
        statusEl.textContent = 'QR decoded ("' + rawText.slice(0, 60) + '"), but no matching dress found in catalog. You can add it in Admin → Add New Dress!';
      }
      showToast('QR not found in catalog yet.');
      return false;
    }

    SmartStore.recordScan(match.item, method);
    selectedTopSize = match.item.sizes ? match.item.sizes[Math.min(2, match.item.sizes.length - 1)] : 'M';
    selectedBottomIds = new Set();
    selectedBottomSizes = {};
    if (match.scannedBottom) {
      selectedBottomIds.add(match.scannedBottom.id);
    }

    if (statusEl) {
      statusEl.className = 'scan-status ok';
      statusEl.textContent = 'Matched: ' + match.item.name + ' — opening 4 matching pants...';
    }
    stopCameraScanner();
    showToast('QR Matched: ' + match.item.name);
    setTimeout(() => navigate('match'), 380);
    return true;
  }

  window.startCameraScanner = async function () {
    const status = $('camera-status');
    const video = $('qr-video');
    const reticle = $('camera-reticle');
    const placeholder = $('camera-placeholder');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status.className = 'scan-status err';
      status.textContent = 'Camera API is unavailable on this browser/device. Please use the "Upload QR Image" tab or "All 50 Project QRs" tab!';
      return;
    }

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      video.srcObject = cameraStream;
      await video.play();
      cameraScanning = true;
      reticle.style.display = 'block';
      placeholder.style.display = 'none';
      $('start-cam-btn').disabled = true;
      $('stop-cam-btn').disabled = false;
      status.className = 'scan-status ok';
      status.textContent = 'Camera active! Hold any Smart Textiles QR tag steady inside the gold frame.';
      tickCameraFrame();
    } catch (err) {
      status.className = 'scan-status err';
      status.textContent = 'Camera permission denied or no webcam detected (' + err.message + '). Try the "Upload QR Image" tab instead!';
    }
  };

  function tickCameraFrame() {
    if (!cameraScanning) return;
    const video = $('qr-video');
    const canvas = $('qr-canvas');
    if (video.readyState === video.HAVE_ENOUGH_DATA && typeof window.jsQR === 'function') {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'attemptBoth' });
      if (code && code.data) {
        processDecodedQR(code.data, 'Camera', 'camera-status');
        return;
      }
    }
    cameraRaf = requestAnimationFrame(tickCameraFrame);
  }

  window.stopCameraScanner = function () {
    cameraScanning = false;
    if (cameraRaf) cancelAnimationFrame(cameraRaf);
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      cameraStream = null;
    }
    const video = $('qr-video');
    if (video) video.srcObject = null;
    const reticle = $('camera-reticle');
    const placeholder = $('camera-placeholder');
    if (reticle) reticle.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
    if ($('start-cam-btn')) $('start-cam-btn').disabled = false;
    if ($('stop-cam-btn')) $('stop-cam-btn').disabled = true;
  };

  window.handleManualQR = function () {
    const val = $('manual-qr-input').value.trim();
    if (!val) return showToast('Enter a QR link, dress ID, or color name');
    processDecodedQR(val, 'Manual Entry', 'camera-status');
  };

  function decodeImageFile(file) {
    const status = $('upload-status');
    const preview = $('upload-preview-img');
    if (!file || !file.type.startsWith('image/')) {
      status.className = 'scan-status err';
      status.textContent = 'Please select a valid image file (PNG, JPG, WEBP).';
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      preview.src = ev.target.result;
      preview.style.display = 'block';
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'attemptBoth' });
        if (code && code.data) {
          processDecodedQR(code.data, 'Upload', 'upload-status');
        } else {
          // Fallback: match by uploaded filename if user selected one of their zip PNGs!
          const fallbackName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          if (!processDecodedQR(fallbackName, 'Upload (Filename)', 'upload-status')) {
            status.className = 'scan-status err';
            status.textContent = 'Could not read a QR code in this image. Ensure the QR is clear, uncropped, and has good contrast.';
          }
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function setupUploadDropzone() {
    const dz = $('qr-dropzone');
    const inp = $('qr-file-input');
    if (!dz || !inp) return;
    inp.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) decodeImageFile(e.target.files[0]);
      inp.value = '';
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      dz.addEventListener(evt, (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dz.addEventListener(evt, (e) => { e.preventDefault(); dz.classList.remove('dragover'); });
    });
    dz.addEventListener('drop', (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (f) decodeImageFile(f);
    });
  }

  /* 50 Real QR Deck */
  window.filterQRDeck = function (cat) {
    currentDeckCat = cat;
    document.querySelectorAll('#deck-category-pills .filter-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-cat') === cat);
    });
    renderQRDeck();
  };

  window.renderQRDeck = function () {
    const grid = $('qr-deck-grid');
    if (!grid) return;
    const q = ($('deck-search-input')?.value || '').trim().toLowerCase();
    const list = SmartStore.get().products.filter((p) => {
      const catOk = currentDeckCat === 'all' || p.category === currentDeckCat;
      const qOk = !q || p.name.toLowerCase().includes(q) || p.color.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
      return catOk && qOk;
    });

    const allCountBtn = document.querySelector('#deck-category-pills [data-cat="all"]');
    if (allCountBtn) allCountBtn.textContent = `All (${SmartStore.get().products.length})`;

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>No matching QR tags</h3><p>Try another search term or add a new garment in Admin.</p></div>`;
      return;
    }

    grid.innerHTML = list.map((p) => `
      <div class="qr-card">
        <div class="qr-card-top">
          <img class="qr-thumb-garment" loading="lazy" src="${esc(p.image)}" alt="${esc(p.name)}" />
          <img class="qr-thumb-code" loading="lazy" src="${esc(getItemQRImage(p))}" alt="QR ${esc(p.name)}" />
        </div>
        <h4>${esc(p.name)}</h4>
        <div class="qr-card-meta">
          <span class="swatch-dot" style="background:${esc(p.colorHex)}; width:11px; height:11px;"></span>
          <span>${esc(p.color)}</span>
          <span>• ${inr(p.price)}</span>
        </div>
        <div class="qr-card-actions">
          <button class="btn btn-primary btn-xs" style="flex:1;" onclick="scanDeckItem('${esc(p.id)}')">Scan QR</button>
          <button class="btn btn-secondary btn-xs" onclick="openQRModal('${esc(p.id)}')">Tag</button>
        </div>
      </div>
    `).join('');
  };

  window.scanDeckItem = function (id) {
    const p = SmartStore.getProductById(id);
    if (!p) return;
    SmartStore.recordScan(p, 'QR Deck');
    selectedTopSize = p.sizes ? p.sizes[Math.min(2, p.sizes.length - 1)] : 'M';
    selectedBottomIds = new Set();
    selectedBottomSizes = {};
    showToast('QR Scanned: ' + p.name);
    navigate('match');
  };

  /* =========================================================
     MATCH RESULTS & RATE CARD VIEW
     ========================================================= */
  window.setSkinTone = function (tone) {
    SmartStore.get().skinTone = tone;
    SmartStore.save();
    renderMatchView();
  };

  window.selectTopSize = function (size) {
    selectedTopSize = size;
    renderMatchView();
  };

  window.selectBottomSize = function (bottomId, size) {
    selectedBottomSizes[bottomId] = size;
    renderMatchView();
  };

  window.toggleBottomSelect = function (bottomId) {
    if (selectedBottomIds.has(bottomId)) selectedBottomIds.delete(bottomId);
    else selectedBottomIds.add(bottomId);
    renderMatchView();
  };

  window.addBaseTopToCart = function (topId) {
    const p = SmartStore.getProductById(topId);
    if (!p) return;
    SmartStore.addToCart({
      id: p.id, name: p.name, image: p.image, color: p.color,
      size: selectedTopSize || p.sizes[0] || 'M',
      price: p.price, mrp: p.mrp, hsn: p.hsn, rack: p.rack, qty: 1
    });
    updateCartBadge();
    showToast('Added ' + p.name + ' to Cart!');
  };

  window.addSingleBottomToCart = function (bottomId) {
    const b = SmartStore.getProductById(bottomId);
    if (!b) return;
    const sz = selectedBottomSizes[bottomId] || (b.sizes ? b.sizes[1] || b.sizes[0] : '30');
    SmartStore.addToCart({
      id: b.id, name: b.name, image: b.image, color: b.color,
      size: sz, price: b.price, mrp: b.mrp, hsn: b.hsn, rack: b.rack, qty: 1
    });
    updateCartBadge();
    showToast('Added ' + b.name + ' (Size ' + sz + ') to Cart!');
  };

  window.addSelectedBundleToCart = function (topId, includeTop) {
    const top = SmartStore.getProductById(topId);
    let added = 0;
    if (includeTop && top) {
      SmartStore.addToCart({
        id: top.id, name: top.name, image: top.image, color: top.color,
        size: selectedTopSize || top.sizes[0] || 'M',
        price: top.price, mrp: top.mrp, hsn: top.hsn, rack: top.rack, qty: 1
      });
      added++;
    }
    selectedBottomIds.forEach((bid) => {
      const b = SmartStore.getProductById(bid);
      if (b) {
        const sz = selectedBottomSizes[bid] || (b.sizes ? b.sizes[1] || b.sizes[0] : '30');
        SmartStore.addToCart({
          id: b.id, name: b.name, image: b.image, color: b.color,
          size: sz, price: b.price, mrp: b.mrp, hsn: b.hsn, rack: b.rack, qty: 1
        });
        added++;
      }
    });
    if (added === 0) {
      showToast('Select at least one matching pant first!');
      return;
    }
    updateCartBadge();
    showToast(`Added ${added} item(s) to Cart!`);
    navigate('cart');
  };

  window.requestTrialRoom = function (itemId) {
    const item = SmartStore.getProductById(itemId);
    if (!item) return;
    const sz = item.category === 'bottoms'
      ? (selectedBottomSizes[itemId] || item.sizes[1] || '30')
      : (selectedTopSize || item.sizes[1] || 'M');
    const roomNo = 'Trial Room ' + (1 + (SmartStore.get().trialRequests.length % 4));
    SmartStore.addTrialRequest(item, sz, roomNo);
    showToast(`Staff notified! Bringing ${item.name} (${sz}) to ${roomNo}.`);
  };

  function renderMatchView() {
    const root = $('match-content-root');
    if (!root) return;
    const st = SmartStore.get();
    const isTa = st.lang === 'ta';
    const top = SmartStore.getProductById(st.lastScannedId) || st.products[0];
    if (!top) return;

    const bottoms = SmartStore.getMatchingBottoms(top);
    const activeTone = st.skinTone || 'All';
    const activeSize = selectedTopSize || (top.sizes ? top.sizes[Math.min(2, top.sizes.length - 1)] : 'M');
    const topOff = Math.round(((top.mrp - top.price) / top.mrp) * 100);
    const topStock = top.stock?.[activeSize] ?? 6;

    const toneOptions = [
      { id: 'All', label: isTa ? 'அனைத்து டோன்' : 'All Tones', hex: 'linear-gradient(135deg,#F3D5BE,#C6936B,#7C4E32)' },
      { id: 'Fair Rose', label: 'Fair / Cool', hex: '#F3D6C6' },
      { id: 'Wheatish Glow', label: 'Wheatish / Warm', hex: '#D9A77C' },
      { id: 'Warm Autumn', label: 'Medium / Autumn', hex: '#BA8358' },
      { id: 'Deep Rich', label: 'Deep / Rich', hex: '#7A4C32' }
    ];

    const selectedBottomTotal = [...selectedBottomIds].reduce((s, bid) => {
      const b = bottoms.find((x) => x.id === bid);
      return s + (b ? b.price : 0);
    }, 0);
    const bundleSavings = selectedBottomIds.size >= 1 ? Math.round((top.price + selectedBottomTotal) * 0.06) : 0;

    root.innerHTML = `
      <!-- Scanned Base Garment Card -->
      <div class="scanned-garment-banner">
        <div class="scanned-photo">
          <img src="${esc(top.image)}" alt="${esc(top.name)}" />
        </div>
        <div>
          <div class="eyebrow">${isTa ? 'ஸ்கேன் செய்யப்பட்ட உடை' : 'Scanned Base Garment'} • ${esc(top.id)}</div>
          <h2 style="font-family:var(--font-display); font-size:1.8rem; line-height:1.18;">${esc(top.name)}</h2>
          <p style="color:var(--ink-secondary); font-size:0.92rem; margin-top:6px;">${esc(top.description)}</p>
          <div class="meta-badges">
            <span class="meta-tag"><span class="swatch-dot" style="background:${esc(top.colorHex)}; width:11px; height:11px;"></span>${esc(top.color)}</span>
            <span class="meta-tag gold">${esc(top.fabric)}</span>
            <span class="meta-tag emerald">${esc(top.rack)}</span>
            <span class="meta-tag maroon">${topStock} in stock (${esc(activeSize)})</span>
          </div>
          <div class="price-row">
            <span class="price-now">${inr(top.price)}</span>
            <span class="price-mrp">${inr(top.mrp)}</span>
            <span class="price-off">${topOff}% OFF</span>
          </div>
          <div class="form-label">${isTa ? 'சைஸ் தேர்வு செய்யவும்:' : 'Select Size:'}</div>
          <div class="size-picker">
            ${(top.sizes || ['M']).map((s) => `
              <button class="size-btn ${s === activeSize ? 'active' : ''}" onclick="selectTopSize('${esc(s)}')">${esc(s)}</button>
            `).join('')}
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px;">
            <button class="btn btn-primary btn-sm" onclick="addBaseTopToCart('${esc(top.id)}')">${isTa ? 'டாப்பை கார்ட்டில் சேர்' : 'Add Top to Cart'}</button>
            <button class="btn btn-secondary btn-sm" onclick="requestTrialRoom('${esc(top.id)}')">${isTa ? 'ட்ரையல் ரூமுக்கு அனுப்பு' : 'Send to Trial Room'}</button>
            <button class="btn btn-secondary btn-sm" onclick="navigate('scan')">${isTa ? 'வேறு QR ஸ்கேன்' : 'Scan Another QR'}</button>
          </div>
        </div>
        <div class="scanned-qr-side">
          <img src="${esc(getItemQRImage(top))}" alt="QR Tag" />
          <div>
            <strong style="display:block; font-size:0.84rem;">${esc(top.id)}</strong>
            <span style="display:block; font-size:0.74rem; color:var(--ink-muted); margin-bottom:8px;">${isTa ? 'உண்மையான QR டேக்' : 'Original Tag QR'}</span>
            <button class="btn btn-secondary btn-xs" onclick="openQRModal('${esc(top.id)}')">Download Tag</button>
          </div>
        </div>
      </div>

      <!-- AI Skin Tone Guide Strip (Pillar 2) -->
      <div class="skin-tone-bar">
        <div>
          <strong style="display:block; font-size:0.94rem;">${isTa ? 'AI ஸ்கின்-டோன் கலர் மேட்சிங்' : 'AI Skin Tone Compatibility Filter'}</strong>
          <span style="font-size:0.8rem; color:var(--ink-muted);">${isTa ? 'உங்கள் ஸ்கின் டோனை தேர்ந்தெடுத்து சிறந்த பேண்ட் பாருங்கள்' : 'Tap your undertone to highlight the most flattering matching pants'}</span>
        </div>
        <div class="tone-chips">
          ${toneOptions.map((t) => `
            <button class="tone-chip ${activeTone === t.id ? 'active' : ''}" onclick="setSkinTone('${t.id}')">
              <span class="tone-swatch" style="background:${t.hex}"></span>
              ${t.label}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- 4 Matching Pants Grid -->
      <div class="section-head" style="margin-bottom:18px;">
        <div>
          <h2 class="section-title" style="font-size:1.55rem;">${isTa ? '4 சிறந்த மேட்சிங் பேண்ட்கள் & ரேட் கார்ட்' : '4 Recommended Matching Pants & Rate Cards'}</h2>
          <p style="font-size:0.88rem; color:var(--ink-muted);">${isTa ? 'பேண்ட்களை டிக் செய்து ஒரே கிளிக்கில் கார்ட்டிற்கு செல்லுங்கள்.' : 'Check one or more pants below to compare rates and add to your cart together.'}</p>
        </div>
      </div>

      <div class="pants-grid">
        ${bottoms.map((b, idx) => {
          const bSize = selectedBottomSizes[b.id] || (b.sizes ? b.sizes[1] || b.sizes[0] : '30');
          const bOff = Math.round(((b.mrp - b.price) / b.mrp) * 100);
          const isChecked = selectedBottomIds.has(b.id);
          const toneMatch = activeTone === 'All' || (b.skinTones || []).includes(activeTone);
          const gstRate = b.price > 1000 ? 12 : 5;
          const gstAmt = Math.round(b.price * (gstRate / 100));
          const stockCount = b.stock?.[bSize] ?? 5;
          const score = Math.min(99, (b.matchScore || 94 - idx) + (toneMatch && activeTone !== 'All' ? 2 : 0));

          return `
            <article class="pant-card ${isChecked ? 'selected' : ''} ${toneMatch && activeTone !== 'All' ? 'tone-highlight' : ''}">
              <div class="pant-img-wrap">
                <img src="${esc(b.image)}" alt="${esc(b.name)}" />
                <span class="match-score-badge">${score}% Match</span>
                <label class="select-check-label">
                  <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleBottomSelect('${esc(b.id)}')" />
                  ${isChecked ? (isTa ? 'தேர்வானது' : 'Selected') : (isTa ? 'தேர்வு' : 'Select')}
                </label>
              </div>
              <div class="pant-body">
                <h3>${esc(isTa ? (b.nameTa || b.name) : b.name)}</h3>
                <p class="pant-reason">${esc(isTa ? (b.whyMatchTa || b.whyMatch) : b.whyMatch)}</p>
                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                  <span class="meta-tag" style="font-size:0.72rem;"><span class="swatch-dot" style="background:${esc(b.colorHex)}; width:10px; height:10px;"></span>${esc(b.color)}</span>
                  <span class="meta-tag emerald" style="font-size:0.72rem;">${stockCount} left</span>
                </div>
                <div style="font-size:0.75rem; color:var(--ink-muted); margin-bottom:6px;">${esc(b.rack)} • ${esc(b.fabric)}</div>

                <div class="size-picker" style="margin:4px 0 8px;">
                  ${(b.sizes || ['30']).map((s) => `
                    <button class="size-btn ${s === bSize ? 'active' : ''}" style="min-width:34px; height:30px; font-size:0.76rem;" onclick="selectBottomSize('${esc(b.id)}','${esc(s)}')">${esc(s)}</button>
                  `).join('')}
                </div>

                <!-- Individual Rate Card -->
                <div class="rate-card-mini">
                  <div><span>MRP Rate</span><span style="text-decoration:line-through;">${inr(b.mrp)}</span></div>
                  <div><span>Boutique Discount (${bOff}%)</span><span style="color:var(--emerald);">-${inr(b.mrp - b.price)}</span></div>
                  <div><span>Net Price</span><span>${inr(b.price)}</span></div>
                  <div><span>GST (${gstRate}%)</span><span>+${inr(gstAmt)}</span></div>
                  <div class="rc-total"><span>Total Rate</span><span>${inr(b.price + gstAmt)}</span></div>
                </div>

                <div style="display:flex; gap:6px; margin-top:auto;">
                  <button class="btn btn-primary btn-xs" style="flex:1;" onclick="addSingleBottomToCart('${esc(b.id)}')">${isTa ? '+ கார்ட்' : '+ Add'}</button>
                  <button class="btn btn-secondary btn-xs" onclick="requestTrialRoom('${esc(b.id)}')" title="Send to Trial Room">${isTa ? 'ட்ரையல்' : 'Trial'}</button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>

      <!-- Sticky Bundle Action Bar -->
      <div class="bundle-bar">
        <div>
          <div style="font-size:0.8rem; opacity:0.8;">
            ${selectedBottomIds.size > 0
              ? `${esc(top.name)} + ${selectedBottomIds.size} selected pant(s) • 6% Combo Offer Applied!`
              : (isTa ? 'ஏதேனும் மேட்சிங் பேண்டை செலக்ட் செய்து காம்போ சேமிப்பு பெறுங்கள்!' : 'Tick any matching pants above to unlock 6% Combo Outfit Discount!')}
          </div>
          <strong>
            ${selectedBottomIds.size > 0
              ? inr(top.price + selectedBottomTotal - bundleSavings)
              : inr(top.price)}
          </strong>
          ${bundleSavings > 0 ? `<span style="margin-left:10px; font-size:0.82rem; color:#9FE3B9;">You save ${inr(bundleSavings)} extra!</span>` : ''}
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-gold btn-sm" onclick="addSelectedBundleToCart('${esc(top.id)}', true)">
            ${isTa ? 'டாப் + பேண்ட் கார்ட்டில் சேர் →' : 'Add Outfit to Cart →'}
          </button>
          <button class="btn btn-secondary btn-sm" onclick="addSelectedBundleToCart('${esc(top.id)}', false)">
            ${isTa ? 'பேண்ட் மட்டும் சேர்' : 'Add Pants Only'}
          </button>
        </div>
      </div>
    `;
  }

  /* =========================================================
     INCLUSIVE MANUAL CATALOG
     ========================================================= */
  window.setCatalogCategory = function (cat) {
    currentCatalogCat = cat;
    document.querySelectorAll('#catalog-cat-pills .filter-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-cat') === cat);
    });
    renderCatalog();
  };

  window.renderCatalog = function () {
    const grid = $('catalog-grid');
    if (!grid) return;
    document.querySelectorAll('#catalog-cat-pills .filter-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-cat') === currentCatalogCat);
    });
    const q = ($('catalog-search')?.value || '').trim().toLowerCase();
    const list = SmartStore.get().products.filter((p) => {
      const catOk = currentCatalogCat === 'all' || p.category === currentCatalogCat;
      const qOk = !q || p.name.toLowerCase().includes(q) || p.color.toLowerCase().includes(q) || p.fabric.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>No garments found</h3><p>Clear your search or choose another department.</p></div>`;
      return;
    }

    grid.innerHTML = list.map((p) => {
      const off = Math.round(((p.mrp - p.price) / p.mrp) * 100);
      return `
        <article class="product-card">
          <div class="product-img">
            <img loading="lazy" src="${esc(p.image)}" alt="${esc(p.name)}" />
          </div>
          <div class="product-body">
            <div style="font-size:0.74rem; color:var(--gold); font-weight:700; text-transform:uppercase;">${esc(p.categoryLabel)}</div>
            <h4>${esc(p.name)}</h4>
            <div style="display:flex; align-items:center; gap:6px; font-size:0.8rem; color:var(--ink-muted); margin-bottom:8px;">
              <span class="swatch-dot" style="background:${esc(p.colorHex)}; width:12px; height:12px;"></span>
              <span>${esc(p.color)}</span>
            </div>
            <div class="price-row" style="margin:4px 0 10px;">
              <span class="price-now" style="font-size:1.2rem;">${inr(p.price)}</span>
              <span class="price-mrp" style="font-size:0.82rem;">${inr(p.mrp)}</span>
              <span class="price-off">${off}%</span>
            </div>
            <div style="display:flex; gap:6px; margin-top:auto;">
              <button class="btn btn-primary btn-xs" style="flex:1;" onclick="scanDeckItem('${esc(p.id)}')">View 4 Matches</button>
              <button class="btn btn-secondary btn-xs" onclick="openQRModal('${esc(p.id)}')">QR</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  };

  /* =========================================================
     SHOPPING CART & RATE CARD
     ========================================================= */
  window.cartQtyChange = function (idx, delta) {
    SmartStore.updateCartQty(idx, delta);
    updateCartBadge();
    renderCartView();
  };

  window.cartRemove = function (idx) {
    SmartStore.removeCartItem(idx);
    updateCartBadge();
    renderCartView();
    showToast('Item removed from cart');
  };

  function renderCartView() {
    const root = $('cart-content-root');
    if (!root) return;
    const cart = SmartStore.get().cart;
    const isTa = SmartStore.get().lang === 'ta';

    if (!cart.length) {
      root.innerHTML = `
        <div class="card-panel empty-state">
          <h3>${isTa ? 'உங்கள் கார்ட் காலியாக உள்ளது' : 'Your Shopping Bag is Empty'}</h3>
          <p style="margin-bottom:20px;">${isTa ? 'QR ஸ்கேன் செய்து மேட்சிங் பேண்ட்களை தேர்வு செய்யுங்கள்.' : 'Scan a dress QR code or try the Yellow Top flagship demo to add matching outfits.'}</p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn btn-primary" onclick="launchYellowTopDemo('Cart Empty Demo')">${isTa ? 'மஞ்சள் டாப் டெமோ' : 'Try Yellow Top Demo'}</button>
            <button class="btn btn-secondary" onclick="navigate('scan')">${isTa ? 'QR ஸ்கேனர்' : 'Open QR Scanner'}</button>
          </div>
        </div>
      `;
      return;
    }

    const totals = SmartStore.calcTotals();
    root.innerHTML = `
      <div class="split-layout">
        <div class="card-panel">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 style="font-family:var(--font-display); font-size:1.35rem;">${totals.itemCount} Item(s) Selected</h3>
            <button class="btn btn-secondary btn-xs" onclick="navigate('match')">+ Add More Matches</button>
          </div>
          ${cart.map((item, idx) => `
            <div class="cart-item">
              <img src="${esc(item.image)}" alt="${esc(item.name)}" />
              <div>
                <h4 style="font-size:1rem;">${esc(item.name)}</h4>
                <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:2px;">
                  Size: <strong>${esc(item.size)}</strong> • ${esc(item.color)} • HSN ${esc(item.hsn)}
                </div>
                <div style="font-size:0.76rem; color:var(--emerald); margin-top:2px;">${esc(item.rack)}</div>
                <div class="qty-control">
                  <button onclick="cartQtyChange(${idx}, -1)">−</button>
                  <span>${item.qty}</span>
                  <button onclick="cartQtyChange(${idx}, 1)">+</button>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-family:var(--font-display); font-weight:700; font-size:1.15rem; color:var(--maroon);">${inr(item.price * item.qty)}</div>
                <div style="font-size:0.78rem; color:var(--ink-muted); text-decoration:line-through;">${inr(item.mrp * item.qty)}</div>
                <button style="border:none; background:none; color:#962626; font-size:0.78rem; font-weight:600; cursor:pointer; margin-top:8px;" onclick="cartRemove(${idx})">Remove</button>
              </div>
            </div>
          `).join('')}
        </div>

        <aside class="card-panel">
          <div class="eyebrow">${isTa ? 'விலை விவரம்' : 'Transparent Rate Card'}</div>
          <h3 style="font-family:var(--font-display); font-size:1.35rem; margin-bottom:14px;">Order Summary</h3>
          <div class="summary-row"><span>Total MRP</span><span>${inr(totals.mrpTotal)}</span></div>
          <div class="summary-row savings"><span>Boutique Discount</span><span>-${inr(totals.boutiqueSavings)}</span></div>
          <div class="summary-row"><span>Subtotal</span><span>${inr(totals.subtotal)}</span></div>
          ${totals.comboDiscount > 0 ? `<div class="summary-row savings"><span>Smart Combo Offer (6%)</span><span>-${inr(totals.comboDiscount)}</span></div>` : ''}
          <div class="summary-row"><span>Apparel GST (5% / 12%)</span><span>+${inr(totals.gst)}</span></div>
          <div class="summary-total"><span>Grand Total</span><span>${inr(totals.total)}</span></div>
          <div style="background:var(--emerald-soft); color:var(--emerald); padding:9px 12px; border-radius:8px; font-size:0.82rem; font-weight:600; margin:14px 0 18px;">
            Total Savings on this Bill: ${inr(totals.totalSavings)}
          </div>
          <button class="btn btn-primary btn-block" id="proceed-checkout-btn" onclick="lastInvoiceOrder=null; navigate('checkout')">
            ${isTa ? 'பில் & பேமெண்ட் போக →' : 'Proceed to Billing & Payment →'}
          </button>
        </aside>
      </div>
    `;
  }

  /* =========================================================
     CHECKOUT — GPay / UPI, Net Banking, Card, Counter + GST Bill
     ========================================================= */
  window.selectPayMethod = function (m) {
    selectedPayMethod = m;
    renderCheckoutView();
  };

  window.selectUpiApp = function (app) {
    selectedUpiApp = app;
    renderCheckoutView();
  };

  window.selectBank = function (bank) {
    selectedBank = bank;
    renderCheckoutView();
  };

  window.completePayment = function (e) {
    e.preventDefault();
    const name = ($('cust-name')?.value || '').trim();
    const phone = ($('cust-phone')?.value || '').trim();
    const delivery = $('cust-delivery')?.value || 'Store Express Pickup';
    if (!name || !phone) {
      showToast('Please enter customer name and mobile number.');
      return;
    }

    let payLabel = 'GPay / UPI';
    let payRef = 'UPI/' + Math.floor(10000000000 + Math.random() * 89999999999);
    let status = 'Paid';

    if (selectedPayMethod === 'upi') {
      payLabel = selectedUpiApp;
    } else if (selectedPayMethod === 'netbanking') {
      payLabel = 'Net Banking (' + selectedBank + ')';
      payRef = 'NB/' + Math.floor(1000000 + Math.random() * 8999999);
    } else if (selectedPayMethod === 'card') {
      const cardNum = ($('card-num')?.value || '').replace(/\D/g, '');
      if (cardNum.length < 12) {
        showToast('Please enter a valid 12–16 digit demo card number.');
        return;
      }
      payLabel = 'Card (•••• ' + cardNum.slice(-4) + ')';
      payRef = 'CRD/' + Math.floor(100000 + Math.random() * 899999);
    } else {
      payLabel = 'Pay at Store Counter / COD';
      payRef = 'TOKEN-' + (100 + SmartStore.get().orders.length);
      status = 'Pending Counter';
    }

    lastInvoiceOrder = SmartStore.createOrder({
      customerName: name,
      customerPhone: phone,
      deliveryMode: delivery,
      paymentMethod: payLabel,
      paymentRef: payRef,
      status
    });
    updateCartBadge();
    showToast('Payment recorded! Invoice ' + lastInvoiceOrder.invoiceNo + ' ready.');
    renderCheckoutView();
  };

  function renderCheckoutView() {
    const root = $('checkout-content-root');
    if (!root) return;

    if (lastInvoiceOrder) {
      const o = lastInvoiceOrder;
      const qrBill = generateQRDataURL(`SMART-TEXTILES|${o.invoiceNo}|TOTAL:${o.total}|${o.paymentMethod}`, 4);
      root.innerHTML = `
        <div class="invoice-box">
          <div class="invoice-head">
            <div>
              <div style="font-family:var(--font-display); font-size:1.65rem; font-weight:700; color:var(--maroon);">Smart Textiles</div>
              <div style="font-size:0.82rem; color:var(--ink-secondary);">T. Nagar Flagship Showroom • Chennai, Tamil Nadu 600017</div>
              <div style="font-size:0.78rem; color:var(--ink-muted);">GSTIN: 33AABCS1429B1Z5 • Ph: +91 44 2815 4400</div>
            </div>
            <div style="text-align:right;">
              <span class="meta-tag emerald">${esc(o.status)}</span>
              <div style="font-weight:700; margin-top:6px;">${esc(o.invoiceNo)}</div>
              <div style="font-size:0.78rem; color:var(--ink-muted);">${new Date(o.timestamp).toLocaleString('en-IN')}</div>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:14px; font-size:0.88rem; margin-bottom:16px;">
            <div>
              <div style="font-size:0.74rem; color:var(--ink-muted); text-transform:uppercase;">Billed To</div>
              <strong>${esc(o.customerName)}</strong><br/>
              ${esc(o.customerPhone)} • ${esc(o.deliveryMode)}
            </div>
            <div style="text-align:right;">
              <div style="font-size:0.74rem; color:var(--ink-muted); text-transform:uppercase;">Payment Details</div>
              <strong>${esc(o.paymentMethod)}</strong><br/>
              Ref: <code>${esc(o.paymentRef)}</code>
            </div>
          </div>

          <table class="invoice-table">
            <thead>
              <tr>
                <th>Item Description</th>
                <th>HSN</th>
                <th>Size</th>
                <th class="num">Qty</th>
                <th class="num">Rate</th>
                <th class="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${o.items.map((i) => `
                <tr>
                  <td><strong>${esc(i.name)}</strong></td>
                  <td>${esc(i.hsn)}</td>
                  <td>${esc(i.size)}</td>
                  <td class="num">${i.qty}</td>
                  <td class="num">${inr(i.price)}</td>
                  <td class="num">${inr(i.price * i.qty)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:20px; flex-wrap:wrap; margin-top:16px;">
            <div style="display:flex; align-items:center; gap:12px;">
              ${qrBill ? `<img src="${qrBill}" alt="Invoice QR" style="width:88px; height:88px; border:1px solid var(--border-sand); padding:4px; border-radius:8px;" />` : ''}
              <div style="font-size:0.76rem; color:var(--ink-muted); max-width:200px;">Digital Tax Invoice QR<br/>Scan at exit desk for express bag pickup.</div>
            </div>
            <div style="min-width:240px;">
              <div class="summary-row"><span>Subtotal</span><span>${inr(o.subtotal)}</span></div>
              ${o.discount > 0 ? `<div class="summary-row savings"><span>Combo Discount</span><span>-${inr(o.discount)}</span></div>` : ''}
              <div class="summary-row"><span>CGST + SGST</span><span>+${inr(o.gst)}</span></div>
              <div class="summary-total"><span>Total Paid</span><span>${inr(o.total)}</span></div>
            </div>
          </div>

          <div class="no-print" style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:26px; padding-top:18px; border-top:1px solid var(--border-sand);">
            <button class="btn btn-primary" onclick="window.print()">Print / Save PDF Bill</button>
            <button class="btn btn-secondary" onclick="lastInvoiceOrder=null; navigate('admin')">View in Admin Orders</button>
            <button class="btn btn-secondary" onclick="lastInvoiceOrder=null; navigate('home')">Back to Showroom</button>
          </div>
        </div>
      `;
      return;
    }

    const cart = SmartStore.get().cart;
    if (!cart.length) {
      root.innerHTML = `
        <div class="card-panel empty-state">
          <h3>No items to bill yet</h3>
          <p style="margin-bottom:18px;">Add garments from the QR Match page before checking out.</p>
          <button class="btn btn-primary" onclick="launchYellowTopDemo('Checkout Redirect')">Try Yellow Top Demo</button>
        </div>
      `;
      return;
    }

    const totals = SmartStore.calcTotals();
    const upiUri = `upi://pay?pa=smarttextiles@okhdfcbank&pn=Smart%20Textiles&am=${totals.total}&cu=INR`;
    const upiQR = generateQRDataURL(upiUri, 5);

    let payDetailsHTML = '';
    if (selectedPayMethod === 'upi') {
      payDetailsHTML = `
        <div class="upi-apps-row">
          ${['Google Pay (GPay)', 'PhonePe', 'Paytm', 'BHIM UPI'].map((a) => `
            <button type="button" class="upi-app-chip ${selectedUpiApp === a ? 'active' : ''}" onclick="selectUpiApp('${a}')">${a}</button>
          `).join('')}
        </div>
        <div class="upi-qr-wrap">
          <div class="upi-qr-canvas">
            ${upiQR ? `<img src="${upiQR}" alt="Dynamic UPI QR" style="width:136px; height:136px;" />` : ''}
          </div>
          <div style="flex:1; min-width:220px;">
            <strong style="display:block; margin-bottom:4px;">Scan with ${esc(selectedUpiApp)}</strong>
            <p style="font-size:0.84rem; color:var(--ink-secondary); margin-bottom:10px;">Amount pre-filled: <strong>${inr(totals.total)}</strong> • UPI ID: <code>smarttextiles@okhdfcbank</code></p>
            <input type="text" class="form-input" placeholder="Or enter your UPI ID (e.g. name@okaxis)" />
          </div>
        </div>
      `;
    } else if (selectedPayMethod === 'netbanking') {
      payDetailsHTML = `
        <div class="form-label" style="margin-bottom:8px;">Select Your Bank</div>
        <div class="bank-grid">
          ${['HDFC Bank', 'SBI', 'ICICI Bank', 'Indian Bank', 'Axis Bank', 'KVB Bank'].map((b) => `
            <button type="button" class="bank-btn ${selectedBank === b ? 'active' : ''}" onclick="selectBank('${b}')">${b}</button>
          `).join('')}
        </div>
        <p style="font-size:0.82rem; color:var(--ink-muted);">Selected: <strong>${esc(selectedBank)}</strong> • Redirects via secure demo payment gateway on confirmation.</p>
      `;
    } else if (selectedPayMethod === 'card') {
      payDetailsHTML = `
        <div class="form-group" style="margin-bottom:12px;">
          <label class="form-label">Card Number (Demo)</label>
          <input type="text" id="card-num" class="form-input" placeholder="4532 8821 0049 1234" value="4532 8821 0049 1234" maxlength="19" />
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Expiry</label>
            <input type="text" class="form-input" placeholder="08/29" value="08/29" maxlength="5" />
          </div>
          <div class="form-group">
            <label class="form-label">CVV</label>
            <input type="password" class="form-input" placeholder="•••" value="123" maxlength="4" />
          </div>
        </div>
      `;
    } else {
      payDetailsHTML = `
        <p style="font-size:0.9rem; color:var(--ink-secondary);">Reserve your selected outfits and pay via cash, GPay, or card at the Ground Floor Billing Counter using your express pickup token.</p>
      `;
    }

    root.innerHTML = `
      <form class="split-layout" onsubmit="completePayment(event)">
        <div class="card-panel">
          <h3 style="font-family:var(--font-display); font-size:1.35rem; margin-bottom:14px;">1. Customer Details</h3>
          <div class="form-row-2" style="margin-bottom:14px;">
            <div class="form-group">
              <label class="form-label" for="cust-name">Full Name</label>
              <input id="cust-name" class="form-input" required placeholder="e.g. Priya Sundaram" value="Priya Sundaram" />
            </div>
            <div class="form-group">
              <label class="form-label" for="cust-phone">Mobile Number</label>
              <input id="cust-phone" class="form-input" required placeholder="e.g. 98401 22334" value="98401 22334" />
            </div>
          </div>
          <div class="form-group" style="margin-bottom:26px;">
            <label class="form-label" for="cust-delivery">Collection Option</label>
            <select id="cust-delivery" class="form-select">
              <option>Store Express Pickup (10 mins)</option>
              <option>Deliver to Trial Room</option>
              <option>Home Delivery (Chennai / Tamil Nadu)</option>
            </select>
          </div>

          <h3 style="font-family:var(--font-display); font-size:1.35rem; margin-bottom:14px;">2. Select Payment Mode</h3>
          <div class="pay-methods">
            <button type="button" class="pay-method-btn ${selectedPayMethod === 'upi' ? 'active' : ''}" onclick="selectPayMethod('upi')">
              <strong>GPay / PhonePe / UPI</strong>
              <span>Instant dynamic QR payment</span>
            </button>
            <button type="button" class="pay-method-btn ${selectedPayMethod === 'netbanking' ? 'active' : ''}" onclick="selectPayMethod('netbanking')">
              <strong>Net Banking</strong>
              <span>HDFC, SBI, ICICI, Indian Bank, KVB</span>
            </button>
            <button type="button" class="pay-method-btn ${selectedPayMethod === 'card' ? 'active' : ''}" onclick="selectPayMethod('card')">
              <strong>Debit / Credit Card</strong>
              <span>Visa, Mastercard, RuPay</span>
            </button>
            <button type="button" class="pay-method-btn ${selectedPayMethod === 'counter' ? 'active' : ''}" onclick="selectPayMethod('counter')">
              <strong>Counter / Cash on Delivery</strong>
              <span>Generate express billing token</span>
            </button>
          </div>

          <div class="pay-detail-box">${payDetailsHTML}</div>

          <button type="submit" class="btn btn-emerald btn-block" id="confirm-pay-btn">
            Confirm & Pay ${inr(totals.total)} — Generate GST Bill
          </button>
          <p style="font-size:0.76rem; color:var(--ink-muted); text-align:center; margin-top:10px;">Demo payment simulation for final-year engineering presentation — no real money is charged.</p>
        </div>

        <aside class="card-panel">
          <div class="eyebrow">Bill Summary</div>
          <h3 style="font-family:var(--font-display); font-size:1.25rem; margin-bottom:12px;">${totals.itemCount} Garment(s)</h3>
          ${cart.map((i) => `
            <div style="display:flex; justify-content:space-between; font-size:0.86rem; padding:6px 0; border-bottom:1px solid var(--bg-warm);">
              <span>${esc(i.name)} <small style="color:var(--ink-muted);">(${esc(i.size)} × ${i.qty})</small></span>
              <strong>${inr(i.price * i.qty)}</strong>
            </div>
          `).join('')}
          <div style="margin-top:12px;">
            <div class="summary-row"><span>Subtotal</span><span>${inr(totals.subtotal)}</span></div>
            ${totals.comboDiscount > 0 ? `<div class="summary-row savings"><span>Combo Offer (6%)</span><span>-${inr(totals.comboDiscount)}</span></div>` : ''}
            <div class="summary-row"><span>GST (5% / 12%)</span><span>+${inr(totals.gst)}</span></div>
            <div class="summary-total"><span>Payable</span><span>${inr(totals.total)}</span></div>
          </div>
        </aside>
      </form>
    `;
  }

  /* =========================================================
     ADMIN LOGIN, ANALYTICS & FUTURE INVENTORY UPDATION
     ========================================================= */
  window.handleAdminLogin = function (e) {
    e.preventDefault();
    const u = ($('admin-user')?.value || '').trim();
    const p = ($('admin-pass')?.value || '').trim();
    const auth = SmartStore.get().adminAuth;
    if (u === auth.user && p === auth.pass) {
      auth.loggedIn = true;
      SmartStore.save();
      showToast('Welcome back, Store Owner!');
      renderAdminView();
    } else {
      showToast('Invalid credentials! Demo login: admin / smart2026');
      const err = $('admin-login-err');
      if (err) {
        err.style.display = 'block';
        err.textContent = 'Incorrect username or password. Use admin / smart2026.';
      }
    }
  };

  window.handleAdminLogout = function () {
    SmartStore.get().adminAuth.loggedIn = false;
    SmartStore.save();
    showToast('Logged out of Admin Portal');
    renderAdminView();
  };

  window.switchAdminTab = function (tab) {
    currentAdminTab = tab;
    renderAdminView();
  };

  window.deliverTrial = function (id) {
    SmartStore.markTrialDelivered(id);
    showToast('Marked trial room request ' + id + ' delivered!');
    renderAdminView();
  };

  window.handleAddProduct = function (e) {
    e.preventDefault();
    const name = ($('new-name').value || '').trim();
    const cat = $('new-cat').value;
    const color = ($('new-color').value || 'Classic').trim();
    const price = Number($('new-price').value) || 899;
    const mrp = Number($('new-mrp').value) || (price + 300);
    const fabric = ($('new-fabric').value || 'Pure Cotton').trim();
    const rack = ($('new-rack').value || 'Floor 2 • Aisle A-05').trim();
    const customQR = ($('new-qr').value || '').trim();
    if (!name) return;

    const id = 'ST-NEW-' + Math.floor(100 + Math.random() * 899);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const qrPayload = customQR || ('SMART-TEXTILES:' + id);
    const imgMap = {
      'girls': color.toLowerCase().includes('yellow') ? 'assets/images/yellow-top.jpg'
        : color.toLowerCase().includes('green') ? 'assets/images/top-green.jpg'
        : color.toLowerCase().includes('navy') ? 'assets/images/top-navy.jpg'
        : 'assets/images/top-maroon.jpg',
      'mens-plain': 'assets/images/mens-plain.jpg',
      'mens-printed': 'assets/images/mens-checked.jpg'
    };

    const prod = {
      id,
      slug,
      name,
      category: cat,
      categoryLabel: cat === 'girls' ? 'Girls & Women' : (cat === 'mens-plain' ? "Men's Plain Shirts" : "Men's Printed & Checked"),
      color,
      colorHex: color.toLowerCase().includes('yellow') ? '#D4A017' : (color.toLowerCase().includes('green') ? '#2F704B' : '#7A1F33'),
      fabric,
      price,
      mrp,
      hsn: cat === 'girls' ? '6206' : '6205',
      rack,
      sizes: cat === 'girls' ? ['XS', 'S', 'M', 'L', 'XL'] : ['38 (S)', '40 (M)', '42 (L)', '44 (XL)'],
      stock: { XS: 5, S: 8, M: 10, L: 7, XL: 4, '38 (S)': 5, '40 (M)': 9, '42 (L)': 7, '44 (XL)': 4 },
      image: imgMap[cat] || 'assets/images/yellow-top.jpg',
      qrImage: generateQRDataURL(qrPayload, 7),
      qrPayload,
      skinTones: ['Warm Autumn', 'Wheatish Glow', 'Neutral'],
      recommendedBottoms: cat === 'girls' ? ['BTM-01', 'BTM-02', 'BTM-03', 'BTM-04'] : ['MBTM-01', 'MBTM-02', 'MBTM-03', 'MBTM-04'],
      description: `${name} crafted in ${fabric.toLowerCase()}. Newly added via Admin Portal with auto-generated QR tag.`
    };

    SmartStore.addProduct(prod);
    showToast('Added "' + name + '" with scannable QR Tag!');
    renderAdminView();
    openQRModal(prod.id);
  };

  window.adminUpdatePrice = function (id, val) {
    const n = Number(val);
    if (n > 0) {
      SmartStore.updateProductField(id, 'price', n);
      showToast('Price updated for ' + id);
    }
  };

  window.adminDeleteProduct = function (id) {
    if (!confirm('Remove ' + id + ' from catalog?')) return;
    SmartStore.deleteProduct(id);
    showToast('Removed ' + id);
    renderAdminView();
  };

  window.exportBackupJSON = function () {
    const blob = new Blob([SmartStore.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smart-textiles-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded!');
  };

  window.importBackupJSON = function (input) {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        SmartStore.importJSON(ev.target.result);
        showToast('Backup restored successfully!');
        renderAdminView();
      } catch (err) {
        showToast('Invalid JSON backup file: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  window.resetDemoData = function () {
    if (!confirm('Reset catalog, scans & orders back to default 50-QR demo state?')) return;
    SmartStore.reset();
    showToast('Reset complete!');
    renderAdminView();
  };

  function renderAdminView() {
    const root = $('admin-content-root');
    if (!root) return;
    const st = SmartStore.get();

    if (!st.adminAuth.loggedIn) {
      root.innerHTML = `
        <div class="login-card">
          <div class="eyebrow">Owner Authentication</div>
          <h2 style="font-family:var(--font-display); font-size:1.75rem; margin-bottom:6px;">Store Admin Login</h2>
          <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:22px;">Log in to inspect customer QR scan counts, revenue, orders, and add new dresses.</p>
          <form onsubmit="handleAdminLogin(event)">
            <div class="form-group" style="margin-bottom:14px;">
              <label class="form-label" for="admin-user">Username</label>
              <input id="admin-user" class="form-input" required placeholder="admin" />
            </div>
            <div class="form-group" style="margin-bottom:16px;">
              <label class="form-label" for="admin-pass">Password</label>
              <input id="admin-pass" type="password" class="form-input" required placeholder="••••••••" />
            </div>
            <div id="admin-login-err" class="scan-status err" style="display:none; margin-bottom:12px;"></div>
            <button type="submit" class="btn btn-primary btn-block" id="admin-login-submit">Log In to Dashboard</button>
          </form>
          <div class="login-hint">
            <strong>Demo Login Credentials:</strong><br/>
            Username: <code>admin</code> &nbsp;|&nbsp; Password: <code>smart2026</code>
          </div>
        </div>
      `;
      return;
    }

    // Compute live analytics
    const totalScans = st.scans.length;
    const uniqueScanned = new Set(st.scans.map((s) => s.itemId)).size;
    const totalOrders = st.orders.length;
    const revenue = st.orders.reduce((s, o) => s + Number(o.total || 0), 0);
    const pendingTrials = st.trialRequests.filter((t) => t.status === 'Pending').length;

    // Count scans per garment for bar chart
    const countsMap = {};
    st.scans.forEach((s) => {
      countsMap[s.itemName] = (countsMap[s.itemName] || 0) + 1;
    });
    const topScanned = Object.entries(countsMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const maxCount = Math.max(1, topScanned[0]?.[1] || 1);

    let panelHTML = '';
    if (currentAdminTab === 'overview') {
      panelHTML = `
        <div class="split-layout">
          <div class="card-panel">
            <h3 style="font-family:var(--font-display); font-size:1.3rem; margin-bottom:16px;">Most Scanned Garments</h3>
            <div class="bar-chart">
              ${topScanned.map(([name, cnt]) => `
                <div class="bar-row">
                  <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${esc(name)}">${esc(name)}</span>
                  <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxCount) * 100)}%"></div></div>
                  <strong style="text-align:right; color:var(--maroon);">${cnt}</strong>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card-panel">
            <h3 style="font-family:var(--font-display); font-size:1.3rem; margin-bottom:14px;">Recent Scan Activity</h3>
            <div class="data-table-wrap">
              <table class="data-table" style="min-width:0;">
                <thead><tr><th>Garment</th><th>Method</th><th>Time</th></tr></thead>
                <tbody>
                  ${st.scans.slice(0, 8).map((s) => `
                    <tr>
                      <td><strong>${esc(s.itemName)}</strong><br/><small style="color:var(--ink-muted);">${esc(s.id)}</small></td>
                      <td><span class="meta-tag gold">${esc(s.method)}</span></td>
                      <td style="font-size:0.8rem; color:var(--ink-muted);">${timeAgo(s.timestamp)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (currentAdminTab === 'orders') {
      panelHTML = `
        <div class="card-panel">
          <h3 style="font-family:var(--font-display); font-size:1.3rem; margin-bottom:16px;">Orders & Billing Records (${totalOrders})</h3>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Invoice</th><th>Customer</th><th>Items</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${st.orders.map((o) => `
                  <tr>
                    <td><strong>${esc(o.invoiceNo)}</strong><br/><small style="color:var(--ink-muted);">${timeAgo(o.timestamp)}</small></td>
                    <td>${esc(o.customerName)}<br/><small>${esc(o.customerPhone)}</small></td>
                    <td>${o.items.map((i) => esc(i.name) + ' (' + esc(i.size) + ')').join(', ')}</td>
                    <td>${esc(o.paymentMethod)}<br/><small style="color:var(--ink-muted);">${esc(o.paymentRef)}</small></td>
                    <td><strong style="color:var(--maroon);">${inr(o.total)}</strong></td>
                    <td><span class="meta-tag emerald">${esc(o.status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (currentAdminTab === 'trials') {
      panelHTML = `
        <div class="card-panel">
          <h3 style="font-family:var(--font-display); font-size:1.3rem; margin-bottom:16px;">Trial Room Requests Queue</h3>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Room</th><th>Item & Size</th><th>Rack Location</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${st.trialRequests.map((t) => `
                  <tr>
                    <td><strong>${esc(t.id)}</strong></td>
                    <td>${esc(t.roomNo)}</td>
                    <td>${esc(t.itemName)} <small>(Size ${esc(t.size)})</small></td>
                    <td>${esc(t.rack)}</td>
                    <td><span class="meta-tag ${t.status === 'Delivered' ? 'emerald' : 'gold'}">${esc(t.status)}</span></td>
                    <td>${t.status === 'Pending' ? `<button class="btn btn-emerald btn-xs" onclick="deliverTrial('${esc(t.id)}')">Mark Delivered</button>` : 'Done'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (currentAdminTab === 'inventory') {
      panelHTML = `
        <div class="card-panel" style="margin-bottom:24px;">
          <div class="eyebrow">Future Updates</div>
          <h3 style="font-family:var(--font-display); font-size:1.35rem; margin-bottom:14px;">Add New Dress & Auto-Generate QR Tag</h3>
          <form onsubmit="handleAddProduct(event)">
            <div class="form-row-2" style="margin-bottom:12px;">
              <div class="form-group">
                <label class="form-label">Garment Name</label>
                <input id="new-name" class="form-input" required placeholder="e.g. Mustard Silk Festive Kurti" />
              </div>
              <div class="form-group">
                <label class="form-label">Department</label>
                <select id="new-cat" class="form-select">
                  <option value="girls">Girls & Women Tops</option>
                  <option value="mens-plain">Men's Plain Cotton Shirts</option>
                  <option value="mens-printed">Men's Printed & Checked</option>
                </select>
              </div>
            </div>
            <div class="form-row-2" style="margin-bottom:12px;">
              <div class="form-group">
                <label class="form-label">Color</label>
                <input id="new-color" class="form-input" placeholder="e.g. Yellow / Green / Maroon" value="Mustard Yellow" />
              </div>
              <div class="form-group">
                <label class="form-label">Fabric</label>
                <input id="new-fabric" class="form-input" value="Pure Cotton Silk" />
              </div>
            </div>
            <div class="form-row-2" style="margin-bottom:12px;">
              <div class="form-group">
                <label class="form-label">Selling Price (₹)</label>
                <input id="new-price" type="number" class="form-input" value="999" required />
              </div>
              <div class="form-group">
                <label class="form-label">MRP (₹)</label>
                <input id="new-mrp" type="number" class="form-input" value="1399" required />
              </div>
            </div>
            <div class="form-row-2" style="margin-bottom:16px;">
              <div class="form-group">
                <label class="form-label">Store Rack / Aisle</label>
                <input id="new-rack" class="form-input" value="Floor 2 • Aisle A-12" />
              </div>
              <div class="form-group">
                <label class="form-label">Custom QR URL (optional — blank auto-generates)</label>
                <input id="new-qr" class="form-input" placeholder="Leave blank for instant unique QR" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">+ Save Garment & Generate QR Tag</button>
          </form>
        </div>

        <div class="card-panel">
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px;">
            <h3 style="font-family:var(--font-display); font-size:1.3rem;">Manage Catalog (${st.products.length} Items)</h3>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              <button class="btn btn-secondary btn-xs" onclick="exportBackupJSON()">Export Backup JSON</button>
              <label class="btn btn-secondary btn-xs" style="cursor:pointer;">Import JSON <input type="file" accept=".json" style="display:none;" onchange="importBackupJSON(this)" /></label>
              <button class="btn btn-secondary btn-xs" onclick="resetDemoData()">Reset Demo</button>
            </div>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>SKU</th><th>Garment</th><th>Dept</th><th>Price (₹)</th><th>Rack</th><th>Actions</th></tr></thead>
              <tbody>
                ${st.products.slice(0, 30).map((p) => `
                  <tr>
                    <td><code>${esc(p.id)}</code></td>
                    <td><strong>${esc(p.name)}</strong></td>
                    <td>${esc(p.categoryLabel)}</td>
                    <td><input class="inline-edit" type="number" value="${p.price}" onchange="adminUpdatePrice('${esc(p.id)}', this.value)" /></td>
                    <td style="font-size:0.78rem;">${esc(p.rack)}</td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-secondary btn-xs" onclick="openQRModal('${esc(p.id)}')">QR</button>
                      <button class="btn btn-secondary btn-xs" style="color:#962626;" onclick="adminDeleteProduct('${esc(p.id)}')">Del</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            ${st.products.length > 30 ? `<p style="font-size:0.8rem; color:var(--ink-muted); margin-top:10px;">Showing latest 30 of ${st.products.length} garments. Newly added items appear at the top.</p>` : ''}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <span class="meta-tag emerald">Logged in as ${esc(st.adminAuth.user)}</span>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary btn-sm" onclick="exportBackupJSON()">Download Data Backup</button>
          <button class="btn btn-secondary btn-sm" onclick="handleAdminLogout()">Logout</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total QR Scans</div>
          <div class="kpi-val">${totalScans}</div>
          <div class="kpi-sub">${uniqueScanned} unique outfits explored</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Orders Completed</div>
          <div class="kpi-val">${totalOrders}</div>
          <div class="kpi-sub">GST invoices generated</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Revenue</div>
          <div class="kpi-val">${inr(revenue)}</div>
          <div class="kpi-sub">UPI, Net Banking & Card</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Trial Room Alerts</div>
          <div class="kpi-val">${pendingTrials}</div>
          <div class="kpi-sub">${st.products.length} active QR garments</div>
        </div>
      </div>

      <div class="admin-tabs">
        <button class="tab-btn ${currentAdminTab === 'overview' ? 'active' : ''}" onclick="switchAdminTab('overview')">Scan Analytics</button>
        <button class="tab-btn ${currentAdminTab === 'orders' ? 'active' : ''}" onclick="switchAdminTab('orders')">Orders & Bills</button>
        <button class="tab-btn ${currentAdminTab === 'trials' ? 'active' : ''}" onclick="switchAdminTab('trials')">Trial Room Queue</button>
        <button class="tab-btn ${currentAdminTab === 'inventory' ? 'active' : ''}" onclick="switchAdminTab('inventory')">Add Dress & Future Updates</button>
      </div>

      ${panelHTML}
    `;
  }

  /* =========================================================
     QR TAG PREVIEW & DOWNLOAD MODAL
     ========================================================= */
  window.openQRModal = function (id) {
    const p = SmartStore.getProductById(id);
    if (!p) return;
    const src = getItemQRImage(p);
    $('qr-modal-title').textContent = p.name;
    $('qr-modal-sub').textContent = `${p.id} • ${p.rack} • ${inr(p.price)}`;
    $('qr-modal-visual').innerHTML = `<img src="${esc(src)}" alt="QR ${esc(p.name)}" style="width:220px; height:220px; object-fit:contain;" />`;
    $('qr-modal-dl-btn').onclick = function () {
      const a = document.createElement('a');
      a.href = src;
      a.download = `${p.id}-QR.png`;
      a.click();
      showToast('Downloading QR tag for ' + p.id);
    };
    $('qr-modal').classList.add('open');
  };

  window.closeQRModal = function () {
    $('qr-modal').classList.remove('open');
  };

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    applyI18n();
    renderTeamCredits();
    setupUploadDropzone();
    updateCartBadge();

    const hash = (window.location.hash || '').replace('#', '');
    if (hash && ['home', 'scan', 'match', 'catalog', 'cart', 'checkout', 'admin'].includes(hash)) {
      navigate(hash);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
