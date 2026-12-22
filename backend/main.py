# backend/main.py
from datetime import date
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from base_datos import Base, SessionLocal, engine
from control.auth_ctrl import router as auth_router
from control.importacion_ctrl import router as importacion_router
from control.consulta_ctrl import router as consulta_router
from control.nomina_ctrl import router as nomina_router
from control.do_ctrl import router as do_ctrl_router
from control.plantillas_ctrl import router as plantillas_router
from entidad.tablas import Area, ConfiguracionReglas, Feriado, Usuario
from seguridad import generar_hash

app = FastAPI(title="DCAA Nettplus API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://.*:5173",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def inicializar_sistema():
    Base.metadata.create_all(bind=engine)
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(text(
                'ALTER TABLE colaboradores ADD COLUMN IF NOT EXISTS "idZBioTime" VARCHAR(50);'
            ))
    db = SessionLocal()
    try:
        if db.query(Usuario).count() == 0:
            db.add_all([
                Usuario(username="rrhh", passwordHash=generar_hash("Nettplus2026*"), rol="RRHH"),
                Usuario(username="contabilidad", passwordHash=generar_hash("Nettplus2026*"), rol="Contabilidad"),
                Usuario(username="do_talento", passwordHash=generar_hash("Nettplus2026*"), rol="DO"),
            ])
        if db.query(Area).count() == 0:
            db.add_all([
                Area(nombreArea="Operaciones"),
                Area(nombreArea="Soporte Técnico"),
                Area(nombreArea="Administración"),
            ])
        if db.query(ConfiguracionReglas).count() == 0:
            db.add(ConfiguracionReglas())
        if db.query(Feriado).count() == 0:
            db.add_all([
                Feriado(fecha=date(2026, 11, 2), descripcion="Día de los Difuntos"),
                Feriado(fecha=date(2026, 11, 3), descripcion="Independencia de Cuenca"),
                Feriado(fecha=date(2026, 12, 25), descripcion="Navidad"),
                Feriado(fecha=date(2027, 1, 1), descripcion="Año Nuevo"),
            ])
        db.commit()
    finally:
        db.close()

app.include_router(auth_router)
app.include_router(importacion_router)
app.include_router(consulta_router)
app.include_router(nomina_router)
app.include_router(do_ctrl_router)
app.include_router(plantillas_router)


@app.get("/api/health")
def estado():
    return {"sistema": "DCAA Nettplus", "estado": "Operativo"}