from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "lost_found.db"
SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_schema_columns():
    """Safely migrate existing SQLite tables without losing user data."""
    with engine.begin() as conn:
        for legacy_table, legacy_col in (
            ("ownership_verifications", "questions_json"),
            ("recovery_records", "meetup_spot"),
        ):
            cols = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({legacy_table})")).fetchall()
            }
            if legacy_col in cols:
                count = conn.execute(text(f"SELECT COUNT(*) FROM {legacy_table}")).scalar() or 0
                if count == 0:
                    conn.execute(text(f"DROP TABLE {legacy_table}"))

    from models import OwnershipVerification, RecoveryRecord  # noqa: F401

    Base.metadata.create_all(bind=engine)

    migrations = {
        "lost_items": {
            "private_ownership_details": "TEXT",
        },
        "potential_matches": {
            "timestamp_compatibility": "INTEGER NOT NULL DEFAULT 0",
            "matching_features_json": "TEXT",
            "differences_json": "TEXT",
        },
    }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            }
            for col_name, col_def in cols.items():
                if col_name not in existing:
                    conn.execute(
                        text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}")
                    )


def get_db():
    """Yield a SQLAlchemy database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
