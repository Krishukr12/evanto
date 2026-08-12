#!/bin/bash
set -e

echo "🚀 Evanto Setup"
echo "======================"

# Check prerequisites
command -v node >/dev/null 2>&1 || { echo "❌ Node.js is required"; exit 1; }
command -v pnpm >/dev/null 2>&1 || { echo "❌ pnpm is required. Install: npm i -g pnpm"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "⚠️  Docker not found. You'll need PostgreSQL and Redis running manually."; }

# Copy env file
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
fi

# Install dependencies
echo "📦 Installing dependencies..."
pnpm install

# Start Docker services
if command -v docker >/dev/null 2>&1; then
  echo "🐳 Starting PostgreSQL and Redis..."
  docker compose up -d
  echo "⏳ Waiting for database..."
  sleep 5
fi

# Generate Prisma client
echo "🔧 Generating Prisma client..."
pnpm db:generate

# Run migrations
echo "🗄️  Running database migrations..."
cd packages/database && npx prisma db push && cd ../..

# Seed database
echo "🌱 Seeding database..."
pnpm db:seed

echo ""
echo "✅ Setup complete!"
echo ""
echo "Start development:"
echo "  pnpm dev              # API + customer-app + venue-manager + super-admin"
echo "  pnpm dev:api          # API only (port 4000)"
echo "  pnpm dev:customer     # Customer app (port 3000)"
echo "  pnpm dev:venue        # Evanto CRM (port 3001)"
echo "  pnpm dev:admin        # Super Admin (port 3002)"
echo ""
echo "Demo accounts:"
echo "  Admin:    admin@evanto.co.in / Password@123"
echo "  Owner:    owner1@evanto.co.in / Password@123"
echo "  Customer: customer1@example.com / Password@123"
