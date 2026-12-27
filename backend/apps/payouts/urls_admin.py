from django.urls import path
from .views import (
    AdminPayoutListView, AdminPayoutPayView, AdminPayoutRejectView,
)

urlpatterns = [
    path("", AdminPayoutListView.as_view(), name="admin_payouts"),
    path("<int:pk>/pay/", AdminPayoutPayView.as_view(), name="admin_payout_pay"),
    path("<int:pk>/reject/", AdminPayoutRejectView.as_view(), name="admin_payout_reject"),
]
