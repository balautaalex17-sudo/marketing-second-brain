-- Reuse versioned planning/execution storage and its membership/RLS policies.
-- No provider credentials, external dispatch, paid actions, or new client write grants.
create function public.delivery_workspace_version() returns integer
language sql stable security invoker set search_path='' as $$ select 1 $$;
revoke all on function public.delivery_workspace_version() from public,anon,authenticated;
grant execute on function public.delivery_workspace_version() to authenticated;

create function public.save_delivery_workspace(
 p_business_id uuid,p_tenant_id uuid,p_actor_id uuid,p_expected_revision integer,
 p_request_id uuid,p_state jsonb,p_execution_pins jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_role public.tenant_role; v_pin jsonb; v_revision integer; v_action text; v_previous jsonb; v_saved jsonb;
begin
 if current_user <> 'service_role' then raise exception using errcode='42501',message='Trusted delivery service required'; end if;
 select bm.role into v_role from public.business_memberships bm
 join public.tenant_memberships tm on tm.tenant_id=bm.tenant_id and tm.user_id=bm.user_id
 join public.businesses b on b.id=bm.business_id and b.tenant_id=bm.tenant_id
 where bm.business_id=p_business_id and bm.tenant_id=p_tenant_id and bm.user_id=p_actor_id and b.archived_at is null
 for share of bm,tm,b;
 if not found or v_role not in ('owner','admin','editor') then raise exception using errcode='42501',message='Business write access required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_business_id::text,17));
 select state into v_saved from public.strategy_workspace_revisions where business_id=p_business_id and tenant_id=p_tenant_id and request_id=p_request_id;
 if found then
   if v_saved<>p_state then raise exception using errcode='40001',message='Request reused with different data'; end if;
   return v_saved;
 end if;
 select state into v_previous from public.strategy_workspaces where business_id=p_business_id and tenant_id=p_tenant_id for update;
 select e->>'action' into v_action from jsonb_array_elements(p_state->'cycles') c, jsonb_array_elements(c->'events') e where e->>'id'=p_request_id::text;
 if v_action not in ('delivery_assess','delivery_measure','delivery_insight','delivery_merge','delivery_incident','delivery_acknowledge','delivery_resolve_incident','delivery_health','delivery_propose','delivery_modify','delivery_decide','delivery_apply') or v_action is null
 then raise exception using errcode='22023',message='Invalid delivery action'; end if;
 if v_role not in ('owner','admin') and (
   v_action in ('delivery_decide','delivery_apply','delivery_merge')
   or (v_action='delivery_assess' and p_state->'delivery'->'assessments'->-1->>'reviewState'='Reviewed')
   or (v_action='delivery_insight' and exists(select 1 from jsonb_array_elements(p_state->'delivery'->'insights') i where i->>'lifecycle'='Reviewed' and i->>'at'=(select e->>'at' from jsonb_array_elements(p_state->'cycles') c,jsonb_array_elements(c->'events') e where e->>'id'=p_request_id::text)))
 ) then raise exception using errcode='42501',message='Reviewer role required'; end if;
 if jsonb_typeof(p_execution_pins) is distinct from 'array' then raise exception using errcode='22023',message='Execution pins required'; end if;
 for v_pin in select value from jsonb_array_elements(p_execution_pins) order by value->>'id' loop
   select revision into v_revision from public.execution_workspace_records where id=(v_pin->>'id')::uuid and business_id=p_business_id and tenant_id=p_tenant_id for share;
   if not found or v_revision<>(v_pin->>'revision')::integer then raise exception using errcode='40001',message='Source execution changed'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(coalesce(v_previous->'delivery'->'measurements','[]')) with ordinality m(item,n) where item is distinct from p_state->'delivery'->'measurements'->(n::integer-1))
 or exists(select 1 from jsonb_array_elements(coalesce(v_previous->'delivery'->'assessments','[]')) with ordinality a(item,n) where item is distinct from p_state->'delivery'->'assessments'->(n::integer-1))
 then raise exception using errcode='22023',message='Measurement and review history are immutable'; end if;
 return public.save_strategy_workspace(p_business_id,p_tenant_id,p_actor_id,p_expected_revision,p_request_id,p_state,null);
end $$;
revoke all on function public.save_delivery_workspace(uuid,uuid,uuid,integer,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.save_delivery_workspace(uuid,uuid,uuid,integer,uuid,jsonb,jsonb) to service_role;

create function public.save_marketing_execution(
 p_business_id uuid,p_tenant_id uuid,p_actor_id uuid,p_record_id uuid,p_expected_revision integer,
 p_request_id uuid,p_record jsonb,p_plan_revision integer,p_execution_pins jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_revision integer; v_role public.tenant_role; v_action text; v_pin jsonb;
begin
 if current_user <> 'service_role' then raise exception using errcode='42501',message='Trusted execution service required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_business_id::text,17));
 select revision into v_revision from public.strategy_workspaces where business_id=p_business_id and tenant_id=p_tenant_id for share;
 if coalesce(v_revision,0)<>p_plan_revision then raise exception using errcode='40001',message='Planning authority changed'; end if;
 for v_pin in select value from jsonb_array_elements(p_execution_pins) loop
   select revision into v_revision from public.execution_workspace_records where id=(v_pin->>'id')::uuid and business_id=p_business_id and tenant_id=p_tenant_id for share;
   if not found or v_revision<>(v_pin->>'revision')::integer then raise exception using errcode='40001',message='Source execution changed'; end if;
 end loop;
 v_action:=p_record->'events'->-1->>'action';
 if v_action in ('start','schedule','stop') then
   select role into v_role from public.business_memberships where business_id=p_business_id and tenant_id=p_tenant_id and user_id=p_actor_id for share;
   if v_role not in ('owner','admin') or v_role is null then raise exception using errcode='42501',message='Execution authorisation required'; end if;
   if p_record->>'workType'='experiment' then raise exception using errcode='42501',message='Authoritative experiment Ledger required'; end if;
 end if;
 return public.save_execution_workspace_record(p_tenant_id,p_business_id,p_actor_id,p_record_id,p_expected_revision,p_request_id,p_record);
end $$;
revoke all on function public.save_marketing_execution(uuid,uuid,uuid,uuid,integer,uuid,jsonb,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.save_marketing_execution(uuid,uuid,uuid,uuid,integer,uuid,jsonb,integer,jsonb) to service_role;
