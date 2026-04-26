#!/bin/bash

set -euo pipefail

api="http://localhost:8080/api/concepts"
admin_key="${ADMIN_KEY:-dev-admin-key}"

generated_concepts_json=$(mktemp)
combined_concepts_json=$(mktemp)
normalized_concepts_json=$(mktemp)
trap 'rm -f "$generated_concepts_json" "$combined_concepts_json" "$normalized_concepts_json"' EXIT

node load-test-concepts.mjs > "$generated_concepts_json"
jq -s 'add' concept.json "$generated_concepts_json" > "$combined_concepts_json"
node normalize-concepts.mjs concept.json "$generated_concepts_json" > "$normalized_concepts_json"

concepts_json=$(curl -s "$api")

jq -c '.[]' "$normalized_concepts_json" | while read -r concept; do
  payload=$(jq '{name, description}' <<< "$concept")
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

jq -c '.[]' "$normalized_concepts_json" | while read -r concept; do
  concept_name=$(jq -r '.name' <<< "$concept")
  concept_id=$(jq -r --arg name "$concept_name" '.[] | select(.name == $name) | .id' <<< "$concepts_json")

  if [[ -z "$concept_id" ]]; then
    echo "Missing concept id for $concept_name" >&2
    continue
  fi

  existing_stages=$(jq -c --arg name "$concept_name" '.[] | select(.name == $name) | .stages' <<< "$concepts_json")

  jq -c '.stages[]' <<< "$concept" | while read -r stage; do
    stage_name=$(jq -r '.name' <<< "$stage")

    if jq -e --arg name "$stage_name" '.[] | select(.name == $name)' <<< "$existing_stages" > /dev/null; then
      continue
    fi

    curl -s -X POST "$api/$concept_id/stages" \
      -H "X-Admin-Key: $admin_key" \
      -H "Content-Type: application/json" \
      -d "$(jq '{name, description}' <<< "$stage")" > /dev/null
  done
done

concepts_json=$(curl -s "$api")

jq -c '.[]' "$normalized_concepts_json" | while read -r concept; do
  concept_name=$(jq -r '.name' <<< "$concept")

  jq -c '.stages[]' <<< "$concept" | while read -r stage; do
    stage_name=$(jq -r '.name' <<< "$stage")
    stage_id=$(jq -r --arg concept "$concept_name" --arg stage "$stage_name" '.[] | select(.name == $concept) | .stages[] | select(.name == $stage) | .id' <<< "$concepts_json")

    if [[ -z "$stage_id" ]]; then
      echo "Missing stage id for $concept_name / $stage_name" >&2
      continue
    fi

    jq -c '.dependencies[]?' <<< "$stage" | while read -r dependency; do
      dependency_concept=$(jq -r '.concept' <<< "$dependency")
      dependency_stage=$(jq -r '.stage' <<< "$dependency")
      dependency_stage_id=$(jq -r --arg concept "$dependency_concept" --arg stage "$dependency_stage" '.[] | select(.name == $concept) | .stages[] | select(.name == $stage) | .id' <<< "$concepts_json")

      if [[ -z "$dependency_stage_id" ]]; then
        echo "Missing dependency stage for $dependency_concept / $dependency_stage" >&2
        continue
      fi

      curl -s -X POST "http://localhost:8080/api/stages/$stage_id/dependencies/$dependency_stage_id" \
        -H "X-Admin-Key: $admin_key" \
        -H "Content-Type: application/json" \
        -d '{}' > /dev/null
    done
  done
done
