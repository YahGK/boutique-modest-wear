from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024  # 5 Mo
ALLOWED_EXT = {"jpg", "jpeg", "png", "pdf"}


def validate_attachment_file(f):
    """Valide taille et extension. La verification MIME est faite cote vue."""
    try:
        size = f.size
    except Exception:
        size = 0
    if size and size > MAX_ATTACHMENT_SIZE:
        raise ValidationError("Fichier trop volumineux (max 5 Mo).")
    name = getattr(f, "name", "") or ""
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext and ext not in ALLOWED_EXT:
        raise ValidationError("Format non autorise (JPG, PNG, PDF uniquement).")


class Conversation(models.Model):
    class Kind(models.TextChoices):
        CLIENT_VENDOR = "client_vendor", "Client / Vendeur"
        CLIENT_ADMIN = "client_admin", "Client / Administrateur"
        VENDOR_ADMIN = "vendor_admin", "Vendeur / Administrateur"

    kind = models.CharField(max_length=30, choices=Kind.choices, db_index=True)
    pair_key = models.CharField(max_length=200, unique=True)
    store = models.ForeignKey(
        "stores.SellerStore",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="conversations",
    )
    is_resolved = models.BooleanField(default=False)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resolved_conversations",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def touch(self):
        self.updated_at = timezone.now()
        self.save(update_fields=["updated_at"])

    def __str__(self):
        return f"[{self.kind}] {self.pair_key}"


class ConversationMember(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="members",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="conversation_memberships",
    )
    last_read_at = models.DateTimeField(null=True, blank=True)
    hidden_at = models.DateTimeField(null=True, blank=True)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("conversation", "user")]
        indexes = [models.Index(fields=["user", "hidden_at"])]


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_messages",
    )
    body = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["created_at", "id"]


class MessageAttachment(models.Model):
    message = models.ForeignKey(
        Message, on_delete=models.CASCADE, related_name="attachments",
    )
    file = models.FileField(
        upload_to="messages/attachments/%Y/%m/",
        validators=[validate_attachment_file],
    )
    mime = models.CharField(max_length=80, blank=True, default="")
    size = models.IntegerField(default=0)
    original_name = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class MessageHidden(models.Model):
    message = models.ForeignKey(
        Message, on_delete=models.CASCADE, related_name="hidden_for",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="hidden_messages",
    )
    hidden_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("message", "user")]