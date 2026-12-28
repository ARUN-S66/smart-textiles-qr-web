/* =========================================================
   SMART TEXTILES — Persistent State & Local Database Store
   All edits, new dresses, QR scans, orders, and trial-room
   requests persist in localStorage + JSON backup/restore!
   ========================================================= */

(function () {
  const STORAGE_KEY = 'smart_textiles_state_v1';

  const DEFAULT_TEAM = [
    { name: 'Arun S', role: 'CEO / Founder' },
    { name: 'Dhanasekar B', role: 'CTO — QR Architecture' },
    { name: 'Dharshini S', role: 'Lead AI & Skin Tone' },
    { name: 'Sureka A', role: 'Chief Marketing Officer' },
    { name: 'Sree Kanishgha M', role: 'Fashion & Textile Curation' },
    { name: 'Tamil Nila S', role: 'UI/UX & Catalog Design' },
    { name: 'Nivetha A', role: 'COO — Store Operations' },
    { name: 'Sri Sabari P', role: 'Product Manager' },
    { name: 'Ramya D', role: 'CFO — Pricing & Budget' },
    { name: 'Jaya Priya S', role: 'Customer Experience' },
    { name: 'Nagavarun K', role: 'B2B Sales & Onboarding' },
    { name: 'Dept. of CSE', role: 'Final Year Project Batch • 2026' }
  ];

  function makeDefaultState() {
    const products = JSON.parse(JSON.stringify(window.SMART_TEXTILES_INITIAL_PRODUCTS || []));
    const bottoms = JSON.parse(JSON.stringify(window.SMART_TEXTILES_INITIAL_BOTTOMS || []));
    const yellowTop = products.find(p => p.slug.includes('yellow-girls-printer')) || products[0];
    const maroonTee = products.find(p => p.slug.includes('maroon-girls-t-shirt')) || products[1];
    const blueFloral = products.find(p => p.slug.includes('blue-floral')) || products[2];
    const sandalShirt = products.find(p => p.slug.includes('sandal-plain')) || products[3];

    const now = Date.now();
    const initialScans = [
      { id: 'SCN-1001', itemId: yellowTop?.id || 'ST-GW-016', itemName: yellowTop?.name || 'Yellow Printed Girls Top', method: 'Camera', matchedCount: 4, timestamp: now - 1000 * 60 * 18 },
      { id: 'SCN-1002', itemId: blueFloral?.id || 'ST-MP-038', itemName: blueFloral?.name || 'Blue Floral Shirt Men', method: 'Upload', matchedCount: 4, timestamp: now - 1000 * 60 * 52 },
      { id: 'SCN-1003', itemId: yellowTop?.id || 'ST-GW-016', itemName: yellowTop?.name || 'Yellow Printed Girls Top', method: 'QR Deck', matchedCount: 4, timestamp: now - 1000 * 60 * 110 },
      { id: 'SCN-1004', itemId: maroonTee?.id || 'ST-GW-001', itemName: maroonTee?.name || 'Maroon Girls T-Shirt', method: 'Camera', matchedCount: 4, timestamp: now - 1000 * 60 * 195 },
      { id: 'SCN-1005', itemId: sandalShirt?.id || 'ST-MS-033', itemName: sandalShirt?.name || 'Sandal Plain Shirt Men', method: 'Upload', matchedCount: 4, timestamp: now - 1000 * 60 * 280 },
      { id: 'SCN-1006', itemId: yellowTop?.id || 'ST-GW-016', itemName: yellowTop?.name || 'Yellow Printed Girls Top', method: 'Camera', matchedCount: 4, timestamp: now - 1000 * 60 * 390 }
    ];

    const initialOrders = [
      {
        invoiceNo: 'ST-INV-2026-101',
        customerName: 'Kavya Ramesh',
        customerPhone: '98401 23456',
        deliveryMode: 'Store Express Pickup',
        paymentMethod: 'GPay / UPI',
        paymentRef: 'UPI/43829104421',
        items: [
          { id: yellowTop?.id || 'ST-GW-016', name: yellowTop?.name || 'Yellow Printed Girls Top', size: 'M', qty: 1, price: yellowTop?.price || 889, hsn: '6206' },
          { id: 'BTM-01', name: 'Navy Tailored Cotton Trousers', size: '30', qty: 1, price: 949, hsn: '6204' }
        ],
        subtotal: (yellowTop?.price || 889) + 949,
        discount: 100,
        gst: Math.round(((yellowTop?.price || 889) + 949 - 100) * 0.05),
        total: Math.round(((yellowTop?.price || 889) + 949 - 100) * 1.05),
        timestamp: now - 1000 * 60 * 95,
        status: 'Paid'
      },
      {
        invoiceNo: 'ST-INV-2026-102',
        customerName: 'Karthik Selvam',
        customerPhone: '97890 55120',
        deliveryMode: 'Home Delivery',
        paymentMethod: 'Net Banking (HDFC)',
        paymentRef: 'NB/HDFC992814',
        items: [
          { id: blueFloral?.id || 'ST-MP-038', name: blueFloral?.name || 'Blue Floral Shirt Men', size: '40 (M)', qty: 1, price: blueFloral?.price || 1179, hsn: '6205' },
          { id: 'MBTM-03', name: "Men's Sandal Khaki Trousers", size: '32', qty: 1, price: 1099, hsn: '6203' }
        ],
        subtotal: (blueFloral?.price || 1179) + 1099,
        discount: 150,
        gst: Math.round(((blueFloral?.price || 1179) + 1099 - 150) * 0.05),
        total: Math.round(((blueFloral?.price || 1179) + 1099 - 150) * 1.05),
        timestamp: now - 1000 * 60 * 320,
        status: 'Paid'
      }
    ];

    const initialTrial = [
      {
        id: 'TR-201',
        roomNo: 'Trial Room 2',
        itemId: 'BTM-02',
        itemName: 'Ivory Wide-Leg Palazzo Pants',
        size: '30',
        rack: 'Floor 2 • Aisle B-08',
        status: 'Pending',
        timestamp: now - 1000 * 60 * 14
      }
    ];

    return {
      lang: 'en',
      products,
      bottoms,
      cart: [],
      scans: initialScans,
      orders: initialOrders,
      trialRequests: initialTrial,
      lastScannedId: yellowTop?.id || products[0]?.id || null,
      skinTone: 'All',
      adminAuth: {
        user: 'admin',
        pass: 'smart2026',
        loggedIn: false
      }
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
          return Object.assign(makeDefaultState(), parsed);
        }
      }
    } catch (err) {
      console.warn('Could not load saved state, initializing fresh:', err);
    }
    return makeDefaultState();
  }

  let state = loadState();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Could not persist state to localStorage:', err);
    }
  }

  window.SmartStore = {
    TEAM: DEFAULT_TEAM,
    get() { return state; },
    save,
    reset() {
      state = makeDefaultState();
      save();
      return state;
    },
    setLang(lang) {
      state.lang = lang === 'ta' ? 'ta' : 'en';
      save();
    },
    getProductById(id) {
      return state.products.find(p => p.id === id) || state.bottoms.find(b => b.id === id) || null;
    },
    findByQRPayload(rawPayload) {
      const q = String(rawPayload || '').trim();
      if (!q) return null;
      const ql = q.toLowerCase();
      // Exact payload match on products
      let found = state.products.find(p => (p.qrPayload || '').toLowerCase() === ql);
      if (found) return { type: 'garment', item: found };
      // Exact match on ID or slug
      found = state.products.find(p => p.id.toLowerCase() === ql || (p.slug || '').toLowerCase() === ql);
      if (found) return { type: 'garment', item: found };
      // Encoded URL / filename match (handles %20 vs spaces)
      const decodedQ = (() => { try { return decodeURIComponent(ql); } catch { return ql; } })();
      found = state.products.find(p => {
        const pl = (p.qrPayload || '').toLowerCase();
        const dp = (() => { try { return decodeURIComponent(pl); } catch { return pl; } })();
        return decodedQ && (decodedQ === dp || dp.endsWith('/' + decodedQ) || decodedQ.endsWith(p.id.toLowerCase()));
      });
      if (found) return { type: 'garment', item: found };
      // Bottoms QR match
      const bFound = state.bottoms.find(b => (b.qrPayload || '').toLowerCase() === ql || b.id.toLowerCase() === ql);
      if (bFound) {
        // Show a matching top as context if someone scans a pant QR directly
        const pairedTop = state.products.find(p => (p.recommendedBottoms || []).includes(bFound.id)) || state.products[0];
        return { type: 'bottom', item: pairedTop, scannedBottom: bFound };
      }
      // Fuzzy name fallback
      found = state.products.find(p => p.name.toLowerCase().includes(decodedQ) || decodedQ.includes(p.name.toLowerCase()));
      if (found) return { type: 'garment', item: found };
      return null;
    },
    getMatchingBottoms(product) {
      const ids = product.recommendedBottoms || [];
      const list = ids.map(id => state.bottoms.find(b => b.id === id)).filter(Boolean);
      if (list.length >= 4) return list.slice(0, 4);
      const gender = product.category === 'girls' ? 'girls' : 'mens';
      const fallback = state.bottoms.filter(b => b.gender === gender && !ids.includes(b.id));
      return [...list, ...fallback].slice(0, 4);
    },
    recordScan(product, method) {
      state.lastScannedId = product.id;
      const entry = {
        id: 'SCN-' + (1001 + state.scans.length),
        itemId: product.id,
        itemName: product.name,
        method,
        matchedCount: 4,
        timestamp: Date.now()
      };
      state.scans.unshift(entry);
      save();
      return entry;
    },
    addToCart(itemObj) {
      const existing = state.cart.find(c => c.id === itemObj.id && c.size === itemObj.size);
      if (existing) {
        existing.qty += (itemObj.qty || 1);
      } else {
        state.cart.push({
          id: itemObj.id,
          name: itemObj.name,
          image: itemObj.image,
          color: itemObj.color || '',
          size: itemObj.size || 'M',
          price: Number(itemObj.price),
          mrp: Number(itemObj.mrp || itemObj.price),
          hsn: itemObj.hsn || '6204',
          rack: itemObj.rack || '',
          qty: itemObj.qty || 1
        });
      }
      save();
    },
    updateCartQty(index, delta) {
      if (!state.cart[index]) return;
      state.cart[index].qty += delta;
      if (state.cart[index].qty <= 0) state.cart.splice(index, 1);
      save();
    },
    removeCartItem(index) {
      state.cart.splice(index, 1);
      save();
    },
    clearCart() {
      state.cart = [];
      save();
    },
    calcTotals(cartItems) {
      const list = cartItems || state.cart;
      const mrpTotal = list.reduce((s, i) => s + (i.mrp || i.price) * i.qty, 0);
      const subtotal = list.reduce((s, i) => s + i.price * i.qty, 0);
      const boutiqueSavings = Math.max(0, mrpTotal - subtotal);
      // Realistic Smart Combo Discount when buying 2+ items
      const comboDiscount = list.reduce((s, i) => s + i.qty, 0) >= 2 ? Math.round(subtotal * 0.06) : 0;
      const taxable = Math.max(0, subtotal - comboDiscount);
      // Indian Apparel GST: 5% up to ₹1000 per piece, 12% above ₹1000 per piece
      const gst = list.reduce((s, i) => {
        const line = i.price * i.qty;
        const share = subtotal > 0 ? line * (taxable / subtotal) : 0;
        const rate = i.price > 1000 ? 0.12 : 0.05;
        return s + share * rate;
      }, 0);
      const gstRounded = Math.round(gst);
      const total = Math.round(taxable + gstRounded);
      return {
        itemCount: list.reduce((s, i) => s + i.qty, 0),
        mrpTotal,
        subtotal,
        boutiqueSavings,
        comboDiscount,
        taxable,
        gst: gstRounded,
        total,
        totalSavings: boutiqueSavings + comboDiscount
      };
    },
    createOrder(payload) {
      const totals = this.calcTotals();
      const order = {
        invoiceNo: 'ST-INV-2026-' + (101 + state.orders.length),
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        deliveryMode: payload.deliveryMode,
        paymentMethod: payload.paymentMethod,
        paymentRef: payload.paymentRef,
        items: JSON.parse(JSON.stringify(state.cart)),
        subtotal: totals.subtotal,
        discount: totals.comboDiscount,
        gst: totals.gst,
        total: totals.total,
        timestamp: Date.now(),
        status: payload.status || 'Paid'
      };
      state.orders.unshift(order);
      state.cart = [];
      save();
      return order;
    },
    addTrialRequest(item, size, roomNo) {
      const req = {
        id: 'TR-' + (201 + state.trialRequests.length),
        roomNo: roomNo || 'Trial Room 1',
        itemId: item.id,
        itemName: item.name,
        size: size || (item.sizes ? item.sizes[1] : 'M'),
        rack: item.rack || 'Main Floor',
        status: 'Pending',
        timestamp: Date.now()
      };
      state.trialRequests.unshift(req);
      save();
      return req;
    },
    markTrialDelivered(id) {
      const req = state.trialRequests.find(r => r.id === id);
      if (req) {
        req.status = 'Delivered';
        save();
      }
    },
    addProduct(prod) {
      state.products.unshift(prod);
      save();
      return prod;
    },
    updateProductField(id, field, value) {
      const p = state.products.find(x => x.id === id);
      if (p) {
        p[field] = value;
        save();
      }
    },
    deleteProduct(id) {
      state.products = state.products.filter(x => x.id !== id);
      save();
    },
    exportJSON() {
      return JSON.stringify(state, null, 2);
    },
    importJSON(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !Array.isArray(parsed.products)) throw new Error('Invalid Smart Textiles backup file.');
      state = Object.assign(makeDefaultState(), parsed);
      save();
      return state;
    }
  };
})();
