from django.urls import path
from .views import MyBalanceView, MyLedgerView, MyPayoutsView

urlpatterns = [
    path("balance/", MyBalanceView.as_view(), name="seller_balance"),
    path("ledger/", MyLedgerView.as_view(), name="seller_ledger"),
    path("payouts/", MyPayoutsView.as_view(), name="seller_payouts"),
]
