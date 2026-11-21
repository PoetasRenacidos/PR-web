import logging
import re
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from django.utils.decorators import method_decorator
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils.dateparse import parse_date
from django.utils import timezone
from django.views.generic import TemplateView
from .models import UsuarioBase, UsuarioTallerista
from .security import generate_unique_nickname, is_rate_limited, parse_json_body

logger = logging.getLogger(__name__)

VALID_ARTES = [
    'arquitectura', 'escultura', 'pintura', 'musica',
    'literatura', 'danza', 'teatro', 'cine'
]
MAX_PROFILE_PIC_LENGTH = 2_000_000  # ~1.5 MB binary in base64
DATA_IMAGE_RE = re.compile(r'^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$')


@method_decorator(ensure_csrf_cookie, name='dispatch')
class IndexView(TemplateView):
    template_name = "index.html"


def _set_session(request, user_id, rol):
    """Establish a native Django session for the authenticated user."""
    request.session.cycle_key()
    request.session['user_id'] = user_id
    request.session['user_rol'] = rol


def _require_session_owner(request, target_id, expected_rol):
    """Verify the request has an active Django session matching target_id and expected_rol."""
    session_uid = request.session.get('user_id')
    session_rol = request.session.get('user_rol')
    if not session_uid or not session_rol:
        return JsonResponse({"error": "Autenticación requerida."}, status=401)
    if session_rol != expected_rol or session_uid != target_id:
        return JsonResponse({"error": "No tienes permiso para modificar este perfil."}, status=403)
    return None


def _validate_profile_pic(pic):
    """Validate that foto_perfil is empty or a safe base64 image within size limits."""
    if not pic:
        return ""
    if not isinstance(pic, str):
        raise ValueError("Formato de imagen inválido.")
    if len(pic) > MAX_PROFILE_PIC_LENGTH:
        raise ValueError("La imagen de perfil excede el tamaño máximo permitido.")
    if not DATA_IMAGE_RE.match(pic):
        raise ValueError("Solo se permiten imágenes en formato PNG, JPEG, WEBP o GIF.")
    return pic


def _validate_new_password(password):
    """Run Django's configured AUTH_PASSWORD_VALIDATORS on a plain-text password."""
    try:
        validate_password(password)
    except ValidationError as exc:
        raise ValueError(" ".join(exc.messages)) from exc


def _serialize_usuario(user):
    talleres_list = []
    if hasattr(user, 'usuario_por_taller_set'):
        for relacion in user.usuario_por_taller_set.select_related('fk_Taller').all():
            t = relacion.fk_Taller
            talleres_list.append({
                "id": t.id,
                "titulo": t.nombre,
                "lugar": t.lugar or "Por definir",
                "horario": f"{t.fecha} {t.hora}"
            })

    return {
        "id": user.id,
        "nombre": user.name,
        "email": user.email,
        "telefono": str(user.phone_number or ""),
        "biografia": user.biography or "",
        "artes_favoritas": user.fav_art or "",
        "foto_perfil": user.profile_pic or "",
        "rol": "usuario",
        "talleres": talleres_list
    }


def _serialize_tallerista(tallerista):
    talleres_list = []
    if hasattr(tallerista, 'taller_set'):
        for t in tallerista.taller_set.all():
            talleres_list.append({
                "id": t.id,
                "titulo": t.nombre,
                "lugar": t.lugar or "Por definir",
                "horario": f"{t.fecha} {t.hora}"
            })

    return {
        "id": tallerista.id,
        "nombre": tallerista.name,
        "email": tallerista.email,
        "telefono": str(tallerista.phone_number or ""),
        "biografia": tallerista.biography or "",
        "area_formacion": tallerista.profession or "",
        "años_experiencia": tallerista.years_experience or 0,
        "foto_perfil": tallerista.profile_pic or "",
        "rol": "tallerista",
        "talleres": talleres_list
    }


