import json
from django.core.cache import cache


def get_client_ip(request):
    """Extract client IP address from request headers."""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', 'unknown')


def is_rate_limited(request, scope, limit=15, window_seconds=60):
    """Simple cache-backed rate limiter keyed by scope and client IP."""
    ip = get_client_ip(request)
    key = f"rl:{scope}:{ip}"
    current = cache.get(key)
    if current is None:
        cache.set(key, 1, timeout=window_seconds)
        return False
    if current >= limit:
        return True
    try:
        cache.incr(key)
    except ValueError:
        cache.set(key, current + 1, timeout=window_seconds)
    return False


def parse_json_body(request):
    """Decode and parse a JSON request body, raising ValueError on invalid input."""
    try:
        raw = request.body.decode('utf-8')
        data = json.loads(raw) if raw else {}
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError("Formato JSON inválido.") from exc
    if not isinstance(data, dict):
        raise ValueError("El cuerpo debe ser un objeto JSON.")
    return data


def generate_unique_nickname(email):
    """Generate a nickname unique across both UsuarioBase and UsuarioTallerista."""
    from apps.users.models import UsuarioBase, UsuarioTallerista

    base_nick = (email.split('@')[0] or 'user')[:32]
    nick = base_nick
    count = 1
    while (
        UsuarioBase.objects.filter(nick_name=nick).exists()
        or UsuarioTallerista.objects.filter(nick_name=nick).exists()
    ):
        nick = f"{base_nick}{count}"
        count += 1
    return nick
