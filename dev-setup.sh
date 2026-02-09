#!/bin/bash

##############################################################################
# MayaDental Development Setup Script
#
# This script automates the initial development environment setup
# Usage: ./dev-setup.sh
##############################################################################

set -e  # Exit on error

echo "════════════════════════════════════════════════════════════════════════"
echo "  MayaDental Development Environment Setup"
echo "════════════════════════════════════════════════════════════════════════"
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to print colored output
print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${GREEN}➜${NC} $1"
}

# Check if Node.js is installed
echo "Checking prerequisites..."
echo ""

if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed"
    echo "  Please install Node.js 18+ from https://nodejs.org"
    exit 1
fi
print_success "Node.js $(node --version) found"

if ! command -v npm &> /dev/null; then
    print_error "npm is not installed"
    exit 1
fi
print_success "npm $(npm --version) found"

if ! command -v python3 &> /dev/null; then
    print_error "Python 3 is not installed"
    echo "  Please install Python 3.8+ from https://python.org"
    exit 1
fi
print_success "Python $(python3 --version) found"

echo ""
echo "────────────────────────────────────────────────────────────────────────"
echo "  Step 1: Frontend Setup"
echo "────────────────────────────────────────────────────────────────────────"
echo ""

cd frontend

if [ ! -f ".env" ]; then
    print_warning ".env file not found, creating from .env.example"
    cp .env.example .env
    print_success "Created frontend/.env"
    print_warning "Please edit frontend/.env with your Firebase configuration"
else
    print_success "frontend/.env already exists"
fi

print_info "Installing frontend dependencies..."
npm install
print_success "Frontend dependencies installed"

cd ..

echo ""
echo "────────────────────────────────────────────────────────────────────────"
echo "  Step 2: Backend Setup"
echo "────────────────────────────────────────────────────────────────────────"
echo ""

cd backend

if [ ! -d "venv" ]; then
    print_info "Creating Python virtual environment..."
    python3 -m venv venv
    print_success "Virtual environment created"
else
    print_success "Virtual environment already exists"
fi

print_info "Activating virtual environment..."
source venv/bin/activate

if [ ! -f ".env" ]; then
    print_warning ".env file not found, creating from .env.example"
    cp .env.example .env
    print_success "Created backend/.env"
    print_warning "Please edit backend/.env with your API keys and credentials"
else
    print_success "backend/.env already exists"
fi

print_info "Installing backend dependencies..."
pip install -r requirements.txt
print_success "Backend dependencies installed"

cd ..

echo ""
echo "────────────────────────────────────────────────────────────────────────"
echo "  Step 3: Environment Validation"
echo "────────────────────────────────────────────────────────────────────────"
echo ""

print_info "Running environment validation..."
cd backend
python scripts/check_environment.py || true
cd ..

echo ""
echo "════════════════════════════════════════════════════════════════════════"
echo "  Setup Complete!"
echo "════════════════════════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo ""
echo "1. Configure environment variables:"
echo "   - Edit backend/.env with your API keys"
echo "   - Edit frontend/.env with your Firebase config"
echo ""
echo "2. Run the migration script to create initial data:"
echo "   cd backend"
echo "   node scripts/migrate_to_dual_clinic.js"
echo ""
echo "3. Start the development servers:"
echo "   Terminal 1: cd backend && source venv/bin/activate && uvicorn main:app --reload"
echo "   Terminal 2: cd frontend && npm run dev"
echo ""
echo "4. Access the application:"
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:8000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "For detailed instructions, see README.md and DEPLOYMENT.md"
echo ""