@require_http_methods(["POST"])
def registro_usuario(request):
    if is_rate_limited(request, 'register', limit=10, window_seconds=60):
        return JsonResponse({"error": "Demasiados intentos. Intenta de nuevo en un minuto."}, status=429)
    try:
        data = parse_json_body(request)
        email = str(data.get('email', '')).strip().lower()
        nombre = str(data.get('nombre', '')).strip()
        telefono = str(data.get('telefono', '')).strip()
        password = str(data.get('password', ''))
        artes_favoritas = str(data.get('artes_favoritas', 'literatura')).strip().lower()
        biografia = str(data.get('biografia', '')).strip()
        raw_dob = data.get('fecha_nacimiento')
        fecha_nacimiento = None
        if raw_dob:
            if not isinstance(raw_dob, str):
                raise ValueError("Formato de fecha de nacimiento inválido (use AAAA-MM-DD).")
            fecha_nacimiento = parse_date(raw_dob.strip())
            if fecha_nacimiento is None or fecha_nacimiento > timezone.localdate():
                raise ValueError("Fecha de nacimiento inválida.")

        if not email or not password or not nombre:
            return JsonResponse({"error": "Nombre, email y contraseña son obligatorios."}, status=400)

        _validate_new_password(password)

        if UsuarioBase.objects.filter(email=email).exists() or UsuarioTallerista.objects.filter(email=email).exists():
            return JsonResponse({"error": "El correo ya se encuentra registrado."}, status=400)

        nick = generate_unique_nickname(email)
        digits_phone = ''.join(c for c in telefono if c.isdigit())
        phone_num = int(digits_phone) if digits_phone else None

        arte_final = 'literatura'
        for arte in VALID_ARTES:
            if arte in artes_favoritas:
                arte_final = arte
                break

        user = UsuarioBase.objects.create(
            name=nombre,
            nick_name=nick,
            email=email,
            phone_number=phone_num,
            fav_art=arte_final,
            birth_date=fecha_nacimiento,
            biography=biografia,
            password=password
        )

        _set_session(request, user.id, 'usuario')
        return JsonResponse({"message": "Usuario registrado exitosamente", "user": _serialize_usuario(user)}, status=200)
    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en registro_usuario")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)


@require_http_methods(["POST"])
def registro_tallerista(request):
    if is_rate_limited(request, 'register', limit=10, window_seconds=60):
        return JsonResponse({"error": "Demasiados intentos. Intenta de nuevo en un minuto."}, status=429)
    try:
        data = parse_json_body(request)
        email = str(data.get('email', '')).strip().lower()
        nombre = str(data.get('nombre', '')).strip()
        telefono = str(data.get('telefono', '')).strip()
        password = str(data.get('password', ''))
        area_formacion = str(data.get('area_formacion', 'literatura')).strip().lower()
        anos_experiencia = int(data.get('anos_experiencia') or 0)
        biografia = str(data.get('biografia', '')).strip()

        if not email or not password or not nombre:
            return JsonResponse({"error": "Nombre, email y contraseña son obligatorios."}, status=400)

        _validate_new_password(password)

        if UsuarioTallerista.objects.filter(email=email).exists() or UsuarioBase.objects.filter(email=email).exists():
            return JsonResponse({"error": "El correo ya se encuentra registrado."}, status=400)

        nick = generate_unique_nickname(email)
        digits_phone = ''.join(c for c in telefono if c.isdigit())
        phone_num = int(digits_phone) if digits_phone else None
        area_final = area_formacion if area_formacion in VALID_ARTES else 'literatura'

        tallerista = UsuarioTallerista.objects.create(
            name=nombre,
            nick_name=nick,
            email=email,
            phone_number=phone_num,
            profession=area_final,
            years_experience=max(0, anos_experiencia),
            biography=biografia,
            password=password
        )

        _set_session(request, tallerista.id, 'tallerista')
        return JsonResponse(
            {"message": "Solicitud de tallerista enviada exitosamente", "user": _serialize_tallerista(tallerista)},
            status=200
        )
    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en registro_tallerista")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)


@require_http_methods(["POST"])
def login_view(request):
    if is_rate_limited(request, 'login', limit=10, window_seconds=60):
        return JsonResponse({"error": "Demasiados intentos de inicio de sesión. Espera un minuto."}, status=429)
    try:
        data = parse_json_body(request)
        email = str(data.get('email', '')).strip().lower()
        password = str(data.get('password', ''))
        rol = data.get('rol', 'usuario')

        if not email or not password:
            return JsonResponse({"error": "Correo y contraseña son requeridos."}, status=400)

        if rol == 'tallerista':
            user = UsuarioTallerista.objects.filter(email=email).first()
            if not user or not check_password(password, user.password):
                return JsonResponse({"error": "Credenciales inválidas para tallerista."}, status=401)
            _set_session(request, user.id, 'tallerista')
            return JsonResponse(_serialize_tallerista(user), status=200)

        user = UsuarioBase.objects.filter(email=email).first()
        if not user or not check_password(password, user.password):
            return JsonResponse({"error": "Credenciales inválidas para usuario."}, status=401)
        _set_session(request, user.id, 'usuario')
        return JsonResponse(_serialize_usuario(user), status=200)
    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en login_view")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)


