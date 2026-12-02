from app.core.config import Settings


def test_database_url_is_optional_for_health_startup():
    settings = Settings(_env_file=None)

    assert settings.database_url is None


def test_external_integrations_are_optional_for_local_health_startup():
    settings = Settings(_env_file=None,
                       database_url="postgresql+psycopg://bleca:secret@localhost/bleca")

    assert settings.supabase_url is None
    assert settings.supabase_service_role_key is None
    assert settings.gemini_api_key is None
