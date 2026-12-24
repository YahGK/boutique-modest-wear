from django.urls import path
from .views_admin import (
    AdminCommissionListView,
    AdminCommissionSummaryView,
    AdminCommissionRuleListCreateView,
    AdminCommissionRuleDetailView,
    AdminCommissionOverviewView,
)

urlpatterns = [
    path("", AdminCommissionListView.as_view(), name="admin-commissions"),
    path("summary/", AdminCommissionSummaryView.as_view(), name="admin-commissions-summary"),
    path("overview/", AdminCommissionOverviewView.as_view(), name="admin-commissions-overview"),

    path("rules/", AdminCommissionRuleListCreateView.as_view(), name="admin-commission-rules"),
    path("rules/<int:pk>/", AdminCommissionRuleDetailView.as_view(), name="admin-commission-rule-detail"),
]