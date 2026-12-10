# CONTEXT: Instructions for AI Agents and Developers

This file governs how AI agents and human developers work in this repository. Read it before making any change.

## Status legend

Every requirement, design and claim is tagged with exactly one status.

| Status | Meaning | Who may set it |
|---|---|---|
| `CONFIRMED` | Decision or requirement approved by the Owner. | Owner only |
| `PROPOSED` | Technical or architectural suggestion, not yet approved. | Anyone |
| `OPEN QUESTION` | Missing information or a decision still needed. | Anyone |
| `DRAFT` | Design-level content, not yet built. | Anyone |
| `IMPLEMENTED` | Code exists and there is evidence of it. | Anyone, with evidence linked |
| `VERIFIED` | Tested against a real environment with recorded results. | Anyone, with test evidence linked |
| `NOT IMPLEMENTED` | Not built. | Anyone |

Rules:

- A design is never described as an implementation. A `DRAFT` table is not a deployed table.
- Never promote `PROPOSED` to `CONFIRMED`. Only an Owner decision recorded in [ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md) can do that.
- Never invent implementation status. If there is no evidence, the status is `NOT IMPLEMENTED`.
- Never resolve an `OPEN QUESTION` on your own, even when the answer looks obvious.

## Hard rules

Agents and developers must not:

1. Change product requirements that are `CONFIRMED`.
2. Add features that are not in the product specification.
3. Create Guest self-registration.
4. Create a template library.
5. Create a drag-and-drop builder.
6. Change the shared Guest template for one Invitation.
7. Cause cross-Invitation data leakage.
8. Rely on the frontend to protect data. Authorization lives in the database policies and in Edge Functions.
9. Use `service_role` casually. Every use must have an explicit permission check next to it.
10. Run a migration before it has been reviewed.
11. Run destructive SQL against production.
12. Decide an `OPEN QUESTION`.
13. Store credentials, secrets, API keys, tokens or personal data in any file in this repository.
14. Log passwords or raw session tokens.

## Working procedure

1. Read the relevant documents: product, architecture, the database document, and the phase document for the work.
2. Check whether the work touches an `OPEN QUESTION`. If it does, stop and ask the Owner.
3. Make the change in a single coherent commit where possible.
4. Update every document affected by the change so that they stay consistent.
5. Verify relative links resolve.
6. Report: files changed, reason for each change, and tests run with their results. If no tests were run, say so.

## Distinguishing implementation from design

When writing or reviewing a document, state which of these you are describing:

- **Design proposal**: how something should work. Use `DRAFT` or `PROPOSED`.
- **Implementation**: code or database objects that exist. Use `IMPLEMENTED` and cite the evidence.

SQL snippets in the documentation are illustrations unless marked otherwise. They are `DRAFT` and must be reviewed before use.

## Documents

- [README.md](README.md): overview, boundaries, documentation index.
- [docs/product/PRODUCT_SPEC.md](docs/product/PRODUCT_SPEC.md): product requirements.
- [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md): logical architecture.
- [docs/architecture/DATABASE_ARCHITECTURE_V1.2.md](docs/architecture/DATABASE_ARCHITECTURE_V1.2.md): data model.
- [docs/architecture/SECURITY_MODEL.md](docs/architecture/SECURITY_MODEL.md): security model.
- [docs/migrations/MIGRATION_PLAN_V1.0.md](docs/migrations/MIGRATION_PLAN_V1.0.md): migration plan.
- [docs/implementation/](docs/implementation/): phase documents.
- [docs/decisions/ARCHITECTURE_DECISIONS.md](docs/decisions/ARCHITECTURE_DECISIONS.md): decision log.
