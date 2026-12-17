from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle
from apps.catalog.models import ProductVariant
from apps.accounts.models import User
from apps.payments.models import Payment
from .models import Order, OrderItem, OrderStatusHistory, WhatsAppRequest
from .views import generate_order_number


class RequestThrottle(AnonRateThrottle):
    rate = '20/hour'


class Line(serializers.Serializer):
    slug = serializers.SlugField(max_length=280)
    pack = serializers.CharField(max_length=100)
    quantity = serializers.IntegerField(min_value=1, max_value=9999)


class Submission(serializers.Serializer):
    reference = serializers.UUIDField()
    consent = serializers.BooleanField()
    name = serializers.CharField(max_length=100)
    phone = serializers.RegexField(r'^\+?[0-9][0-9 ()-]{6,23}$')
    address = serializers.CharField(max_length=500)
    notes = serializers.CharField(max_length=500, allow_blank=True, default='')
    lines = Line(many=True, allow_empty=False, max_length=50)

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError('Consent is required.')
        return value

    def validate_lines(self, lines):
        variants = ProductVariant.objects.select_related('product').filter(
            product__slug__in=[row['slug'] for row in lines],
            product__is_active=True, is_active=True)
        packs = {(v.product.slug, v.name): v for v in variants}
        for row in lines:
            v = packs.get((row['slug'], row['pack']))
            if not v:
                raise serializers.ValidationError('Please check your pack selection.')
            row.update(name=v.product.name, price=str(v.price))
        return lines


class Enquiries(APIView):
    throttle_classes = [RequestThrottle]

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'POST' else [IsAdminUser()]

    def post(self, request):
        data = Submission(data=request.data)
        data.is_valid(raise_exception=True)
        fields = dict(data.validated_data)
        fields.pop('consent')
        reference = fields.pop('reference')
        obj, created = WhatsAppRequest.objects.get_or_create(pk=reference, defaults=fields)
        if not created and any(getattr(obj, k) != v for k, v in fields.items()):
            return Response({'detail': 'Reference already used.'}, status=409)
        return Response({'reference': obj.pk}, status=201 if created else 200)

    def get(self, request):
        rows = WhatsAppRequest.objects.order_by('-created_at')
        page = request.query_params.get('page', '1')
        start = (int(page)-1)*25 if page.isascii() and page.isdigit() and len(page)<7 and int(page)>0 else 0
        results = list(rows.values()[start:start+26])
        return Response({'results': results[:25], 'more': len(results)>25})

    @transaction.atomic
    def patch(self, request, reference):
        state = request.data.get('status')
        if state not in ('CONFIRMED', 'CANCELLED'):
            return Response(status=400)
        enquiry = WhatsAppRequest.objects.select_for_update().filter(pk=reference).first()
        if not enquiry or enquiry.status == 'CANCELLED':
            return Response(status=409)
        existing = Order.objects.filter(pk=reference).first()
        if existing:
            return Response({'order_number': existing.order_number}) if state == 'CONFIRMED' else Response(status=409)
        if state == 'CANCELLED':
            if enquiry.status != 'PENDING':
                return Response(status=409)
            enquiry.status = state
            enquiry.save(update_fields=['status'])
            return Response(status=204)

        packs = ProductVariant.objects.select_for_update().select_related('product').filter(
            product__slug__in=[line['slug'] for line in enquiry.lines],
            product__is_active=True, product__is_available=True, is_active=True,
        ).order_by('pk')
        by_pack = {(pack.product.slug, pack.name): pack for pack in packs}
        items = []
        subtotal = Decimal('0')
        for line in enquiry.lines:
            pack = by_pack.get((line['slug'], line['pack']))
            quantity = line['quantity']
            if not pack or pack.stock < quantity:
                return Response({'detail': f"Insufficient stock for {line['name']} ({line['pack']})."}, status=409)
            pack.stock -= quantity
            price = Decimal(line['price'])
            subtotal += price * quantity
            items.append(OrderItem(product_id=pack.product_id, product_slug=pack.product.slug,
                                   product_name=pack.product.name, variant_id=pack.pk, variant_name=pack.name,
                                   unit_price=price, quantity=quantity, line_total=price * quantity))
        if subtotal > Decimal('99999999.99'):
            return Response({'detail': 'Order total exceeds the supported limit.'}, status=400)
        guest, _ = User.objects.get_or_create(email='whatsapp-orders@example.invalid', defaults={'is_active': False, 'password': '!'})
        gst = settings.DESORA_INCLUSIVE_GST_PERCENT
        component = (subtotal * gst / (100 + gst) / 2).quantize(Decimal('0.01'))
        order = Order.objects.create(
            id=reference, user=guest, order_number=generate_order_number(),
            subtotal=subtotal, total_amount=subtotal, cgst_amount=component, sgst_amount=component,
            shipping_full_name=enquiry.name, shipping_phone=enquiry.phone[:20],
            shipping_address_line1=enquiry.address[:255], shipping_address_line2=enquiry.address[255:],
            notes=enquiry.notes, stock_reserved_at_checkout=True,
        )
        for item in items:
            item.order = order
        OrderItem.objects.bulk_create(items)
        for pack in {by_pack[(line['slug'], line['pack'])] for line in enquiry.lines}:
            pack.save(update_fields=['stock'])
        Payment.objects.create(order=order, current_status='COD', chosen_method='cod',
                               expected_amount=subtotal, qr_reference=order.order_number, expires_at=timezone.now())
        OrderStatusHistory.objects.create(order=order, to_status='PENDING', changed_by=request.user)
        enquiry.status = 'CONFIRMED'
        enquiry.save(update_fields=['status'])
        return Response({'order_number': order.order_number})
