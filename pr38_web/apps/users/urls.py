# pyrefly: ignore [untyped-import]
from django.urls import path
from .views import (
    registro_usuario,
    registro_tallerista,
    login_view,
    logout_view,
    me_view,
    perfil_usuario,
    perfil_tallerista,
)

urlpatterns = [
    path('usuario', registro_usuario, name='api_registro_usuario'),
    path('tallerista', registro_tallerista, name='api_registro_tallerista'),
    path('login', login_view, name='api_login'),
    path('logout', logout_view, name='api_logout'),
    path('me', me_view, name='api_me'),
    path('perfil/usuario/<int:user_id>', perfil_usuario, name='api_perfil_usuario'),
    path('perfil/tallerista/<int:tallerista_id>', perfil_tallerista, name='api_perfil_tallerista'),
]
