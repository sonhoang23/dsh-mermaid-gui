# Experimental distribution and upgrade

The current public repository is dsh-mermaid-studio. Main still installs as `dsh-mermaid-gui` for compatibility; this branch is PR #1's `dsh-mermaid-studio` candidate, not the recommended install. See [migration checklist](PLUGIN_MIGRATION.md). No stable npm package or Plugin Market listing exists.

## Install or update from source

Use [DSH integration](DSH_INTEGRATION.md) for the supported DSH/Node versions and local clone commands. Stop if frozen install or checks fail. Do not reset a dirty worktree; export unsaved diagrams and record your previous working SHA before updating.

## Verify a CI candidate

Open the [CI workflow](https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml), select a successful run at the exact source SHA, then download `experimental-package` (Linux) or `experimental-package-windows` (Windows). Extract the outer ZIP into a new directory; the inner .tgz and manifest.json must remain together.

From the matching source checkout, with Node.js installed:

```sh
node scripts/check-artifact.mjs /path/to/extracted/manifest.json EXACT_COMMIT_SHA
```

Replace both placeholders with the actual path and SHA (quote paths with spaces). The verifier checks manifest schema, expected commit, filename, byte length and SHA-256. The checksum detects damage or mismatches; it is not a signature or independent proof of authenticity. Obtain the manifest and package from the trusted GitHub run and keep them together.

Alternatively verify the hash manually on Windows with `Get-FileHash -Algorithm SHA256` or on Linux with `sha256sum` and compare against manifest.json. Do not unpack or install a failing candidate.

The tarball is a test/distribution artifact. Direct DSH tarball installation, plugin removal commands and Plugin Market submission still require confirmation against the deployed host. Until then use the documented local source workflow, not invented CLI flags.

## Rollback

Record the exact previous working SHA and active DSH profile. Use a separate worktree for that revision, install frozen dependencies, check/build and reinstall according to the actual host UI/commands. Never install the old and renamed identities together; never delete workspace documents to uninstall a plugin. See [acceptance and rollback](ACCEPTANCE.md).

## Release policy

See [release readiness](RELEASE_READINESS.md). All current candidates remain experimental; CI alone is not release acceptance.
