# prompt-hasher

Stable hashes for prompt bodies. The body is normalized before hashing, so
cosmetic edits do not move the digest.

```sh
node --experimental-strip-types src/cli.ts prompts/*.md
```

```csv
path,hash,bytes,lines
prompts/plan.md,4b1d0f9a2c3e...,812,34
```

Flags: `--algo sha256|sha1|sha512`, `--normalize`, `--format csv|tsv|json`,
`--short`, `--fingerprint`, `--out <file>`.

`npm test` runs the suite with the node test runner.