@require_http_methods(["POST"])
def logout_view(request):
    request.session.flush()
    return JsonResponse({"message": "Sesión cerrada."}, status=200)


@require_http_methods(["GET"])
def me_view(request):
    user_id = request.session.get('user_id')
    rol = request.session.get('user_rol')
    if not user_id or not rol:
        return JsonResponse({"error": "No autenticado."}, status=401)

    if rol == 'tallerista':
        tallerista = UsuarioTallerista.objects.filter(id=user_id).first()
        if not tallerista:
            request.session.flush()
            return JsonResponse({"error": "No autenticado."}, status=401)
        return JsonResponse(_serialize_tallerista(tallerista), status=200)

    user = UsuarioBase.objects.filter(id=user_id).first()
    if not user:
        request.session.flush()
        return JsonResponse({"error": "No autenticado."}, status=401)
    return JsonResponse(_serialize_usuario(user), status=200)


@require_http_methods(["PUT"])
def perfil_usuario(request, user_id):
    auth_error = _require_session_owner(request, user_id, 'usuario')
    if auth_error:
        return auth_error

    try:
        user = UsuarioBase.objects.filter(id=user_id).first()
        if not user:
            return JsonResponse({"error": "Usuario no encontrado."}, status=404)

        data = parse_json_body(request)
        if 'nombre' in data and data['nombre']:
            user.name = str(data['nombre']).strip()
        if 'telefono' in data:
            tel = str(data['telefono']).strip()
            user.phone_number = int(tel) if tel.isdigit() else None
        if 'biografia' in data:
            user.biography = str(data['biografia']).strip()
        if 'artes_favoritas' in data and data['artes_favoritas']:
            artes_val = str(data['artes_favoritas']).lower()
            for arte in VALID_ARTES:
                if arte in artes_val:
                    user.fav_art = arte
                    break
        if 'foto_perfil' in data:
            user.profile_pic = _validate_profile_pic(data['foto_perfil'])
        if 'password' in data and data['password']:
            _validate_new_password(str(data['password']))
            user.password = make_password(str(data['password']))

        user.save()
        return JsonResponse(_serialize_usuario(user), status=200)
    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en perfil_usuario")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)


@require_http_methods(["PUT"])
def perfil_tallerista(request, tallerista_id):
    auth_error = _require_session_owner(request, tallerista_id, 'tallerista')
    if auth_error:
        return auth_error

    try:
        tallerista = UsuarioTallerista.objects.filter(id=tallerista_id).first()
        if not tallerista:
            return JsonResponse({"error": "Tallerista no encontrado."}, status=404)

        data = parse_json_body(request)
        if 'nombre_completo' in data and data['nombre_completo']:
            tallerista.name = str(data['nombre_completo']).strip()
        if 'telefono' in data:
            tel = str(data['telefono']).strip()
            tallerista.phone_number = int(tel) if tel.isdigit() else None
        if 'biografia' in data:
            tallerista.biography = str(data['biografia']).strip()
        if 'area_formacion' in data and data['area_formacion']:
            area = str(data['area_formacion']).lower()
            if area in VALID_ARTES:
                tallerista.profession = area
        if 'años_experiencia' in data:
            tallerista.years_experience = max(0, int(data['años_experiencia']))
        if 'foto_perfil' in data:
            tallerista.profile_pic = _validate_profile_pic(data['foto_perfil'])
        if 'password' in data and data['password']:
            _validate_new_password(str(data['password']))
            tallerista.password = make_password(str(data['password']))

        tallerista.save()
        return JsonResponse(_serialize_tallerista(tallerista), status=200)
    except ValueError as e:
        return JsonResponse({"error": str(e)}, status=400)
    except Exception:
        logger.exception("Error inesperado en perfil_tallerista")
        return JsonResponse({"error": "Error interno del servidor."}, status=500)
