import json
from django.core.cache import cache
from django.test import Client, TestCase
from apps.users.models import UsuarioBase, UsuarioTallerista


class UsersSecurityTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.user1 = UsuarioBase.objects.create(
            name="Usuario Uno",
            nick_name="user1",
            email="user1@example.com",
            fav_art="literatura",
            password="Str0ngPassword!1",
        )
        self.user2 = UsuarioBase.objects.create(
            name="Usuario Dos",
            nick_name="user2",
            email="user2@example.com",
            fav_art="pintura",
            password="Str0ngPassword!2",
        )
        self.tallerista = UsuarioTallerista.objects.create(
            name="Tallerista Uno",
            nick_name="tall1",
            email="tall1@example.com",
            profession="teatro",
            years_experience=3,
            password="Str0ngPassword!3",
        )

    def test_profile_update_requires_authentication(self):
        res = self.client.put(
            f"/api/perfil/usuario/{self.user1.id}",
            data=json.dumps({"nombre": "Hacked"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 401)

    def test_profile_update_blocks_idor_between_users(self):
        login_res = self.client.post(
            "/api/login",
            data=json.dumps({
                "email": "user1@example.com",
                "password": "Str0ngPassword!1",
                "rol": "usuario",
            }),
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)

        # Attempt to modify user2 while logged in as user1
        idor_res = self.client.put(
            f"/api/perfil/usuario/{self.user2.id}",
            data=json.dumps({"nombre": "Hacked User2"}),
            content_type="application/json",
        )
        self.assertEqual(idor_res.status_code, 403)
        self.user2.refresh_from_db()
        self.assertEqual(self.user2.name, "Usuario Dos")

        # Attempt to modify tallerista while logged in as usuario
        cross_role_res = self.client.put(
            f"/api/perfil/tallerista/{self.tallerista.id}",
            data=json.dumps({"nombre_completo": "Hacked Tall"}),
            content_type="application/json",
        )
        self.assertEqual(cross_role_res.status_code, 403)

    def test_profile_update_succeeds_for_owner_and_logout_invalidates(self):
        self.client.post(
            "/api/login",
            data=json.dumps({
                "email": "user1@example.com",
                "password": "Str0ngPassword!1",
                "rol": "usuario",
            }),
            content_type="application/json",
        )

        own_res = self.client.put(
            f"/api/perfil/usuario/{self.user1.id}",
            data=json.dumps({"nombre": "Usuario Uno Editado"}),
            content_type="application/json",
        )
        self.assertEqual(own_res.status_code, 200)
        self.user1.refresh_from_db()
        self.assertEqual(self.user1.name, "Usuario Uno Editado")

        me_res = self.client.get("/api/me")
        self.assertEqual(me_res.status_code, 200)

        logout_res = self.client.post("/api/logout")
        self.assertEqual(logout_res.status_code, 200)

        me_after = self.client.get("/api/me")
        self.assertEqual(me_after.status_code, 401)

    def test_weak_password_rejected_on_register(self):
        res = self.client.post(
            "/api/usuario",
            data=json.dumps({
                "nombre": "Nuevo",
                "email": "nuevo@example.com",
                "password": "123",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_invalid_profile_pic_rejected(self):
        self.client.post(
            "/api/login",
            data=json.dumps({
                "email": "user1@example.com",
                "password": "Str0ngPassword!1",
                "rol": "usuario",
            }),
            content_type="application/json",
        )
        res = self.client.put(
            f"/api/perfil/usuario/{self.user1.id}",
            data=json.dumps({"foto_perfil": "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)

    def test_csrf_enforced_on_post(self):
        csrf_client = Client(enforce_csrf_checks=True)
        res = csrf_client.post(
            "/api/login",
            data=json.dumps({
                "email": "user1@example.com",
                "password": "Str0ngPassword!1",
                "rol": "usuario",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 403)

    def test_readme_not_exposed_via_root(self):
        res = self.client.get("/README.md")
        self.assertEqual(res.status_code, 404)

    def test_invalid_birth_date_returns_400(self):
        res = self.client.post(
            "/api/usuario",
            data=json.dumps({
                "nombre": "Nuevo Usuario",
                "email": "fecha@example.com",
                "password": "Str0ngPassword!1",
                "fecha_nacimiento": "no-es-fecha",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
