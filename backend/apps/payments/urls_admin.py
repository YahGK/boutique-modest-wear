from django.urls import path
from .views_admin import (
    AdminPaymentProofListView,
    AdminPaymentProofPendingCountView,
    AdminPaymentProofArchivesView,
    AdminPaymentProofArchiveView,
    AdminPaymentProofBulkArchiveView,
    AdminPaymentProofRestoreView,
    AdminPaymentStatsView,
    AdminPaymentClientsGroupedView,
    AdminPaymentOrderDetailView,
    AdminPaymentMethodListCreateView,
    AdminPaymentMethodDetailView,
)

urlpatterns = [
    path("proofs/", AdminPaymentProofListView.as_view(), name="admin_proofs_list"),
    path("proofs/pending-count/", AdminPaymentProofPendingCountView.as_view(), name="admin_proofs_pending_count"),
    path("proofs/archives/", AdminPaymentProofArchivesView.as_view(), name="admin_proofs_archives"),
    path("proofs/bulk-archive/", AdminPaymentProofBulkArchiveView.as_view(), name="admin_proofs_bulk_archive"),
    path("proofs/<int:pk>/archive/", AdminPaymentProofArchiveView.as_view(), name="admin_proof_archive"),
    path("proofs/<int:pk>/restore/", AdminPaymentProofRestoreView.as_view(), name="admin_proof_restore"),
    path("stats/", AdminPaymentStatsView.as_view(), name="admin_payments_stats"),
    path("clients/", AdminPaymentClientsGroupedView.as_view(), name="admin_payments_clients"),
    path("orders/<int:pk>/", AdminPaymentOrderDetailView.as_view(), name="admin_payment_order_detail"),
    path("payment-methods/", AdminPaymentMethodListCreateView.as_view(), name="admin_payment_methods"),
    path("payment-methods/<int:pk>/", AdminPaymentMethodDetailView.as_view(), name="admin_payment_method_detail"),
]