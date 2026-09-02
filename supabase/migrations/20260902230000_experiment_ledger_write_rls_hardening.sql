-- Experiment Ledger defense-in-depth write boundary.
--
-- The public tables intentionally expose read-only membership-scoped SELECT
-- access.  The authenticated write surface is the four actor-bound RPCs in
-- the persistence migration.  Keep direct writes denied at the RLS layer too,
-- so a future table-grant change cannot silently bypass those RPC contracts.
-- SECURITY DEFINER RPCs and the governed business-erasure transaction run as
-- the owning database role and retain their existing trigger-guarded paths.

create policy "experiment_ledger_experiments_deny_direct_writes"
on public.experiment_ledger_experiments
for all
to public
using (false)
with check (false);

create policy "experiment_ledger_transitions_deny_direct_writes"
on public.experiment_ledger_transitions
for all
to public
using (false)
with check (false);

create policy "experiment_ledger_results_deny_direct_writes"
on public.experiment_ledger_results
for all
to public
using (false)
with check (false);

create policy "experiment_ledger_analyses_deny_direct_writes"
on public.experiment_ledger_analyses
for all
to public
using (false)
with check (false);

create policy "experiment_ledger_lessons_deny_direct_writes"
on public.experiment_ledger_lessons
for all
to public
using (false)
with check (false);

create policy "experiment_ledger_lesson_transitions_deny_direct_writes"
on public.experiment_ledger_lesson_transitions
for all
to public
using (false)
with check (false);

