# Project Memory

## Skills & Commands

- All slash commands in `.claude/commands/` must be written in **English** — keeps prompts token-efficient when invoked.
- When adding a new skill: write the command file in English, then create a corresponding `.mdx` in `ai-tools/` with a Vietnamese-language explanation + the English system prompt block for Claude.ai Projects.

## Repo Vetting Skill

`/repo-check` — audit a GitHub repo or find repos matching a described need.
See `ai-tools/repo-check-skill.mdx` for full rubric and Claude.ai system prompt.
