from django.db import transaction
from rest_framework import serializers
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle
from apps.catalog.models import ProductVariant
from .models import WhatsAppRequest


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
        changed = WhatsAppRequest.objects.filter(pk=reference, status='PENDING').update(status=state)
        return Response(status=204 if changed else 409)
