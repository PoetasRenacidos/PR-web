import logging
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.utils.crypto import get_random_string
from .models import Taller, usuario_por_taller
from apps.users.models import UsuarioBase
from apps.users.security import generate_unique_nickname, is_rate_limited, parse_json_body

logger = logging.getLogger(__name__)


def listar_talleres(request):
    talleres = Taller.objects.select_related('fk_tallerista').all()
    data = []
    for t in talleres:
        data.append({
            "id": t.id,
            "titulo": t.nombre,
            "tallerista_nombre": t.fk_tallerista.name if t.fk_tallerista else "Tallerista asignado",
            "precio": t.valor or 0,
            "lugar": t.lugar or "Sede Poetas Renacidxs",
            "horario": f"{t.fecha} - {t.hora}",
            "tipo": t.tipo_taller
        })
    return JsonResponse(data, safe=False)


@require_http_methods(["POST"])
def inscripcion_taller(request):
    if is_rate_limited(request, 'inscripcion', limit=10, window_seconds=60):
        return JsonResponse({"error": "Demasiados intentos. Intenta de nuevo en un minuto."}, status=429)
    try:
        data = parse_json_body(request)

        # Anti-spam honeypot check
        if data.get('_honey'):
            return JsonResponse({"error": "Solicitud inválida."}, status=400)

        taller_id = data.get('taller_id')
        email = str(data.get('email', '')).strip().lower()
        nombre = str(data.get('nombre', '')).strip()
        telefono = str(data.get('telefono', '')).strip()

        if not taller_id or not email or not nombre:
            return JsonResponse({"error": "Taller, nombre y correo son obligatorios."}, status=400)

        taller = Taller.objects.filter(id=taller_id).first()
        if not taller:
            return JsonResponse({"error": "El taller seleccionado no existe."}, status=404)

        usuario = UsuarioBase.objects.filter(email=email).first()
        if not usuario:
            digits_phone = ''.join(c for c in telefono if c.isdigit())
            phone_num = int(digits_phone) if digits_phone else None
            nick = generate_unique_nickname(email)
            random_pw = get_random_string(14)
            usuario = UsuarioBase.objects.create(
                name=nombre,
                nick_name=nick,
                email=email,
                phone_number=phone_num,
                fav_art='literatura',
                password=random_pw
            )

        _, created = usuario_por_taller.objects.get_or_create(
            fk_UsuarioBase=usuario,
            fk_Taller=taller
        )

        return JsonResponse({
            "message": "Inscripción registrada con éxito." if created else "Ya te encuentras inscrito en este taller.",
            "already_enrolled": not created,
        }, status=200)

    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en inscripcion_taller")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)
