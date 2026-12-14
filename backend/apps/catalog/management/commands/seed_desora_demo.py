from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.catalog.models import Category, Product, ProductVariant
from apps.serviceability.models import ServiceablePostalCode


COLLECTION = (
    ('Chilli Powder', 'Everyday Spices', 'Bold colour and a bright, warming kick.', 60),
    ('Turmeric Powder', 'Everyday Spices', 'Golden colour for everyday cooking.', 58),
    ('Coriander Powder', 'Everyday Spices', 'Earthy, citrusy aroma.', 55),
    ('Garam Masala', 'Traditional Masalas', 'A warming blend of aromatic spices.', 120),
    ('Chicken Kabab Powder', 'Chicken Masalas', 'A fragrant blend for kebabs and marinades.', 90),
    ('Fish Fry Masala Powder', 'Fish Masalas', 'A punchy blend for pan-fried fish.', 95),
)


class Command(BaseCommand):
    help = 'Add illustrative Desora catalog, packs and a test delivery PIN to a local database.'

    @transaction.atomic
    def handle(self, **options):
        if not settings.DEBUG:
            raise CommandError('Example data can only be loaded in development.')
        for name, category_name, description, price in COLLECTION:
            category, _ = Category.objects.get_or_create(
                slug=slugify(category_name), defaults={'name': category_name},
            )
            product, created = Product.objects.get_or_create(
                slug=slugify(name),
                defaults={'name': name, 'category': category, 'description': description,
                          'base_price': price, 'stock': 0, 'is_featured': True},
            )
            if not created:
                continue
            for weight, multiplier in ((100, '1'), (250, '2.25'), (500, '4.25'), (1000, '8')):
                pack_price = (Decimal(price) * Decimal(multiplier)).quantize(Decimal('0.01'))
                ProductVariant.objects.create(
                    product=product, name=f'{weight} g' if weight < 1000 else '1 kg',
                    sku=f'{slugify(name)}-{weight}', price=pack_price,
                    wholesale_price=(pack_price * Decimal('0.80')).quantize(Decimal('0.01')),
                    stock=30, sort_order=weight,
                )
        ServiceablePostalCode.objects.get_or_create(
            postal_code='560001',
            defaults={'area_name': 'Bengaluru', 'district': 'Bengaluru Urban',
                      'state': 'Karnataka', 'estimated_delivery_days': 3},
        )
        self.stdout.write(self.style.SUCCESS('Example catalog ready. Test checkout PIN 560001.'))
