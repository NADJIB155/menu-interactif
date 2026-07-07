# Swedish House — Next.js Rebuild Worklog

Original project: Vite + React + Firebase café ordering system (client menu + kitchen KDS dashboard).
Rebuilding as Next.js 16 + Prisma (SQLite) + shadcn/ui, applying all 14 review fixes.

---
Task ID: 1
Agent: main (orchestrator)
Task: Analyze uploaded Vite/React/Firebase project and plan the Next.js rebuild with all review fixes applied.

Work Log:
- Extracted uploaded zip to /home/z/my-project/upload/extracted/app
- Read firebase.ts (hardcoded creds, products, Order/Product types, createOrder/updateOrderStatus/listenToOrders/listenToAllActiveOrders)
- Read App.tsx (landing screen with client/kitchen mode selection, footer "Swedish House © 2025")
- Read ClientMenu.tsx (categories incl. empty "pet", hardcoded tableId="Table 12", handleOrder only console.error on failure, manual HH:mm time string)
- Read KitchenDashboard.tsx (real-time listener on ["new","prep"], history tab is "Fonctionnalité à venir" placeholder, no done-order data source)
- Read useCart.ts, vite.config.ts (inspectAttr dev plugin), tailwind.config.js (CommonJS module.exports)
- Inspected current Next.js scaffold: Tailwind 4, full shadcn/ui set, radix-toast Toaster, Prisma+SQLite, TanStack Query available, dev server running on :3000

