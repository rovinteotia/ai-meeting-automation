# Workspace Agent Rules

## Strict Evidence Requirement
NEVER include command output, database query results, or log contents in a response unless you have directly confirmed the background task/command has actually completed (exit code seen, log file read in full).
Do not assume or project what the result will be.
If a command is still running when you are about to write your response, either wait for it explicitly by using `manage_task` or state clearly "this is still running, I don't have the result yet" instead of fabricating plausible-looking output.
