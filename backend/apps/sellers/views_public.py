from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import SellerApplication
from .serializers_public import SellerApplicationPublicSerializer


class SellerApplicationCreateView(generics.CreateAPIView):
    """POST /api/seller-applications/ — public, crée une candidature."""

    permission_classes = [AllowAny]
    serializer_class = SellerApplicationPublicSerializer
    queryset = SellerApplication.objects.all()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(
            {
                "id": instance.id,
                "commercial_name": instance.commercial_name,
                "status": instance.status,
                "detail": "Candidature reçue. Nous revenons vers vous sous 48 h.",
            },
            status=status.HTTP_201_CREATED,
        )