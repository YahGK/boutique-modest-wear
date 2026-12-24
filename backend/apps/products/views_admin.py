from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import Product, ProductImage
from .serializers_admin import AdminProductSerializer, AdminProductImageSerializer


class AdminProductListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Product.objects.all().order_by("-created_at").prefetch_related(
            "variants", "categories", "occasions", "images"
        )
        if request.query_params.get("q"):
            qs = qs.filter(name__icontains=request.query_params["q"])
        if request.query_params.get("genre"):
            qs = qs.filter(genre=request.query_params["genre"])
        return Response(AdminProductSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = AdminProductSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save(created_by=request.user)
        return Response(
            AdminProductSerializer(product, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AdminProductDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        return Response(AdminProductSerializer(product, context={"request": request}).data)

    def patch(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        serializer = AdminProductSerializer(product, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(AdminProductSerializer(product).data)

    def delete(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        reason = (request.data or {}).get("reason", "") or request.query_params.get("reason", "")
        product.is_active = False
        product.save(update_fields=["is_active"])

        # Notifier le vendeur
        if product.seller_id and getattr(product.seller, "user_id", None):
            try:
                from apps.notifications.utils import notify
                notify(
                    product.seller.user,
                    kind="product_moderation",
                    title=f"Produit retire : {product.name}",
                    message=(
                        f"Motif : {reason.strip()}"
                        if reason and reason.strip()
                        else "Votre produit a ete retire du catalogue."
                    ),
                    link="/vendeur/produits",
                )
            except Exception:
                pass

        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminProductImageUploadView(APIView):
    """POST /api/admin/products/<id>/images/ — multipart: image=<file>, alt_text, is_main."""
    permission_classes = [IsManager]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        file = request.FILES.get("image") or request.FILES.get("file")
        if not file:
            return Response(
                {"detail": "Fichier image manquant (champ 'image')."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_main_raw = str(request.data.get("is_main", "")).lower()
        is_main = is_main_raw in ("true", "1", "yes", "on")
        if not product.images.exists():
            is_main = True

        if is_main:
            product.images.update(is_main=False)

        img = ProductImage.objects.create(
            product=product,
            image=file,
            alt_text=request.data.get("alt_text", "") or product.name,
            is_main=is_main,
            order=product.images.count(),
        )
        return Response(AdminProductImageSerializer(img).data, status=status.HTTP_201_CREATED)


class AdminProductImageDeleteView(APIView):
    """DELETE /api/admin/products/<id>/images/<image_id>/"""
    permission_classes = [IsManager]

    def delete(self, request, pk, image_id):
        img = get_object_or_404(ProductImage, pk=image_id, product_id=pk)
        was_main = img.is_main
        img.delete()
        if was_main:
            nxt = ProductImage.objects.filter(product_id=pk).order_by("order").first()
            if nxt:
                nxt.is_main = True
                nxt.save(update_fields=["is_main"])
        return Response(status=status.HTTP_204_NO_CONTENT)

class AdminBulkDeleteProductsView(APIView):
    """
    POST /api/admin/products/bulk-delete/   body: {"ids": [1, 2, 3]}
    Supprime les produits selectionnes (ids) - uniquement les produits
    plateforme (seller=None) crees par l'admin connecte (ou legacy sans
    created_by). Les produits vendeurs et ceux d'autres admins sont refuses.
    """
    permission_classes = [IsManager]
    throttle_scope = "bulk_delete"

    def post(self, request):
        from apps.orders.models import OrderItem

        ids = (request.data or {}).get("ids", [])
        if not isinstance(ids, list) or not ids:
            return Response(
                {"detail": "Aucun produit selectionne."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            ids_int = [int(x) for x in ids]
        except (TypeError, ValueError):
            return Response(
                {"detail": "Liste d'IDs invalide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        products = list(Product.objects.filter(pk__in=ids_int))
        found_ids = {p.pk for p in products}
        missing = set(ids_int) - found_ids
        if missing:
            return Response(
                {"detail": f"Produits introuvables : {sorted(missing)}"},
                status=status.HTTP_404_NOT_FOUND,
            )

        # 1) Verifier : tous doivent etre des produits plateforme
        vendor_products = [p for p in products if p.seller_id is not None]
        if vendor_products:
            return Response(
                {
                    "detail": (
                        "Produits vendeurs non supprimables depuis cette page : "
                        + ", ".join(p.name for p in vendor_products[:5])
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2) Verifier : created_by doit etre null (legacy) OU = request.user
        forbidden = [
            p for p in products
            if p.created_by_id is not None and p.created_by_id != request.user.id
        ]
        if forbidden:
            return Response(
                {
                    "detail": (
                        "Vous ne pouvez supprimer que les produits que vous avez crees. "
                        f"Produits crees par un autre admin : "
                        + ", ".join(p.name for p in forbidden[:5])
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # 3) Suppression : hard delete si aucune commande, archive sinon
        deleted_ids, archived_ids = [], []
        for p in products:
            if OrderItem.objects.filter(product=p).exists():
                p.is_active = False
                p.save(update_fields=["is_active"])
                archived_ids.append(p.pk)
            else:
                pk = p.pk
                p.delete()
                deleted_ids.append(pk)

        return Response({
            "deleted": len(deleted_ids),
            "archived": len(archived_ids),
            "deleted_ids": deleted_ids,
            "archived_ids": archived_ids,
            "detail": (
                f"{len(deleted_ids)} produit(s) supprime(s), "
                f"{len(archived_ids)} archive(s) (commandes associees)."
            ),
        })


class AdminBulkSuspendProductsView(APIView):
    """
    POST /api/admin/products/bulk-suspend/  body: {"ids": [...], "reason": "..."}
    Suspend plusieurs produits en masse (vendeur ou plateforme).
    Les produits deja suspendus sont ignores. Les vendeurs sont notifies.
    """
    permission_classes = [IsManager]
    throttle_scope = "bulk_delete"

    def post(self, request):
        from apps.notifications.utils import notify
        from .models import Product, ProductModerationHistory

        ids = (request.data or {}).get("ids", [])
        reason = ((request.data or {}).get("reason", "") or "").strip()

        if not isinstance(ids, list) or not ids:
            return Response(
                {"detail": "Aucun produit selectionne."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(reason) < 5:
            return Response(
                {"detail": "Motif requis (minimum 5 caracteres)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            ids_int = [int(x) for x in ids]
        except (TypeError, ValueError):
            return Response(
                {"detail": "Liste d'IDs invalide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        products = list(
            Product.objects.filter(pk__in=ids_int).select_related("seller__user")
        )
        if not products:
            return Response(
                {"detail": "Produits introuvables."},
                status=status.HTTP_404_NOT_FOUND,
            )

        suspended_ids, skipped_ids = [], []
        for p in products:
            if p.moderation_status == Product.ModerationStatus.SUSPENDED:
                skipped_ids.append(p.pk)
                continue
            from_status = p.moderation_status
            p.moderation_status = Product.ModerationStatus.SUSPENDED
            p.rejection_reason = reason
            p.save(update_fields=["moderation_status", "rejection_reason"])
            try:
                ProductModerationHistory.objects.create(
                    product=p,
                    from_status=from_status,
                    to_status=Product.ModerationStatus.SUSPENDED,
                    changed_by=request.user,
                    note=reason,
                )
            except Exception:
                pass
            if p.seller_id and getattr(p.seller, "user_id", None):
                try:
                    notify(
                        p.seller.user,
                        kind="product_moderation",
                        title=f"Produit suspendu : {p.name}",
                        message=f"Motif : {reason}",
                        link="/vendeur/produits",
                    )
                except Exception:
                    pass
            suspended_ids.append(p.pk)

        return Response({
            "suspended": len(suspended_ids),
            "skipped": len(skipped_ids),
            "suspended_ids": suspended_ids,
            "skipped_ids": skipped_ids,
            "detail": (
                f"{len(suspended_ids)} produit(s) suspendu(s)"
                + (f", {len(skipped_ids)} deja suspendu(s)" if skipped_ids else "")
                + "."
            ),
        })