Stage Summary:
- Decided architecture: single `/` route (per constraint) with client-side view switching (landing → client menu / kitchen KDS). API routes under /api/orders, /api/orders/[id], /api/orders/history, /api/staff/verify.
- DB: Prisma Order model; items stored as JSON string (SQLite has no list type). No separate `time` field — derive from createdAt (fix #8).
- Fix mapping finalized: env-var staff PIN (fix #1/#2 adapted), N/A vite plugin (fix #3), add pet products (fix #4), 2026 copyright (fix #5), table-selection screen (fix #6), error toast on order failure (fix #7), remove unused exports (fix #9), history API for done orders (fix #10), accurate Product union (fix #11), QR code gen in settings (fix #12), staff PIN gate on kitchen (fix #13), Tailwind 4 ESM-native (fix #14).
- Will generate product images via image-generation skill in parallel.

---
Task ID: 6
Agent: image-generation
Task: Generate 9 product images for the "Swedish House" café ordering app using the z-ai CLI image-generation tool, saved as 1024x1024 PNGs in /home/z/my-project/public/products/.

Work Log:
- Created /home/z/my-project/public/products/ (mkdir -p).
- Verified z-ai CLI is installed at /usr/local/bin/z-ai; confirmed `z-ai image -p "..." -o "..." -s 1024x1024` syntax via `z-ai image --help`.
- First attempt ran 3 images in parallel using relative `-o "./name.png"` paths inside `( ... ) &` subshells after a `cd` — this caused two issues: (1) the `cd` did not propagate to the parallel subshells (only to the first compound), so princess-cake.png and cardamom-bun.png were saved to /home/z/my-project/ root instead of products/; (2) the third concurrent call (kanelbulle) hit HTTP 429 "Too many requests".
- Fixed by: moving the two misplaced PNGs into public/products/; switching to absolute output paths; running calls sequentially with a 3s sleep between each to avoid rate limiting.
- Generated all 9 images successfully via sequential `z-ai image` calls with absolute `-o` paths and 1024x1024 size.
- Final `ls -la /home/z/my-project/public/products/` confirms all 9 PNGs present, sizes ranging 79 KB – 153 KB (all well above the 10 KB minimum).

Stage Summary:
- 9/9 product images generated successfully into /home/z/my-project/public/products/:
  - kanelbulle.png       (135,526 bytes)  — required one retry after initial 429
  - princess-cake.png    (124,222 bytes)
  - cardamom-bun.png     (149,727 bytes)
  - fika-coffee.png      (124,646 bytes)
  - oat-latte.png        ( 79,762 bytes)
  - salmon-toast.png     (152,715 bytes)
  - meatballs.png        (130,395 bytes)
  - dog-biscuits.png     (106,383 bytes)
  - pupcake.png          ( 82,109 bytes)
- No failures. All images use the exact filenames specified in the task brief, 1024x1024, ready to be referenced by the Next.js app under `/products/<name>.png`.
- Did not modify any other project files (no Next.js source touched). App can fall back gracefully if any image is missing, but none are missing.
- Note for orchestrator: image generation tool has a strict concurrency limit (~2 simultaneous requests triggers 429). Future bulk generation should use sequential calls or limit to 2 parallel.

---
Task ID: 2-5 (sequential, built by main orchestrator)
Agent: main (orchestrator)
Task: Build the full Next.js app — Prisma schema, lib layer, API routes, and the single-page UI (landing + client menu + kitchen KDS).

Work Log:
- Prisma schema (prisma/schema.prisma): Order model with tableId, status (string, validated in API), itemsJson (JSON string — SQLite has no list), total, note, createdAt, updatedAt. Ran `bun run db:push` successfully.
- Added STAFF_PIN=2468 to .env (fix #1/#13 — secret lives in env, not code).
- Lib layer (src/lib/): types.ts (Order/OrderItem/Product/OrderStatus unions), products.ts (9 products incl. 2 pet items — fix #4/#11), orders.ts (server-side validation = "security rules" fix #2: status enum, tableId, non-empty items, qty/price bounds, re-prices from trusted catalog), staff.ts (HMAC token issue/verify, constant-time PIN compare — fix #13), format.ts (formatOrderTime/relativeSince derived from createdAt — fix #8).
- API routes (src/app/api/): orders/route.ts (GET active, POST create w/ validation + catalog re-pricing), orders/[id]/route.ts (PATCH status, staff-token gated), orders/history/route.ts (GET done, staff-token gated — fix #10), staff/verify/route.ts (POST PIN → HMAC token).
- Frontend (src/components/swedish/): use-cart.ts (id-keyed cart + localStorage persist), use-staff-auth.ts (PIN verify + sessionStorage token + authedFetch helper), use-orders.ts (polling hooks every 4s/8s, focus re-fetch), landing.tsx (mode picker, sticky footer "© 2026" — fix #5), client-menu.tsx (table-picker screen fix #6, 4 categories, product cards w/ images, sticky cart bar, cart sheet w/ note, success + error toast fix #7), kitchen-dashboard.tsx (PIN gate fix #13, counters, New/Prep/Ready columns, audio chime, History tab populated fix #10, Settings tab w/ QR generator fix #12 + sound toggle + logout).
- page.tsx: single-route orchestrator switching landing/client/kitchen in client state; reads ?table= param on entering client mode (fix #6).
- Updated layout.tsx metadata (Swedish House), globals.css (scrollbar-hide utility), eslint.config.mjs (ignore upload/** and mini-services/**).
- Installed qrcode.react for the QR generator (fix #12).

Verification (curl):
- GET /api/orders → {orders:[]}; POST creates order, re-prices from catalog (Kanelbulle 350, Fika Coffee 400), total=1100, note stored.
- PATCH without token → 401; wrong PIN → 401; correct PIN 2468 → HMAC token; PATCH with token → status prep→done (200).
- History without token → 401; with token → lists done order.
- Validation: empty items → 400 "La commande doit contenir au moins un article."; invalid status → 400; missing tableId → 400.
- `bun run lint` passes clean (0 errors). Dev server HTTP 200 on /.

Stage Summary:
- All 14 review fixes mapped & implemented (3 are N/A in the Next.js stack: #1 Firebase creds, #3 vite plugin, #14 Tailwind CommonJS — Next.js uses Tailwind 4 ESM-native config + env-var secrets).
- Backend fully verified via curl. Ready for Agent Browser end-to-end UI verification.

---
Task ID: 8
Agent: main (orchestrator)
Task: Agent Browser end-to-end self-verification of the full Swedish House flow.

Work Log:
- Opened / at mobile viewport (390x844). Landing renders: "SWEDISH HOUSE" h1, two mode cards, PIN badge on kitchen card, "Mode Démo" info box.
- Verified footer text = "Swedish House © 2026 — Built with Next.js & Prisma" (fix #5).
- Clicked "Application Client" → Table Picker screen rendered (fix #6): "Votre table", numeric input, 8 quick-pick buttons, disabled Continuer.
- Picked Table 6 → menu loaded with 4 category tabs showing counts Pâtisseries 3 / Cafés 2 / Salé 2 / Pet 2 (fix #4: Pet no longer empty). Table badge shows "Table 6".
- Clicked Pet tab → Croquettes Fika + Pupcake render (fix #4 confirmed). Added Pupcake (300 DZD).
- Switched to Salé, added Köttbullar (850 DZD). Sticky cart bar appeared: "2 articles · 1 150 DZD".
- Opened cart sheet → both items, note textbox. Filled note "Sans oignon svp", clicked "Envoyer la commande".
- Success toast rendered: "Commande envoyée ! Table 6 — la cuisine a reçu votre commande." (fix #7). No console errors.
- Verified backend: GET /api/orders returned the order (Table 6, items re-priced from catalog, total 1150, note preserved, status new).
- Returned to landing, clicked "Tableau de Bord Cuisine" → PIN gate (fix #13).
- Entered wrong PIN 1111 → "PIN incorrect." error shown. Entered correct PIN 2468 → unlocked.
- Kitchen dashboard rendered; the Table 6 order appeared under "Nouveaux tickets" (4s polling). Ticket showed note "📝 Sans oignon svp", order time "22:26" derived from createdAt (fix #8), "Il y a 1 min", items 1× Pupcake / 1× Köttbullar.
- Advanced pipeline: Préparer (→ En préparation) → Prêt (→ Prêts à servir) → Terminer (→ done). Each transition reflected within one poll cycle.
- Clicked History tab → "1 commande terminée — Table 6, 2 articles · Pupcake, Köttbullar, 1 150 DZD, 22:27" (fix #10: history now has a real data source).
- Clicked Settings tab → "Alerte sonore" toggle, "QR Code de table" section with URL http://localhost:3000/?table=1, "Copier le lien", "Session staff" + "Verrouiller la cuisine".
- Changed table input to 12 → URL updated to /?table=12, QRCodeSVG re-rendered (verified viewBox "0 0 29 29", crispEdges path, real finder patterns) (fix #12). Clicked copy → "Copié" feedback.
- Clicked "Verrouiller la cuisine" → returned to PIN gate (logout works).
- Sticky footer: at viewport 390x1200 (content shorter than viewport) footer.bottom=1200=viewportHeight, bodyHeight=1200 → sticks to bottom, no floating gap. At 390x844 (content overflows) footer pushes down naturally.
- Desktop (1440x900): mode card width 448px (max-w-md), centered → responsive layout confirmed.
- Console: zero errors across the entire session (only React DevTools info + HMR connected).

Stage Summary:
- FULL GOLDEN PATH VERIFIED in-browser: landing → table picker → menu (incl. populated Pet) → cart → order w/ note → success toast → kitchen PIN gate (wrong rejected, correct accepted) → live order ticket → status pipeline new→prep→ready→done → History populated → Settings QR generator + sound toggle + logout.
- Sticky footer, responsiveness, and error-free console all confirmed.
- Cleaned demo order; DB starts empty for the user. `bun run lint` passes clean. Dev server HTTP 200.
- All 14 review fixes addressed (11 actively implemented, 3 N/A in the Next.js+Prisma stack and explained).
