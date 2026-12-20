from .models import Notification


def notify(user, kind, title, message="", link=""):
    """Cr?e une notification in-app pour un utilisateur."""
    return Notification.objects.create(
        user=user, kind=kind, title=title, message=message, link=link
    )
