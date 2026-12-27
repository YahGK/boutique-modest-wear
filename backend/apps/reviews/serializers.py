from rest_framework import serializers
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ("id", "rating", "comment", "user_email", "user_name", "created_at")
        read_only_fields = ("id", "user_email", "user_name", "created_at")

    def get_user_name(self, obj):
        return obj.user.username or obj.user.email.split("@")[0]
