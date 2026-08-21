export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_user_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string | null;
          id: string;
          metadata: Json;
          request_id: string | null;
          tenant_id: string | null;
        };
        Insert: {
          action: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
          metadata?: Json;
          request_id?: string | null;
          tenant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
          metadata?: Json;
          request_id?: string | null;
          tenant_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      business_facts: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          business_id: string;
          category: string;
          confidence: number;
          confidence_basis: string;
          confirmed_at: string | null;
          confirmed_by: string | null;
          created_at: string;
          created_by: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          expires_at: string | null;
          fact_key: string;
          id: string;
          label: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          origin: string;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          source_version_id: string | null;
          statement: string;
          superseded_by: string | null;
          supersedes_id: string | null;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
          valid_from: string | null;
          valid_until: string | null;
          value: Json;
          verification_method: string;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          business_id: string;
          category?: string;
          confidence: number;
          confidence_basis: string;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          created_by: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          expires_at?: string | null;
          fact_key?: string;
          id?: string;
          label: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          origin?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          source_version_id?: string | null;
          statement: string;
          superseded_by?: string | null;
          supersedes_id?: string | null;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
          valid_from?: string | null;
          valid_until?: string | null;
          value?: Json;
          verification_method?: string;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string;
          category?: string;
          confidence?: number;
          confidence_basis?: string;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          created_by?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          expires_at?: string | null;
          fact_key?: string;
          id?: string;
          label?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          origin?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          source_version_id?: string | null;
          statement?: string;
          superseded_by?: string | null;
          supersedes_id?: string | null;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          valid_from?: string | null;
          valid_until?: string | null;
          value?: Json;
          verification_method?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_facts_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "business_facts_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_facts_superseded_by_fkey";
            columns: ["superseded_by"];
            isOneToOne: false;
            referencedRelation: "business_facts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_facts_supersedes_id_fkey";
            columns: ["supersedes_id"];
            isOneToOne: false;
            referencedRelation: "business_facts";
            referencedColumns: ["id"];
          },
        ];
      };
      business_hypotheses: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          business_id: string;
          confidence: number;
          confidence_basis: string | null;
          created_at: string;
          created_by: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs: Json;
          expires_at: string | null;
          hypothesis_type: string;
          id: string;
          label: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          rationale: string;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          source_version_id: string | null;
          statement: string;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
          verification_plan: string;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          business_id: string;
          confidence?: number;
          confidence_basis?: string | null;
          created_at?: string;
          created_by: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          hypothesis_type?: string;
          id?: string;
          label: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          source_version_id?: string | null;
          statement: string;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
          verification_plan: string;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string;
          confidence?: number;
          confidence_basis?: string | null;
          created_at?: string;
          created_by?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          hypothesis_type?: string;
          id?: string;
          label?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          source_version_id?: string | null;
          statement?: string;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          verification_plan?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_hypotheses_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "business_hypotheses_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      businesses: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string;
          description: string | null;
          id: string;
          industry: string | null;
          name: string;
          slug: string;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
          website_url: string | null;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by: string;
          description?: string | null;
          id?: string;
          industry?: string | null;
          name: string;
          slug: string;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
          website_url?: string | null;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string | null;
          id?: string;
          industry?: string | null;
          name?: string;
          slug?: string;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          website_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "businesses_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      claim_evidence: {
        Row: {
          claim_id: string;
          confidence: number;
          created_at: string;
          created_by: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          id: string;
          location_note: string | null;
          notes: string | null;
          relationship: Database["public"]["Enums"]["evidence_relationship"];
          source_id: string | null;
          source_version_id: string | null;
        };
        Insert: {
          claim_id: string;
          confidence?: number;
          created_at?: string;
          created_by: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          id?: string;
          location_note?: string | null;
          notes?: string | null;
          relationship: Database["public"]["Enums"]["evidence_relationship"];
          source_id?: string | null;
          source_version_id?: string | null;
        };
        Update: {
          claim_id?: string;
          confidence?: number;
          created_at?: string;
          created_by?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          id?: string;
          location_note?: string | null;
          notes?: string | null;
          relationship?: Database["public"]["Enums"]["evidence_relationship"];
          source_id?: string | null;
          source_version_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "claim_evidence_claim_id_fkey";
            columns: ["claim_id"];
            isOneToOne: false;
            referencedRelation: "claims";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "claim_evidence_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "claim_evidence_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      claim_relationships: {
        Row: {
          claim_id: string;
          created_at: string;
          created_by: string;
          id: string;
          notes: string | null;
          related_claim_id: string;
          relationship: Database["public"]["Enums"]["evidence_relationship"];
        };
        Insert: {
          claim_id: string;
          created_at?: string;
          created_by: string;
          id?: string;
          notes?: string | null;
          related_claim_id: string;
          relationship: Database["public"]["Enums"]["evidence_relationship"];
        };
        Update: {
          claim_id?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          notes?: string | null;
          related_claim_id?: string;
          relationship?: Database["public"]["Enums"]["evidence_relationship"];
        };
        Relationships: [
          {
            foreignKeyName: "claim_relationships_claim_id_fkey";
            columns: ["claim_id"];
            isOneToOne: false;
            referencedRelation: "claims";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "claim_relationships_related_claim_id_fkey";
            columns: ["related_claim_id"];
            isOneToOne: false;
            referencedRelation: "claims";
            referencedColumns: ["id"];
          },
        ];
      };
      claims: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          business_id: string | null;
          conditions: Json;
          confidence: number;
          confidence_basis: string | null;
          created_at: string;
          created_by: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          exceptions: Json;
          expires_at: string | null;
          id: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          scope: Database["public"]["Enums"]["knowledge_scope"];
          statement: string;
          tenant_id: string | null;
          updated_at: string;
          updated_by: string | null;
          valid_from: string | null;
          valid_until: string | null;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          conditions?: Json;
          confidence?: number;
          confidence_basis?: string | null;
          created_at?: string;
          created_by: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          exceptions?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          statement: string;
          tenant_id?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          conditions?: Json;
          confidence?: number;
          confidence_basis?: string | null;
          created_at?: string;
          created_by?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          exceptions?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          statement?: string;
          tenant_id?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "claims_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "claims_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      decision_records: {
        Row: {
          alternatives: Json;
          applicability: Json;
          archived_at: string | null;
          business_id: string | null;
          confidence: number;
          created_at: string;
          created_by: string;
          decision_status: string;
          decision_type: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs: Json;
          expires_at: string | null;
          id: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          model_version_id: string | null;
          prompt_version_id: string | null;
          question: string;
          rationale: string;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          selected_action: Json;
          summary: string;
          tenant_id: string;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          alternatives?: Json;
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          confidence?: number;
          created_at?: string;
          created_by: string;
          decision_status?: string;
          decision_type?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          model_version_id?: string | null;
          prompt_version_id?: string | null;
          question?: string;
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          selected_action?: Json;
          summary: string;
          tenant_id: string;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          alternatives?: Json;
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          confidence?: number;
          created_at?: string;
          created_by?: string;
          decision_status?: string;
          decision_type?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          model_version_id?: string | null;
          prompt_version_id?: string | null;
          question?: string;
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          selected_action?: Json;
          summary?: string;
          tenant_id?: string;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "decision_records_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "decision_records_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      lessons: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          business_id: string | null;
          confidence: number;
          context: Json;
          created_at: string;
          created_by: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs: Json;
          expires_at: string | null;
          id: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          replication_count: number;
          replication_metadata: Json;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          scope: Database["public"]["Enums"]["knowledge_scope"];
          statement: string;
          tenant_id: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          confidence?: number;
          context?: Json;
          created_at?: string;
          created_by: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          replication_count?: number;
          replication_metadata?: Json;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          statement: string;
          tenant_id?: string | null;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          confidence?: number;
          context?: Json;
          created_at?: string;
          created_by?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          evidence_refs?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          replication_count?: number;
          replication_metadata?: Json;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          statement?: string;
          tenant_id?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "lessons_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      memory_records: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          authoritative_created_at: string;
          authoritative_updated_at: string;
          body: string;
          business_id: string | null;
          confidence: number;
          created_at: string;
          created_by: string | null;
          entity_id: string;
          entity_table: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          expires_at: string | null;
          id: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          scope: Database["public"]["Enums"]["knowledge_scope"];
          search_document: unknown;
          source_refs: Json;
          tenant_id: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          authoritative_created_at: string;
          authoritative_updated_at: string;
          body: string;
          business_id?: string | null;
          confidence: number;
          created_at?: string;
          created_by?: string | null;
          entity_id: string;
          entity_table: string;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          expires_at?: string | null;
          id?: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          review_due_at?: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          scope: Database["public"]["Enums"]["knowledge_scope"];
          search_document: unknown;
          source_refs?: Json;
          tenant_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          authoritative_created_at?: string;
          authoritative_updated_at?: string;
          body?: string;
          business_id?: string | null;
          confidence?: number;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string;
          entity_table?: string;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          search_document?: unknown;
          source_refs?: Json;
          tenant_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      memory_state_transitions: {
        Row: {
          actor_user_id: string | null;
          business_id: string | null;
          created_at: string;
          entity_id: string;
          entity_table: string;
          evidence_refs: Json;
          from_state: Database["public"]["Enums"]["memory_state"];
          id: string;
          reason: string;
          requirements_check: Json;
          scope: Database["public"]["Enums"]["knowledge_scope"];
          tenant_id: string | null;
          to_state: Database["public"]["Enums"]["memory_state"];
        };
        Insert: {
          actor_user_id?: string | null;
          business_id?: string | null;
          created_at?: string;
          entity_id: string;
          entity_table: string;
          evidence_refs?: Json;
          from_state: Database["public"]["Enums"]["memory_state"];
          id?: string;
          reason: string;
          requirements_check?: Json;
          scope: Database["public"]["Enums"]["knowledge_scope"];
          tenant_id?: string | null;
          to_state: Database["public"]["Enums"]["memory_state"];
        };
        Update: {
          actor_user_id?: string | null;
          business_id?: string | null;
          created_at?: string;
          entity_id?: string;
          entity_table?: string;
          evidence_refs?: Json;
          from_state?: Database["public"]["Enums"]["memory_state"];
          id?: string;
          reason?: string;
          requirements_check?: Json;
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          tenant_id?: string | null;
          to_state?: Database["public"]["Enums"]["memory_state"];
        };
        Relationships: [];
      };
      playbook_steps: {
        Row: {
          conditions: Json;
          created_at: string;
          created_by: string;
          expected_outputs: Json;
          failure_conditions: Json;
          guardrails: string | null;
          id: string;
          instruction: string;
          playbook_id: string;
          required_inputs: Json;
          step_order: number;
          title: string;
          updated_at: string;
        };
        Insert: {
          conditions?: Json;
          created_at?: string;
          created_by: string;
          expected_outputs?: Json;
          failure_conditions?: Json;
          guardrails?: string | null;
          id?: string;
          instruction: string;
          playbook_id: string;
          required_inputs?: Json;
          step_order: number;
          title?: string;
          updated_at?: string;
        };
        Update: {
          conditions?: Json;
          created_at?: string;
          created_by?: string;
          expected_outputs?: Json;
          failure_conditions?: Json;
          guardrails?: string | null;
          id?: string;
          instruction?: string;
          playbook_id?: string;
          required_inputs?: Json;
          step_order?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "playbook_steps_playbook_id_fkey";
            columns: ["playbook_id"];
            isOneToOne: false;
            referencedRelation: "playbooks";
            referencedColumns: ["id"];
          },
        ];
      };
      playbooks: {
        Row: {
          applicability: Json;
          archived_at: string | null;
          business_id: string | null;
          business_types: Json;
          channels: Json;
          confidence: number;
          created_at: string;
          created_by: string;
          description: string | null;
          evidence_quality: Database["public"]["Enums"]["evidence_quality"];
          exceptions: Json;
          expires_at: string | null;
          id: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          prerequisites: Json;
          prohibited_actions: Json;
          recommended_actions: Json;
          required_information: Json;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          scale_conditions: Json;
          scope: Database["public"]["Enums"]["knowledge_scope"];
          stop_conditions: Json;
          success_metrics: Json;
          tenant_id: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
          version: string;
        };
        Insert: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          business_types?: Json;
          channels?: Json;
          confidence?: number;
          created_at?: string;
          created_by: string;
          description?: string | null;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          exceptions?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          prerequisites?: Json;
          prohibited_actions?: Json;
          recommended_actions?: Json;
          required_information?: Json;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scale_conditions?: Json;
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          stop_conditions?: Json;
          success_metrics?: Json;
          tenant_id?: string | null;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: string;
        };
        Update: {
          applicability?: Json;
          archived_at?: string | null;
          business_id?: string | null;
          business_types?: Json;
          channels?: Json;
          confidence?: number;
          created_at?: string;
          created_by?: string;
          description?: string | null;
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"];
          exceptions?: Json;
          expires_at?: string | null;
          id?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          prerequisites?: Json;
          prohibited_actions?: Json;
          recommended_actions?: Json;
          required_information?: Json;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          scale_conditions?: Json;
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          stop_conditions?: Json;
          success_metrics?: Json;
          tenant_id?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "playbooks_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "playbooks_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      source_versions: {
        Row: {
          archived_at: string | null;
          content_hash: string | null;
          created_at: string;
          created_by: string;
          effective_from: string | null;
          effective_until: string | null;
          id: string;
          locator: string | null;
          notes: string | null;
          provenance: Json;
          retrieved_at: string | null;
          source_id: string;
          source_published_at: string | null;
          version_label: string;
        };
        Insert: {
          archived_at?: string | null;
          content_hash?: string | null;
          created_at?: string;
          created_by: string;
          effective_from?: string | null;
          effective_until?: string | null;
          id?: string;
          locator?: string | null;
          notes?: string | null;
          provenance?: Json;
          retrieved_at?: string | null;
          source_id: string;
          source_published_at?: string | null;
          version_label: string;
        };
        Update: {
          archived_at?: string | null;
          content_hash?: string | null;
          created_at?: string;
          created_by?: string;
          effective_from?: string | null;
          effective_until?: string | null;
          id?: string;
          locator?: string | null;
          notes?: string | null;
          provenance?: Json;
          retrieved_at?: string | null;
          source_id?: string;
          source_published_at?: string | null;
          version_label?: string;
        };
        Relationships: [
          {
            foreignKeyName: "source_versions_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      sources: {
        Row: {
          accessed_at: string | null;
          archived_at: string | null;
          attribution: string | null;
          author_name: string | null;
          business_id: string | null;
          canonical_url: string | null;
          commercial_internal_use: boolean;
          create_embeddings: boolean;
          created_at: string;
          created_by: string;
          external_reference: string | null;
          fine_tune: boolean;
          id: string;
          metadata: Json;
          permitted_use: string | null;
          published_at: string | null;
          publisher: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          redistribute: boolean;
          rights_expires_at: string | null;
          rights_notes: string | null;
          rights_status: Database["public"]["Enums"]["rights_status"];
          scope: Database["public"]["Enums"]["knowledge_scope"];
          source_type: Database["public"]["Enums"]["source_type"];
          store_full_text: boolean;
          store_metadata: boolean;
          store_original_summary: boolean;
          store_short_excerpt: boolean;
          summary: string | null;
          tenant_id: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          accessed_at?: string | null;
          archived_at?: string | null;
          attribution?: string | null;
          author_name?: string | null;
          business_id?: string | null;
          canonical_url?: string | null;
          commercial_internal_use?: boolean;
          create_embeddings?: boolean;
          created_at?: string;
          created_by: string;
          external_reference?: string | null;
          fine_tune?: boolean;
          id?: string;
          metadata?: Json;
          permitted_use?: string | null;
          published_at?: string | null;
          publisher?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          redistribute?: boolean;
          rights_expires_at?: string | null;
          rights_notes?: string | null;
          rights_status?: Database["public"]["Enums"]["rights_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          source_type: Database["public"]["Enums"]["source_type"];
          store_full_text?: boolean;
          store_metadata?: boolean;
          store_original_summary?: boolean;
          store_short_excerpt?: boolean;
          summary?: string | null;
          tenant_id?: string | null;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          accessed_at?: string | null;
          archived_at?: string | null;
          attribution?: string | null;
          author_name?: string | null;
          business_id?: string | null;
          canonical_url?: string | null;
          commercial_internal_use?: boolean;
          create_embeddings?: boolean;
          created_at?: string;
          created_by?: string;
          external_reference?: string | null;
          fine_tune?: boolean;
          id?: string;
          metadata?: Json;
          permitted_use?: string | null;
          published_at?: string | null;
          publisher?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          redistribute?: boolean;
          rights_expires_at?: string | null;
          rights_notes?: string | null;
          rights_status?: Database["public"]["Enums"]["rights_status"];
          scope?: Database["public"]["Enums"]["knowledge_scope"];
          source_type?: Database["public"]["Enums"]["source_type"];
          store_full_text?: boolean;
          store_metadata?: boolean;
          store_original_summary?: boolean;
          store_short_excerpt?: boolean;
          summary?: string | null;
          tenant_id?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sources_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "sources_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_memberships: {
        Row: {
          created_at: string;
          role: Database["public"]["Enums"]["tenant_role"];
          tenant_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          role: Database["public"]["Enums"]["tenant_role"];
          tenant_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          role?: Database["public"]["Enums"]["tenant_role"];
          tenant_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_memberships_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenants: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_edit_own_memory_draft: {
        Args: {
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_manage_memory: { Args: { row_tenant_id: string }; Returns: boolean };
      can_read_memory: {
        Args: {
          row_archived_at: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_read_own_memory_draft: {
        Args: {
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_submit_own_memory_draft: {
        Args: {
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      create_tenant_with_owner: {
        Args: { tenant_name: string; tenant_slug: string };
        Returns: string;
      };
      has_tenant_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["tenant_role"][];
          target_tenant_id: string;
        };
        Returns: boolean;
      };
      is_tenant_member: { Args: { target_tenant_id: string }; Returns: boolean };
      supersede_business_fact: {
        Args: {
          previous_fact_id: string;
          replacement_category: string;
          replacement_confidence: number;
          replacement_confidence_basis: string;
          replacement_fact_key: string;
          replacement_label: string;
          replacement_source_version_id?: string;
          replacement_statement: string;
          replacement_value: Json;
          replacement_verification_method: string;
          supersession_reason?: string;
        };
        Returns: string;
      };
      transition_memory_state: {
        Args: {
          evidence_refs?: Json;
          explicit_confirmation?: boolean;
          replication_count?: number;
          requirements_check?: Json;
          target_entity_id: string;
          target_entity_table: string;
          target_state: Database["public"]["Enums"]["memory_state"];
          transition_reason: string;
        };
        Returns: string;
      };
    };
    Enums: {
      evidence_quality:
        | "UNVERIFIED"
        | "SOURCE_SUPPORTED"
        | "EXPERT_REVIEWED"
        | "OBSERVATIONAL"
        | "EXPERIMENT_SUPPORTED"
        | "REPLICATED";
      evidence_relationship: "SUPPORTS" | "CONTRADICTS" | "QUALIFIES" | "DUPLICATES" | "SUPERSEDES";
      knowledge_scope: "GLOBAL" | "TENANT" | "BUSINESS";
      memory_state:
        | "FACT"
        | "HYPOTHESIS"
        | "OBSERVATION"
        | "LOCAL_LESSON"
        | "REPLICATED_LESSON"
        | "INDUSTRY_CANDIDATE"
        | "GLOBAL_LESSON"
        | "REJECTED"
        | "STALE";
      memory_type:
        "SEMANTIC" | "PROCEDURAL" | "EPISODIC" | "BUSINESS" | "CAUSAL" | "TEMPORAL" | "PREFERENCE";
      review_status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "ARCHIVED";
      rights_status:
        | "UNKNOWN"
        | "REFERENCE_ONLY"
        | "CREATIVE_COMMONS"
        | "USER_OWNED"
        | "PUBLIC_DOMAIN"
        | "AUTHORIZED_INTERNAL"
        | "LICENSED_COMMERCIAL"
        | "RESTRICTED";
      source_type:
        | "OFFICIAL_DOCUMENTATION"
        | "BOOK"
        | "COURSE"
        | "RESEARCH_PAPER"
        | "CASE_STUDY"
        | "EXPERT"
        | "CUSTOMER_DATA"
        | "INTERNAL"
        | "OTHER";
      tenant_role: "owner" | "admin" | "editor" | "viewer";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      evidence_quality: [
        "UNVERIFIED",
        "SOURCE_SUPPORTED",
        "EXPERT_REVIEWED",
        "OBSERVATIONAL",
        "EXPERIMENT_SUPPORTED",
        "REPLICATED",
      ],
      evidence_relationship: ["SUPPORTS", "CONTRADICTS", "QUALIFIES", "DUPLICATES", "SUPERSEDES"],
      knowledge_scope: ["GLOBAL", "TENANT", "BUSINESS"],
      memory_state: [
        "FACT",
        "HYPOTHESIS",
        "OBSERVATION",
        "LOCAL_LESSON",
        "REPLICATED_LESSON",
        "INDUSTRY_CANDIDATE",
        "GLOBAL_LESSON",
        "REJECTED",
        "STALE",
      ],
      memory_type: [
        "SEMANTIC",
        "PROCEDURAL",
        "EPISODIC",
        "BUSINESS",
        "CAUSAL",
        "TEMPORAL",
        "PREFERENCE",
      ],
      review_status: ["DRAFT", "IN_REVIEW", "APPROVED", "REJECTED", "ARCHIVED"],
      rights_status: [
        "UNKNOWN",
        "REFERENCE_ONLY",
        "CREATIVE_COMMONS",
        "USER_OWNED",
        "PUBLIC_DOMAIN",
        "AUTHORIZED_INTERNAL",
        "LICENSED_COMMERCIAL",
        "RESTRICTED",
      ],
      source_type: [
        "OFFICIAL_DOCUMENTATION",
        "BOOK",
        "COURSE",
        "RESEARCH_PAPER",
        "CASE_STUDY",
        "EXPERT",
        "CUSTOMER_DATA",
        "INTERNAL",
        "OTHER",
      ],
      tenant_role: ["owner", "admin", "editor", "viewer"],
    },
  },
} as const;
