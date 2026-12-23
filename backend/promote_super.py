import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

import django
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()
u = User.objects.filter(email="admin@boutique.test").first()
if u:
    u.role = "super_admin"
    u.save(update_fields=["role"])
    print("OK:", u.email, "->", u.role)
else:
    print("NOT FOUND")
