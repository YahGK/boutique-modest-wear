from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import UserProfile, Address, MeasurementProfile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "username", "role", "phone",
                  "email_verified", "is_suspended")
        read_only_fields = ("id", "role", "email_verified", "is_suspended")


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, min_length=10, style={"input_type": "password"}
    )
    password_confirm = serializers.CharField(
        write_only=True, style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = ("email", "username", "phone", "password", "password_confirm")

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Cet email est déjà utilisé.")
        return value.lower()

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Les mots de passe ne correspondent pas."}
            )
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")
        email = validated_data["email"]
        if not validated_data.get("username"):
            validated_data["username"] = email
        user = User.objects.create_user(password=password, **validated_data)
        # Crée systématiquement le UserProfile pour ce user
        UserProfile.objects.create(user=user)
        return user


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = UserProfile
        fields = ("user", "avatar", "birth_date",
                  "height_cm", "chest_cm", "waist_cm", "hips_cm",
                  "shoulder_width_cm", "sleeve_length_cm",
                  "child_age", "child_height_cm",
                  "created_at", "updated_at")
        read_only_fields = ("user", "created_at", "updated_at")


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ("id", "label", "full_name", "phone", "line1", "line2",
                  "city", "postal_code", "country", "is_default",
                  "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def create(self, validated_data):
        user = self.context["request"].user
        if validated_data.get("is_default"):
            Address.objects.filter(user=user, is_default=True).update(is_default=False)
        return Address.objects.create(user=user, **validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            Address.objects.filter(user=instance.user, is_default=True).exclude(
                pk=instance.pk
            ).update(is_default=False)
        return super().update(instance, validated_data)


class MeasurementProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = MeasurementProfile
        fields = ("id", "name", "is_child",
                  "height_cm", "chest_cm", "waist_cm", "hips_cm",
                  "shoulder_width_cm", "sleeve_length_cm",
                  "child_age", "child_height_cm",
                  "is_default", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")

    def create(self, validated_data):
        user = self.context["request"].user
        if validated_data.get("is_default"):
            MeasurementProfile.objects.filter(user=user, is_default=True).update(is_default=False)
        return MeasurementProfile.objects.create(user=user, **validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            MeasurementProfile.objects.filter(user=instance.user, is_default=True).exclude(
                pk=instance.pk
            ).update(is_default=False)
        return super().update(instance, validated_data)
