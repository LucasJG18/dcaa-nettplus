import os
import uuid
from datetime import datetime, timedelta
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from base_datos import obtener_db
from entidad.tablas import Sesion, Usuario

JWT_SECRET = os.getenv("JWT_SECRET", "clave_secreta_dcaa_nettplus_2026")
JWT_ALGO = "HS256"
ph = PasswordHasher()

def generar_hash(password: str) -> str:
    return ph.hash(password)

def verificar_hash(password: str, password_hash: str) -> bool:
    try:
        return ph.verify(password_hash, password)
    except VerifyMismatchError:
        return False

def crear_token_sesion(usuario: Usuario, db: Session) -> str:
    id_sesion = uuid.uuid4().hex
    ahora = datetime.utcnow()
    db.add(Sesion(idSesion=id_sesion, idUsuario=usuario.idUsuario, fechaInicio=ahora, ultimaActividad=ahora, activa=True))
    db.commit()
    payload = {"sub": usuario.username, "rol": usuario.rol, "sid": id_sesion}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

def exigir_rol(*roles_permitidos: str):
    def dependencia(authorization: str = Header(None), db: Session = Depends(obtener_db)) -> Usuario:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token no proporcionado")
        token = authorization.split(" ", 1)[1]
        try:
            datos = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        except jwt.PyJWTError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

        sesion = db.query(Sesion).filter_by(idSesion=datos.get("sid"), activa=True).first()
        ahora = datetime.utcnow()
        if not sesion or (ahora - sesion.ultimaActividad) > timedelta(minutes=15):
            if sesion:
                sesion.activa = False
                db.commit()
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesión expirada por inactividad (15 min)")

        sesion.ultimaActividad = ahora
        usuario = db.query(Usuario).filter_by(username=datos.get("sub")).first()
        if not usuario or (roles_permitidos and usuario.rol not in roles_permitidos):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acceso denegado para este rol")
        db.commit()
        return usuario
    return dependencia
