# Keep the Capability Manifest portable and minimal

Capability Manifest v1 will declare only the Capability's name, version, description, and Artifacts, in addition to its schema selector. Machine-local source and store paths, content hashes, timestamps, target selections, and installed paths belong to OpenBackpack internal state. This keeps a Capability meaningful after it is copied to another machine and avoids mixing package identity with one installation's bookkeeping.
