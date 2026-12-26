from django.urls import path
from apps.commissions import views_statements as v

urlpatterns = [
    path("api/seller/commissions/daily/", v.SellerDailyPreviewView.as_view(), name="seller-commission-daily"),
    path("api/seller/commissions/statements/", v.SellerStatementListCreateView.as_view(), name="seller-commission-statements"),
    path("api/admin/commissions/statements/", v.AdminStatementListView.as_view(), name="admin-commission-statements"),
    path("api/admin/commissions/statements/<int:pk>/", v.AdminStatementDetailView.as_view(), name="admin-commission-statement-detail"),
    path("api/admin/commissions/statements/<int:pk>/validate/", v.AdminStatementValidateView.as_view(), name="admin-commission-statement-validate"),
    path("api/admin/commissions/statements/<int:pk>/refuse/", v.AdminStatementRefuseView.as_view(), name="admin-commission-statement-refuse"),
    path("api/admin/commissions/statements/<int:pk>/mark-paid/", v.AdminStatementMarkPaidView.as_view(), name="admin-commission-statement-mark-paid"),
    path("api/commissions/statements/<int:pk>/file/", v.StatementFileView.as_view(), name="commission-statement-file"),
]
