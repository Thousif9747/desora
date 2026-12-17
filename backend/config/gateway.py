from django.http import JsonResponse
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import APIException


class AdminGateway:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path
        if request.method == 'GET' and path == '/api/catalog/products/storefront/':
            return self.get_response(request)
        if path == '/api/health/' or (request.method == 'POST' and path in {
            '/api/auth/login/', '/api/auth/refresh/', '/api/orders/whatsapp/'
        }):
            return self.get_response(request)
        try:
            auth = JWTAuthentication().authenticate(request)
        except APIException:
            auth = None
        if not auth or auth[0].role != 'ADM':
            return JsonResponse({'detail': 'Admin login required.'}, status=401)
        return self.get_response(request)
