# 🍳 Dapur Panas

**A mobile-first breakfast pre-order system for a home-based food business.**

**Live:** [dapur-panas.netlify.app](https://dapur-panas.netlify.app)

My mom sells breakfast (nasi lemak, roti canai, kuih) to neighbours through "open orders" posted in housing-area WhatsApp groups. Orders used to arrive as scattered chat messages and were copied by hand into a notebook, which made it easy to miss orders, miscount quantities, and lose track of who had paid.

Dapur Panas replaces that process. Customers order from a link on their phone, and my mom manages everything from a simple admin dashboard, from the menu to cooking quantities to payments and deliveries.

---

## ✨ Features

### For customers
- **Order without an account.** Open the link, pick items, fill in name and phone, and submit.
- **Live stock.** Items with a quantity limit show how many are left and are marked *Habis* (sold out) when they run out.
- **Pickup or delivery**, with an automatic delivery fee.
- **DuitNow QR payment** with step-by-step instructions, the order number to use as payment reference, and in-app receipt upload.
- **WhatsApp confirmation.** One tap opens a pre-filled WhatsApp message with the order summary.

### For the admin (my mom)
- **Dashboard** for the current session: total orders, sales, unpaid and uncollected counts.
- **Order sessions.** Create a session for a given day with its menu, prices, stock limits, delivery fee and closing time. Only one session can be open at a time.
- **Cooking list.** Total quantity per menu item, in large numbers, refreshed automatically every 30 seconds.
- **Order list** with filters (all, unpaid, uncollected, to deliver). Mark orders as paid and collected/delivered, view uploaded receipts, and open a delivery address in Google Maps.
- **Menu management.** Add and edit menu items with photos, and hide items instead of deleting them so past orders stay intact.

---

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| Frontend | [Next.js 16](https://nextjs.org) (App Router, Cache Components), React, TypeScript |
| Styling | Tailwind CSS v4 |
| Backend | [Supabase](https://supabase.com): PostgreSQL, Auth, Storage |
| Business logic | PostgreSQL functions (PL/pgSQL) |
| Hosting | [Netlify](https://netlify.com) (deploys on every push to `main`) |
| Automation | GitHub Actions (scheduled job keeps the free Supabase project active) |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    C["Customer phone"] -->|order, upload receipt| N["Next.js app on Netlify"]
    A["Admin phone"] -->|login, manage| N
    N -->|"RPC: get_open_menu, place_order, attach_receipt"| DB[("Supabase PostgreSQL")]
    N -->|admin queries, RLS enforced| DB
    N -->|receipts, menu photos| S[("Supabase Storage")]
    C -.->|confirmation message| W["WhatsApp"]
    G["GitHub Actions (every 2 days)"] -.->|keep-alive ping| DB
```

Customers never read or write tables directly. They can only call a small set of database functions, while admin pages query tables directly and are filtered by Row Level Security.

---

## 🔒 Security design

Security is enforced **in the database**, not just in the UI:

- **Row Level Security** is enabled on every table. Anonymous users have no direct table access, and only accounts listed in the `admins` table can read orders and customer details.
- **Security-definer functions** form the only public API:
  - `get_open_menu()` returns only the currently open session and its items.
  - `place_order(...)` validates everything server-side. It locks the session row to prevent overselling, checks the closing time and remaining stock, validates the phone number, limits each phone number to 3 orders per session, and generates order numbers (`A001`, `A002`, …).
  - `attach_receipt(...)` links an uploaded receipt to an order.
- **Private receipt storage.** Payment receipts go to a private bucket (images only, max 5 MB), and admins view them through short-lived signed URLs.
- **No secrets in the client.** The browser only uses Supabase's publishable key, which is designed to be public. Data access is controlled by RLS.
- The client-side admin route guard is for user experience only. The real protection is RLS.

**Payment verification note:** receipt images can be faked, so payments are marked as paid manually after checking the bank app. Customers are asked to put their order number in the transfer reference to make this easy.

---

## 🗄️ Database

| Table | Purpose |
|---|---|
| `menu_items` | Master menu (name, description, default price, photo, active flag) |
| `order_sessions` | One "open order" period (title, date, closing time, delivery fee, status) |
| `session_items` | Menu items offered in a session, with the session price and optional stock limit |
| `orders` | Customer orders (order number, contact, pickup/delivery, payment method, paid/collected status) |
| `order_items` | Line items of each order |
| `admins` | Supabase Auth users allowed into the admin dashboard |

The full schema, functions, policies and storage setup are in [`supabase/schema.sql`](supabase/schema.sql).

---

## 🚀 Running locally

**Requirements:** Node.js and a free Supabase project.

1. **Clone and install**
   ```bash
   git clone https://github.com/MrKai72-arch/dapur-panas.git
   cd dapur-panas
   npm install
   ```

2. **Set up the database.** In the Supabase dashboard, open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).

3. **Create an admin.** In **Authentication → Users**, add a user, then run:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

4. **Environment variables.** Create `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   NEXT_PUBLIC_WHATSAPP_NUMBER=60123456789
   ```

5. **Start the dev server**
   ```bash
   npm run dev
   ```
   Customer page: `http://localhost:3000`. Admin: `http://localhost:3000/admin`.

6. **Payment QR.** Replace `public/duitnow-qr.png` with your own DuitNow QR.

### Deployment
The app is deployed on Netlify with zero configuration. The three environment variables above are set in the Netlify project settings.

### Keep-alive
Free Supabase projects pause after a week of inactivity. [`.github/workflows/keep-supabase-alive.yml`](.github/workflows/keep-supabase-alive.yml) calls the public menu function every two days. It needs two repository secrets: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

---

## 🗺️ Roadmap

- [ ] New-order notifications for the admin
- [ ] Printable / PDF cooking and delivery lists
- [ ] Monthly sales report
- [ ] Auto-fill details for returning customers
- [ ] Automatic image resizing on upload
- [ ] Let customers replace an uploaded receipt
- [ ] Automatic cleanup of old receipts
- [ ] Optional payment gateway integration (e.g. Billplz / ToyyibPay)

---

## 👤 Author

**Muhammad Hariz Mirza** · Computer Science (Artificial Intelligence) student, Universiti Pertahanan Nasional Malaysia (UPNM)

GitHub: [@MrKai72-arch](https://github.com/MrKai72-arch)

Built for my mom's breakfast business. 🍛