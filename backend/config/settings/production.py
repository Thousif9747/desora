from .base import *

DEBUG = False
if config('DESORA_ADMIN_GATEWAY', default=False, cast=bool):
    MIDDLEWARE = [*MIDDLEWARE, 'config.gateway.AdminGateway']
SECRET_KEY = config('DJANGO_SECRET_KEY')
DESORA_INCLUSIVE_GST_PERCENT = config('DESORA_INCLUSIVE_GST_PERCENT', cast=Decimal)
if not Decimal('0') <= DESORA_INCLUSIVE_GST_PERCENT <= Decimal('100'):
    raise ValueError('DESORA_INCLUSIVE_GST_PERCENT must be between 0 and 100.')
ALLOWED_HOSTS = [
    host.strip()
    for host in config('DJANGO_ALLOWED_HOSTS', default='').split(',')
    if host.strip()
]
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in config('CORS_ALLOWED_ORIGINS', default='').split(',')
    if origin.strip()
]

CSRF_TRUSTED_ORIGINS = [
    origin.strip() for origin in config('CSRF_TRUSTED_ORIGINS', default='').split(',')
    if origin.strip()
]

# Nginx terminates TLS and forwards the original scheme in this header.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_BROWSER_XSS_FILTER = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
X_FRAME_OPTIONS = 'DENY'

# Ensure static files go to the volume-mounted location
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_ROOT = config('MEDIA_ROOT', default=BASE_DIR / 'media')
