-- Supabase grants function execution to API roles by default. Keep browser
-- access only for deliberate RLS helpers and authenticated RPC entry points.
revoke execute on function public.can_read_memory(public.knowledge_scope, uuid, public.review_status, timestamptz) from anon;
revoke execute on function public.can_manage_memory(uuid) from anon;
revoke execute on function public.can_edit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) from anon;
revoke execute on function public.can_submit_own_memory_draft(uuid, public.knowledge_scope, uuid, public.review_status) from anon;
revoke execute on function public.can_read_own_memory_draft(uuid, uuid, public.review_status) from anon;
revoke execute on function public.transition_memory_state(text, uuid, public.memory_state, text, jsonb, jsonb, boolean, integer) from anon;
revoke execute on function public.supersede_business_fact(uuid, text, text, text, text, jsonb, numeric, text, text, uuid, text) from anon;

-- Trigger functions are invoked by PostgreSQL, never directly through the API.
revoke execute on function public.set_updated_at() from anon, authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.validate_memory_link() from anon, authenticated;
revoke execute on function public.refresh_memory_record() from anon, authenticated;
revoke execute on function public.refresh_claim_projection_from_link() from anon, authenticated;
revoke execute on function public.refresh_playbook_projection_from_step() from anon, authenticated;
revoke execute on function public.prevent_direct_memory_state_change() from anon, authenticated;
revoke execute on function public.prevent_history_mutation() from anon, authenticated;
revoke execute on function public.guard_initial_memory_state() from anon, authenticated;
revoke execute on function public.prevent_memory_ownership_change() from anon, authenticated;

-- Cache auth.uid() once per statement in the policies that reference it
-- directly. Security-definer helpers already centralize the remaining checks.
alter policy "profiles_select_own" on public.profiles
  using (id = (select auth.uid()));
alter policy "profiles_update_own" on public.profiles
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
alter policy "businesses_insert_managers" on public.businesses
  with check (public.can_manage_memory(tenant_id) and created_by = (select auth.uid()));
alter policy "sources_insert_authorized" on public.sources
  with check (
    scope <> 'GLOBAL'::public.knowledge_scope
    and created_by = (select auth.uid())
    and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  );
alter policy "claims_insert_authorized" on public.claims
  with check (
    scope <> 'GLOBAL'::public.knowledge_scope
    and created_by = (select auth.uid())
    and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  );
alter policy "playbooks_insert_authorized" on public.playbooks
  with check (
    scope <> 'GLOBAL'::public.knowledge_scope
    and created_by = (select auth.uid())
    and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  );
alter policy "business_facts_insert_managers" on public.business_facts
  with check (created_by = (select auth.uid()) and public.can_manage_memory(tenant_id));
alter policy "business_hypotheses_insert_authorized" on public.business_hypotheses
  with check (
    created_by = (select auth.uid())
    and (
      public.can_manage_memory(tenant_id)
      or (review_status = 'DRAFT'::public.review_status
        and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[]))
    )
  );
alter policy "business_hypotheses_update_authorized" on public.business_hypotheses
  using (
    public.can_manage_memory(tenant_id)
    or (
      created_by = (select auth.uid())
      and review_status = 'DRAFT'::public.review_status
      and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[])
    )
  )
  with check (
    public.can_manage_memory(tenant_id)
    or (
      created_by = (select auth.uid())
      and review_status = 'DRAFT'::public.review_status
      and public.has_tenant_role(tenant_id, array['editor']::public.tenant_role[])
    )
  );
alter policy "decision_records_insert_managers" on public.decision_records
  with check (created_by = (select auth.uid()) and public.can_manage_memory(tenant_id));
alter policy "lessons_insert_authorized" on public.lessons
  with check (
    scope <> 'GLOBAL'::public.knowledge_scope
    and created_by = (select auth.uid())
    and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
    )
  );
