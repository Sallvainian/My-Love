#!/bin/bash
# ci-local.sh - Mirror CI pipeline locally for debugging
# Usage: ./scripts/ci-local.sh [--skip-lint] [--skip-unit]

set -e

SKIP_LINT=false
SKIP_UNIT=false

# Parse arguments
for arg in "$@"; do
  case $arg in
    --skip-lint) SKIP_LINT=true ;;
    --skip-unit) SKIP_UNIT=true ;;
    --help)
      echo "Usage: ./scripts/ci-local.sh [options]"
      echo ""
      echo "Options:"
      echo "  --skip-lint   Skip lint and type check"
      echo "  --skip-unit   Skip unit tests"
      echo "  --help        Show this help"
      exit 0
      ;;
  esac
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔍 Running CI Pipeline Locally"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Stage 1: Lint & Type Check
if [ "$SKIP_LINT" = false ]; then
  echo "📋 Stage 1: Lint & Type Check"
  echo "--------------------------------------------"

  echo "Running ESLint..."
  npm run lint || { echo "❌ Lint failed"; exit 1; }

  echo "Running TypeScript type check..."
  npm run typecheck || { echo "❌ Type check failed"; exit 1; }

  # Mirrors the "Edge Function tests" step in .github/workflows/test.yml.
  # supabase/functions/** is outside both `npm run lint` (src tests scripts) and
  # every tsconfig, so this is the only stage that sees the bounded upload
  # handler and the push sender at all. Skipped with a warning rather than a failure when deno is
  # absent, since it is not in .mise.toml.
  if command -v deno >/dev/null 2>&1; then
    echo "Running Edge Function tests (deno)..."
    deno test --no-lock supabase/functions/_shared/ \
      || { echo "❌ Edge Function tests failed"; exit 1; }
    deno test --no-lock supabase/functions/upload-love-note-image/ \
      || { echo "❌ Edge Function tests failed"; exit 1; }
    deno test --no-lock supabase/functions/send-push/ \
      || { echo "❌ Edge Function tests failed"; exit 1; }
  else
    echo "⚠️  deno not found — skipping Edge Function tests (CI runs them)"
  fi

  echo "✅ Lint & Type Check passed"
  echo ""
else
  echo "⏭️  Skipping lint (--skip-lint)"
  echo ""
fi

# Stage 2: Unit Tests
if [ "$SKIP_UNIT" = false ]; then
  echo "🧪 Stage 2: Unit Tests"
  echo "--------------------------------------------"

  npm run test:unit || { echo "❌ Unit tests failed"; exit 1; }

  # CI runs the suite shuffled (test:unit:coverage, seeded with the run
  # number). A fresh seed each local run, printed so a failure can be replayed.
  SHUFFLE_SEED=${SEED:-$RANDOM}
  echo "Running unit tests shuffled (SEED=$SHUFFLE_SEED)..."
  SEED=$SHUFFLE_SEED npm run test:unit:coverage \
    || { echo "❌ Shuffled unit tests failed (replay with SEED=$SHUFFLE_SEED)"; exit 1; }

  echo "✅ Unit tests passed"
  echo ""
else
  echo "⏭️  Skipping unit tests (--skip-unit)"
  echo ""
fi

# Stage 3: E2E Tests
echo "🎭 Stage 3: E2E Tests"
echo "--------------------------------------------"

npm run test:e2e || { echo "❌ E2E tests failed"; exit 1; }

echo "✅ E2E tests passed"
echo ""

# Stage 4: Burn-in (reduced iterations for local)
echo "🔥 Stage 4: Burn-in (3 iterations)"
echo "--------------------------------------------"

for i in {1..3}; do
  echo "Burn-in iteration $i/3..."
  npm run test:e2e:raw || { echo "❌ Burn-in failed on iteration $i"; exit 1; }
done

echo "✅ Burn-in passed (3/3)"
echo ""

# Summary
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Local CI Pipeline Passed"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Your changes are ready for CI!"
