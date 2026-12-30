#!/usr/bin/env bash
# Idempotent setup script for Ubuntu 22.04/24.04 on Oracle Cloud Always Free (ARM64 or AMD64)
set -euo pipefail

echo "==> Installing Docker Engine & Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl gnupg openssl
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker "$USER"
fi

echo "==> Opening HTTP/HTTPS ports in OS firewall (Oracle Ubuntu iptables gotcha)..."
sudo iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save
fi

if [ ! -f .env.prod ]; then
  echo "==> Generating .env.prod with strong random secrets..."
  PG_PASS="$(openssl rand -hex 24)"
  JWT_KEY="$(openssl rand -base64 32)"
  cat > .env.prod <<EOF
DOMAIN=:80
POSTGRES_DB=cadence
POSTGRES_USER=cadence
POSTGRES_PASSWORD=${PG_PASS}
JWT_SECRET=${JWT_KEY}
APP_COOKIE_SECURE=false
APP_COOKIE_SAMESITE=Lax
APP_CORS_ALLOWED_ORIGINS=http://YOUR_PUBLIC_IP
APP_FRONTEND_URL=http://YOUR_PUBLIC_IP
SPRINGDOC_ENABLED=false
EOF
  chmod 600 .env.prod
  echo "Created .env.prod — edit DOMAIN, APP_COOKIE_SECURE, APP_CORS_ALLOWED_ORIGINS, and APP_FRONTEND_URL before starting."
else
  echo ".env.prod already exists, keeping it intact."
fi

echo "==> Creating daily PostgreSQL backup directory..."
mkdir -p "$HOME/cadence-backups"
echo "Done! Log out and back in if docker was just installed, then run:"
echo "  docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build"
