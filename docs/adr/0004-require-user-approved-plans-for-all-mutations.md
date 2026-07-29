# Require user-approved plans for all mutations

Every mutation will be split into a read-only Plan and a separate Apply that a Calling Agent invokes only after explicit user approval. Apply will reject a stale Plan when any recorded input or destination has changed. Capability Content is durable human-owned data, so convenience cannot justify implicit writes, stale updates, or bypassing review.
