-- Preserve the frozen Phase 2 editor workflow while keeping Product Brain's
-- no-self-approval rule. Editors may submit their own TENANT drafts for review,
-- but the resulting row must remain unverified and cannot become APPROVED.

drop policy if exists "playbooks_update_authorized" on public.playbooks;
create policy "playbooks_update_authorized" on public.playbooks for update to authenticated
using (
  (scope = 'BUSINESS'::public.knowledge_scope and (
    public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  ))
  or (scope = 'TENANT'::public.knowledge_scope and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  ))
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope and (
      public.can_manage_business_context(tenant_id, business_id)
      or (created_by = (select auth.uid()) and public.has_business_role(
        tenant_id, business_id, array['editor']::public.tenant_role[]
      ))
    ))
    or (scope = 'TENANT'::public.knowledge_scope and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
      or public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
    ))
  )
);

drop policy if exists "lessons_update_authorized" on public.lessons;
create policy "lessons_update_authorized" on public.lessons for update to authenticated
using (
  (scope = 'BUSINESS'::public.knowledge_scope and (
    public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(scope, tenant_id, business_id, created_by, review_status)
  ))
  or (scope = 'TENANT'::public.knowledge_scope and (
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
  ))
)
with check (
  scope <> 'GLOBAL'::public.knowledge_scope
  and review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and (
    (scope = 'BUSINESS'::public.knowledge_scope and (
      public.can_manage_business_context(tenant_id, business_id)
      or (created_by = (select auth.uid()) and public.has_business_role(
        tenant_id, business_id, array['editor']::public.tenant_role[]
      ))
    ))
    or (scope = 'TENANT'::public.knowledge_scope and (
      public.can_manage_memory(tenant_id)
      or public.can_edit_own_memory_draft(tenant_id, scope, created_by, review_status)
      or public.can_submit_own_memory_draft(tenant_id, scope, created_by, review_status)
    ))
  )
);

drop policy if exists "decision_records_update_authorized" on public.decision_records;
create policy "decision_records_update_authorized" on public.decision_records for update to authenticated
using (
  case when business_id is null then
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(
      tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status
    )
  else public.can_manage_business_context(tenant_id, business_id)
    or public.can_edit_own_scoped_draft(
      'BUSINESS'::public.knowledge_scope, tenant_id, business_id, created_by, review_status
    ) end
)
with check (
  review_status in ('DRAFT'::public.review_status, 'IN_REVIEW'::public.review_status)
  and evidence_quality = 'UNVERIFIED'::public.evidence_quality
  and case when business_id is null then
    public.can_manage_memory(tenant_id)
    or public.can_edit_own_memory_draft(
      tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status
    )
    or public.can_submit_own_memory_draft(
      tenant_id, 'TENANT'::public.knowledge_scope, created_by, review_status
    )
  else public.can_manage_business_context(tenant_id, business_id)
    or (created_by = (select auth.uid()) and public.has_business_role(
      tenant_id, business_id, array['editor']::public.tenant_role[]
    )) end
);

