from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models import Q


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("L'email est obligatoire.")
        email = self.normalize_email(email)
        if "username" not in extra_fields or not extra_fields["username"]:
            extra_fields["username"] = email
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", User.Role.ADMIN)
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    class Role(models.TextChoices):
        CLIENT = "client", "Client"
        VENDEUR = "vendeur", "Vendeur"
        MANAGER = "manager", "Gestionnaire"
        ADMIN = "admin", "Administrateur"
        SUPER_ADMIN = "super_admin", "Super administrateur"

    email = models.EmailField("email", unique=True)
    username = models.CharField(max_length=150, unique=True, blank=True)

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CLIENT)
    phone = models.CharField(max_length=30, blank=True)
    email_verified = models.BooleanField(default=False)
    is_suspended = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    objects = UserManager()

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"

    def __str__(self):
        return self.email

    @property
    def is_client(self):
        return self.role == self.Role.CLIENT

    @property
    def is_vendeur(self):
        return self.role == self.Role.VENDEUR

    @property
    def is_super_admin(self):
        return self.role == self.Role.SUPER_ADMIN

    @property
    def is_manager(self):
        return self.role == self.Role.MANAGER

    @property
    def is_admin(self):
        return self.role in (self.Role.ADMIN, self.Role.SUPER_ADMIN) or self.is_superuser


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)
    birth_date = models.DateField(blank=True, null=True)

    height_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)
    chest_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)
    waist_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)
    hips_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)
    shoulder_width_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)
    sleeve_length_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)

    child_age = models.PositiveSmallIntegerField(blank=True, null=True)
    child_height_cm = models.DecimalField(max_digits=5, decimal_places=1, blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Profil de {self.user.email}"


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=50, blank=True)
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30)
    line1 = models.CharField(max_length=255)
    line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=100, default="France")
    is_default = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=Q(is_default=True),
                name="one_default_address_per_user",
            )
        ]

    def __str__(self):
        return f"{self.full_name} â€” {self.line1}, {self.city}"


class MeasurementProfile(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="measurement_profiles")
    name = models.CharField(max_length=80)

    is_child = models.BooleanField(default=False)

    height_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    chest_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    waist_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    hips_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    shoulder_width_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    sleeve_length_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)

    child_age = models.PositiveSmallIntegerField(null=True, blank=True)
    child_height_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)

    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"], condition=models.Q(is_default=True),
                name="one_default_measurement_profile_per_user",
            )
        ]

    def __str__(self):
        return f"{self.user.email} â€” {self.name}"

    def as_snapshot(self):
        return {
            "profile_id": self.pk,
            "profile_name": self.name,
            "is_child": self.is_child,
            "height_cm": float(self.height_cm) if self.height_cm is not None else None,
            "chest_cm": float(self.chest_cm) if self.chest_cm is not None else None,
            "waist_cm": float(self.waist_cm) if self.waist_cm is not None else None,
            "hips_cm": float(self.hips_cm) if self.hips_cm is not None else None,
            "shoulder_width_cm": float(self.shoulder_width_cm) if self.shoulder_width_cm is not None else None,
            "sleeve_length_cm": float(self.sleeve_length_cm) if self.sleeve_length_cm is not None else None,
            "child_age": self.child_age,
            "child_height_cm": float(self.child_height_cm) if self.child_height_cm is not None else None,
        }


