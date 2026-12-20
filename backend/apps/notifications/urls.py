from django.urls import path
from .views import (
    NotificationListView, NotificationReadView, NotificationReadAllView,
    NotificationDeleteView,
)

urlpatterns = [
    path("", NotificationListView.as_view(), name="notif_list"),
    path("read-all/", NotificationReadAllView.as_view(), name="notif_read_all"),
    path("<int:pk>/read/", NotificationReadView.as_view(), name="notif_read"),
    path("<int:pk>/", NotificationDeleteView.as_view(), name="notif_delete"),
]
