from rest_framework.test import APITestCase
from uuid import uuid4
from apps.accounts.models import User
from apps.catalog.models import Category, Product, ProductVariant
from apps.payments.models import Payment
from .models import Order, WhatsAppRequest


class WhatsAppRevenueTest(APITestCase):
    def test_confirm_once_and_count_only_collected_payment(self):
        admin = User.objects.create_superuser('admin@example.invalid', 'test-only')
        category = Category.objects.create(name='Spices', slug='spices')
        product = Product.objects.create(category=category, name='Chilli', slug='chilli', base_price=60)
        pack = ProductVariant.objects.create(product=product, name='100 g', price=60, stock=4)
        reference = uuid4()
        WhatsAppRequest.objects.create(reference=reference, name='Example', phone='9000000000', address='Test address',
                                      lines=[dict(slug=product.slug, name=product.name, pack=pack.name, quantity=2, price='60')])
        self.client.force_authenticate(admin)
        url = f'/api/orders/whatsapp/{reference}/'
        first = self.client.patch(url, {'status': 'CONFIRMED'})
        self.assertEqual(first.status_code, 200)
        self.assertEqual(self.client.patch(url, {'status': 'CONFIRMED'}).data, first.data)
        self.assertEqual(Order.objects.count(), 1)
        pack.refresh_from_db()
        self.assertEqual(pack.stock, 2)
        analytics = '/api/orders/analytics/'
        self.assertEqual(self.client.get(analytics).data['summary']['total_revenue'], 0)
        Payment.objects.filter(order_id=reference).update(current_status='COLLECTED')
        self.assertEqual(self.client.get(analytics).data['summary']['total_revenue'], 120)
