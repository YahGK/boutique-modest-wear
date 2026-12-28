from django.urls import path
from .views_seller import (
    SellerPaymentMethodListCreateView,
    SellerPaymentMethodDetailView,
    SellerPaymentMethodToggleView,
    SellerPaymentProofListView,
    SellerPaymentProofPendingCountView,
    SellerPaymentProofAcceptView,
    SellerPaymentProofRefuseView,
)

urlpatterns = [
    path("methods/", SellerPaymentMethodListCreateView.as_view(), name="seller-payment-methods"),
    path("methods/<int:pk>/", SellerPaymentMethodDetailView.as_view(), name="seller-payment-method-detail"),
    path("methods/<int:pk>/toggle/", SellerPaymentMethodToggleView.as_view(), name="seller-payment-method-toggle"),
    path("proofs/", SellerPaymentProofListView.as_view(), name="seller-payment-proofs"),
    path("proofs/pending-count/", SellerPaymentProofPendingCountView.as_view(), name="seller-payment-proofs-pending-count"),
    path("proofs/<int:pk>/accept/", SellerPaymentProofAcceptView.as_view(), name="seller-payment-proof-accept"),
    path("proofs/<int:pk>/refuse/", SellerPaymentProofRefuseView.as_view(), name="seller-payment-proof-refuse"),
]