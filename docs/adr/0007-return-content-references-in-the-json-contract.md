# Return Content References in the JSON contract

The JSON CLI will return Content References, metadata, hashes, constraints, and compact change summaries instead of embedding complete notes or directories. Calling Agents will read referenced files on demand and perform content reasoning themselves. This keeps OpenBackpack a small supporting tool, avoids duplicating or truncating human-owned content in command output, and lets the product benefit from improving language models rather than competing with them.
