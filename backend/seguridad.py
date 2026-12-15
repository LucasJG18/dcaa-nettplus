import os
import uuid
import secrets
import hmac
import hashlib
from datetime import datetime, timedelta
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError
from fastapi import Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from base_datos import obtener_db
from entidad.tablas import Sesion, Usuario

JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
JWT_ALGO = "HS256"
ph = PasswordHasher()

def generar_hash(password: str) -> str:
    return ph.hash(password)

def verificar_hash(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    if password_hash.startswith("$argon2"):
        try:
            return ph.verify(password_hash, password)
        except (VerifyMismatchError, InvalidHashError):
            return False

    if password_hash.startswith("md5$"):
        return hmac.compare_digest(password_hash.split("$", 1)[1], hashlib.md5(password.encode()).hexdigest())
    if password_hash.startswith("sha1$"):
        return hmac.compare_digest(password_hash.split("$", 1)[1], hashlib.sha1(password.encode()).hexdigest())
    if password_hash.startswith("sha256$"):
        return hmac.compare_digest(password_hash.split("$", 1)[1], hashlib.sha256(password.encode()).hexdigest())
    if len(password_hash) == 32:
        return hmac.compare_digest(password_hash.lower(), hashlib.md5(password.encode()).hexdigest())
    if len(password_hash) == 40:
        return hmac.compare_digest(password_hash.lower(), hashlib.sha1(password.encode()).hexdigest())
    if len(password_hash) == 64:
        return hmac.compare_digest(password_hash.lower(), hashlib.sha256(password.encode()).hexdigest())
    # Compatibilidad temporal con contraseñas almacenadas en texto plano.
    return hmac.compare_digest(password_hash, password)


def necesita_migracion(password_hash: str) -> bool:
    if not password_hash or not password_hash.startswith("$argon2"):
        return True
    try:
        return ph.check_needs_rehash(password_hash)
    except InvalidHashError:
        return True

def crear_token_sesion(usuario: Usuario, db: Session) -> str:
    id_sesion = uuid.uuid4().hex
    ahora = datetime.utcnow()
    db.add(Sesion(idSesion=id_sesion, idUsuario=usuario.idUsuario, fechaInicio=ahora, ultimaActividad=ahora, activa=True))
    db.commit()
    payload = {
        "sub": usuario.username,
        "rol": usuario.rol,
        "exp": ahora + timedelta(minutes=30),
        "jti": uuid.uuid4().hex,
        "sid": id_sesion,
    }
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

        if not datos.get("jti"):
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
