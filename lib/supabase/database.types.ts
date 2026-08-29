export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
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
      business_directives: {
        Row: {
          active: boolean;
          archived_at: string | null;
          business_id: string;
          created_by: string;
          directive_type: Database["public"]["Enums"]["product_directive_type"];
          id: string;
          priority: number;
          review_due_at: string | null;
          reviewed_at: string;
          reviewed_by: string;
          search_document: unknown;
          statement: string;
          tenant_id: string;
          updated_at: string;
          value: Json;
        };
        Insert: {
          active?: boolean;
          archived_at?: string | null;
          business_id: string;
          created_by: string;
          directive_type: Database["public"]["Enums"]["product_directive_type"];
          id?: string;
          priority?: number;
          review_due_at?: string | null;
          reviewed_at?: string;
          reviewed_by: string;
          search_document?: unknown;
          statement: string;
          tenant_id: string;
          updated_at?: string;
          value?: Json;
        };
        Update: {
          active?: boolean;
          archived_at?: string | null;
          business_id?: string;
          created_by?: string;
          directive_type?: Database["public"]["Enums"]["product_directive_type"];
          id?: string;
          priority?: number;
          review_due_at?: string | null;
          reviewed_at?: string;
          reviewed_by?: string;
          search_document?: unknown;
          statement?: string;
          tenant_id?: string;
          updated_at?: string;
          value?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "business_directives_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
        ];
      };
      business_entities: {
        Row: {
          aliases: Json;
          archived_at: string | null;
          business_id: string;
          canonical_key: string;
          created_at: string;
          created_by: string;
          entity_type: Database["public"]["Enums"]["business_entity_type"];
          id: string;
          identity_metadata: Json;
          name: string;
          search_document: unknown;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          aliases?: Json;
          archived_at?: string | null;
          business_id: string;
          canonical_key: string;
          created_at?: string;
          created_by: string;
          entity_type: Database["public"]["Enums"]["business_entity_type"];
          id?: string;
          identity_metadata?: Json;
          name: string;
          search_document?: unknown;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          aliases?: Json;
          archived_at?: string | null;
          business_id?: string;
          canonical_key?: string;
          created_at?: string;
          created_by?: string;
          entity_type?: Database["public"]["Enums"]["business_entity_type"];
          id?: string;
          identity_metadata?: Json;
          name?: string;
          search_document?: unknown;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "business_entities_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
        ];
      };
      business_evidence: {
        Row: {
          asserted_statement: string;
          asserted_value: Json;
          business_id: string;
          claim_category: string;
          corrected_value: Json | null;
          created_at: string;
          created_by: string;
          evidence_kind: Database["public"]["Enums"]["product_evidence_kind"];
          expires_at: string | null;
          id: string;
          metadata: Json;
          observed_at: string | null;
          original_value_hash: string | null;
          reviewed_at: string | null;
          reviewer_id: string | null;
          source_kind: string;
          source_version_id: string | null;
          target_record_id: string | null;
          target_record_table: string | null;
          tenant_id: string;
          verification_method: string;
        };
        Insert: {
          asserted_statement: string;
          asserted_value: Json;
          business_id: string;
          claim_category: string;
          corrected_value?: Json | null;
          created_at?: string;
          created_by: string;
          evidence_kind: Database["public"]["Enums"]["product_evidence_kind"];
          expires_at?: string | null;
          id?: string;
          metadata?: Json;
          observed_at?: string | null;
          original_value_hash?: string | null;
          reviewed_at?: string | null;
          reviewer_id?: string | null;
          source_kind: string;
          source_version_id?: string | null;
          target_record_id?: string | null;
          target_record_table?: string | null;
          tenant_id: string;
          verification_method: string;
        };
        Update: {
          asserted_statement?: string;
          asserted_value?: Json;
          business_id?: string;
          claim_category?: string;
          corrected_value?: Json | null;
          created_at?: string;
          created_by?: string;
          evidence_kind?: Database["public"]["Enums"]["product_evidence_kind"];
          expires_at?: string | null;
          id?: string;
          metadata?: Json;
          observed_at?: string | null;
          original_value_hash?: string | null;
          reviewed_at?: string | null;
          reviewer_id?: string | null;
          source_kind?: string;
          source_version_id?: string | null;
          target_record_id?: string | null;
          target_record_table?: string | null;
          tenant_id?: string;
          verification_method?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_evidence_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "business_evidence_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      business_fact_evidence: {
        Row: {
          business_fact_id: string;
          business_id: string;
          created_at: string;
          evidence_id: string;
          relationship: Database["public"]["Enums"]["evidence_relationship"];
          tenant_id: string;
        };
        Insert: {
          business_fact_id: string;
          business_id: string;
          created_at?: string;
          evidence_id: string;
          relationship?: Database["public"]["Enums"]["evidence_relationship"];
          tenant_id: string;
        };
        Update: {
          business_fact_id?: string;
          business_id?: string;
          created_at?: string;
          evidence_id?: string;
          relationship?: Database["public"]["Enums"]["evidence_relationship"];
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_fact_evidence_business_fact_id_tenant_id_business_fkey";
            columns: ["business_fact_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_facts";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "business_fact_evidence_evidence_id_tenant_id_business_id_fkey";
            columns: ["evidence_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_evidence";
            referencedColumns: ["id", "tenant_id", "business_id"];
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
          importance: string;
          label: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          origin: string;
          primary_evidence_id: string | null;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          search_document: unknown;
          source_version_id: string | null;
          statement: string;
          subject_entity_id: string | null;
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
          importance?: string;
          label: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          origin?: string;
          primary_evidence_id?: string | null;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          search_document?: unknown;
          source_version_id?: string | null;
          statement: string;
          subject_entity_id?: string | null;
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
          importance?: string;
          label?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          origin?: string;
          primary_evidence_id?: string | null;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          search_document?: unknown;
          source_version_id?: string | null;
          statement?: string;
          subject_entity_id?: string | null;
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
            foreignKeyName: "business_facts_primary_evidence_fkey";
            columns: ["primary_evidence_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_evidence";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "business_facts_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_facts_subject_entity_fkey";
            columns: ["subject_entity_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_entities";
            referencedColumns: ["id", "tenant_id", "business_id"];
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
          importance: string;
          label: string;
          memory_state: Database["public"]["Enums"]["memory_state"];
          memory_type: Database["public"]["Enums"]["memory_type"];
          rationale: string;
          review_due_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          search_document: unknown;
          source_version_id: string | null;
          statement: string;
          subject_entity_id: string | null;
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
          importance?: string;
          label: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          search_document?: unknown;
          source_version_id?: string | null;
          statement: string;
          subject_entity_id?: string | null;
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
          importance?: string;
          label?: string;
          memory_state?: Database["public"]["Enums"]["memory_state"];
          memory_type?: Database["public"]["Enums"]["memory_type"];
          rationale?: string;
          review_due_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          search_document?: unknown;
          source_version_id?: string | null;
          statement?: string;
          subject_entity_id?: string | null;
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
          {
            foreignKeyName: "business_hypotheses_subject_entity_fkey";
            columns: ["subject_entity_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_entities";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
        ];
      };
      business_memberships: {
        Row: {
          business_id: string;
          created_at: string;
          role: Database["public"]["Enums"]["tenant_role"];
          tenant_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          business_id: string;
          created_at?: string;
          role: Database["public"]["Enums"]["tenant_role"];
          tenant_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          business_id?: string;
          created_at?: string;
          role?: Database["public"]["Enums"]["tenant_role"];
          tenant_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_memberships_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "business_memberships_tenant_membership_fkey";
            columns: ["tenant_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tenant_memberships";
            referencedColumns: ["tenant_id", "user_id"];
          },
        ];
      };
      business_unknowns: {
        Row: {
          archived_at: string | null;
          blocks_decisions: boolean;
          business_id: string;
          category: string;
          created_at: string;
          created_by: string;
          evidence_needed: string | null;
          id: string;
          importance: number;
          question: string;
          resolution_method: string | null;
          resolved_by_fact_id: string | null;
          review_due_at: string | null;
          search_document: unknown;
          status: Database["public"]["Enums"]["product_unknown_status"];
          subject_entity_id: string | null;
          tenant_id: string;
          updated_at: string;
          updated_by: string | null;
          why_it_matters: string | null;
        };
        Insert: {
          archived_at?: string | null;
          blocks_decisions?: boolean;
          business_id: string;
          category?: string;
          created_at?: string;
          created_by: string;
          evidence_needed?: string | null;
          id?: string;
          importance?: number;
          question: string;
          resolution_method?: string | null;
          resolved_by_fact_id?: string | null;
          review_due_at?: string | null;
          search_document?: unknown;
          status?: Database["public"]["Enums"]["product_unknown_status"];
          subject_entity_id?: string | null;
          tenant_id: string;
          updated_at?: string;
          updated_by?: string | null;
          why_it_matters?: string | null;
        };
        Update: {
          archived_at?: string | null;
          blocks_decisions?: boolean;
          business_id?: string;
          category?: string;
          created_at?: string;
          created_by?: string;
          evidence_needed?: string | null;
          id?: string;
          importance?: number;
          question?: string;
          resolution_method?: string | null;
          resolved_by_fact_id?: string | null;
          review_due_at?: string | null;
          search_document?: unknown;
          status?: Database["public"]["Enums"]["product_unknown_status"];
          subject_entity_id?: string | null;
          tenant_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          why_it_matters?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "business_unknowns_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "business_unknowns_resolved_by_fact_fkey";
            columns: ["resolved_by_fact_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_facts";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "business_unknowns_subject_entity_id_tenant_id_business_id_fkey";
            columns: ["subject_entity_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_entities";
            referencedColumns: ["id", "tenant_id", "business_id"];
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
          professional_release_id: string | null;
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
          professional_release_id?: string | null;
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
          professional_release_id?: string | null;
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
            foreignKeyName: "claims_professional_release_id_fkey";
            columns: ["professional_release_id"];
            isOneToOne: false;
            referencedRelation: "professional_brain_releases";
            referencedColumns: ["id"];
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
      extraction_candidates: {
        Row: {
          business_id: string;
          candidate_type: string;
          confidence: number;
          confirmation_evidence_id: string | null;
          content_hash: string | null;
          correction_evidence_id: string | null;
          created_at: string;
          id: string;
          ingestion_item_id: string;
          payload: Json;
          prompt_injection_flags: Json;
          reviewed_at: string | null;
          reviewed_by: string | null;
          search_document: unknown;
          source_locator: string | null;
          stale_at: string | null;
          status: Database["public"]["Enums"]["extraction_candidate_status"];
          tenant_id: string;
        };
        Insert: {
          business_id: string;
          candidate_type: string;
          confidence?: number;
          confirmation_evidence_id?: string | null;
          content_hash?: string | null;
          correction_evidence_id?: string | null;
          created_at?: string;
          id?: string;
          ingestion_item_id: string;
          payload: Json;
          prompt_injection_flags?: Json;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          search_document?: unknown;
          source_locator?: string | null;
          stale_at?: string | null;
          status?: Database["public"]["Enums"]["extraction_candidate_status"];
          tenant_id: string;
        };
        Update: {
          business_id?: string;
          candidate_type?: string;
          confidence?: number;
          confirmation_evidence_id?: string | null;
          content_hash?: string | null;
          correction_evidence_id?: string | null;
          created_at?: string;
          id?: string;
          ingestion_item_id?: string;
          payload?: Json;
          prompt_injection_flags?: Json;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          search_document?: unknown;
          source_locator?: string | null;
          stale_at?: string | null;
          status?: Database["public"]["Enums"]["extraction_candidate_status"];
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extraction_candidates_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "extraction_candidates_confirmation_evidence_fkey";
            columns: ["confirmation_evidence_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_evidence";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "extraction_candidates_correction_evidence_fkey";
            columns: ["correction_evidence_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "business_evidence";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "extraction_candidates_ingestion_item_id_tenant_id_business_fkey";
            columns: ["ingestion_item_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "ingestion_items";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
        ];
      };
      ingestion_items: {
        Row: {
          business_id: string;
          content_hash: string | null;
          created_at: string;
          fetched_at: string | null;
          id: string;
          ingestion_run_id: string;
          last_error: string | null;
          metadata: Json;
          page_kind: string | null;
          page_state: string;
          retry_count: number;
          source_url: string | null;
          source_version_id: string | null;
          superseded_at: string | null;
          tenant_id: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          content_hash?: string | null;
          created_at?: string;
          fetched_at?: string | null;
          id?: string;
          ingestion_run_id: string;
          last_error?: string | null;
          metadata?: Json;
          page_kind?: string | null;
          page_state?: string;
          retry_count?: number;
          source_url?: string | null;
          source_version_id?: string | null;
          superseded_at?: string | null;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          business_id?: string;
          content_hash?: string | null;
          created_at?: string;
          fetched_at?: string | null;
          id?: string;
          ingestion_run_id?: string;
          last_error?: string | null;
          metadata?: Json;
          page_kind?: string | null;
          page_state?: string;
          retry_count?: number;
          source_url?: string | null;
          source_version_id?: string | null;
          superseded_at?: string | null;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ingestion_items_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "ingestion_items_ingestion_run_id_tenant_id_business_id_fkey";
            columns: ["ingestion_run_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "ingestion_runs";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "ingestion_items_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      ingestion_run_pages: {
        Row: {
          business_id: string;
          content_hash: string | null;
          created_at: string;
          id: string;
          ingestion_item_id: string | null;
          ingestion_run_id: string;
          last_error: string | null;
          page_kind: string | null;
          planned_url: string;
          processed_at: string | null;
          retry_count: number;
          source_url: string;
          source_version_id: string | null;
          state: string;
          tenant_id: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          content_hash?: string | null;
          created_at?: string;
          id?: string;
          ingestion_item_id?: string | null;
          ingestion_run_id: string;
          last_error?: string | null;
          page_kind?: string | null;
          planned_url: string;
          processed_at?: string | null;
          retry_count?: number;
          source_url: string;
          source_version_id?: string | null;
          state?: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          business_id?: string;
          content_hash?: string | null;
          created_at?: string;
          id?: string;
          ingestion_item_id?: string | null;
          ingestion_run_id?: string;
          last_error?: string | null;
          page_kind?: string | null;
          planned_url?: string;
          processed_at?: string | null;
          retry_count?: number;
          source_url?: string;
          source_version_id?: string | null;
          state?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ingestion_run_pages_ingestion_item_id_tenant_id_business_i_fkey";
            columns: ["ingestion_item_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "ingestion_items";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "ingestion_run_pages_ingestion_run_id_tenant_id_business_id_fkey";
            columns: ["ingestion_run_id", "tenant_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "ingestion_runs";
            referencedColumns: ["id", "tenant_id", "business_id"];
          },
          {
            foreignKeyName: "ingestion_run_pages_source_version_id_fkey";
            columns: ["source_version_id"];
            isOneToOne: false;
            referencedRelation: "source_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      ingestion_runs: {
        Row: {
          business_id: string;
          cancellation_requested_at: string | null;
          claimed_at: string | null;
          completed_at: string | null;
          error_code: string | null;
          heartbeat_at: string | null;
          id: string;
          idempotency_key: string | null;
          last_error: string | null;
          lease_expires_at: string | null;
          lease_owner: string | null;
          lease_token: string | null;
          metadata: Json;
          plan_initialized_at: string | null;
          processed_page_count: number;
          requested_at: string;
          requested_by: string | null;
          requested_page_count: number;
          retry_count: number;
          source_kind: string;
          staged_candidate_count: number;
          started_at: string | null;
          status: Database["public"]["Enums"]["product_ingestion_status"];
          tenant_id: string;
          timeout_at: string | null;
        };
        Insert: {
          business_id: string;
          cancellation_requested_at?: string | null;
          claimed_at?: string | null;
          completed_at?: string | null;
          error_code?: string | null;
          heartbeat_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          last_error?: string | null;
          lease_expires_at?: string | null;
          lease_owner?: string | null;
          lease_token?: string | null;
          metadata?: Json;
          plan_initialized_at?: string | null;
          processed_page_count?: number;
          requested_at?: string;
          requested_by?: string | null;
          requested_page_count?: number;
          retry_count?: number;
          source_kind: string;
          staged_candidate_count?: number;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["product_ingestion_status"];
          tenant_id: string;
          timeout_at?: string | null;
        };
        Update: {
          business_id?: string;
          cancellation_requested_at?: string | null;
          claimed_at?: string | null;
          completed_at?: string | null;
          error_code?: string | null;
          heartbeat_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          last_error?: string | null;
          lease_expires_at?: string | null;
          lease_owner?: string | null;
          lease_token?: string | null;
          metadata?: Json;
          plan_initialized_at?: string | null;
          processed_page_count?: number;
          requested_at?: string;
          requested_by?: string | null;
          requested_page_count?: number;
          retry_count?: number;
          source_kind?: string;
          staged_candidate_count?: number;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["product_ingestion_status"];
          tenant_id?: string;
          timeout_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ingestion_runs_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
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
          professional_release_id: string | null;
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
          professional_release_id?: string | null;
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
          professional_release_id?: string | null;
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
            foreignKeyName: "lessons_professional_release_id_fkey";
            columns: ["professional_release_id"];
            isOneToOne: false;
            referencedRelation: "professional_brain_releases";
            referencedColumns: ["id"];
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
          professional_release_id: string | null;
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
          professional_release_id?: string | null;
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
          professional_release_id?: string | null;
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
            foreignKeyName: "playbooks_professional_release_id_fkey";
            columns: ["professional_release_id"];
            isOneToOne: false;
            referencedRelation: "professional_brain_releases";
            referencedColumns: ["id"];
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
      product_brain_route_plan_tickets: {
        Row: {
          actor_user_id: string;
          business_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          problem_types: string[];
          query_hash: string;
          route_ids: string[];
          route_plan_hash: string;
          task_hash: string;
          tenant_id: string;
        };
        Insert: {
          actor_user_id: string;
          business_id: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          problem_types: string[];
          query_hash: string;
          route_ids: string[];
          route_plan_hash: string;
          task_hash: string;
          tenant_id: string;
        };
        Update: {
          actor_user_id?: string;
          business_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          problem_types?: string[];
          query_hash?: string;
          route_ids?: string[];
          route_plan_hash?: string;
          task_hash?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_brain_route_plan_tickets_business_id_tenant_id_fkey";
            columns: ["business_id", "tenant_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id", "tenant_id"];
          },
          {
            foreignKeyName: "product_brain_route_plan_tickets_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      professional_brain_releases: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          contract_hash: string;
          contract_version: string;
          created_at: string;
          expires_at: string | null;
          id: string;
          release_key: string;
          released_at: string | null;
          review_status: Database["public"]["Enums"]["review_status"];
          rights_status: Database["public"]["Enums"]["rights_status"];
        };
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          contract_hash: string;
          contract_version: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          release_key: string;
          released_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          rights_status?: Database["public"]["Enums"]["rights_status"];
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          contract_hash?: string;
          contract_version?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          release_key?: string;
          released_at?: string | null;
          review_status?: Database["public"]["Enums"]["review_status"];
          rights_status?: Database["public"]["Enums"]["rights_status"];
        };
        Relationships: [];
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
          redistribute: boolean;
          review_status: Database["public"]["Enums"]["review_status"];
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
          redistribute?: boolean;
          review_status?: Database["public"]["Enums"]["review_status"];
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
          redistribute?: boolean;
          review_status?: Database["public"]["Enums"]["review_status"];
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
      add_business_member: {
        Args: {
          p_business_id: string;
          p_role: Database["public"]["Enums"]["tenant_role"];
          p_user_id: string;
        };
        Returns: string;
      };
      can_edit_own_memory_draft: {
        Args: {
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_edit_own_scoped_draft: {
        Args: {
          row_business_id: string;
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_manage_business_context: {
        Args: { target_business_id: string; target_tenant_id: string };
        Returns: boolean;
      };
      can_manage_memory: { Args: { row_tenant_id: string }; Returns: boolean };
      can_manage_scoped_context: {
        Args: {
          row_business_id: string;
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_read_business_context: {
        Args: {
          row_archived_at: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          target_business_id: string;
          target_tenant_id: string;
        };
        Returns: boolean;
      };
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
      can_read_own_scoped_draft: {
        Args: {
          row_business_id: string;
          row_created_by: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
          row_tenant_id: string;
        };
        Returns: boolean;
      };
      can_read_scoped_context: {
        Args: {
          row_archived_at: string;
          row_business_id: string;
          row_review_status: Database["public"]["Enums"]["review_status"];
          row_scope: Database["public"]["Enums"]["knowledge_scope"];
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
      cancel_product_brain_website_ingestion: {
        Args: { p_ingestion_run_id: string };
        Returns: string;
      };
      change_business_member_role: {
        Args: {
          p_business_id: string;
          p_role: Database["public"]["Enums"]["tenant_role"];
          p_user_id: string;
        };
        Returns: string;
      };
      checkpoint_product_brain_website_page: {
        Args: {
          p_candidates: Json;
          p_content_hash: string;
          p_fetched_at: string;
          p_ingestion_run_id: string;
          p_metadata?: Json;
          p_page_kind: string;
          p_source_url: string;
        };
        Returns: Json;
      };
      checkpoint_product_brain_website_page_v2: {
        Args: {
          p_candidates: Json;
          p_content_hash: string;
          p_fetched_at: string;
          p_ingestion_run_id: string;
          p_lease_token: string;
          p_metadata?: Json;
          p_page_kind: string;
          p_planned_url: string;
          p_source_url: string;
        };
        Returns: Json;
      };
      claim_product_brain_website_ingestion_run: {
        Args: { p_ingestion_run_id: string };
        Returns: Json;
      };
      claim_product_brain_website_ingestion_run_v2: {
        Args: { p_ingestion_run_id: string; p_lease_owner: string };
        Returns: Json;
      };
      confirm_product_fact_from_evidence: {
        Args: {
          p_evidence_id: string;
          p_fact_key: string;
          p_label: string;
          p_subject_entity_id?: string;
        };
        Returns: string;
      };
      create_product_brain_website_ingestion_run: {
        Args: {
          p_business_id: string;
          p_canonical_url: string;
          p_domain_ownership: Json;
          p_idempotency_key: string;
          p_max_pages: number;
          p_processing_authorization: Json;
          p_robots: Json;
        };
        Returns: string;
      };
      create_tenant_with_owner: {
        Args: { tenant_name: string; tenant_slug: string };
        Returns: string;
      };
      erase_product_brain_business: {
        Args: { p_business_id: string; p_confirmation: string };
        Returns: Json;
      };
      export_product_brain_business: {
        Args: { p_business_id: string };
        Returns: Json;
      };
      finish_product_brain_ingestion: {
        Args: {
          p_error_code?: string;
          p_ingestion_run_id: string;
          p_status: Database["public"]["Enums"]["product_ingestion_status"];
        };
        Returns: string;
      };
      finish_product_brain_website_ingestion: {
        Args: {
          p_error_code?: string;
          p_ingestion_run_id: string;
          p_status: Database["public"]["Enums"]["product_ingestion_status"];
        };
        Returns: string;
      };
      finish_product_brain_website_ingestion_v2: {
        Args: {
          p_error_code?: string;
          p_ingestion_run_id: string;
          p_lease_token: string;
          p_status: Database["public"]["Enums"]["product_ingestion_status"];
        };
        Returns: string;
      };
      get_business_role: {
        Args: { p_business_id: string };
        Returns: Database["public"]["Enums"]["tenant_role"];
      };
      has_business_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["tenant_role"][];
          target_business_id: string;
          target_tenant_id: string;
        };
        Returns: boolean;
      };
      has_tenant_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["tenant_role"][];
          target_tenant_id: string;
        };
        Returns: boolean;
      };
      heartbeat_product_brain_website_ingestion_run: {
        Args: { p_ingestion_run_id: string; p_lease_token: string };
        Returns: string;
      };
      is_business_member: {
        Args: { target_business_id: string; target_tenant_id: string };
        Returns: boolean;
      };
      is_tenant_member: { Args: { target_tenant_id: string }; Returns: boolean };
      load_business_members: {
        Args: { p_business_id: string };
        Returns: {
          created_at: string;
          role: Database["public"]["Enums"]["tenant_role"];
          user_id: string;
        }[];
      };
      load_product_brain_context_v2: {
        Args: {
          p_business_id: string;
          p_query: string;
          p_record_limit?: number;
          p_route_plan_id: string;
          p_task: string;
        };
        Returns: Json;
      };
      load_product_confirmation_records: {
        Args: { p_business_id: string };
        Returns: Json;
      };
      load_product_website_versions: {
        Args: { p_business_id: string };
        Returns: Json;
      };
      plan_product_brain_website_ingestion_pages: {
        Args: {
          p_ingestion_run_id: string;
          p_lease_token: string;
          p_pages: Json;
        };
        Returns: Json;
      };
      product_json_has_forbidden_keys: {
        Args: { p_forbidden_keys: string[]; p_value: Json };
        Returns: boolean;
      };
      product_jsonb_dedupe_records: { Args: { p_records: Json }; Returns: Json };
      record_product_brain_ingestion_item: {
        Args: {
          p_content_hash: string;
          p_fetched_at: string;
          p_ingestion_run_id: string;
          p_metadata?: Json;
          p_page_kind: string;
          p_source_url: string;
          p_source_version_id?: string;
        };
        Returns: string;
      };
      record_product_brain_website_ingestion_retry: {
        Args: { p_error: string; p_ingestion_run_id: string };
        Returns: string;
      };
      record_product_brain_website_ingestion_retry_v2: {
        Args: {
          p_error: string;
          p_ingestion_run_id: string;
          p_lease_token: string;
        };
        Returns: string;
      };
      record_user_correction_evidence: {
        Args: {
          p_business_id: string;
          p_claim_category: string;
          p_corrected_value: Json;
          p_target_record_id: string;
          p_target_record_table: string;
        };
        Returns: string;
      };
      register_product_brain_route_plan: {
        Args: {
          p_actor_user_id: string;
          p_business_id: string;
          p_problem_types: string[];
          p_query: string;
          p_route_ids: string[];
          p_route_plan_hash: string;
          p_task: string;
        };
        Returns: string;
      };
      remove_business_member: {
        Args: { p_business_id: string; p_user_id: string };
        Returns: string;
      };
      resolve_product_claim_authority: {
        Args: { p_claim_category: string; p_evidence_id: string };
        Returns: {
          authority: Database["public"]["Enums"]["product_claim_authority"];
          reason: string;
        }[];
      };
      review_product_brain_candidate: {
        Args: {
          p_candidate_id: string;
          p_corrected_value?: Json;
          p_disposition: string;
        };
        Returns: string;
      };
      set_business_directive: {
        Args: {
          p_business_id: string;
          p_directive_type: Database["public"]["Enums"]["product_directive_type"];
          p_priority?: number;
          p_statement: string;
          p_value?: Json;
        };
        Returns: string;
      };
      stage_product_brain_extraction_candidate: {
        Args: {
          p_candidate_type: string;
          p_confidence: number;
          p_ingestion_item_id: string;
          p_payload: Json;
          p_prompt_injection_flags?: Json;
          p_source_locator?: string;
        };
        Returns: string;
      };
      start_product_brain_ingestion: {
        Args: {
          p_business_id: string;
          p_metadata?: Json;
          p_source_kind: string;
        };
        Returns: string;
      };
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
      business_entity_type:
        | "PRODUCT"
        | "FEATURE"
        | "USE_CASE"
        | "CUSTOMER_SEGMENT"
        | "JOB"
        | "PAIN"
        | "DESIRED_OUTCOME"
        | "OBJECTION"
        | "ALTERNATIVE"
        | "COMPETITOR"
        | "POSITIONING"
        | "OFFER"
        | "PRICING_PLAN"
        | "FUNNEL_STAGE"
        | "CHANNEL"
        | "METRIC";
      evidence_quality:
        | "UNVERIFIED"
        | "SOURCE_SUPPORTED"
        | "EXPERT_REVIEWED"
        | "OBSERVATIONAL"
        | "EXPERIMENT_SUPPORTED"
        | "REPLICATED";
      evidence_relationship: "SUPPORTS" | "CONTRADICTS" | "QUALIFIES" | "DUPLICATES" | "SUPERSEDES";
      extraction_candidate_status:
        "PENDING" | "CONFIRMED" | "CORRECTED" | "REJECTED" | "DEFERRED" | "ARCHIVED";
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
      product_claim_authority: "UNTRUSTED" | "USER_CONFIRMED" | "VERIFIED";
      product_directive_type:
        | "OBJECTIVE"
        | "CONSTRAINT"
        | "PREFERENCE"
        | "PROHIBITION"
        | "BUDGET_POLICY"
        | "APPROVAL_POLICY";
      product_evidence_kind:
        | "USER_CORRECTION"
        | "MANUAL_INPUT"
        | "WEBSITE_CLAIM"
        | "ANALYTICS_EVENT"
        | "BILLING_RECORD"
        | "USER_DIRECTIVE"
        | "EXTERNAL_REFERENCE"
        | "SYSTEM_VERIFICATION"
        | "USER_CONFIRMATION";
      product_ingestion_status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
      product_unknown_status: "OPEN" | "IN_RESEARCH" | "RESOLVED" | "DEFERRED" | "REJECTED";
      review_status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "ARCHIVED";
      rights_status:
        | "UNKNOWN"
        | "USER_OWNED"
        | "PUBLIC_DOMAIN"
        | "AUTHORIZED_INTERNAL"
        | "LICENSED_COMMERCIAL"
        | "RESTRICTED"
        | "REFERENCE_ONLY"
        | "CREATIVE_COMMONS";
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
      business_entity_type: [
        "PRODUCT",
        "FEATURE",
        "USE_CASE",
        "CUSTOMER_SEGMENT",
        "JOB",
        "PAIN",
        "DESIRED_OUTCOME",
        "OBJECTION",
        "ALTERNATIVE",
        "COMPETITOR",
        "POSITIONING",
        "OFFER",
        "PRICING_PLAN",
        "FUNNEL_STAGE",
        "CHANNEL",
        "METRIC",
      ],
      evidence_quality: [
        "UNVERIFIED",
        "SOURCE_SUPPORTED",
        "EXPERT_REVIEWED",
        "OBSERVATIONAL",
        "EXPERIMENT_SUPPORTED",
        "REPLICATED",
      ],
      evidence_relationship: ["SUPPORTS", "CONTRADICTS", "QUALIFIES", "DUPLICATES", "SUPERSEDES"],
      extraction_candidate_status: [
        "PENDING",
        "CONFIRMED",
        "CORRECTED",
        "REJECTED",
        "DEFERRED",
        "ARCHIVED",
      ],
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
      product_claim_authority: ["UNTRUSTED", "USER_CONFIRMED", "VERIFIED"],
      product_directive_type: [
        "OBJECTIVE",
        "CONSTRAINT",
        "PREFERENCE",
        "PROHIBITION",
        "BUDGET_POLICY",
        "APPROVAL_POLICY",
      ],
      product_evidence_kind: [
        "USER_CORRECTION",
        "MANUAL_INPUT",
        "WEBSITE_CLAIM",
        "ANALYTICS_EVENT",
        "BILLING_RECORD",
        "USER_DIRECTIVE",
        "EXTERNAL_REFERENCE",
        "SYSTEM_VERIFICATION",
        "USER_CONFIRMATION",
      ],
      product_ingestion_status: ["QUEUED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"],
      product_unknown_status: ["OPEN", "IN_RESEARCH", "RESOLVED", "DEFERRED", "REJECTED"],
      review_status: ["DRAFT", "IN_REVIEW", "APPROVED", "REJECTED", "ARCHIVED"],
      rights_status: [
        "UNKNOWN",
        "USER_OWNED",
        "PUBLIC_DOMAIN",
        "AUTHORIZED_INTERNAL",
        "LICENSED_COMMERCIAL",
        "RESTRICTED",
        "REFERENCE_ONLY",
        "CREATIVE_COMMONS",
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
