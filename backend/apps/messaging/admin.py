from django.contrib import admin
from .models import (
    Conversation, ConversationMember, Message, MessageAttachment, MessageHidden,
)


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "kind", "pair_key", "store", "is_resolved", "updated_at")
    list_filter = ("kind", "is_resolved")
    search_fields = ("pair_key",)


@admin.register(ConversationMember)
class ConversationMemberAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "user", "last_read_at", "hidden_at")


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "sender", "created_at")
    search_fields = ("body",)


@admin.register(MessageAttachment)
class MessageAttachmentAdmin(admin.ModelAdmin):
    list_display = ("id", "message", "mime", "size", "original_name")


@admin.register(MessageHidden)
class MessageHiddenAdmin(admin.ModelAdmin):
    list_display = ("id", "message", "user", "hidden_at")