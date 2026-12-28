from apps.stores.views_public import TopStoresView
from apps.stores.views_public import PublicStoreListView, PublicStoreDetailView
from apps.commissions.urls_statements import urlpatterns as commission_statements_urls
from apps.commissions.urls_ledger import urlpatterns as commission_ledger_urls
from apps.commissions import views_ledger as _commission_ledger_views
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from apps.contact.views_store import StoreContactMessageCreateView, SellerMessageListView, SellerMessageMarkReadView

urlpatterns = [
    path("api/messages/", include("apps.messaging.urls")),
    path("api/contact/store-messages/", StoreContactMessageCreateView.as_view(), name="contact-store-message-create"),
    path("api/seller/messages/", SellerMessageListView.as_view(), name="seller-message-list"),
    path("api/seller/messages/<int:pk>/mark-read/", SellerMessageMarkReadView.as_view(), name="seller-message-mark-read"),

    path("api/stores/", PublicStoreListView.as_view(), name="public-store-list"),
    path("api/stores/top/", TopStoresView.as_view(), name="public-top-stores"),
    path("api/stores/<slug:slug>/", PublicStoreDetailView.as_view(), name="public-store-detail"),


    path("api/admin/commissions/ledger/overview/", _commission_ledger_views.AdminCommissionLedgerOverviewView.as_view(), name="admin-commission-ledger-overview"),
    path("api/admin/commissions/ledger/", _commission_ledger_views.AdminCommissionLedgerView.as_view(), name="admin-commission-ledger"),
    path("api/admin/commissions/proofs/create/", _commission_ledger_views.AdminCommissionProofCreateView.as_view(), name="admin-commission-proof-create"),
    path("api/admin/commissions/proofs/<int:pk>/accept/", _commission_ledger_views.AdminCommissionProofAcceptView.as_view(), name="admin-commission-proof-accept"),
    path("api/admin/commissions/proofs/<int:pk>/refuse/", _commission_ledger_views.AdminCommissionProofRefuseView.as_view(), name="admin-commission-proof-refuse"),
    path("api/admin/commissions/proofs/<int:pk>/file/", _commission_ledger_views.AdminCommissionProofFileView.as_view(), name="admin-commission-proof-file"),
    path("api/seller/commissions/proofs/", _commission_ledger_views.SellerCommissionProofCreateView.as_view(), name="seller-commission-proof-create"),
    
    path("api/seller-applications/", include("apps.sellers.urls_public")),
    path("api/boutiques/", include("apps.stores.urls_public")),
    path("admin/", admin.site.urls),

    # Auth
    path("api/auth/", include("apps.accounts.urls_auth")),

    # Espace client (profil, adresses, mesures)
    path("api/account/", include("apps.accounts.urls_account")),

    # Avis produit
    path("api/", include("apps.reviews.urls")),

    # Catalogue public
    path("api/products/", include("apps.products.urls")),

    # Panier
    path("api/cart/", include("apps.cart.urls")),

    # Commandes (client)
    path("api/orders/", include("apps.orders.urls")),

    # Paiements + preuves (client)
    path("api/payments/", include("apps.payments.urls")),

    # Wishlist
    path("api/wishlist/", include("apps.wishlist.urls")),

    # Promotions
    path("api/promotions/", include("apps.promotions.urls")),

    # Back-office API (admin / gestionnaire)
    path("api/admin/orders/", include("apps.orders.urls_admin")),
    path("api/admin/payments/", include("apps.payments.urls_admin")),
    path("api/admin/finance/", include("apps.analytics.urls_admin")),

        # Notifications
    path("api/notifications/", include("apps.notifications.urls")),

    # Contact (public + client)
    path("api/contact/", include("apps.contact.urls")),

    # Admin : dashboard, users, products, coupons, contact
    path("api/admin/dashboard/", __import__(
        "apps.accounts.views_dashboard", fromlist=["AdminDashboardView"]
    ).AdminDashboardView.as_view()),
    path("api/admin/users/", __import__(
        "apps.accounts.views_users_admin", fromlist=["AdminUserListView"]
    ).AdminUserListView.as_view()),
    path("api/admin/users/<int:pk>/", __import__(
        "apps.accounts.views_users_admin", fromlist=["AdminUserDetailView"]
    ).AdminUserDetailView.as_view()),
    path("api/admin/products/", include("apps.products.urls_admin")),
    path("api/admin/coupons/", include("apps.promotions.urls_admin")),
    path("api/admin/contact/", include("apps.contact.urls_admin")),

    # Payouts (admin + vendeur)
    path("api/admin/payouts/", include("apps.payouts.urls_admin")),

    # --- NOUVEAU : paiement + commande par boutique (vendeur) ---
    path("api/seller/payments/", include("apps.payments.urls_seller")),
    path("api/seller/suborders/", include("apps.orders.urls_seller")),
    # --- FIN ---

    path("api/seller/payments/", include("apps.payments.urls_seller")),
    path("api/seller/suborders/", include("apps.orders.urls_seller")),
    path("api/seller/", include("apps.payouts.urls_seller")),
    path("api/seller/", include("apps.sellers.urls_seller")),

    # Admin shipping (dans le bloc des routes admin)
    path("api/admin/shipping/", include("apps.shipping.urls_admin")),
    path("api/orders/", include("apps.shipping.urls_client")),


    # Disputes (client)
    path("api/disputes/", include("apps.disputes.urls_client")),

    # Disputes (admin)
    # Invoices (client + seller + admin)
    path("api/", include("apps.invoices.urls")),

    # Admin : sellers / applications / stores
    path("api/admin/sellers/", include("apps.sellers.urls_admin")),
    path("api/admin/stores/", include("apps.stores.urls_admin")),

    # Admin : modération produits
    path("api/admin/product-moderation/", include("apps.products.urls_moderation")),

    # Admin : modération avis
    path("api/admin/reviews/", include("apps.reviews.urls_admin")),

    # Admin : commissions
    path("api/admin/commissions/", include("apps.commissions.urls_admin")),

    # Admin : subscriptions
    path("api/admin/subscriptions/", include("apps.subscriptions.urls_admin")),

    path("api/admin/disputes/", include("apps.disputes.urls_admin")),    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),

    
]

if settings.DEBUG:
    urlpatterns += [
        # âœ… MÃ©dias PUBLICS
        re_path(r"^media/(?P<path>products/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        re_path(r"^media/(?P<path>categories/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        re_path(r"^media/(?P<path>avatars/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        re_path(r"^media/(?P<path>sellers/logos/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        re_path(r"^media/(?P<path>sellers/covers/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        re_path(r"^media/(?P<path>stores/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
        # âš ï¸  NON exposÃ©s volontairement (accÃ¨s via endpoints protÃ©gÃ©s) :
        #     - media/payment_proofs/
        #     - media/seller_documents/
    ]

urlpatterns += commission_ledger_urls

urlpatterns += commission_statements_urls

