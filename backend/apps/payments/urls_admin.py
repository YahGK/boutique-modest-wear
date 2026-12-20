from django.urls import path
from .views_admin import (
    AdminPaymentProofListView,
    AdminPaymentProofAcceptView,
    AdminPaymentProofRefuseView,
)

urlpatterns = [
    path("proofs/", AdminPaymentProofListView.as_view(), name="admin_proofs_list"),
    path("proofs/<int:pk>/accept/", AdminPaymentProofAcceptView.as_view(), name="admin_proof_accept"),
    path("proofs/<int:pk>/refuse/", AdminPaymentProofRefuseView.as_view(), name="admin_proof_refuse"),
]