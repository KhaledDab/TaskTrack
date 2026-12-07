from pathlib import Path

from alembic import command
from alembic.config import Config

from app.config import settings

BACKEND_DIR = Path(__file__).resolve().parents[1]


def test_migrations_upgrade_and_match_models(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{tmp_path / 'new' / 'test.db'}")
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))

    command.upgrade(config, "head")
    command.check(config)  # fails if the models have changes without a migration
    command.downgrade(config, "base")
