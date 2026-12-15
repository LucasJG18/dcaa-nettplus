# backend/control/auth_ctrl.py
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from base_datos import obtener_db
from entidad.tablas import Usuario
from seguridad import crear_token_sesion, generar_hash, necesita_migracion, verificar_hash

router = APIRouter(prefix="/api/auth", tags=["UC-001 Autenticación"])

class LoginRequest(BaseModel):
    username: str
    password: str

@router.post("/login")
def iniciar_sesion(datos: LoginRequest, db: Session = Depends(obtener_db)):
    usuario = db.query(Usuario).filter_by(username=datos.username).first()
    ahora = datetime.utcnow()

    if not usuario:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales incorrectas")

    if usuario.bloqueadoHasta and usuario.bloqueadoHasta > ahora:
        mins = int((usuario.bloqueadoHasta - ahora).total_seconds() // 60) + 1
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail=f"Cuenta bloqueada. Intente en {mins} min.")

    if not verificar_hash(datos.password, usuario.passwordHash):
        usuario.intentosFallidos += 1
        if usuario.intentosFallidos >= 5:
            usuario.bloqueadoHasta = ahora + timedelta(minutes=15)
            usuario.intentosFallidos = 0
            db.commit()
            raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="Cuenta bloqueada por 15 minutos")
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales incorrectas")

    usuario.intentosFallidos = 0
    usuario.bloqueadoHasta = None
    if necesita_migracion(usuario.passwordHash):
        usuario.passwordHash = generar_hash(datos.password)
    db.commit()

    token = crear_token_sesion(usuario, db)
    return {"access_token": token, "username": usuario.username, "rol": usuario.rol}
