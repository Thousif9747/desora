# Desora Spices

React storefront and administration with a Django API. The admin is adapted from
RJ Agrimart revision `6edf896074a729f88a800e69b048b83630afb71a`.

## Run locally

Use Python 3.12 and Node.js 22. From the project root in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe backend/manage.py migrate
.\.venv\Scripts\python.exe backend/manage.py seed_desora_demo
.\.venv\Scripts\python.exe backend/manage.py createsuperuser
.\.venv\Scripts\python.exe backend/manage.py runserver 127.0.0.1:8000
```

In another PowerShell window:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the [storefront](http://127.0.0.1:5173/), [React admin](http://127.0.0.1:5173/admin),
or [Django operations admin](http://127.0.0.1:5173/django-admin/).
The optional demo seed adds six spices, sample prices, and PIN 560001 for local
checkout. Development email goes to the Django console by default.

## Operations

- Use the React admin to manage product availability, orders, users, offers, returns and reporting.
- In the Django operations admin, review retailer applications and download their business proof. Approved accounts get configured wholesale prices. Manage variant prices, lot records, and delivery PINs there.
- For batch-managed packs, keep the variant's stock and its current batch quantities aligned when receiving inventory. Checkout allocates valid lots in best-before order. Cancelling a reserved order restores its stock and allocation quantities.
- Publish recipe articles in the Django admin and manage promotional images in the React admin under Advertisements.
- Add a coupon in Offers with a code, date window, and eligibility rules. Payment in the storefront is cash on delivery.

## Checks

```powershell
.\.venv\Scripts\python.exe backend/manage.py test apps
Set-Location frontend
npm run build
```

## Deployment

The Docker Compose configuration runs isolated PostgreSQL, Redis, Django and Nginx.
Copy [.env.example](.env.example) to `.env` and configure the Desora database
password, Django secret, host, trusted HTTPS origin, SMTP, and approved inclusive
GST rate. Run `docker compose up -d --build` on the deployment host. Configure the
host's TLS reverse proxy for the chosen domain to forward HTTPS traffic to
`127.0.0.1:8080` with the original Host header and `X-Forwarded-Proto: https`.

Create the first admin with `docker compose exec backend python manage.py createsuperuser`.
Set up production products, prices, labels, inventory, delivery areas and
customer-facing policies using approved Desora information. Online gateway
payments, production SMTP delivery and public deployment require setup.

### Launch checklist

- Supply final product artwork, packaging details, ingredients and allergens, inventory, and retail and wholesale prices.
- Confirm delivery zones, fees, GST handling, invoice details, contact information, and customer policies.
- Configure and test transactional email and the approved online payment gateway with separate Desora merchant credentials.
- Validate the container deployment, backups, HTTPS, and production order and refund workflows before enabling public traffic.

## Local development progress

Saved customer addresses can be added, edited and removed under /account/addresses
and selected during checkout. Approved retailers can use /wholesale/dashboard for
bulk pack ordering and quotation requests. Staff respond to quotations through
Django admin. These changes are saved in this workspace for the next Git stage.

The full brief still requires expanded reports and exports, staff permissions and
audit logs, complete SEO, final customer policies, and the approved payment
gateway integration. Production contact details, tax and product information,
merchant credentials and hosting details must be supplied before launch.

WhatsApp orders use +91 9986835474, configured through VITE_WHATSAPP_NUMBER in frontend/.env.local. Customers review their product and delivery details before opening WhatsApp from the cart.

Customer sign-in is removed from storefront navigation. Guest customers prepare product orders and delivery details in WhatsApp. Admin authentication remains at /login. Existing customer account URLs redirect to the cart or contact page.

## Vercel frontend deployment

Set the Vercel Root Directory to `frontend`. Vercel reads `frontend/vercel.json`
and runs `npm ci` beside the lockfile. It publishes `dist` in static storefront mode.
The bundled catalog
contains the existing development prices and sample stock, awaiting approved
business data. Orders go to WhatsApp for confirmation. Product pages, cart and
wishlist work without Django. Admin and database functions run only in the
full-stack setup. To test the Vercel build locally in PowerShell,
set $env:VITE_STOREFRONT_MODE = "static" before npm --prefix frontend run build.
