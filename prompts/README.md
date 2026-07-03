# Prompts

This directory contains all LLM prompt definitions used across the **Workspace.AI** project, stored as structured YAML files.

Each YAML file is the **single source of truth** for its prompt — the actual text embedded in TypeScript source files is derived directly from these definitions.

---

## Folder Structure

```
prompts/
├── meetings/
│   ├── transcript-insight-system.yaml    # Primary system prompt for transcript analysis
│   ├── transcript-insight-recovery.yaml  # Fallback/recovery system prompt (second pass)
│   └── transcript-insight-user.yaml      # Dynamic user-turn template (both passes)
│   ├── transcript-week-1.yaml            # Week 1 aggregation prompt for monthly transcript sync
│   ├── transcript-week-2.yaml            # Week 2 aggregation prompt for monthly transcript sync
│   ├── transcript-week-3.yaml            # Week 3 aggregation prompt for monthly transcript sync
│   └── transcript-week-4.yaml            # Week 4 aggregation prompt for monthly transcript sync
└── projects/
    ├── project-classifier-system.yaml    # System prompt for Teams chat classification
    └── project-classifier-user.yaml      # Dynamic user-turn template for classification
```

---

## Prompt Inventory

| File | ID | Role | Feature | Used In |
|---|---|---|---|---|
| `projects/project-classifier-system.yaml` | `project-classifier-system` | system | Projects – Chat Classification | `features/projects/server/ai/prompt.ts` → `LLM_SYSTEM_PROMPT` |
| `projects/project-classifier-user.yaml` | `project-classifier-user` | user | Projects – Chat Classification | `features/projects/server/ai/prompt.ts` → `buildPrompt()` |
| `meetings/transcript-insight-system.yaml` | `transcript-insight-system` | system | Meetings – Transcript Analysis | `features/meetings/server/transcript-ai-provider.ts` → `TRANSCRIPT_INSIGHT_SYSTEM_PROMPT` |
| `meetings/transcript-insight-recovery.yaml` | `transcript-insight-recovery` | system | Meetings – Transcript Analysis | `features/meetings/server/transcript-ai-provider.ts` → `TRANSCRIPT_INSIGHT_RECOVERY_PROMPT` |
| `meetings/transcript-insight-user.yaml` | `transcript-insight-user` | user | Meetings – Transcript Analysis | `features/meetings/server/transcript-ai-provider.ts` → `buildTranscriptInsightPrompt()` |
| `meetings/transcript-week-1.yaml` | `transcript-week-1` | system | Meetings – Weekly Transcript Aggregation | `features/meetings/server/weekly-transcript-prompts.ts` → `getWeeklyTranscriptAggregationSystemPrompt("Week 1")` |
| `meetings/transcript-week-2.yaml` | `transcript-week-2` | system | Meetings – Weekly Transcript Aggregation | `features/meetings/server/weekly-transcript-prompts.ts` → `getWeeklyTranscriptAggregationSystemPrompt("Week 2")` |
| `meetings/transcript-week-3.yaml` | `transcript-week-3` | system | Meetings – Weekly Transcript Aggregation | `features/meetings/server/weekly-transcript-prompts.ts` → `getWeeklyTranscriptAggregationSystemPrompt("Week 3")` |
| `meetings/transcript-week-4.yaml` | `transcript-week-4` | system | Meetings – Weekly Transcript Aggregation | `features/meetings/server/weekly-transcript-prompts.ts` → `getWeeklyTranscriptAggregationSystemPrompt("Week 4")` |

---

## YAML File Schema

Each prompt YAML file follows this structure:

```yaml
id: <kebab-case-unique-id>
version: "<semver>"
description: >
  What this prompt does and when it is used.

model_role: system | user

# Optional: variables (for dynamic user-turn templates)
variables:
  variable_name:
    type: string | array | boolean | number
    description: What this variable contains.

content: |
  The actual prompt text.
  For user-turn templates, use {{ variable_name }} placeholders.

# Optional: expected output schema
output_format: json
output_schema:
  field: type
```

---

## Conventions

- **One prompt per file** — keeps diffs clean and makes prompt changes reviewable.
- **Versioning** — bump `version` whenever the prompt text changes in a way that affects model output. Keep in sync with `SCHEMA_VERSIONS` in `shared/config/schema-versions.ts`.
- **`model_role`** — always set to `system` or `user` to match the OpenAI message role.
- **Dynamic templates** — user-turn prompts document their `variables` block so it's clear what data is injected at runtime.
- **Output schema** — document the expected JSON shape so it can be cross-referenced with the Zod schemas in `lib/`.

---

## Updating a Prompt

1. Edit the relevant `.yaml` file in this directory.
2. Copy the updated `content:` block into the corresponding TypeScript constant / builder function.
3. If the output shape changed, update the Zod schema in the `lib/` directory.
4. Bump the `version` field in the YAML and the relevant version constant in `schema-versions.ts`.
