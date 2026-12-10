from logging.config import fileConfig

from alembic import context

from app import models  # noqa: F401  (registers all tables on Base.metadata)
from app.database import Base, engine  # engine uses DATABASE_URL from .env

if context.config.config_file_name is not None:
    fileConfig(context.config.config_file_name)


def run_migrations() -> None:
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=Base.metadata,
            # SQLite can't change most columns in place; batch mode rebuilds the table instead.
            render_as_batch=True,
        )
        with context.begin_transaction():
            context.run_migrations()


run_migrations()
