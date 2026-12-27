from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import send_mail
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.exceptions import TokenError, InvalidToken

from .models import UserProfile, Address, MeasurementProfile
from .permissions import IsOwnerOrAdmin
from .serializers import (
    UserSerializer, RegisterSerializer, ProfileSerializer,
    AddressSerializer, MeasurementProfileSerializer,
)

User = get_user_model()

# Salt dédié à la signature des tokens de vérification d'email
EMAIL_VERIFICATION_SALT = "modest-wear-email-verification"

# Durée de vie des cookies (alignée sur SIMPLE_JWT)
REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_MAX_AGE = int(
    settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()
)


def _set_refresh_cookie(response, refresh_token):
    """Pose le cookie httpOnly refresh_token sur la réponse."""
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=str(refresh_token),
        httponly=True,
        secure=settings.JWT_COOKIE_SECURE,
        samesite="Lax",
        max_age=REFRESH_COOKIE_MAX_AGE,
        path="/",
    )


def _clear_refresh_cookie(response):
    response.delete_cookie(REFRESH_COOKIE_NAME, path="/")


def _send_verification_email(user):
    token = signing.dumps(user.pk, salt=EMAIL_VERIFICATION_SALT)
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    send_mail(
        subject="Modest Wear — Vérifiez votre email",
        message=(
            f"Bonjour {user.username or user.email},\n\n"
            f"Merci pour votre inscription. Cliquez sur le lien pour vérifier votre email :\n"
            f"{verify_url}\n\n"
            "Ce lien expire dans 3 jours."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=True,
    )


# =====================================================================
# REGISTER
# =====================================================================
class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "register"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        _send_verification_email(user)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


# =====================================================================
# LOGIN — access dans le body, refresh dans cookie httpOnly
# =====================================================================
class LoginView(TokenObtainPairView):
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            refresh_value = response.data.pop("refresh", None)
            if refresh_value:
                _set_refresh_cookie(response, refresh_value)
            # Ajouter les infos utilisateur à la réponse
            try:
                user = User.objects.get(email=request.data.get("email", "").lower())
                response.data["user"] = UserSerializer(user).data
            except User.DoesNotExist:
                pass
        return response


# =====================================================================
# REFRESH — lit le refresh depuis le cookie, émet un nouvel access
# =====================================================================
class RefreshView(TokenRefreshView):
    def post(self, request, *args, **kwargs):
        refresh_from_cookie = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if not refresh_from_cookie:
            return Response(
                {"detail": "Refresh token manquant."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        # Injecte le refresh dans la requête pour que le serializer SimpleJWT le valide
        data = request.data.copy() if hasattr(request.data, "copy") else {}
        data["refresh"] = refresh_from_cookie

        # On délègue au serializer de SimpleJWT
        from rest_framework_simplejwt.serializers import TokenRefreshSerializer
        serializer = TokenRefreshSerializer(data=data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as e:
            return Response({"detail": str(e)}, status=status.HTTP_401_UNAUTHORIZED)
        except InvalidToken as e:
            return Response(e.detail, status=status.HTTP_401_UNAUTHORIZED)

        response_data = dict(serializer.validated_data)
        new_refresh = response_data.pop("refresh", None)
        response = Response(response_data, status=status.HTTP_200_OK)
        if new_refresh:
            _set_refresh_cookie(response, new_refresh)
        return response


# =====================================================================
# LOGOUT — supprime le cookie (et blackliste le refresh si possible)
# =====================================================================
class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()
            except TokenError:
                pass  # déjà expiré / déjà blacklisté — on ignore
        response = Response({"detail": "Déconnecté."})
        _clear_refresh_cookie(response)
        return response


# =====================================================================
# ME — infos utilisateur connecté
# =====================================================================
class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = UserSerializer(request.user).data
        try:
            data["profile"] = ProfileSerializer(request.user.profile).data
        except UserProfile.DoesNotExist:
            data["profile"] = None
        return Response(data)


# =====================================================================
# MOT DE PASSE OUBLIÉ
# =====================================================================
class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email:
            return Response({"email": ["Champ requis."]}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email__iexact=email, is_active=True)
        except User.DoesNotExist:
            # Ne pas révéler l'existence du compte
            return Response({"detail": "Si un compte existe, un email a été envoyé."})

        token = default_token_generator.make_token(user)
        reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={user.pk}&token={token}"
        send_mail(
            subject="Modest Wear — Réinitialisation de votre mot de passe",
            message=(
                "Vous avez demandé une réinitialisation de mot de passe.\n\n"
                f"Cliquez sur ce lien : {reset_url}\n\n"
                "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
        return Response({"detail": "Si un compte existe, un email a été envoyé."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "password_reset_confirm"

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        new_password = request.data.get("new_password")

        if not (uid and token and new_password):
            return Response(
                {"detail": "Champs requis : uid, token, new_password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(pk=uid)
        except (User.DoesNotExist, ValueError, TypeError):
            return Response({"detail": "Token invalide."}, status=status.HTTP_400_BAD_REQUEST)

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "Token invalide ou expiré."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except Exception as exc:
            return Response({"new_password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe réinitialisé."})


# =====================================================================
# VÉRIFICATION D'EMAIL
# =====================================================================
class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "verify_email"

    def post(self, request):
        token = request.data.get("token") or ""
        try:
            user_id = signing.loads(token, salt=EMAIL_VERIFICATION_SALT, max_age=3 * 24 * 3600)
        except signing.SignatureExpired:
            return Response({"detail": "Token expiré."}, status=status.HTTP_400_BAD_REQUEST)
        except signing.BadSignature:
            return Response({"detail": "Token invalide."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return Response({"detail": "Utilisateur introuvable."}, status=status.HTTP_400_BAD_REQUEST)

        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=["email_verified"])
        return Response({"detail": "Email vérifié."})


# =====================================================================
# PROFIL / ADRESSES / MESURES — utilisés en 2C.2, on les expose déjà
# =====================================================================
class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        return Response(ProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AddressListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Address.objects.filter(user=request.user)
        return Response(AddressSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AddressSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AddressDetailView(APIView):
    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]

    def _get(self, request, pk):
        try:
            obj = Address.objects.get(pk=pk)
        except Address.DoesNotExist:
            return None
        self.check_object_permissions(request, obj)
        return obj

    def get(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response(AddressSerializer(obj).data)

    def patch(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = AddressSerializer(obj, data=request.data, partial=True,
                                       context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeasurementProfileListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = MeasurementProfile.objects.filter(user=request.user)
        return Response(MeasurementProfileSerializer(qs, many=True).data)

    def post(self, request):
        serializer = MeasurementProfileSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MeasurementProfileDetailView(APIView):
    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]

    def _get(self, request, pk):
        try:
            obj = MeasurementProfile.objects.get(pk=pk)
        except MeasurementProfile.DoesNotExist:
            return None
        self.check_object_permissions(request, obj)
        return obj

    def get(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response(MeasurementProfileSerializer(obj).data)

    def patch(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = MeasurementProfileSerializer(obj, data=request.data, partial=True,
                                                  context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        obj = self._get(request, pk)
        if not obj:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

# =====================================================================
# CHANGEMENT DE MOT DE PASSE (utilisateur connecté)
# =====================================================================
class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        old = (request.data.get("old_password") or "").strip()
        new = (request.data.get("new_password") or "").strip()
        confirm = (request.data.get("new_password_confirm") or "").strip()

        if not old or not new:
            return Response({"detail": "Champs requis."}, status=status.HTTP_400_BAD_REQUEST)
        if new != confirm:
            return Response(
                {"new_password_confirm": ["Ne correspond pas."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not request.user.check_password(old):
            return Response(
                {"old_password": ["Mot de passe actuel incorrect."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(new, user=request.user)
        except Exception as e:
            return Response(
                {"new_password": list(e.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        request.user.set_password(new)
        request.user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe modifié."})


# =====================================================================
# CHANGEMENT DE MOT DE PASSE (utilisateur connecté)
# =====================================================================
class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        old = (request.data.get("old_password") or "").strip()
        new = (request.data.get("new_password") or "").strip()
        confirm = (request.data.get("new_password_confirm") or "").strip()

        if not old or not new:
            return Response({"detail": "Champs requis."}, status=status.HTTP_400_BAD_REQUEST)
        if new != confirm:
            return Response(
                {"new_password_confirm": ["Ne correspond pas."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not request.user.check_password(old):
            return Response(
                {"old_password": ["Mot de passe actuel incorrect."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(new, user=request.user)
        except Exception as e:
            return Response(
                {"new_password": list(e.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        request.user.set_password(new)
        request.user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe modifié."})
