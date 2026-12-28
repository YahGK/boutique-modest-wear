from django.urls import path
from .views_cart import PaymentMethodForCartView, PaymentMethodForOrderView
from .views import (
    PaymentMethodUpdateView,
    PaymentMethodPublicListView,
    PaymentProofUploadView, PaymentProofFileView, PaymentProofListView,
)

urlpatterns = [
    path("orders/<str:order_number>/payment-methods/", PaymentMethodForOrderView.as_view(), name="payment_methods_for_order"),
    path("payment-methods/for-cart/", PaymentMethodForCartView.as_view(), name="payment_methods_for_cart"),
    path("payment-methods/", PaymentMethodPublicListView.as_view(), name="payment_methods_public"),
    path("proofs/", PaymentProofListView.as_view(), name="payment_proofs_list"),
    path("proofs/<int:pk>/file/", PaymentProofFileView.as_view(), name="payment_proof_file"),
    path("orders/<str:order_number>/proofs/", PaymentProofUploadView.as_view(),
         name="payment_proof_upload"),
    path("orders/<str:order_number>/payment-method/", PaymentMethodUpdateView.as_view(),
         name="payment_method_update"),
]
