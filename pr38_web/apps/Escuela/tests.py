import datetime
import json
from django.core.cache import cache
from django.test import Client, TestCase
from apps.Escuela.models import Taller
from apps.users.models import UsuarioTallerista


class EscuelaSecurityTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.tallerista = UsuarioTallerista.objects.create(
            name="Profe",
            nick_name="profe1",
            email="profe@example.com",
            profession="literatura",
            years_experience=4,
            password="Str0ngPassword!1",
        )
        self.taller = Taller.objects.create(
            nombre="Poesía Viva",
            tipo_taller="literatura",
            fk_tallerista=self.tallerista,
            fecha=datetime.date(2026, 12, 1),
            hora=datetime.time(18, 0),
            duracion=2,
        )

    def test_honeypot_blocks_spam_enrollment(self):
        res = self.client.post(
            "/api/inscripcion",
            data=json.dumps({
                "taller_id": self.taller.id,
                "nombre": "Bot Spam",
                "email": "bot@example.com",
                "telefono": "3001234567",
                "_honey": "http://spam.example.com",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_valid_enrollment_succeeds(self):
        res = self.client.post(
            "/api/inscripcion",
            data=json.dumps({
                "taller_id": self.taller.id,
                "nombre": "Ana Pérez",
                "email": "ana@example.com",
                "telefono": "3001234567",
                "_honey": "",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json().get("already_enrolled"))
