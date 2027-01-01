# Dapur Panas

A breakfast pre-order website I built for my mom's home food business.

Live site: https://dapur-panas.netlify.app

## Background

My mom sells breakfast (nasi lemak, roti canai, kuih) to neighbours in our housing area. She used to post "open order" messages in the WhatsApp groups, then copy every reply into a notebook by hand. Orders got missed, quantities got mixed up, and it was hard to keep track of who had paid.

This project moves that whole process online. Customers register once, order from their phone, and collect points on every purchase. My mom manages sessions, menus, payments and deliveries from a small admin dashboard.

## Features

**Customers**

- Register and log in with email (with email confirmation and password reset)
- Name and phone number are saved to the profile and filled in automatically on the next order
- Menu shows remaining stock and marks items as sold out
- Pickup or delivery, with the delivery fee added automatically
- Pay with DuitNow QR and upload the receipt, or pay cash
- One-tap WhatsApp message to confirm the order
- Order history page
- Loyalty points: 1 point for every RM1 spent on food, credited once the payment is confirmed
- On redeem days set by the admin, selected menu items can be claimed with points

**Admin**

- Dashboard for the current session (orders, sales, unpaid, not yet collected)
- Create order sessions with their own menu, prices, stock limits, delivery fee and closing time
- Mark a session as a redeem day and set the point price for each item
- Cooking list with the total quantity per item, refreshed every 30 seconds
- Order list with filters, including a delivery list with a Google Maps link for each address
- Mark orders as paid and collected or delivered, and view uploaded receipts
- Menu management with photos
- Customer list with point balances and manual point adjustments (with a reason)

## Tech stack

- Next.js 16 (App Router) with TypeScript
- Tailwind CSS v4
- Supabase: PostgreSQL, Auth, Storage
- Netlify for hosting
- GitHub Actions for a daily job that keeps the free Supabase project from pausing
- Gmail SMTP for auth emails

## How it works

```mermaid
flowchart LR
    C["Customer"] -->|register, order, upload receipt| N["Next.js app (Netlify)"]
    A["Admin"] -->|manage sessions, orders, points| N
    N -->|Auth| AU["Supabase Auth"]
    N -->|RPC + queries, RLS enforced| DB[("PostgreSQL")]
    N -->|receipts, menu photos| S[("Supabase Storage")]
    AU -->|confirmation / reset emails| M["Gmail SMTP"]
    G["GitHub Actions (daily)"] -->|daily ping| DB
```

Most of the important logic lives in the database rather than in the frontend:

- `place_order()` runs as a single transaction. It locks the session row so two people can't buy the last item at the same time, checks the closing time, stock, phone format and point balance, limits each account to 3 orders per session, then creates the order and its items.
- Points are kept in a `point_ledger` table where every change is a row (`earn`, `redeem`, `adjust`). The balance is the sum of the rows, so there is always a record of where points came from.
- A trigger on `orders` adds points when an order is marked as paid and removes them if that is undone. A unique index stops the same order from earning points twice.
- Admin-only functions (`admin_list_customers`, `admin_adjust_points`) check `is_admin()` before doing anything.

## Security

- Row Level Security is on for every table. Customers can only read their own profile, orders and point history. Only accounts in the `admins` table can see everyone's orders.
- Customers never insert orders or points directly. They can only call specific security-definer functions.
- Customers can only update their own name and phone (column-level grant), so a user can't edit their points.
- Receipts are stored in a private bucket. A customer can only upload into the folder of their own order, and the admin views receipts through short-lived signed URLs.
- The browser only uses Supabase's publishable key. Access control is handled by RLS, not by hiding the key.
- The admin route guard in the frontend is only for navigation. The actual protection is in the database.

One limitation I'm aware of: a receipt image can be faked, so my mom still checks her bank app before marking an order as paid. Customers are asked to put their order number in the transfer reference to make that easier. An FPX payment gateway would remove this step, and it's the next thing I plan to add.

## Database

| Table | What it stores |
|---|---|
| `menu_items` | Master menu: name, description, default price, photo, active flag |
| `order_sessions` | Each open-order period: title, date, closing time, delivery fee, status, redeem day flag |
| `session_items` | Items sold in a session with the session price, stock limit and point price |
| `orders` | Orders linked to the customer account, with payment and collection status |
| `order_items` | Line items, including points used for redeemed items |
| `profiles` | Customer name and phone, created automatically on sign-up |
| `point_ledger` | Every point change with its reason |
| `admins` | Accounts allowed into the admin dashboard |
| `keep_alive` | Single row updated daily by GitHub Actions |

SQL files are in [`supabase/`](supabase). Run them in this order:

1. `schema.sql` – tables, functions, policies, storage buckets
2. `fasa_a_auth.sql` – customer accounts and profiles
3. `fasa_b_points.sql` – loyalty points
4. `keep_alive.sql` – keep-alive function

## Running locally

You need Node.js and a Supabase project (the free plan works).

```bash
git clone https://github.com/MrKai72-arch/dapur-panas.git
cd dapur-panas
npm install
```

1. Run the SQL files above in the Supabase SQL Editor.
2. Create an admin account in Authentication > Users, then:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
3. Set up custom SMTP in Supabase (Authentication > Emails). The built-in email service only sends to your own team, so sign-up emails won't reach customers without it.
4. In Authentication > URL Configuration, set the Site URL and add `http://localhost:3000/**` to the redirect URLs.
5. Create `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   NEXT_PUBLIC_WHATSAPP_NUMBER=60123456789
   ```
6. Start the dev server:
   ```bash
   npm run dev
   ```
   Customer site: `http://localhost:3000`, admin: `http://localhost:3000/admin`.
7. Replace `public/duitnow-qr.png` with your own DuitNow QR.

The keep-alive workflow in [`.github/workflows/keep-supabase-alive.yml`](.github/workflows/keep-supabase-alive.yml) needs two repository secrets: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

## Things I learned

- Supabase free projects pause after a week of low activity. My first keep-alive job only read data, and the project still got paused. Switching to a small write every day fixed it.
- Putting business rules in Postgres functions made the frontend much simpler and meant I didn't have to trust anything the browser sends.
- Supabase's default email service is only for testing. Real sign-ups need your own SMTP.

## Plans

- FPX payment through ToyyibPay so payments are confirmed automatically
- Notifications for new orders
- Printable cooking and delivery lists
- Monthly sales summary
- Resize images before upload
- Let customers replace a wrong receipt

## Author

Muhammad Hariz Mirza, Computer Science (Artificial Intelligence) student at Universiti Pertahanan Nasional Malaysia (UPNM).

GitHub: [@MrKai72-arch](https://github.com/MrKai72-arch)