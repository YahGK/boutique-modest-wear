from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import IsAdmin, IsManager
from .serializers import UserSerializer

User = get_user_model()


class AdminUserListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = User.objects.all().order_by("-date_joined")
        if request.query_params.get("role"):
            qs = qs.filter(role=request.query_params["role"])
        if request.query_params.get("q"):
            q = request.query_params["q"]
            qs = qs.filter(email__icontains=q) | qs.filter(username__icontains=q)
        return Response(UserSerializer(qs, many=True).data)


class AdminUserDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        return Response(UserSerializer(user).data)

    def patch(self, request, pk):
        """Actions : suspendre, r?activer, changer le r?le (admin uniquement pour le r?le)."""
        user = get_object_or_404(User, pk=pk)

        if "is_suspended" in request.data:
            user.is_suspended = bool(request.data["is_suspended"])
            user.is_active = not user.is_suspended
            user.save(update_fields=["is_suspended", "is_active"])

        if "role" in request.data:
            # Seul un admin peut changer les r?les
            if not request.user.is_admin:
                return Response(
                    {"detail": "Seul un administrateur peut changer les r?les."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            new_role = request.data["role"]
            if new_role not in dict(User.Role.choices):
                return Response({"detail": "R?le invalide."}, status=status.HTTP_400_BAD_REQUEST)
            user.role = new_role
            user.save(update_fields=["role"])

        return Response(UserSerializer(user).data)
