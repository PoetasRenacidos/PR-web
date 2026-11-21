# pyrefly: ignore [untyped-import]
from django.urls import path
from .views import listar_talleres, inscripcion_taller

urlpatterns = [
    path('talleres', listar_talleres, name='api_listar_talleres'),
    path('inscripcion', inscripcion_taller, name='api_inscripcion_taller'),
]
