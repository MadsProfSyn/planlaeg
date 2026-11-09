# Architecture rules
- Shared planning drafts live in their own RLS-protected table and are replaced atomically per date through an invoker RPC; saving never updates external scheduling state.
- Draft serialization and manual-time protection are pure helpers with rule tests; planner hydration is date-scoped so filtered lists and optimizer refreshes cannot overwrite saved times.