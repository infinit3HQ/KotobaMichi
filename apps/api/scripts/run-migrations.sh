#!/bin/bash
# Runs the published migration image (ghcr.io/infinit3hq/kotobamichi-migration, built from
# apps/api/Dockerfile.migration) against DATABASE_URL. The image runs `drizzle-kit migrate`
# with the SQL files from apps/api/drizzle/migrations at the commit it was built from.
# It never generates migrations: commit them before the image is built.
# Tags: latest, main, sha-<short sha> and sha-<full sha>.

set -e

# Default values
IMAGE_TAG="latest"
REGISTRY="ghcr.io"
REPOSITORY="infinit3hq/kotobamichi"
DATABASE_URL=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --tag)
      IMAGE_TAG="$2"
      shift 2
      ;;
    --registry)
      REGISTRY="$2"
      shift 2
      ;;
    --repository)
      REPOSITORY="$2"
      shift 2
      ;;
    --database-url)
      DATABASE_URL="$2"
      shift 2
      ;;
    --help)
      echo "Usage: $0 [OPTIONS]"
      echo "Options:"
      echo "  --tag TAG              Image tag, e.g. sha-<commit> (default: latest)"
      echo "  --registry REGISTRY    Container registry (default: ghcr.io)"
      echo "  --repository REPO      Image name without -migration (default: infinit3hq/kotobamichi)"
      echo "  --database-url URL     Database connection URL (required)"
      echo "  --help                 Show this help message"
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      echo "Use --help for usage information"
      exit 1
      ;;
  esac
done

# Validate required parameters
if [ -z "$DATABASE_URL" ]; then
  echo "Error: --database-url is required"
  exit 1
fi

# Construct full image name
FULL_IMAGE_NAME="${REGISTRY}/${REPOSITORY}-migration:${IMAGE_TAG}"

echo "Running Drizzle migrations..."
echo "Image: $FULL_IMAGE_NAME"
echo "Database URL (truncated): ${DATABASE_URL:0:25}..." # Only show first chars for security

# Run the migration container
docker run --rm \
  -e DATABASE_URL="$DATABASE_URL" \
  "$FULL_IMAGE_NAME"

echo "Drizzle migrations completed successfully!"
