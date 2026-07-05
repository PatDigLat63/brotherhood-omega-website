"""Configuration with Pydantic settings"""
import os
from typing import Optional, List
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DROPLET_IP: str = "206.189.118.255"
    # Security - REQUIRED: Must be set via environment variables, no defaults
    MASTER_ENCRYPTION_KEY: SecretStr = Field(..., validation_alias="MASTER_ENCRYPTION_KEY")
    JWT_SECRET_KEY: SecretStr = Field(..., validation_alias="JWT_SECRET_KEY")
    TELEGRAM_BOT_TOKEN: SecretStr = Field(..., validation_alias="TELEGRAM_BOT_TOKEN")
    # Agent seeds - REQUIRED: Must be set via environment variables, no defaults
    A2A_PATRICK_SEED: SecretStr = Field(..., validation_alias="A2A_PATRICK_SEED")
    A2A_HASHIM_SEED: SecretStr = Field(..., validation_alias="A2A_HASHIM_SEED")
    A2A_BOSSMAN_SEED: SecretStr = Field(..., validation_alias="A2A_BOSSMAN_SEED")
    A2A_DJ_SEED: SecretStr = Field(..., validation_alias="A2A_DJ_SEED")
    # Agent API Keys - REQUIRED: Must be set via environment variables, no defaults
    AGENT_PATRICK_API_KEY: SecretStr = Field(..., validation_alias="AGENT_PATRICK_API_KEY")
    AGENT_HASHIM_API_KEY: SecretStr = Field(..., validation_alias="AGENT_HASHIM_API_KEY")
    AGENT_BOSSMAN_API_KEY: SecretStr = Field(..., validation_alias="AGENT_BOSSMAN_API_KEY")
    AGENT_DJ_API_KEY: SecretStr = Field(..., validation_alias="AGENT_DJ_API_KEY")
    # External API Keys - Optional
    HELIUS_API_KEY: Optional[SecretStr] = Field(None, validation_alias="HELIUS_API_KEY")
    BIRDEYE_API_KEY: Optional[SecretStr] = Field(None, validation_alias="BIRDEYE_API_KEY")
    # Database and Cache - REQUIRED
    DATABASE_URL: str = Field(..., validation_alias="DATABASE_URL")
    REDIS_URL: str = Field(..., validation_alias="REDIS_URL")
    # JWT Configuration
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRATION_HOURS: int = 24
    # API URLs
    HELIUS_RPC_URL: str = "https://mainnet.helius-rpc.com"
    JUPITER_API_URL: str = "https://quote-api.jup.ag/v6"
    JUPITER_PRIORITY_FEE_MICROLAMPORTS: int = 50000
    BIRDEYE_BASE_URL: str = "https://public-api.birdeye.so"
    RUGCHECK_API_URL: str = "https://api.rugcheck.xyz/v1"
    JITO_API_URL: str = "https://mainnet.block-engine.jito.wtf/api/v1"
    JITO_TIP_LAMPORTS: int = 1000000
    USE_JITO_BUNDLES: bool = True
    ETH_RPC_URL: str = "https://eth-mainnet.g.alchemy.com/v2/"
    BSC_RPC_URL: str = "https://bsc-dataseed.binance.org/"
    POLYGON_RPC_URL: str = "https://polygon-rpc.com/"
    BTC_API_URL: str = "https://mempool.space/api"
    HEDERA_MIRROR_NODE: str = "https://mainnet-public.mirrornode.hedera.com"
    LIFI_API_URL: str = "https://li.quest/v1"
    # Telegram Configuration - REQUIRED
    TELEGRAM_CHAT_ID: str = Field(..., validation_alias="TELEGRAM_CHAT_ID")
    TELEGRAM_WEBHOOK_URL: str = Field(..., validation_alias="TELEGRAM_WEBHOOK_URL")
    TELEGRAM_WEBHOOK_SECRET: str = Field(..., validation_alias="TELEGRAM_WEBHOOK_SECRET")
    GOD_USER_IDS: str = Field(..., validation_alias="GOD_USER_IDS")
    # Logging
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "json"
    # Trading Configuration
    DEFAULT_SLIPPAGE_BPS: int = 150
    MAX_SLIPPAGE_BPS: int = 300
    SIMULATE_BEFORE_EXECUTE: bool = True
    MIN_SOL_BALANCE: float = 0.05
    MAX_DAILY_TRADES_PER_AGENT: int = 50
    GLOBAL_EMERGENCY_STOP: bool = False
    YOLO_MULTIPLIER: float = 75.0
    MAX_DRAWDOWN_PCT: float = 18.0
    COMPOUND_RATIO: float = 92.0
    RESERVE_RATIO: float = 8.0
    COMPOUND_INTERVAL: int = 3600
    TRADE_INTERVAL: int = 30
    SCAN_INTERVAL: int = 60
    CROSS_CHAIN_SCAN_INTERVAL: int = 3600
    DUST_THRESHOLD_USD: float = 1.0
    ARB_MIN_PROFIT_PCT: float = 2.0
    ARB_MAX_BRIDGE_TIME_MIN: int = 30
    DEAD_POSITION_THRESHOLD_DAYS: int = 30
    
    model_config = {"env_file": ".env", "extra": "ignore"}
    
    @property
    def god_user_ids_list(self) -> List[int]:
        return [int(x.strip()) for x in self.GOD_USER_IDS.split(",")]
    
    @property
    def helius_rpc_url(self) -> str:
        if self.HELIUS_API_KEY:
            return f"{self.HELIUS_RPC_URL}/?api-key={self.HELIUS_API_KEY.get_secret_value()}"
        return self.HELIUS_RPC_URL
    
    @property
    def birdeye_headers(self) -> dict:
        if self.BIRDEYE_API_KEY:
            return {"X-API-KEY": self.BIRDEYE_API_KEY.get_secret_value()}
        return {}

# Lazy-load settings to allow imports without environment variables
_settings: Optional[Settings] = None

def get_settings() -> Settings:
    """Get or create settings instance (lazy-loaded)."""
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings

# Compatibility: provide settings instance on first import
# This will fail if required env vars are not set
try:
    settings = Settings()
except Exception:
    # Fallback: settings will be initialized on first use via get_settings()
    settings = None

def _get_or_create_settings() -> Settings:
    """Internal helper to get settings, creating if needed."""
    global settings
    if settings is None:
        settings = get_settings()
    return settings
