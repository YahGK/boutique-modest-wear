from rest_framework import generics
from rest_framework.permissions import AllowAny

from .models import SellerStore
from .serializers_public import StorePublicSerializer, StorePublicDetailSerializer


class StorePublicListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = StorePublicSerializer
    pagination_class = None

    def get_queryset(self):
        return SellerStore.objects.filter(is_active=True).order_by("name")


class StorePublicDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = StorePublicDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return SellerStore.objects.filter(is_active=True)