"""
Services sellers : approbation d'une candidature -> creation User + SellerProfile + Store.
"""
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import get_random_string
from django.utils.text import slugify

from apps.accounts.models import User
from apps.stores.models import SellerStore
from apps.notifications.utils import notify
from .models import SellerApplication, SellerProfile


@transaction.atomic
def approve_application(application: SellerApplication, by_user):
    """
    Approuve une candidature vendeur :
    1. Trouve ou cree le User (role=vendeur)
    2. Cree le SellerProfile (statut ACTIVE)
    3. Cree le SellerStore (slug unique)
    4. Passe l'application en APPROVED
    5. Notifie l'utilisateur
    """
    if application.status == SellerApplication.Status.APPROVED:
        return application.seller_profile_created if hasattr(application, "seller_profile_created") else None

    # 1. User : existant ou nouveau
    user = application.applicant
    if user is None:
        user = User.objects.filter(email__iexact=application.email).first()
    if user is None:
        # Nouveau user : mot de passe temporaire (l'utilisateur fera "mot de passe oublie")
        user = User.objects.create_user(
            email=application.email,
            password=get_random_string(length=16),
            first_name=application.manager_name.split(" ", 1)[0][:30],
            last_name=(application.manager_name.split(" ", 1) + [""])[1][:30],
            role=User.Role.VENDEUR,
        )
    else:
        # User existant : le passer vendeur
        if user.role != User.Role.VENDEUR:
            user.role = User.Role.VENDEUR
            user.save(update_fields=["role"])

    # 2. SellerProfile (peut deja exister si candidature multiple)
    profile, created = SellerProfile.objects.get_or_create(
        user=user,
        defaults={
            "application": application,
            "commercial_name": application.commercial_name,
            "manager_name": application.manager_name,
            "email": application.email,
            "phone": application.phone,
            "country": application.country,
            "city": application.city,
            "address": application.address,
            "description": application.activity_description,
            "status": SellerProfile.Status.ACTIVE,
        },
    )
    if not created:
        # Mettre a jour les infos si deja la
        profile.application = application
        profile.save(update_fields=["application"])

    # 3. Store (peut deja exister)
    if not hasattr(profile, "store"):
        base_slug = slugify(application.commercial_name) or f"boutique-{user.pk}"
        slug = base_slug
        counter = 1
        while SellerStore.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{counter}"
            counter += 1
        SellerStore.objects.create(
            seller=profile,
            name=application.commercial_name,
            slug=slug,
            description=application.activity_description,
            logo=application.logo,
            cover_image=application.cover_image,
            is_active=True,
        )

    # 4. Application -> APPROVED
    application.status = SellerApplication.Status.APPROVED
    application.reviewed_by = by_user
    application.reviewed_at = timezone.now()
    application.rejection_reason = ""
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason", "updated_at"])

    # 5. Notification
    try:
        notify(
            user, kind="seller_application",
            title="Candidature vendeur approuvee",
            message=f"Felicitations ! Votre boutique '{application.commercial_name}' est active.",
            link="/vendeur",
        )
    except Exception:
        pass

    return profile


@transaction.atomic
def reject_application(application: SellerApplication, by_user, reason: str):
    """Refuse une candidature (motif obligatoire) et notifie le candidat."""
    if not reason or not reason.strip():
        raise ValueError("Le motif de refus est obligatoire.")
    reason_clean = reason.strip()
    application.status = SellerApplication.Status.REJECTED
    application.rejection_reason = reason_clean
    application.reviewed_by = by_user
    application.reviewed_at = timezone.now()
    application.save(update_fields=[
        "status", "rejection_reason", "reviewed_by", "reviewed_at", "updated_at",
    ])

    # Notifier l'utilisateur (si un compte existe avec cet email)
    try:
        user = application.applicant
        if user is None:
            user = User.objects.filter(email__iexact=application.email).first()
        if user:
            notify(
                user, kind="seller_application",
                title="Candidature vendeur refusee",
                message=f"Motif : {reason_clean}",
                link="/devenir-vendeur",
            )
    except Exception:
        pass

    return application


@transaction.atomic
def suspend_seller(profile: SellerProfile, by_user, reason: str):
    if not reason or not reason.strip():
        raise ValueError("Le motif de suspension est obligatoire.")
    profile.status = SellerProfile.Status.SUSPENDED
    profile.suspended_at = timezone.now()
    profile.suspension_reason = reason.strip()
    profile.save(update_fields=["status", "suspended_at", "suspension_reason", "updated_at"])
    return profile


@transaction.atomic
def reactivate_seller(profile: SellerProfile, by_user):
    profile.status = SellerProfile.Status.ACTIVE
    profile.suspended_at = None
    profile.suspension_reason = ""
    profile.save(update_fields=["status", "suspended_at", "suspension_reason", "updated_at"])
    return profile


@transaction.atomic
def create_seller_direct(*, email, commercial_name, manager_name="", phone="", country="", city="", address="", description="", password=None):
    '''
    Cree un vendeur directement depuis l'admin (sans candidature).
    Cree : User (role=vendeur) + SellerProfile (active) + SellerStore.
    '''
    from django.utils.crypto import get_random_string
    from django.utils.text import slugify
    from apps.stores.models import SellerStore
    from apps.accounts.models import User

    email = (email or '').strip().lower()
    commercial_name = (commercial_name or '').strip()
    if not email or not commercial_name:
        raise ValueError("Email et nom commercial obligatoires.")
    if User.objects.filter(email__iexact=email).exists():
        raise ValueError("Un compte existe deja avec cet email.")

    pwd = password or get_random_string(length=16)
    manager = (manager_name or commercial_name).strip()
    parts = manager.split(" ", 1)

    user = User.objects.create_user(
        email=email,
        password=pwd,
        first_name=parts[0][:30],
        last_name=(parts[1] if len(parts) > 1 else "")[:30],
        role=User.Role.VENDEUR,
    )

    profile = SellerProfile.objects.create(
        user=user,
        commercial_name=commercial_name,
        manager_name=manager,
        email=email,
        phone=phone or "",
        country=country or "",
        city=city or "",
        address=address or "",
        description=description or "",
        status=SellerProfile.Status.ACTIVE,
    )

    base_slug = slugify(commercial_name) or f"boutique-{user.pk}"
    slug = base_slug
    counter = 1
    while SellerStore.objects.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1

    SellerStore.objects.create(
        seller=profile,
        name=commercial_name,
        slug=slug,
        description=description or "",
        is_active=True,
    )

    return profile, user, pwd
