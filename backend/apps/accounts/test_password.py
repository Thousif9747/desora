from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User


class PasswordTest(APITestCase):
    def test_change_and_revoke(self):
        old, new = 'Old-test-29481', 'New-test-53482'
        admin = User.objects.create_superuser('check@example.invalid', old)
        refresh = RefreshToken.for_user(admin)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + str(refresh.access_token))
        path = '/api/auth/change-password/'
        data = dict(current_password='incorrect', new_password=new, confirm_password=new)
        self.assertEqual(self.client.post(path, data).status_code, 400)
        data['current_password'] = old
        self.assertEqual(self.client.post(path, data).status_code, 204)
        self.assertEqual(self.client.get('/api/auth/profile/').status_code, 401)
        self.client.credentials()
        self.assertEqual(self.client.post('/api/auth/refresh/', {'refresh': str(refresh)}).status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login/', {'email':admin.email,'password':new}).status_code, 200)
