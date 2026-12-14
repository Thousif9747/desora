import shutil
import tempfile
from types import SimpleNamespace

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils.datastructures import MultiValueDict
from rest_framework.test import APIClient

from apps.accounts.models import User
from .models import Category, Product, ProductImage
from .serializers import ProductSerializer


TEST_MEDIA_ROOT = tempfile.mkdtemp(prefix='rj-catalog-tests-')


@override_settings(MEDIA_ROOT=TEST_MEDIA_ROOT)
class ProductImageUpdateTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        category = Category.objects.create(name='Drip', slug='drip')
        self.product = Product.objects.create(
            category=category,
            name='Inline Drip',
            slug='inline-drip',
            base_price='100.00',
            stock=10,
        )
        self.old_image = ProductImage.objects.create(
            product=self.product,
            image=SimpleUploadedFile('old.jpg', b'old-image', content_type='image/jpeg'),
            sort_order=0,
        )
        self.product.image = self.old_image.image
        self.product.save(update_fields=['image'])

    def test_new_upload_becomes_primary_and_old_image_is_retained(self):
        new_upload = SimpleUploadedFile(
            'new.jpg',
            b'new-image',
            content_type='image/jpeg',
        )
        request = SimpleNamespace(
            FILES=MultiValueDict({'images': [new_upload]}),
            data={},
        )
        serializer = ProductSerializer(
            self.product,
            data={},
            partial=True,
            context={'request': request},
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        serializer.save()

        ordered = list(self.product.images.order_by('sort_order', 'created_at'))
        self.assertEqual(len(ordered), 2)
        self.assertIn('new', ordered[0].image.name)
        self.assertEqual(ordered[0].sort_order, 0)
        self.assertEqual(ordered[1].id, self.old_image.id)
        self.assertEqual(ordered[1].sort_order, 1)

        self.product.refresh_from_db()
        self.assertEqual(self.product.image.name, ordered[0].image.name)

    def test_admin_multipart_patch_updates_customer_facing_image(self):
        admin = User.objects.create_superuser(
            email='catalog-admin@example.com',
            password='test-password',
        )
        client = APIClient()
        client.force_authenticate(admin)
        new_upload = SimpleUploadedFile(
            'replacement.jpg',
            b'replacement-image',
            content_type='image/jpeg',
        )

        response = client.patch(
            f'/api/catalog/products/{self.product.slug}/',
            {'images': new_upload},
            format='multipart',
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn('replacement', response.data['image_url'])
        self.assertIn('replacement', response.data['image_urls'][0])

        self.product.refresh_from_db()
        self.assertIn('replacement', self.product.image.name)


class CatalogAllResultsTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Fittings', slug='fittings')
        Product.objects.bulk_create([
            Product(
                category=self.category,
                name=f'Fitting {index}',
                slug=f'fitting-{index}',
                base_price='25.00',
            )
            for index in range(25)
        ])
        self.client = APIClient()

    def test_default_product_list_remains_paginated(self):
        response = self.client.get('/api/catalog/products/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 25)
        self.assertEqual(len(response.data['results']), 20)

    def test_all_product_list_bypasses_twenty_item_page_limit(self):
        response = self.client.get('/api/catalog/products/?all=1')

        self.assertEqual(response.status_code, 200)
        self.assertIsInstance(response.data, list)
        self.assertEqual(len(response.data), 25)

    def test_all_category_list_is_unpaginated(self):
        Category.objects.bulk_create([
            Category(name=f'Category {index}', slug=f'category-{index}')
            for index in range(25)
        ])

        response = self.client.get('/api/catalog/categories/?all=1')

        self.assertEqual(response.status_code, 200)
        self.assertIsInstance(response.data, list)
        self.assertEqual(len(response.data), 26)

    def test_product_price_filters_are_applied(self):
        Product.objects.create(
            category=self.category,
            name='Premium Fitting',
            slug='premium-fitting',
            base_price='5000.00',
        )

        response = self.client.get('/api/catalog/products/?min_price=1000&max_price=6000')

        self.assertEqual(response.status_code, 200)
        slugs = {product['slug'] for product in response.data['results']}
        self.assertEqual(slugs, {'premium-fitting'})

    def test_product_accepts_genuine_mrp_above_selling_price(self):
        response = self.client.patch(
            '/api/catalog/products/fitting-0/',
            {'base_price': '475.00', 'mrp': '500.00'},
            format='json',
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['mrp'], '500.00')

    def test_product_rejects_mrp_not_above_selling_price(self):
        response = self.client.patch(
            '/api/catalog/products/fitting-0/',
            {'base_price': '500.00', 'mrp': '500.00'},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('mrp', response.data)
