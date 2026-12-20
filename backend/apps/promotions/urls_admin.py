from django.urls import path
from .views_admin import AdminCouponListCreateView, AdminCouponDetailView

urlpatterns = [
    path("", AdminCouponListCreateView.as_view(), name="admin_coupons"),
    path("<int:pk>/", AdminCouponDetailView.as_view(), name="admin_coupon_detail"),
]
