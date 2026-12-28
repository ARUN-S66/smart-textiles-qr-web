# Smart Textiles — QR Dress Matching, Rate Card & Billing Web App

Final Year CSE Engineering Project (Applied Design Thinking)

## என்னென்ன உள்ளது? (Features)
1. **Live Camera QR Scanner & Image Upload Decoder** (`jsQR` — works offline!)
2. **All 50 Real Project QR Codes Preloaded** (`assets/qr/`):
   - 16 Girls & Women Tops / T-Shirts
   - 21 Men's Plain Cotton Shirts
   - 13 Men's Printed & Checked Shirts
3. **Flagship Yellow Top → 4 Matching Pants View**:
   - Instant display of 4 harmonized matching pants with rack/aisle location, live size stock, and match % score
   - **AI Skin Tone Compatibility Filter** (Fair/Cool, Wheatish/Warm, Medium/Autumn, Deep/Rich)
   - Individual & Combo **Rate Card** with MRP, Boutique Discount, 6% Combo Offer, and Apparel GST (5% / 12%)
   - **Send to Trial Room** button
4. **Shopping Cart & Express Billing**:
   - **GPay / PhonePe / Paytm / BHIM UPI** (live dynamic UPI QR code)
   - **Net Banking** (HDFC, SBI, ICICI, Indian Bank, Axis, KVB)
   - **Debit / Credit Card** & **Pay at Store Counter / COD**
   - **Printable GST Tax Invoice** with exit pickup QR
5. **Owner / Admin Login & Analytics (`admin` / `smart2026`)**:
   - Live Total QR Scans, Unique Items Scanned, Orders Completed, Revenue (₹)
   - Most Scanned Garments bar chart & Recent Scan Activity log
   - Trial Room delivery queue
   - **Future Updation**: Add new dresses anytime (auto-generates unique downloadable QR tag!), edit prices inline, delete items, and **Export / Import JSON Backup**!
6. **Bilingual Switch (`EN | தமிழ்`)** in the top header.

## எப்படி Run செய்வது? (How to Run Step-by-Step)
1. இந்த ஃபோல்டரை VS Code-இல் திறக்கவும் (`smart-qr-project`).
2. `index.html` ஃபைலை **Right Click → Open with Live Server** கிளிக் செய்யவும்.
   - அல்லது Terminal-இல்: `python3 -m http.server 8080` என அடித்து, Browser-இல் `http://localhost:8080` திறக்கவும்.
3. **Admin Login**: Username = `admin`, Password = `smart2026`.

## File Structure
- `index.html` — All 7 interactive pages
- `css/styles.css` — Modern boutique theme (Silk Ivory, Royal Maroon, Zari Gold)
- `js/store.js` — Persistent `localStorage` store (scans, cart, orders, CRUD, JSON backup)
- `js/app.js` — QR scanner, upload decoder, matching engine, billing & admin dashboard
- `data/catalog.js` — All 50 exact decoded QR payloads + 10 matching bottoms
- `data/i18n.js` — English & Tamil labels
- `vendor/jsQR.js` & `vendor/qrcode.js` — Offline QR libraries
- `assets/qr/` — All 50 real QR code PNG images from your zip
- `assets/images/` — Studio garment photography
