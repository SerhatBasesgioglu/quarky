#!/bin/bash

set -euo pipefail

api="http://localhost:8080/api/concepts"
admin_key="${ADMIN_KEY:-dev-admin-key}"

generated_concepts_json=$(mktemp)
combined_concepts_json=$(mktemp)
trap 'rm -f "$generated_concepts_json" "$combined_concepts_json"' EXIT

node load-test-concepts.mjs > "$generated_concepts_json"
jq -s 'add' concept.json "$generated_concepts_json" > "$combined_concepts_json"

concepts_json=$(curl -s "$api")

jq -c '.[]' "$combined_concepts_json" | while read -r concept; do
  payload=$(jq 'del(.dependencies)' <<< "$concept")
  concept_name=$(jq -r '.name' <<< "$concept")

  if jq -e --arg name "$concept_name" '.[] | select(.name == $name)' <<< "$concepts_json" > /dev/null; then
    continue
  fi

  curl -v -X POST "$api" \
    -H "X-Admin-Key: $admin_key" \
    -H "Content-Type: application/json" \
    -d "$payload"
done

concepts_json=$(curl -s "$api")

jq -c '.[] | select(.dependencies) | {name, dependencies}' "$combined_concepts_json" | while read -r concept; do
  concept_name=$(jq -r '.name' <<< "$concept")
  concept_id=$(jq -r --arg name "$concept_name" '.[] | select(.name == $name) | .id' <<< "$concepts_json")

  if [[ -z "$concept_id" ]]; then
    echo "Missing concept id for $concept_name" >&2
    continue
  fi

  jq -r '.dependencies[]' <<< "$concept" | while read -r dependency_name; do
    dependency_id=$(jq -r --arg name "$dependency_name" '.[] | select(.name == $name) | .id' <<< "$concepts_json")

    if [[ -z "$dependency_id" ]]; then
      echo "Missing dependency id for $dependency_name" >&2
      continue
    fi

    curl -s -X POST "$api/$concept_id/dependencies/$dependency_id" \
      -H "X-Admin-Key: $admin_key" \
      -H "Content-Type: application/json" \
      -d '{}' > /dev/null
  done
done
