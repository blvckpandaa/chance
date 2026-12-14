from unittest import mock

from django.core.cache import cache

from accounts import sms


def test_stub_without_credentials(settings, caplog):
    settings.ESKIZ_EMAIL = ""
    with mock.patch("accounts.sms.requests.post") as post, caplog.at_level("INFO"):
        sms.send_sms("+998901234567", "hello")
    post.assert_not_called()
    assert "SMS stub" in caplog.text


def test_eskiz_login_and_send(settings):
    cache.clear()
    settings.ESKIZ_EMAIL = "x@example.com"
    settings.ESKIZ_PASSWORD = "secret"
    login = mock.Mock(status_code=200, json=lambda: {"data": {"token": "tok"}})
    sent = mock.Mock(status_code=200)
    with mock.patch("accounts.sms.requests.post", side_effect=[login, sent]) as post:
        sms.send_sms("+998901234567", "hello")
    url, kwargs = post.call_args_list[1][0][0], post.call_args_list[1][1]
    assert url.endswith("/message/sms/send")
    assert kwargs["headers"]["Authorization"] == "Bearer tok"
    assert kwargs["data"]["mobile_phone"] == "998901234567"
