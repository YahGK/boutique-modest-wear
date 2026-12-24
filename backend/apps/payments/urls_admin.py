from django.urls import path
from .views_admin import (
    AdminPaymentProofListView,
    AdminPaymentProofPendingCountView,
    AdminPaymentProofAcceptView,
    AdminPaymentProofRefuseView,
    AdminPaymentStatsView,
    AdminPaymentClientsGroupedView,
    AdminPaymentOrderDetailView,
    AdminPaymentMethodListCreateView,
    AdminPaymentMethodDetailView,
)

urlpatterns = [
    path("proofs/", AdminPaymentProofListView.as_view(), name="admin_proofs_list"),
    path("proofs/pending-count/", AdminPaymentProofPendingCountView.as_view(), name="admin_proofs_pending_count"),
    path("proofs/<int:pk>/accept/", AdminPaymentProofAcceptView.as_view(), name="admin_proof_accept"),
    path("proofs/<int:pk>/refuse/", AdminPaymentProofRefuseView.as_view(), name="admin_proof_refuse"),
    path("stats/", AdminPaymentStatsView.as_view(), name="admin_payments_stats"),
    path("clients/", AdminPaymentClientsGroupedView.as_view(), name="admin_payments_clients"),
    path("orders/<int:pk>/", AdminPaymentOrderDetailView.as_view(), name="admin_payment_order_detail"),
    path("payment-methods/", AdminPaymentMethodListCreateView.as_view(), name="admin_payment_methods"),
    path("payment-methods/<int:pk>/", AdminPaymentMethodDetailView.as_view(), name="admin_payment_method_detail"),
]
