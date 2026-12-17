from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views
from .enquiries import Enquiries

router = DefaultRouter()
router.register('', views.OrderViewSet)

urlpatterns = [
    path('whatsapp/', Enquiries.as_view(http_method_names=['get', 'post'])),
    path('whatsapp/<uuid:reference>/', Enquiries.as_view(http_method_names=['patch'])),
    path('', include(router.urls)),
]
