# Contributing

Thanks for contributing integrations to the telemetry collector.

## Adding a new integration

1. Add one YAML file in `integrations/` or extend an existing vendor file.
2. Ensure every entry includes `jobType`, `specSlug`, defaults, tags, and credential fields.
3. Run `npm run build:registry` to validate and generate `src/generated/collector-registry.json`.
4. Add or update adapter logic in `src/adapters/`.
5. Add or update node tests under `src/adapters/**`.
6. Verify with:
   - `npm run build`
   - `npm test`

## Rules for PRs

- Keep `jobType` stable once published.
- Do not break MQTT payload shape for existing integrations.
- Include links to vendor API documentation.
- Include a short test plan in your PR description.
