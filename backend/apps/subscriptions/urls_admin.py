from django.urls import path
from .views_admin import (
    AdminSubscriptionListView,
    AdminSubscriptionSummaryView,
    AdminSubscriptionPlanListCreateView,
    AdminSubscriptionPlanDetailView,
    AdminSubscriptionPaymentListView,
)

urlpatterns = [
    path("", AdminSubscriptionListView.as_view(), name="admin-subscriptions"),
    path("summary/", AdminSubscriptionSummaryView.as_view(), name="admin-subscriptions-summary"),

    path("plans/", AdminSubscriptionPlanListCreateView.as_view(), name="admin-subscription-plans"),
    path("plans/<int:pk>/", AdminSubscriptionPlanDetailView.as_view(), name="admin-subscription-plan-detail"),

    path("payments/", AdminSubscriptionPaymentListView.as_view(), name="admin-subscription-payments"),
]