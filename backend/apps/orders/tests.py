from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.payments.models import Payment
from .models import Order


class GstInclusiveOrderCreationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='inclusive-gst@example.com',
            password='test-password',
            phone='9999999999',
        )
        category = Category.objects.create(name='Threads', slug='threads')
        self.product = Product.objects.create(
            category=category,
            name='Silk Thread',
            slug='silk-thread',
            base_price=Decimal('320.00'),
            stock=5,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    @patch('apps.orders.views.check_postal_code_serviceability')
    def test_inclusive_price_is_order_and_payment_total(self, serviceability):
        serviceability.return_value = {
            'serviceable': True,
            'code': 'SERVICEABLE',
            'message': 'Delivery is available.',
        }

        response = self.client.post(
            '/api/orders/',
            {
                'payment_method': 'cod',
                'items': [{'product': str(self.product.id), 'quantity': 1}],
                'shipping_full_name': 'Test Customer',
                'shipping_phone': '9999999999',
                'shipping_address': '1 Market Road',
                'shipping_city': 'Bengaluru',
                'shipping_state': 'Karnataka',
                'shipping_postal_code': '560001',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201, response.data)
        order = Order.objects.get(id=response.data['id'])
        self.assertEqual(order.subtotal, Decimal('320.00'))
        self.assertEqual(order.total_amount, Decimal('320.00'))
        self.assertEqual(order.cgst_amount, Decimal('24.41'))
        self.assertEqual(order.sgst_amount, Decimal('24.41'))
        self.assertEqual(
            Payment.objects.get(order=order).expected_amount,
            Decimal('320.00'),
        )

class WholesaleCheckoutTests(TestCase):
    def test_approval_coupon_delivery_and_batch_cancellation(self):
        from datetime import timedelta
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.utils import timezone
        from apps.accounts.models import RetailPartner
        from apps.catalog.models import InventoryBatch, Offer, ProductVariant
        from apps.serviceability.models import ServiceablePostalCode
        from .models import BatchAllocation

        user = User.objects.create_user('retailer@example.com', 'local-test-password')
        category = Category.objects.create(name='Spices', slug='spices')
        product = Product.objects.create(category=category, name='Chilli', slug='chilli', base_price=60)
        variant = ProductVariant.objects.create(product=product, name='100 g', price=60,
                                                wholesale_price=48, stock=10)
        today = timezone.localdate()
        batch = InventoryBatch.objects.create(
            variant=variant, lot_number='TEST-1', manufactured_on=today,
            best_before=today + timedelta(days=90), quantity_received=10, quantity_remaining=10,
        )
        ServiceablePostalCode.objects.create(
            postal_code='560001', area_name='Bengaluru', district='Bengaluru', delivery_fee=20,
        )
        Offer.objects.create(name='Example coupon', code='DESORA5', discount_type='FLAT', discount_value=5)
        client = APIClient()
        catalog_url = '/api/catalog/products/chilli/'
        self.assertNotIn('wholesale_price', client.get(catalog_url).data['variants'][0])
        client.force_authenticate(user)
        application = client.post('/api/auth/retail-partner/', {
            'business_name': 'Retail Shop', 'owner_name': 'Shop owner', 'mobile': '9876543210',
            'business_type': 'Grocery store', 'proof_file': SimpleUploadedFile('proof.pdf', b'%PDF-1.7 test'),
        }, format='multipart')
        self.assertEqual(application.status_code, 201, application.data)
        self.assertEqual(application.data['status'], 'pending')
        self.assertNotIn('proof_file', application.data)
        self.assertNotIn('wholesale_price', client.get(catalog_url).data['variants'][0])
        RetailPartner.objects.filter(user=user).update(status=RetailPartner.Status.APPROVED)
        client.force_authenticate(User.objects.get(pk=user.pk))
        self.assertEqual(client.get(catalog_url).data['variants'][0]['wholesale_price'], '48.00')

        payload = {
            'payment_method': 'cod', 'coupon_code': 'DESORA5',
            'checkout_request_id': '54107b5a-d3be-4cf7-b2ad-0e108e11f076',
            'shipping_full_name': 'Shop owner', 'shipping_phone': '9876543210',
            'shipping_address': 'Example Street', 'shipping_city': 'Bengaluru',
            'shipping_state': 'Karnataka', 'shipping_postal_code': '560001',
            'items': [{'product': str(product.pk), 'variant': str(variant.pk), 'quantity': 2}],
        }
        invalid = client.post('/api/orders/', {**payload, 'coupon_code': 'INVALID'}, format='json')
        self.assertEqual(invalid.status_code, 400, invalid.data)
        quote = client.post('/api/orders/quote/', payload, format='json')
        self.assertEqual(quote.status_code, 200, quote.data)
        self.assertEqual(quote.data['total_amount'], '111.00')
        self.assertFalse(Order.objects.exists())
        order = client.post('/api/orders/', payload, format='json')
        self.assertEqual(order.status_code, 201, order.data)
        self.assertEqual(order.data['total_amount'], '111.00')
        duplicate = client.post('/api/orders/', payload, format='json')
        self.assertEqual(duplicate.status_code, 200, duplicate.data)
        self.assertEqual(duplicate.data['id'], order.data['id'])
        self.assertEqual(Order.objects.count(), 1)
        self.assertTrue(BatchAllocation.objects.filter(batch=batch, quantity=2).exists())
        batch.refresh_from_db()
        self.assertEqual(batch.quantity_remaining, 8)
        path = f'/api/orders/{order.data["id"]}/update_status/'
        self.assertEqual(client.patch(path, {'status': 'PROCESSING'}, format='json').status_code, 403)
        client.force_authenticate(User.objects.create_superuser('staff@example.com', 'local-test-password'))
        result = client.patch(path, {'status': 'PROCESSING'}, format='json')
        self.assertEqual(result.status_code, 200, result.data)
        result = client.patch(path, {'status': 'CANCELLED'}, format='json')
        self.assertEqual(result.status_code, 200, result.data)
        variant.refresh_from_db()
        batch.refresh_from_db()
        self.assertEqual(variant.stock, 10)
        self.assertEqual(batch.quantity_remaining, 10)
