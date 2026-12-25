from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.utils import notify
from .models import ContactMessage, Claim
from .serializers import (
    ContactMessageCreateSerializer, ContactMessageSerializer,
    ClaimCreateSerializer, ClaimSerializer,
)

User = get_user_model()


class ContactMessageCreateView(APIView):
    """POST /api/contact/messages/ ? formulaire public."""
    permission_classes = [AllowAny]
    throttle_scope = "contact"

    def post(self, request):
        serializer = ContactMessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        msg = serializer.save()

        # Notifie les admins (in-app)
        for admin in User.objects.filter(role__in=[User.Role.ADMIN, User.Role.SUPER_ADMIN], is_active=True):
            notify(
                admin, kind="system",
                title=f"Nouveau message : {msg.subject}",
                message=f"De {msg.name} <{msg.email}>",
                link=f"/admin/contact/{msg.pk}",
            )

        return Response(
            ContactMessageSerializer(msg).data,
            status=status.HTTP_201_CREATED,
        )


class ClaimListCreateView(APIView):
    """GET/POST /api/contact/claims/ ? r?clamations du client connect?."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Claim.objects.filter(user=request.user).select_related("order")
        return Response(ClaimSerializer(qs, many=True).data)

    def post(self, request):
        serializer = ClaimCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        claim = serializer.save(user=request.user)
        return Response(ClaimSerializer(claim).data, status=status.HTTP_201_CREATED)
