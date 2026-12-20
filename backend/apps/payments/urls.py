from django.urls import path
from .views import (
    PaymentProofUploadView, PaymentProofFileView, PaymentProofListView,
)

urlpatterns = [
    path("proofs/", PaymentProofListView.as_view(), name="payment_proofs_list"),
    path("proofs/<int:pk>/file/", PaymentProofFileView.as_view(), name="payment_proof_file"),
    path("orders/<str:order_number>/proofs/", PaymentProofUploadView.as_view(),
         name="payment_proof_upload"),
]
