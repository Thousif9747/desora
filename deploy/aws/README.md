# Desora on AWS: single-server setup

Status: deployment files prepared locally. No AWS account, resources or live
deployment have been created by this change.

## Account and cost

Create your own account at https://aws.amazon.com/free/ and complete identity,
payment-method and phone verification in AWS. Choose the Free plan if available.
Review the credit balance and expiry shown in Billing before launching anything.
New-account Free Tier is credit-based and time-limited, not permanent free hosting.
Enable MFA on the root account and use an administrator identity for daily work.
Never send access keys, root credentials or payment details in chat.

Set budget/credit notifications before launch. Notifications do not cap spending.
Compute, public IPv4, disk storage, snapshots and data transfer can consume credits
or incur charges according to your account plan. Do not add a load balancer, NAT
gateway or managed database without reviewing their separate costs.

## Architecture

One EC2 Linux machine runs Caddy HTTPS, the React frontend with Nginx, Django with
Gunicorn, PostgreSQL and Redis through Docker Compose. Database, uploads, static
files and certificates have persistent Docker volumes. Only Caddy exposes public
ports 80/443; PostgreSQL, Redis and Django do not expose host ports. The existing
web port 8080 is bound only to loopback. This keeps frontend and API on one origin.
The standalone Vercel frontend-only build remains available via vercel.json.

This is a small initial deployment, with a single point of failure. Test capacity
and establish backups before taking real orders. It is not a high-availability
deployment. Select instance type and disk size after reviewing Free Tier eligibility
and available memory; building the frontend on the instance also uses memory.

## Server steps

1. Launch an eligible EC2 instance in your chosen AWS region. Restrict SSH to your
   own IP. Allow inbound HTTP/HTTPS. Do not expose database/Redis ports.
2. Install Docker Engine and the Compose plugin using Docker's official Linux
   installation guide. Clone this repository on the server.
3. Point a domain's DNS record to the server. A public domain is required for the
   automatic certificate configuration supplied here. Account for public IP changes
   when restarting an instance. Do not add an Elastic IP without reviewing costs.
4. From the repository root, copy deploy/aws/.env.example to .env and restrict
   its permissions with `chmod 600 .env`. Fill every required value, including the
   real domain, your approved tax rate, and separate strong random secrets.
   Generate a Django key with `python3 -c "import secrets; print(secrets.token_urlsafe(64))"`.
   Run that privately on the server; never commit the output.
5. Review configuration privately with `docker compose -f compose.yaml -f compose.aws.yaml config --quiet`.
   Do not publish full rendered config; it contains secrets.
6. Start with `docker compose -f compose.yaml -f compose.aws.yaml up -d --build`.
7. Create your admin interactively with
   `docker compose -f compose.yaml -f compose.aws.yaml exec backend python manage.py createsuperuser`.
8. Visit https://YOUR_DOMAIN/login for React admin or /django-admin/ for Django
   operations. Keep admin authentication enabled. Publish genuine products, prices,
   stock and delivery areas in admin. Do not run seed_desora_demo in production.

## Verify before launch

Check `docker compose -f compose.yaml -f compose.aws.yaml ps` and the backend/edge
logs. Run `docker compose -f compose.yaml -f compose.aws.yaml exec backend python manage.py check --deploy`.
Verify HTTPS, admin login, product editing, image upload, persisted data after a
container restart, storefront availability and WhatsApp order messages. Live mode
reads published database products instead of the indicative static catalog.
Guest ordering continues through WhatsApp; it does not automatically create a
database order. Admin operations depend on the endpoint implementation and must be
checked against real workflows before claiming every feature is production-ready.

## Backups and updates

Back up PostgreSQL with pg_dump and the media volume to a separate protected
destination, and test restoring them. Apply OS/container updates regularly. Docker
volumes survive container replacement, but are not backups and do not protect
against instance/disk deletion. Never run `docker compose down -v` on live data.
Review storage, traffic and credits regularly. Move to an appropriately funded
production architecture before credits or the Free plan expire.
