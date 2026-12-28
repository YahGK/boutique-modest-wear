from django.urls import path
from . import views

urlpatterns = [
    path("targets/", views.MyTargetsView.as_view(), name="messaging-targets"),
    path("conversations/", views.ConversationsListView.as_view(), name="messaging-conversations"),
    path("conversations/<int:pk>/", views.ConversationDetailView.as_view(), name="messaging-conversation-detail"),
    path("conversations/<int:pk>/messages/", views.ConversationMessagesView.as_view(), name="messaging-conversation-messages"),
    path("conversations/<int:pk>/read/", views.ConversationReadView.as_view(), name="messaging-conversation-read"),
    path("conversations/<int:pk>/resolve/", views.ConversationResolveView.as_view(), name="messaging-conversation-resolve"),
    path("messages/<int:pk>/", views.MessageHideView.as_view(), name="messaging-message-hide"),
    path("attachments/<int:pk>/file/", views.AttachmentFileView.as_view(), name="messaging-attachment-file"),
]