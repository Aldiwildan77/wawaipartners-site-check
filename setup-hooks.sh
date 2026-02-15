#!/bin/bash

# Setup script to install git hooks

echo "🔧 Setting up git hooks..."

# Get the root directory of the git repository
ROOT_DIR=$(git rev-parse --show-toplevel)

# Make pre-commit executable
chmod +x "$ROOT_DIR/pre-commit"

# Remove existing pre-commit hook if it exists
if [ -e "$ROOT_DIR/.git/hooks/pre-commit" ]; then
  rm "$ROOT_DIR/.git/hooks/pre-commit"
fi

# Create symlink
ln -s ../../pre-commit "$ROOT_DIR/.git/hooks/pre-commit"

echo "✅ Git hooks installed successfully!"
echo ""
echo "The pre-commit hook will now run build checks before each commit."