alter policy "source_versions_insert_parent" on public.source_versions
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.sources source
      where source.id = source_versions.source_id
        and (
          public.can_manage_memory(source.tenant_id)
          or public.can_edit_own_memory_draft(
            source.tenant_id, source.scope, source.created_by, source.review_status
          )
        )
    )
  );
alter policy "claim_evidence_insert_parent" on public.claim_evidence
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.claims claim
      where claim.id = claim_evidence.claim_id
        and (
          public.can_manage_memory(claim.tenant_id)
          or public.can_edit_own_memory_draft(
            claim.tenant_id, claim.scope, claim.created_by, claim.review_status
          )
        )
    )
  );
alter policy "claim_relationships_insert_parent" on public.claim_relationships
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.claims claim
      where claim.id = claim_relationships.claim_id
        and (
          public.can_manage_memory(claim.tenant_id)
          or public.can_edit_own_memory_draft(
            claim.tenant_id, claim.scope, claim.created_by, claim.review_status
          )
        )
    )
  );
alter policy "playbook_steps_insert_parent" on public.playbook_steps
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.playbooks playbook
      where playbook.id = playbook_steps.playbook_id
        and (
          public.can_manage_memory(playbook.tenant_id)
          or public.can_edit_own_memory_draft(
            playbook.tenant_id, playbook.scope, playbook.created_by, playbook.review_status
          )
        )
    )
  );

-- PostgreSQL does not automatically index the referencing side of foreign
-- keys. These indexes keep joins and cascading deletes predictable at scale.
create index if not exists business_facts_business_tenant_fk_idx on public.business_facts (business_id, tenant_id);
create index if not exists business_hypotheses_business_tenant_fk_idx on public.business_hypotheses (business_id, tenant_id);
create index if not exists claims_business_tenant_fk_idx on public.claims (business_id, tenant_id);
create index if not exists decision_records_business_tenant_fk_idx on public.decision_records (business_id, tenant_id);
create index if not exists lessons_business_tenant_fk_idx on public.lessons (business_id, tenant_id);
create index if not exists playbooks_business_tenant_fk_idx on public.playbooks (business_id, tenant_id);

create index if not exists business_facts_confirmed_by_idx on public.business_facts (confirmed_by);
create index if not exists business_facts_created_by_idx on public.business_facts (created_by);
create index if not exists business_facts_updated_by_idx on public.business_facts (updated_by);
create index if not exists business_hypotheses_created_by_idx on public.business_hypotheses (created_by);
create index if not exists business_hypotheses_updated_by_idx on public.business_hypotheses (updated_by);
create index if not exists businesses_created_by_idx on public.businesses (created_by);
create index if not exists businesses_updated_by_idx on public.businesses (updated_by);
create index if not exists claim_evidence_created_by_idx on public.claim_evidence (created_by);
create index if not exists claim_relationships_created_by_idx on public.claim_relationships (created_by);
create index if not exists claims_created_by_idx on public.claims (created_by);
create index if not exists claims_updated_by_idx on public.claims (updated_by);
create index if not exists decision_records_created_by_idx on public.decision_records (created_by);
create index if not exists decision_records_updated_by_idx on public.decision_records (updated_by);
create index if not exists lessons_created_by_idx on public.lessons (created_by);
create index if not exists lessons_updated_by_idx on public.lessons (updated_by);
create index if not exists memory_records_created_by_idx on public.memory_records (created_by);
create index if not exists memory_state_transitions_actor_user_id_idx on public.memory_state_transitions (actor_user_id);
create index if not exists playbook_steps_created_by_idx on public.playbook_steps (created_by);
create index if not exists playbooks_created_by_idx on public.playbooks (created_by);
create index if not exists playbooks_updated_by_idx on public.playbooks (updated_by);
create index if not exists source_versions_created_by_idx on public.source_versions (created_by);
create index if not exists sources_created_by_idx on public.sources (created_by);
create index if not exists sources_updated_by_idx on public.sources (updated_by);
create index if not exists tenants_created_by_idx on public.tenants (created_by);
