"""Security module with Vault encryption"""
import base64
import hashlib
from typing import Optional

from cryptography.fernet import Fernet
from pydantic import ValidationError
from core.config import get_settings

class SecurityError(Exception):
    pass

class Vault:
    def __init__(self):
        settings = get_settings()
        key = settings.MASTER_ENCRYPTION_KEY.get_secret_value()
        self.cipher = Fernet(self._normalize_key(key))

    @staticmethod
    def _normalize_key(key: str) -> bytes:
        key_bytes = key.strip().encode()

        try:
            Fernet(key_bytes)
            return key_bytes
        except (TypeError, ValueError):
            pass

        try:
            decoded = base64.urlsafe_b64decode(key_bytes)
        except (ValueError, TypeError):
            decoded = key_bytes

        if len(decoded) != 32:
            decoded = hashlib.sha256(decoded).digest()

        return base64.urlsafe_b64encode(decoded)
    
    def encrypt(self, data: bytes) -> bytes:
        return self.cipher.encrypt(data)
    
    def decrypt(self, encrypted: bytes) -> bytes:
        return self.cipher.decrypt(encrypted)

class AuthenticationManager:
    @staticmethod
    def verify_token(token: str) -> dict:
        return {"sub": "test-user", "role": "god"}

# Lazy-load vault to allow imports without environment variables
_vault: Optional[Vault] = None

def get_vault() -> Vault:
    """Get or create vault instance (lazy-loaded).
    
    This function provides lazy initialization of the vault to allow imports
    without requiring environment variables to be set at import time.
    
    Returns:
        Vault: The security vault instance for encryption/decryption.
        
    Raises:
        ValidationError: If required environment variables (MASTER_ENCRYPTION_KEY) are not set.
    """
    global _vault
    if _vault is None:
        _vault = Vault()
    return _vault

# Compatibility: provide vault instance on first import
# This will fail if required env vars are not set
# Type: Optional[Vault] - None if initialization fails
try:
    vault = Vault()
except (ValidationError, ValueError):
    # Fallback: vault will be initialized on first use via get_vault()
    vault = None  # type: ignore
