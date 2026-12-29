from django.urls import path
from apps.commissions import views_ledger as v

urlpatterns = [
    path("api/admin/commissions/ledger/overview/", v.AdminCommissionLedgerOverviewView.as_view()),
    path("api/admin/commissions/ledger/", v.AdminCommissionLedgerView.as_view()),
    path("api/admin/commissions/proofs/create/", v.AdminCommissionProofCreateView.as_view()),
    path("api/admin/commissions/proofs/<int:pk>/accept/", v.AdminCommissionProofAcceptView.as_view()),
    path("api/admin/commissions/proofs/<int:pk>/refuse/", v.AdminCommissionProofRefuseView.as_view()),
    path("api/admin/commissions/proofs/<int:pk>/file/", v.AdminCommissionProofFileView.as_view()),
    path("api/seller/commissions/ledger/", v.SellerCommissionLedgerView.as_view()),
    path("api/seller/commissions/overdue/", v.SellerCommissionOverdueView.as_view()),
    path("api/seller/commissions/proofs/", v.SellerCommissionProofCreateView.as_view()),
]
