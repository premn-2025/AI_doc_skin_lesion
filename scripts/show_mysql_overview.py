import os
from sqlalchemy import inspect, text

# Use the app's configured SQLAlchemy engine (loads .env internally)
from backend.database import engine


def main():
    # Show sanitized URL and dialect
    try:
        url = engine.url.render_as_string(hide_password=True)
    except Exception:
        url = str(engine.url)
    print("DB URL:", url)
    print("Dialect:", getattr(engine, "dialect", None) and engine.dialect.name)

    # Try to print the current database name
    current_db = None
    try:
        with engine.connect() as conn:
            if engine.dialect.name.startswith("mysql"):
                current_db = conn.exec_driver_sql("SELECT DATABASE()").scalar()
            elif engine.dialect.name.startswith("mssql"):
                current_db = conn.exec_driver_sql("SELECT DB_NAME()").scalar()
            elif engine.dialect.name.startswith("sqlite"):
                current_db = str(engine.url)
    except Exception as e:
        print("Could not determine current database:", e)

    if current_db is not None:
        print("Current database:", current_db)

    # List tables using SQLAlchemy inspector
    try:
        insp = inspect(engine)
        tables = insp.get_table_names()
        print(f"Tables ({len(tables)}):")
        for name in sorted(tables):
            print(" -", name)
    except Exception as e:
        print("Failed to list tables:", e)


if __name__ == "__main__":
    main()
