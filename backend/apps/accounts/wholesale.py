from django.db import IntegrityError, transaction
from rest_framework import permissions, serializers, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import RetailPartner
from .serializers import normalize_indian_phone


def approved_partner(user):
    if not user or not user.is_authenticated:
        return False
    return getattr(getattr(user, 'retail_partner', None), 'status', None) == RetailPartner.Status.APPROVED


def order_unit_price(user, product, variant=None):
    item = variant or product
    if approved_partner(user) and item.wholesale_price is not None:
        return item.wholesale_price
    return variant.price if variant else product.base_price


class RetailPartnerSerializer(serializers.ModelSerializer):
    proof_file = serializers.FileField(write_only=True)

    class Meta:
        model = RetailPartner
        fields = ('business_name', 'owner_name', 'mobile', 'business_type', 'gst_number',
                  'status', 'submitted_at', 'proof_file')
        read_only_fields = ('status', 'submitted_at')

    def validate_mobile(self, value):
        mobile = normalize_indian_phone(value)
        if not mobile:
            raise serializers.ValidationError('Enter a valid Indian mobile number.')
        return mobile

    def validate_proof_file(self, upload):
        if upload.size > 5 * 1024 * 1024:
            raise serializers.ValidationError('Upload a PDF up to 5 MB.')
        if upload.read(5) != b'%PDF-':
            raise serializers.ValidationError('Upload business proof as a PDF.')
        upload.seek(0)
        return upload

    def create(self, validated_data):
        proof = validated_data.pop('proof_file').read()
        return RetailPartner.objects.create(proof=proof, **validated_data)


class RetailPartnerView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser]

    def get(self, request):
        partner = getattr(request.user, 'retail_partner', None)
        return Response(RetailPartnerSerializer(partner).data if partner else None)

    def post(self, request):
        serializer = RetailPartnerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                serializer.save(user=request.user)
        except IntegrityError:
            return Response({'detail': 'An application already exists.'}, status=status.HTTP_409_CONFLICT)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

from .models import QuotationRequest


class QuotationSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuotationRequest
        fields = ('id', 'requirements', 'status', 'response', 'created_at')
        read_only_fields = ('id', 'status', 'response', 'created_at')

    def validate_requirements(self, value):
        value = value.strip()
        if not 10 <= len(value) <= 5000:
            raise serializers.ValidationError('Describe the products, pack sizes and quantities in 10 to 5000 characters.')
        return value


class QuotationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(QuotationSerializer(request.user.quotation_requests.all(), many=True).data)

    def post(self, request):
        if not approved_partner(request.user):
            return Response({'detail': 'An approved retail partner account is required.'}, status=403)
        serializer = QuotationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        return Response(serializer.data, status=201)
