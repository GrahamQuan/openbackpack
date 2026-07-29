# Version Capabilities atomically and project through Adapters

All content within a Capability will share one Capability Version and move through import and history as an atomic unit. An Adapter may select and transform only the content needed by a specific Agent target, but it does not create an independently versioned child. Content with an independent lifecycle belongs in a separate Capability, avoiding nested version graphs and partial package state.
