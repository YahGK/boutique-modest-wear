from django.core.mail import send_mail
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import ContactMessage, Claim
from .serializers import (
    ContactMessageSerializer, ContactReplySerializer,
    ClaimAdminSerializer, ClaimSerializer,
)


class AdminContactMessageListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = ContactMessage.objects.all().order_by("-created_at")
        st = request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        return Response(ContactMessageSerializer(qs, many=True).data)


class AdminContactMessageReplyView(APIView):
    """POST /api/admin/contact/messages/<id>/reply/  body: {"body": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        msg = get_object_or_404(ContactMessage, pk=pk)
        serializer = ContactReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        body = serializer.validated_data["body"]
        try:
            send_mail(
                subject=f"Re: {msg.subject}",
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[msg.email],
                fail_silently=True,
            )
        except Exception:
            pass

        msg.reply_body = body
        msg.status = ContactMessage.Status.REPONDU
        msg.replied_at = timezone.now()
        msg.replied_by = request.user
        msg.save()

        return Response({"detail": "R?ponse envoy?e.", "status": msg.status})


class AdminClaimListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Claim.objects.select_related("user", "order").order_by("-created_at")
        st = request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        return Response(ClaimAdminSerializer(qs, many=True).data)


class AdminClaimUpdateView(APIView):
    """PATCH /api/admin/contact/claims/<id>/  body: {"status": "...", "resolution": "..."}"""
    permission_classes = [IsManager]

    def patch(self, request, pk):
        claim = get_object_or_404(Claim, pk=pk)
        new_status = request.data.get("status")
        resolution = request.data.get("resolution", "")

        if new_status and new_status not in dict(Claim.Status.choices):
            return Response({"detail": "Statut invalide."}, status=status.HTTP_400_BAD_REQUEST)

        if new_status:
            claim.status = new_status
        if resolution:
            claim.resolution = resolution
        if new_status in (Claim.Status.RESOLUE, Claim.Status.REJETEE):
            claim.resolved_at = timezone.now()
            claim.resolved_by = request.user
        claim.save()
        return Response(ClaimSerializer(claim).data)
