export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json
          request_id: string | null
          tenant_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          request_id?: string | null
          tenant_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          request_id?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      business_directives: {
        Row: {
          active: boolean
          archived_at: string | null
          business_id: string
          created_by: string
          directive_type: Database["public"]["Enums"]["product_directive_type"]
          id: string
          priority: number
          review_due_at: string | null
          reviewed_at: string
          reviewed_by: string
          search_document: unknown
          statement: string
          tenant_id: string
          updated_at: string
          value: Json
        }
        Insert: {
          active?: boolean
          archived_at?: string | null
          business_id: string
          created_by: string
          directive_type: Database["public"]["Enums"]["product_directive_type"]
          id?: string
          priority?: number
          review_due_at?: string | null
          reviewed_at?: string
          reviewed_by: string
          search_document?: unknown
          statement: string
          tenant_id: string
          updated_at?: string
          value?: Json
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          business_id?: string
          created_by?: string
          directive_type?: Database["public"]["Enums"]["product_directive_type"]
          id?: string
          priority?: number
          review_due_at?: string | null
          reviewed_at?: string
          reviewed_by?: string
          search_document?: unknown
          statement?: string
          tenant_id?: string
          updated_at?: string
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "business_directives_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      business_entities: {
        Row: {
          aliases: Json
          archived_at: string | null
          business_id: string
          canonical_key: string
          created_at: string
          created_by: string
          entity_type: Database["public"]["Enums"]["business_entity_type"]
          id: string
          identity_metadata: Json
          name: string
          search_document: unknown
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          aliases?: Json
          archived_at?: string | null
          business_id: string
          canonical_key: string
          created_at?: string
          created_by: string
          entity_type: Database["public"]["Enums"]["business_entity_type"]
          id?: string
          identity_metadata?: Json
          name: string
          search_document?: unknown
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          aliases?: Json
          archived_at?: string | null
          business_id?: string
          canonical_key?: string
          created_at?: string
          created_by?: string
          entity_type?: Database["public"]["Enums"]["business_entity_type"]
          id?: string
          identity_metadata?: Json
          name?: string
          search_document?: unknown
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_entities_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      business_evidence: {
        Row: {
          asserted_statement: string
          asserted_value: Json
          business_id: string
          claim_category: string
          corrected_value: Json | null
          created_at: string
          created_by: string
          evidence_kind: Database["public"]["Enums"]["product_evidence_kind"]
          expires_at: string | null
          id: string
          metadata: Json
          observed_at: string | null
          original_value_hash: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          source_kind: string
          source_version_id: string | null
          target_record_id: string | null
          target_record_table: string | null
          tenant_id: string
          verification_method: string
        }
        Insert: {
          asserted_statement: string
          asserted_value: Json
          business_id: string
          claim_category: string
          corrected_value?: Json | null
          created_at?: string
          created_by: string
          evidence_kind: Database["public"]["Enums"]["product_evidence_kind"]
          expires_at?: string | null
          id?: string
          metadata?: Json
          observed_at?: string | null
          original_value_hash?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          source_kind: string
          source_version_id?: string | null
          target_record_id?: string | null
          target_record_table?: string | null
          tenant_id: string
          verification_method: string
        }
        Update: {
          asserted_statement?: string
          asserted_value?: Json
          business_id?: string
          claim_category?: string
          corrected_value?: Json | null
          created_at?: string
          created_by?: string
          evidence_kind?: Database["public"]["Enums"]["product_evidence_kind"]
          expires_at?: string | null
          id?: string
          metadata?: Json
          observed_at?: string | null
          original_value_hash?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          source_kind?: string
          source_version_id?: string | null
          target_record_id?: string | null
          target_record_table?: string | null
          tenant_id?: string
          verification_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_evidence_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "business_evidence_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      business_fact_evidence: {
        Row: {
          business_fact_id: string
          business_id: string
          created_at: string
          evidence_id: string
          relationship: Database["public"]["Enums"]["evidence_relationship"]
          tenant_id: string
        }
        Insert: {
          business_fact_id: string
          business_id: string
          created_at?: string
          evidence_id: string
          relationship?: Database["public"]["Enums"]["evidence_relationship"]
          tenant_id: string
        }
        Update: {
          business_fact_id?: string
          business_id?: string
          created_at?: string
          evidence_id?: string
          relationship?: Database["public"]["Enums"]["evidence_relationship"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_fact_evidence_business_fact_id_tenant_id_business_fkey"
            columns: ["business_fact_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_facts"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "business_fact_evidence_evidence_id_tenant_id_business_id_fkey"
            columns: ["evidence_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_evidence"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      business_facts: {
        Row: {
          applicability: Json
          archived_at: string | null
          business_id: string
          category: string
          confidence: number
          confidence_basis: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          expires_at: string | null
          fact_key: string
          id: string
          importance: string
          label: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          origin: string
          primary_evidence_id: string | null
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          search_document: unknown
          source_version_id: string | null
          statement: string
          subject_entity_id: string | null
          superseded_by: string | null
          supersedes_id: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          valid_from: string | null
          valid_until: string | null
          value: Json
          verification_method: string
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          business_id: string
          category?: string
          confidence: number
          confidence_basis: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          expires_at?: string | null
          fact_key?: string
          id?: string
          importance?: string
          label: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          origin?: string
          primary_evidence_id?: string | null
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          search_document?: unknown
          source_version_id?: string | null
          statement: string
          subject_entity_id?: string | null
          superseded_by?: string | null
          supersedes_id?: string | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          value?: Json
          verification_method?: string
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string
          category?: string
          confidence?: number
          confidence_basis?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          expires_at?: string | null
          fact_key?: string
          id?: string
          importance?: string
          label?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          origin?: string
          primary_evidence_id?: string | null
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          search_document?: unknown
          source_version_id?: string | null
          statement?: string
          subject_entity_id?: string | null
          superseded_by?: string | null
          supersedes_id?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
          value?: Json
          verification_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_facts_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "business_facts_primary_evidence_fkey"
            columns: ["primary_evidence_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_evidence"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "business_facts_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_facts_subject_entity_fkey"
            columns: ["subject_entity_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_entities"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "business_facts_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "business_facts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_facts_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "business_facts"
            referencedColumns: ["id"]
          },
        ]
      }
      business_hypotheses: {
        Row: {
          applicability: Json
          archived_at: string | null
          business_id: string
          confidence: number
          confidence_basis: string | null
          created_at: string
          created_by: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs: Json
          expires_at: string | null
          hypothesis_type: string
          id: string
          importance: string
          label: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          rationale: string
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          search_document: unknown
          source_version_id: string | null
          statement: string
          subject_entity_id: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          verification_plan: string
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          business_id: string
          confidence?: number
          confidence_basis?: string | null
          created_at?: string
          created_by: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          hypothesis_type?: string
          id?: string
          importance?: string
          label: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          rationale?: string
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          search_document?: unknown
          source_version_id?: string | null
          statement: string
          subject_entity_id?: string | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          verification_plan: string
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string
          confidence?: number
          confidence_basis?: string | null
          created_at?: string
          created_by?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          hypothesis_type?: string
          id?: string
          importance?: string
          label?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          rationale?: string
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          search_document?: unknown
          source_version_id?: string | null
          statement?: string
          subject_entity_id?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          verification_plan?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_hypotheses_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "business_hypotheses_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_hypotheses_subject_entity_fkey"
            columns: ["subject_entity_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_entities"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      business_memberships: {
        Row: {
          business_id: string
          created_at: string
          role: Database["public"]["Enums"]["tenant_role"]
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          role: Database["public"]["Enums"]["tenant_role"]
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          role?: Database["public"]["Enums"]["tenant_role"]
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_memberships_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "business_memberships_tenant_membership_fkey"
            columns: ["tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tenant_memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      business_unknowns: {
        Row: {
          archived_at: string | null
          blocks_decisions: boolean
          business_id: string
          category: string
          created_at: string
          created_by: string
          evidence_needed: string | null
          id: string
          importance: number
          question: string
          resolution_method: string | null
          resolved_by_fact_id: string | null
          review_due_at: string | null
          search_document: unknown
          status: Database["public"]["Enums"]["product_unknown_status"]
          subject_entity_id: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          why_it_matters: string | null
        }
        Insert: {
          archived_at?: string | null
          blocks_decisions?: boolean
          business_id: string
          category?: string
          created_at?: string
          created_by: string
          evidence_needed?: string | null
          id?: string
          importance?: number
          question: string
          resolution_method?: string | null
          resolved_by_fact_id?: string | null
          review_due_at?: string | null
          search_document?: unknown
          status?: Database["public"]["Enums"]["product_unknown_status"]
          subject_entity_id?: string | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          why_it_matters?: string | null
        }
        Update: {
          archived_at?: string | null
          blocks_decisions?: boolean
          business_id?: string
          category?: string
          created_at?: string
          created_by?: string
          evidence_needed?: string | null
          id?: string
          importance?: number
          question?: string
          resolution_method?: string | null
          resolved_by_fact_id?: string | null
          review_due_at?: string | null
          search_document?: unknown
          status?: Database["public"]["Enums"]["product_unknown_status"]
          subject_entity_id?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          why_it_matters?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_unknowns_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "business_unknowns_resolved_by_fact_fkey"
            columns: ["resolved_by_fact_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_facts"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "business_unknowns_subject_entity_id_tenant_id_business_id_fkey"
            columns: ["subject_entity_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_entities"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      businesses: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          industry: string | null
          name: string
          slug: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          website_url: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          industry?: string | null
          name: string
          slug: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          industry?: string | null
          name?: string
          slug?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_evidence: {
        Row: {
          claim_id: string
          confidence: number
          created_at: string
          created_by: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          id: string
          location_note: string | null
          notes: string | null
          relationship: Database["public"]["Enums"]["evidence_relationship"]
          source_id: string | null
          source_version_id: string | null
        }
        Insert: {
          claim_id: string
          confidence?: number
          created_at?: string
          created_by: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          id?: string
          location_note?: string | null
          notes?: string | null
          relationship: Database["public"]["Enums"]["evidence_relationship"]
          source_id?: string | null
          source_version_id?: string | null
        }
        Update: {
          claim_id?: string
          confidence?: number
          created_at?: string
          created_by?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          id?: string
          location_note?: string | null
          notes?: string | null
          relationship?: Database["public"]["Enums"]["evidence_relationship"]
          source_id?: string | null
          source_version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claim_evidence_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_evidence_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_evidence_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_relationships: {
        Row: {
          claim_id: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          related_claim_id: string
          relationship: Database["public"]["Enums"]["evidence_relationship"]
        }
        Insert: {
          claim_id: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          related_claim_id: string
          relationship: Database["public"]["Enums"]["evidence_relationship"]
        }
        Update: {
          claim_id?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          related_claim_id?: string
          relationship?: Database["public"]["Enums"]["evidence_relationship"]
        }
        Relationships: [
          {
            foreignKeyName: "claim_relationships_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_relationships_related_claim_id_fkey"
            columns: ["related_claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          applicability: Json
          archived_at: string | null
          business_id: string | null
          conditions: Json
          confidence: number
          confidence_basis: string | null
          created_at: string
          created_by: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          exceptions: Json
          expires_at: string | null
          id: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          professional_release_id: string | null
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          scope: Database["public"]["Enums"]["knowledge_scope"]
          statement: string
          tenant_id: string | null
          updated_at: string
          updated_by: string | null
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          conditions?: Json
          confidence?: number
          confidence_basis?: string | null
          created_at?: string
          created_by: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          exceptions?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          professional_release_id?: string | null
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          statement: string
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          conditions?: Json
          confidence?: number
          confidence_basis?: string | null
          created_at?: string
          created_by?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          exceptions?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          professional_release_id?: string | null
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          statement?: string
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claims_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "claims_professional_release_id_fkey"
            columns: ["professional_release_id"]
            isOneToOne: false
            referencedRelation: "professional_brain_releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_records: {
        Row: {
          alternatives: Json
          applicability: Json
          archived_at: string | null
          business_id: string | null
          confidence: number
          created_at: string
          created_by: string
          decision_status: string
          decision_type: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs: Json
          expires_at: string | null
          id: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          model_version_id: string | null
          prompt_version_id: string | null
          question: string
          rationale: string
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          selected_action: Json
          summary: string
          tenant_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          alternatives?: Json
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          confidence?: number
          created_at?: string
          created_by: string
          decision_status?: string
          decision_type?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          model_version_id?: string | null
          prompt_version_id?: string | null
          question?: string
          rationale?: string
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          selected_action?: Json
          summary: string
          tenant_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          alternatives?: Json
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          confidence?: number
          created_at?: string
          created_by?: string
          decision_status?: string
          decision_type?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          model_version_id?: string | null
          prompt_version_id?: string | null
          question?: string
          rationale?: string
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          selected_action?: Json
          summary?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "decision_records_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "decision_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      experiment_ledger_analyses: {
        Row: {
          analysis: Json
          analysis_hash: string
          analysis_validity: string
          analyzed_at: string
          analyzed_by: string | null
          business_id: string
          causal_effect_claimed: boolean
          causal_status: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at: string
          experiment_id: string
          id: string
          result_id: string
          tenant_id: string
        }
        Insert: {
          analysis: Json
          analysis_hash: string
          analysis_validity: string
          analyzed_at: string
          analyzed_by?: string | null
          business_id: string
          causal_effect_claimed?: boolean
          causal_status: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at?: string
          experiment_id: string
          id: string
          result_id: string
          tenant_id: string
        }
        Update: {
          analysis?: Json
          analysis_hash?: string
          analysis_validity?: string
          analyzed_at?: string
          analyzed_by?: string | null
          business_id?: string
          causal_effect_claimed?: boolean
          causal_status?: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at?: string
          experiment_id?: string
          id?: string
          result_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_analyses_result_id_tenant_id_business_id_fkey"
            columns: ["result_id", "tenant_id", "business_id", "experiment_id"]
            isOneToOne: false
            referencedRelation: "experiment_ledger_results"
            referencedColumns: [
              "id",
              "tenant_id",
              "business_id",
              "experiment_id",
            ]
          },
        ]
      }
      experiment_ledger_experiments: {
        Row: {
          business_id: string
          created_at: string
          created_by: string | null
          current_state: Database["public"]["Enums"]["experiment_ledger_state"]
          definition: Json
          definition_hash: string
          diagnosis_hash: string
          id: string
          last_transition_at: string
          measurement_snapshot_hash: string
          metric_definition_versions: Json
          privacy_classification: string
          product_context_hash: string
          product_memory_snapshot_hash: string
          professional_release_hash: string
          quality_assessment_ids: Json
          route_plan_hash: string
          schema_version: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at: string
          created_by?: string | null
          current_state?: Database["public"]["Enums"]["experiment_ledger_state"]
          definition: Json
          definition_hash: string
          diagnosis_hash: string
          id: string
          last_transition_at: string
          measurement_snapshot_hash: string
          metric_definition_versions: Json
          privacy_classification: string
          product_context_hash: string
          product_memory_snapshot_hash: string
          professional_release_hash: string
          quality_assessment_ids: Json
          route_plan_hash: string
          schema_version: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string | null
          current_state?: Database["public"]["Enums"]["experiment_ledger_state"]
          definition?: Json
          definition_hash?: string
          diagnosis_hash?: string
          id?: string
          last_transition_at?: string
          measurement_snapshot_hash?: string
          metric_definition_versions?: Json
          privacy_classification?: string
          product_context_hash?: string
          product_memory_snapshot_hash?: string
          professional_release_hash?: string
          quality_assessment_ids?: Json
          route_plan_hash?: string
          schema_version?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_experiments_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      experiment_ledger_lesson_transitions: {
        Row: {
          business_id: string
          created_at: string
          evidence_analysis_ids: string[]
          evidence_experiment_ids: string[]
          from_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          id: string
          lesson_id: string
          occurred_at: string
          projection: Json
          projection_hash: string
          reason: string
          request_hash: string
          reviewer_user_id: string | null
          tenant_id: string
          to_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
        }
        Insert: {
          business_id: string
          created_at?: string
          evidence_analysis_ids: string[]
          evidence_experiment_ids: string[]
          from_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          id: string
          lesson_id: string
          occurred_at: string
          projection: Json
          projection_hash: string
          reason: string
          request_hash: string
          reviewer_user_id?: string | null
          tenant_id: string
          to_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
        }
        Update: {
          business_id?: string
          created_at?: string
          evidence_analysis_ids?: string[]
          evidence_experiment_ids?: string[]
          from_state?: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          id?: string
          lesson_id?: string
          occurred_at?: string
          projection?: Json
          projection_hash?: string
          reason?: string
          request_hash?: string
          reviewer_user_id?: string | null
          tenant_id?: string
          to_state?: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_lesson_tran_lesson_id_tenant_id_business_fkey"
            columns: ["lesson_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiment_ledger_lessons"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      experiment_ledger_lessons: {
        Row: {
          applicable_conditions: Json
          business_id: string
          causal_status: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at: string
          created_by: string | null
          current_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          excluded_conditions: Json
          id: string
          last_transition_at: string
          observation: Json
          observation_hash: string
          source_analysis_id: string
          source_experiment_id: string
          statement: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          applicable_conditions: Json
          business_id: string
          causal_status: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at: string
          created_by?: string | null
          current_state?: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          excluded_conditions: Json
          id: string
          last_transition_at: string
          observation: Json
          observation_hash: string
          source_analysis_id: string
          source_experiment_id: string
          statement: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          applicable_conditions?: Json
          business_id?: string
          causal_status?: Database["public"]["Enums"]["experiment_ledger_causal_status"]
          created_at?: string
          created_by?: string | null
          current_state?: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          excluded_conditions?: Json
          id?: string
          last_transition_at?: string
          observation?: Json
          observation_hash?: string
          source_analysis_id?: string
          source_experiment_id?: string
          statement?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_lessons_source_analysis_id_tenant_id_bus_fkey"
            columns: [
              "source_analysis_id",
              "tenant_id",
              "business_id",
              "source_experiment_id",
            ]
            isOneToOne: false
            referencedRelation: "experiment_ledger_analyses"
            referencedColumns: [
              "id",
              "tenant_id",
              "business_id",
              "experiment_id",
            ]
          },
        ]
      }
      experiment_ledger_results: {
        Row: {
          business_id: string
          created_at: string
          experiment_id: string
          id: string
          result: Json
          result_hash: string
          submission_key: string
          submitted_at: string
          submitted_by: string | null
          tenant_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          experiment_id: string
          id: string
          result: Json
          result_hash: string
          submission_key: string
          submitted_at: string
          submitted_by?: string | null
          tenant_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          experiment_id?: string
          id?: string
          result?: Json
          result_hash?: string
          submission_key?: string
          submitted_at?: string
          submitted_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_results_experiment_id_tenant_id_business_fkey"
            columns: ["experiment_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiment_ledger_experiments"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      experiment_ledger_transitions: {
        Row: {
          actor_user_id: string | null
          business_id: string
          created_at: string
          evidence: Json
          experiment_id: string
          from_state: Database["public"]["Enums"]["experiment_ledger_state"]
          id: string
          occurred_at: string
          policy_version: string
          reason: string
          request_hash: string
          tenant_id: string
          to_state: Database["public"]["Enums"]["experiment_ledger_state"]
        }
        Insert: {
          actor_user_id?: string | null
          business_id: string
          created_at?: string
          evidence?: Json
          experiment_id: string
          from_state: Database["public"]["Enums"]["experiment_ledger_state"]
          id: string
          occurred_at: string
          policy_version: string
          reason: string
          request_hash: string
          tenant_id: string
          to_state: Database["public"]["Enums"]["experiment_ledger_state"]
        }
        Update: {
          actor_user_id?: string | null
          business_id?: string
          created_at?: string
          evidence?: Json
          experiment_id?: string
          from_state?: Database["public"]["Enums"]["experiment_ledger_state"]
          id?: string
          occurred_at?: string
          policy_version?: string
          reason?: string
          request_hash?: string
          tenant_id?: string
          to_state?: Database["public"]["Enums"]["experiment_ledger_state"]
        }
        Relationships: [
          {
            foreignKeyName: "experiment_ledger_transitions_experiment_id_tenant_id_busi_fkey"
            columns: ["experiment_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiment_ledger_experiments"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      extraction_candidates: {
        Row: {
          business_id: string
          candidate_type: string
          confidence: number
          confirmation_evidence_id: string | null
          content_hash: string | null
          correction_evidence_id: string | null
          created_at: string
          id: string
          ingestion_item_id: string
          payload: Json
          prompt_injection_flags: Json
          reviewed_at: string | null
          reviewed_by: string | null
          search_document: unknown
          source_locator: string | null
          stale_at: string | null
          status: Database["public"]["Enums"]["extraction_candidate_status"]
          tenant_id: string
        }
        Insert: {
          business_id: string
          candidate_type: string
          confidence?: number
          confirmation_evidence_id?: string | null
          content_hash?: string | null
          correction_evidence_id?: string | null
          created_at?: string
          id?: string
          ingestion_item_id: string
          payload: Json
          prompt_injection_flags?: Json
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_document?: unknown
          source_locator?: string | null
          stale_at?: string | null
          status?: Database["public"]["Enums"]["extraction_candidate_status"]
          tenant_id: string
        }
        Update: {
          business_id?: string
          candidate_type?: string
          confidence?: number
          confirmation_evidence_id?: string | null
          content_hash?: string | null
          correction_evidence_id?: string | null
          created_at?: string
          id?: string
          ingestion_item_id?: string
          payload?: Json
          prompt_injection_flags?: Json
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_document?: unknown
          source_locator?: string | null
          stale_at?: string | null
          status?: Database["public"]["Enums"]["extraction_candidate_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extraction_candidates_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "extraction_candidates_confirmation_evidence_fkey"
            columns: ["confirmation_evidence_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_evidence"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "extraction_candidates_correction_evidence_fkey"
            columns: ["correction_evidence_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "business_evidence"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "extraction_candidates_ingestion_item_id_tenant_id_business_fkey"
            columns: ["ingestion_item_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "ingestion_items"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      ingestion_items: {
        Row: {
          business_id: string
          content_hash: string | null
          created_at: string
          fetched_at: string | null
          id: string
          ingestion_run_id: string
          last_error: string | null
          metadata: Json
          page_kind: string | null
          page_state: string
          retry_count: number
          source_url: string | null
          source_version_id: string | null
          superseded_at: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          business_id: string
          content_hash?: string | null
          created_at?: string
          fetched_at?: string | null
          id?: string
          ingestion_run_id: string
          last_error?: string | null
          metadata?: Json
          page_kind?: string | null
          page_state?: string
          retry_count?: number
          source_url?: string | null
          source_version_id?: string | null
          superseded_at?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          content_hash?: string | null
          created_at?: string
          fetched_at?: string | null
          id?: string
          ingestion_run_id?: string
          last_error?: string | null
          metadata?: Json
          page_kind?: string | null
          page_state?: string
          retry_count?: number
          source_url?: string | null
          source_version_id?: string | null
          superseded_at?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_items_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "ingestion_items_ingestion_run_id_tenant_id_business_id_fkey"
            columns: ["ingestion_run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "ingestion_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "ingestion_items_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_run_pages: {
        Row: {
          business_id: string
          content_hash: string | null
          created_at: string
          id: string
          ingestion_item_id: string | null
          ingestion_run_id: string
          last_error: string | null
          page_kind: string | null
          planned_url: string
          processed_at: string | null
          retry_count: number
          source_url: string
          source_version_id: string | null
          state: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          business_id: string
          content_hash?: string | null
          created_at?: string
          id?: string
          ingestion_item_id?: string | null
          ingestion_run_id: string
          last_error?: string | null
          page_kind?: string | null
          planned_url: string
          processed_at?: string | null
          retry_count?: number
          source_url: string
          source_version_id?: string | null
          state?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          content_hash?: string | null
          created_at?: string
          id?: string
          ingestion_item_id?: string | null
          ingestion_run_id?: string
          last_error?: string | null
          page_kind?: string | null
          planned_url?: string
          processed_at?: string | null
          retry_count?: number
          source_url?: string
          source_version_id?: string | null
          state?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_run_pages_ingestion_item_id_tenant_id_business_i_fkey"
            columns: ["ingestion_item_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "ingestion_items"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "ingestion_run_pages_ingestion_run_id_tenant_id_business_id_fkey"
            columns: ["ingestion_run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "ingestion_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "ingestion_run_pages_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "source_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_runs: {
        Row: {
          business_id: string
          cancellation_requested_at: string | null
          claimed_at: string | null
          completed_at: string | null
          error_code: string | null
          heartbeat_at: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          lease_expires_at: string | null
          lease_owner: string | null
          lease_token: string | null
          metadata: Json
          plan_initialized_at: string | null
          processed_page_count: number
          requested_at: string
          requested_by: string | null
          requested_page_count: number
          retry_count: number
          source_kind: string
          staged_candidate_count: number
          started_at: string | null
          status: Database["public"]["Enums"]["product_ingestion_status"]
          tenant_id: string
          timeout_at: string | null
        }
        Insert: {
          business_id: string
          cancellation_requested_at?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          error_code?: string | null
          heartbeat_at?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          lease_expires_at?: string | null
          lease_owner?: string | null
          lease_token?: string | null
          metadata?: Json
          plan_initialized_at?: string | null
          processed_page_count?: number
          requested_at?: string
          requested_by?: string | null
          requested_page_count?: number
          retry_count?: number
          source_kind: string
          staged_candidate_count?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["product_ingestion_status"]
          tenant_id: string
          timeout_at?: string | null
        }
        Update: {
          business_id?: string
          cancellation_requested_at?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          error_code?: string | null
          heartbeat_at?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          lease_expires_at?: string | null
          lease_owner?: string | null
          lease_token?: string | null
          metadata?: Json
          plan_initialized_at?: string | null
          processed_page_count?: number
          requested_at?: string
          requested_by?: string | null
          requested_page_count?: number
          retry_count?: number
          source_kind?: string
          staged_candidate_count?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["product_ingestion_status"]
          tenant_id?: string
          timeout_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingestion_runs_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      lessons: {
        Row: {
          applicability: Json
          archived_at: string | null
          business_id: string | null
          confidence: number
          context: Json
          created_at: string
          created_by: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs: Json
          expires_at: string | null
          id: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          professional_release_id: string | null
          replication_count: number
          replication_metadata: Json
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          scope: Database["public"]["Enums"]["knowledge_scope"]
          statement: string
          tenant_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          confidence?: number
          context?: Json
          created_at?: string
          created_by: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          professional_release_id?: string | null
          replication_count?: number
          replication_metadata?: Json
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          statement: string
          tenant_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          confidence?: number
          context?: Json
          created_at?: string
          created_by?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          evidence_refs?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          professional_release_id?: string | null
          replication_count?: number
          replication_metadata?: Json
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          statement?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "lessons_professional_release_id_fkey"
            columns: ["professional_release_id"]
            isOneToOne: false
            referencedRelation: "professional_brain_releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_attribution_claims: {
        Row: {
          business_id: string
          campaign_id: string | null
          channel: string | null
          claim_hash: string
          confidence: number
          created_at: string
          created_by: string
          id: string
          method: string
          model_version: string
          outcome_record_id: string
          outcome_record_type: Database["public"]["Enums"]["measurement_outcome_type"]
          source_identity: string | null
          source_provider: string | null
          status: Database["public"]["Enums"]["measurement_attribution_status"]
          supersedes_claim_id: string | null
          tenant_id: string
          touchpoint_ids: Json
          weight: number | null
          window_days: number
          window_kind: string
        }
        Insert: {
          business_id: string
          campaign_id?: string | null
          channel?: string | null
          claim_hash?: string
          confidence: number
          created_at?: string
          created_by: string
          id?: string
          method: string
          model_version: string
          outcome_record_id: string
          outcome_record_type: Database["public"]["Enums"]["measurement_outcome_type"]
          source_identity?: string | null
          source_provider?: string | null
          status?: Database["public"]["Enums"]["measurement_attribution_status"]
          supersedes_claim_id?: string | null
          tenant_id: string
          touchpoint_ids?: Json
          weight?: number | null
          window_days?: number
          window_kind: string
        }
        Update: {
          business_id?: string
          campaign_id?: string | null
          channel?: string | null
          claim_hash?: string
          confidence?: number
          created_at?: string
          created_by?: string
          id?: string
          method?: string
          model_version?: string
          outcome_record_id?: string
          outcome_record_type?: Database["public"]["Enums"]["measurement_outcome_type"]
          source_identity?: string | null
          source_provider?: string | null
          status?: Database["public"]["Enums"]["measurement_attribution_status"]
          supersedes_claim_id?: string | null
          tenant_id?: string
          touchpoint_ids?: Json
          weight?: number | null
          window_days?: number
          window_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_attribution_claim_supersedes_claim_id_tenant_i_fkey"
            columns: ["supersedes_claim_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_attribution_claims"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_attribution_claims_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_event_definitions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          business_id: string
          canonical_event_name: string
          created_at: string
          created_by: string
          definition_hash: string
          effective_from: string
          effective_until: string | null
          id: string
          mapping_rule: Json
          required_fields: Json
          source_constraints: Json
          status: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id: string | null
          tenant_id: string
          updated_at: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          business_id: string
          canonical_event_name: string
          created_at?: string
          created_by: string
          definition_hash?: string
          effective_from: string
          effective_until?: string | null
          id?: string
          mapping_rule?: Json
          required_fields?: Json
          source_constraints?: Json
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id: string
          updated_at?: string
          version: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          business_id?: string
          canonical_event_name?: string
          created_at?: string
          created_by?: string
          definition_hash?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          mapping_rule?: Json
          required_fields?: Json
          source_constraints?: Json
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_event_definitions_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_event_definitions_supersedes_definition_id_ten_fkey"
            columns: ["supersedes_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_event_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_events: {
        Row: {
          business_id: string
          canonical_idempotency_key: string
          created_at: string
          created_by: string
          duplicate_status: Database["public"]["Enums"]["measurement_duplicate_status"]
          event_definition_id: string
          event_definition_version: number
          event_name: string
          event_version: string
          id: string
          identifiers: Json
          input_hash: string
          lineage_kind: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason: string | null
          lineage_target_id: string | null
          metadata: Json
          occurred_at: string
          properties: Json
          provider_event_id: string | null
          received_at: string
          source_identity: string
          source_provider: string
          source_record_id: string
          tenant_id: string
        }
        Insert: {
          business_id: string
          canonical_idempotency_key: string
          created_at?: string
          created_by: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          event_definition_id: string
          event_definition_version: number
          event_name: string
          event_version?: string
          id: string
          identifiers?: Json
          input_hash: string
          lineage_kind?: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason?: string | null
          lineage_target_id?: string | null
          metadata?: Json
          occurred_at: string
          properties?: Json
          provider_event_id?: string | null
          received_at: string
          source_identity: string
          source_provider: string
          source_record_id: string
          tenant_id: string
        }
        Update: {
          business_id?: string
          canonical_idempotency_key?: string
          created_at?: string
          created_by?: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          event_definition_id?: string
          event_definition_version?: number
          event_name?: string
          event_version?: string
          id?: string
          identifiers?: Json
          input_hash?: string
          lineage_kind?: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason?: string | null
          lineage_target_id?: string | null
          metadata?: Json
          occurred_at?: string
          properties?: Json
          provider_event_id?: string | null
          received_at?: string
          source_identity?: string
          source_provider?: string
          source_record_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_events_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_events_event_definition_id_tenant_id_business__fkey"
            columns: ["event_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_event_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_events_lineage_target_id_tenant_id_business_id_fkey"
            columns: ["lineage_target_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_events"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_financial_coverage: {
        Row: {
          business_id: string
          component_statuses: Json
          created_at: string
          created_by: string
          evaluated_at: string
          id: string
          included_cost_categories: Json
          metric_definition_id: string | null
          metric_definition_version: number | null
          missing_cost_categories: Json
          reporting_currency: string
          source: string
          status: Database["public"]["Enums"]["measurement_coverage_status"]
          tenant_id: string
        }
        Insert: {
          business_id: string
          component_statuses?: Json
          created_at?: string
          created_by: string
          evaluated_at: string
          id?: string
          included_cost_categories?: Json
          metric_definition_id?: string | null
          metric_definition_version?: number | null
          missing_cost_categories?: Json
          reporting_currency: string
          source?: string
          status: Database["public"]["Enums"]["measurement_coverage_status"]
          tenant_id: string
        }
        Update: {
          business_id?: string
          component_statuses?: Json
          created_at?: string
          created_by?: string
          evaluated_at?: string
          id?: string
          included_cost_categories?: Json
          metric_definition_id?: string | null
          metric_definition_version?: number | null
          missing_cost_categories?: Json
          reporting_currency?: string
          source?: string
          status?: Database["public"]["Enums"]["measurement_coverage_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_financial_coverag_metric_definition_id_tenant__fkey"
            columns: ["metric_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_metric_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_financial_coverage_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_financial_entries: {
        Row: {
          amount_minor: number
          business_id: string
          campaign_id: string | null
          canonical_idempotency_key: string
          channel_id: string | null
          cost_category: string | null
          created_at: string
          created_by: string
          currency: string
          duplicate_status: Database["public"]["Enums"]["measurement_duplicate_status"]
          entry_kind: Database["public"]["Enums"]["measurement_financial_entry_kind"]
          exchange_rate: Json | null
          id: string
          identifiers: Json
          input_hash: string
          lineage_kind: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason: string | null
          lineage_target_id: string | null
          occurred_at: string
          provider_entry_id: string | null
          received_at: string
          recognition_metadata: Json
          related_outcome_id: string | null
          related_outcome_type:
            | Database["public"]["Enums"]["measurement_outcome_type"]
            | null
          source_identity: string
          source_provider: string
          source_record_id: string
          tenant_id: string
        }
        Insert: {
          amount_minor: number
          business_id: string
          campaign_id?: string | null
          canonical_idempotency_key: string
          channel_id?: string | null
          cost_category?: string | null
          created_at?: string
          created_by: string
          currency: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          entry_kind: Database["public"]["Enums"]["measurement_financial_entry_kind"]
          exchange_rate?: Json | null
          id: string
          identifiers?: Json
          input_hash: string
          lineage_kind?: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason?: string | null
          lineage_target_id?: string | null
          occurred_at: string
          provider_entry_id?: string | null
          received_at: string
          recognition_metadata?: Json
          related_outcome_id?: string | null
          related_outcome_type?:
            | Database["public"]["Enums"]["measurement_outcome_type"]
            | null
          source_identity: string
          source_provider: string
          source_record_id: string
          tenant_id: string
        }
        Update: {
          amount_minor?: number
          business_id?: string
          campaign_id?: string | null
          canonical_idempotency_key?: string
          channel_id?: string | null
          cost_category?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          entry_kind?: Database["public"]["Enums"]["measurement_financial_entry_kind"]
          exchange_rate?: Json | null
          id?: string
          identifiers?: Json
          input_hash?: string
          lineage_kind?: Database["public"]["Enums"]["measurement_lineage_kind"]
          lineage_reason?: string | null
          lineage_target_id?: string | null
          occurred_at?: string
          provider_entry_id?: string | null
          received_at?: string
          recognition_metadata?: Json
          related_outcome_id?: string | null
          related_outcome_type?:
            | Database["public"]["Enums"]["measurement_outcome_type"]
            | null
          source_identity?: string
          source_provider?: string
          source_record_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_financial_entries_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_financial_entries_lineage_target_id_tenant_id__fkey"
            columns: ["lineage_target_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_financial_entries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_identity_definitions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          business_id: string
          created_at: string
          created_by: string
          definition_hash: string
          effective_from: string
          effective_until: string | null
          id: string
          identity_key: string
          identity_kinds: Json
          resolution_rules: Json
          status: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id: string | null
          tenant_id: string
          updated_at: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          business_id: string
          created_at?: string
          created_by: string
          definition_hash?: string
          effective_from: string
          effective_until?: string | null
          id?: string
          identity_key: string
          identity_kinds?: Json
          resolution_rules?: Json
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id: string
          updated_at?: string
          version: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          business_id?: string
          created_at?: string
          created_by?: string
          definition_hash?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          identity_key?: string
          identity_kinds?: Json
          resolution_rules?: Json
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_identity_definiti_supersedes_definition_id_ten_fkey"
            columns: ["supersedes_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_identity_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_identity_definitions_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_identity_links: {
        Row: {
          business_id: string
          confidence: number | null
          created_at: string
          created_by: string
          id: string
          identity_definition_id: string
          identity_definition_version: number
          identity_kind: Database["public"]["Enums"]["measurement_identity_kind"]
          identity_value_hash: string
          provenance_hash: string
          resolution_method: string
          resolved_entity_id: string | null
          resolved_entity_kind: string | null
          source_identity: string | null
          source_provider: string | null
          status: Database["public"]["Enums"]["measurement_identity_status"]
          supersedes_link_id: string | null
          tenant_id: string
          valid_from: string | null
          valid_until: string | null
          version: number
        }
        Insert: {
          business_id: string
          confidence?: number | null
          created_at?: string
          created_by: string
          id?: string
          identity_definition_id: string
          identity_definition_version: number
          identity_kind: Database["public"]["Enums"]["measurement_identity_kind"]
          identity_value_hash: string
          provenance_hash: string
          resolution_method: string
          resolved_entity_id?: string | null
          resolved_entity_kind?: string | null
          source_identity?: string | null
          source_provider?: string | null
          status?: Database["public"]["Enums"]["measurement_identity_status"]
          supersedes_link_id?: string | null
          tenant_id: string
          valid_from?: string | null
          valid_until?: string | null
          version: number
        }
        Update: {
          business_id?: string
          confidence?: number | null
          created_at?: string
          created_by?: string
          id?: string
          identity_definition_id?: string
          identity_definition_version?: number
          identity_kind?: Database["public"]["Enums"]["measurement_identity_kind"]
          identity_value_hash?: string
          provenance_hash?: string
          resolution_method?: string
          resolved_entity_id?: string | null
          resolved_entity_kind?: string | null
          source_identity?: string | null
          source_provider?: string | null
          status?: Database["public"]["Enums"]["measurement_identity_status"]
          supersedes_link_id?: string | null
          tenant_id?: string
          valid_from?: string | null
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_identity_links_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_identity_links_identity_definition_id_tenant_i_fkey"
            columns: ["identity_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_identity_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_identity_links_supersedes_link_id_tenant_id_bu_fkey"
            columns: ["supersedes_link_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_identity_links"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_import_runs: {
        Row: {
          accepted_count: number
          atomicity_policy: string
          business_id: string
          committed_at: string | null
          committed_count: number
          created_at: string
          duplicate_count: number
          error_message: string | null
          id: string
          idempotency_key: string
          input_format: string
          input_hash: string
          rejected_count: number
          requested_by: string
          row_count: number
          status: Database["public"]["Enums"]["measurement_import_status"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          accepted_count?: number
          atomicity_policy?: string
          business_id: string
          committed_at?: string | null
          committed_count?: number
          created_at?: string
          duplicate_count?: number
          error_message?: string | null
          id?: string
          idempotency_key: string
          input_format?: string
          input_hash: string
          rejected_count?: number
          requested_by: string
          row_count?: number
          status?: Database["public"]["Enums"]["measurement_import_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          accepted_count?: number
          atomicity_policy?: string
          business_id?: string
          committed_at?: string | null
          committed_count?: number
          created_at?: string
          duplicate_count?: number
          error_message?: string | null
          id?: string
          idempotency_key?: string
          input_format?: string
          input_hash?: string
          rejected_count?: number
          requested_by?: string
          row_count?: number
          status?: Database["public"]["Enums"]["measurement_import_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_import_runs_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_metric_definitions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          business_id: string
          cohort_window: Json | null
          created_at: string
          created_by: string
          definition_hash: string
          definition_payload: Json
          effective_from: string
          effective_until: string | null
          event_names: Json
          financial_entry_kinds: Json
          id: string
          included_cost_categories: Json
          kind: Database["public"]["Enums"]["measurement_metric_kind"]
          metric_key: string
          owner_id: string
          reporting_currency: string | null
          status: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id: string | null
          tenant_id: string
          updated_at: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          business_id: string
          cohort_window?: Json | null
          created_at?: string
          created_by: string
          definition_hash?: string
          definition_payload?: Json
          effective_from: string
          effective_until?: string | null
          event_names?: Json
          financial_entry_kinds?: Json
          id?: string
          included_cost_categories?: Json
          kind: Database["public"]["Enums"]["measurement_metric_kind"]
          metric_key: string
          owner_id: string
          reporting_currency?: string | null
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id: string
          updated_at?: string
          version: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          business_id?: string
          cohort_window?: Json | null
          created_at?: string
          created_by?: string
          definition_hash?: string
          definition_payload?: Json
          effective_from?: string
          effective_until?: string | null
          event_names?: Json
          financial_entry_kinds?: Json
          id?: string
          included_cost_categories?: Json
          kind?: Database["public"]["Enums"]["measurement_metric_kind"]
          metric_key?: string
          owner_id?: string
          reporting_currency?: string | null
          status?: Database["public"]["Enums"]["measurement_definition_status"]
          supersedes_definition_id?: string | null
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_metric_definition_supersedes_definition_id_ten_fkey"
            columns: ["supersedes_definition_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_metric_definitions"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_metric_definitions_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_quality_assessments: {
        Row: {
          business_id: string
          comparability: Database["public"]["Enums"]["measurement_comparability"]
          created_at: string
          created_by: string
          evaluated_at: string
          id: string
          input_hash: string
          issues: Json
          policy_version: string
          refund_lineage_complete: boolean | null
          refund_observation_horizon_days: number | null
          refund_observed_through: string | null
          status: Database["public"]["Enums"]["measurement_quality_status"]
          tenant_id: string
          use_eligibility: Json
          window_from: string
          window_to: string
        }
        Insert: {
          business_id: string
          comparability: Database["public"]["Enums"]["measurement_comparability"]
          created_at?: string
          created_by: string
          evaluated_at?: string
          id?: string
          input_hash: string
          issues?: Json
          policy_version: string
          refund_lineage_complete?: boolean | null
          refund_observation_horizon_days?: number | null
          refund_observed_through?: string | null
          status: Database["public"]["Enums"]["measurement_quality_status"]
          tenant_id: string
          use_eligibility: Json
          window_from: string
          window_to: string
        }
        Update: {
          business_id?: string
          comparability?: Database["public"]["Enums"]["measurement_comparability"]
          created_at?: string
          created_by?: string
          evaluated_at?: string
          id?: string
          input_hash?: string
          issues?: Json
          policy_version?: string
          refund_lineage_complete?: boolean | null
          refund_observation_horizon_days?: number | null
          refund_observed_through?: string | null
          status?: Database["public"]["Enums"]["measurement_quality_status"]
          tenant_id?: string
          use_eligibility?: Json
          window_from?: string
          window_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_quality_assessments_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_snapshot_records: {
        Row: {
          business_id: string
          created_at: string
          id: string
          record_hash: string
          record_id: string
          record_kind: Database["public"]["Enums"]["measurement_snapshot_record_kind"]
          record_order: number
          record_version: number | null
          snapshot_id: string
          tenant_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          record_hash: string
          record_id: string
          record_kind: Database["public"]["Enums"]["measurement_snapshot_record_kind"]
          record_order: number
          record_version?: number | null
          snapshot_id: string
          tenant_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          record_hash?: string
          record_id?: string
          record_kind?: Database["public"]["Enums"]["measurement_snapshot_record_kind"]
          record_order?: number
          record_version?: number | null
          snapshot_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_snapshot_records_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_snapshot_records_snapshot_id_tenant_id_busines_fkey"
            columns: ["snapshot_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_snapshots"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_snapshots: {
        Row: {
          attribution_refs: Json
          behavioral_events: Json
          business_id: string
          comparability: Database["public"]["Enums"]["measurement_comparability"]
          content_hash: string
          content_hash_algorithm: string
          coverage_refs: Json
          created_at: string
          created_by: string
          definition_refs: Json
          effective_at: string
          event_definition_refs: Json
          financial_entries: Json
          id: string
          identity_definition_refs: Json
          identity_refs: Json
          quality_assessment_id: string
          replaces_snapshot_id: string | null
          revision: number
          tenant_id: string
          watermark_refs: Json
          window_from: string
          window_to: string
        }
        Insert: {
          attribution_refs?: Json
          behavioral_events?: Json
          business_id: string
          comparability: Database["public"]["Enums"]["measurement_comparability"]
          content_hash: string
          content_hash_algorithm?: string
          coverage_refs?: Json
          created_at?: string
          created_by: string
          definition_refs?: Json
          effective_at: string
          event_definition_refs?: Json
          financial_entries?: Json
          id?: string
          identity_definition_refs?: Json
          identity_refs?: Json
          quality_assessment_id: string
          replaces_snapshot_id?: string | null
          revision: number
          tenant_id: string
          watermark_refs?: Json
          window_from: string
          window_to: string
        }
        Update: {
          attribution_refs?: Json
          behavioral_events?: Json
          business_id?: string
          comparability?: Database["public"]["Enums"]["measurement_comparability"]
          content_hash?: string
          content_hash_algorithm?: string
          coverage_refs?: Json
          created_at?: string
          created_by?: string
          definition_refs?: Json
          effective_at?: string
          event_definition_refs?: Json
          financial_entries?: Json
          id?: string
          identity_definition_refs?: Json
          identity_refs?: Json
          quality_assessment_id?: string
          replaces_snapshot_id?: string | null
          revision?: number
          tenant_id?: string
          watermark_refs?: Json
          window_from?: string
          window_to?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_snapshots_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "measurement_snapshots_quality_assessment_id_tenant_id_busi_fkey"
            columns: ["quality_assessment_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_quality_assessments"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_snapshots_replaces_snapshot_id_tenant_id_busin_fkey"
            columns: ["replaces_snapshot_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_snapshots"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      measurement_source_watermarks: {
        Row: {
          business_id: string
          captured_at: string
          created_at: string
          created_by: string
          definition_version: string | null
          expected_delay_seconds: number
          id: string
          known_gaps: Json
          last_successful_import: string | null
          late_data_threshold_seconds: number
          occurred_through: string
          received_through: string
          source_health: string
          source_identity: string
          source_provider: string
          source_status: Database["public"]["Enums"]["measurement_watermark_status"]
          tenant_id: string
        }
        Insert: {
          business_id: string
          captured_at: string
          created_at?: string
          created_by: string
          definition_version?: string | null
          expected_delay_seconds?: number
          id?: string
          known_gaps?: Json
          last_successful_import?: string | null
          late_data_threshold_seconds?: number
          occurred_through: string
          received_through: string
          source_health?: string
          source_identity: string
          source_provider: string
          source_status: Database["public"]["Enums"]["measurement_watermark_status"]
          tenant_id: string
        }
        Update: {
          business_id?: string
          captured_at?: string
          created_at?: string
          created_by?: string
          definition_version?: string | null
          expected_delay_seconds?: number
          id?: string
          known_gaps?: Json
          last_successful_import?: string | null
          late_data_threshold_seconds?: number
          occurred_through?: string
          received_through?: string
          source_health?: string
          source_identity?: string
          source_provider?: string
          source_status?: Database["public"]["Enums"]["measurement_watermark_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_source_watermarks_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      measurement_staging_records: {
        Row: {
          business_id: string
          canonical_event_id: string | null
          canonical_event_name: string | null
          canonical_financial_entry_id: string | null
          created_at: string
          duplicate_status: Database["public"]["Enums"]["measurement_duplicate_status"]
          error_code: string | null
          error_message: string | null
          event_definition_id: string | null
          event_definition_version: number | null
          id: string
          import_run_id: string
          input_hash: string
          record_data: Json
          record_type:
            | Database["public"]["Enums"]["measurement_record_type"]
            | null
          row_number: number
          status: Database["public"]["Enums"]["measurement_staging_status"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          business_id: string
          canonical_event_id?: string | null
          canonical_event_name?: string | null
          canonical_financial_entry_id?: string | null
          created_at?: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          error_code?: string | null
          error_message?: string | null
          event_definition_id?: string | null
          event_definition_version?: number | null
          id?: string
          import_run_id: string
          input_hash: string
          record_data?: Json
          record_type?:
            | Database["public"]["Enums"]["measurement_record_type"]
            | null
          row_number: number
          status?: Database["public"]["Enums"]["measurement_staging_status"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          canonical_event_id?: string | null
          canonical_event_name?: string | null
          canonical_financial_entry_id?: string | null
          created_at?: string
          duplicate_status?: Database["public"]["Enums"]["measurement_duplicate_status"]
          error_code?: string | null
          error_message?: string | null
          event_definition_id?: string | null
          event_definition_version?: number | null
          id?: string
          import_run_id?: string
          input_hash?: string
          record_data?: Json
          record_type?:
            | Database["public"]["Enums"]["measurement_record_type"]
            | null
          row_number?: number
          status?: Database["public"]["Enums"]["measurement_staging_status"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_staging_event_target_fkey"
            columns: ["canonical_event_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_events"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_staging_financial_target_fkey"
            columns: [
              "canonical_financial_entry_id",
              "tenant_id",
              "business_id",
            ]
            isOneToOne: false
            referencedRelation: "measurement_financial_entries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "measurement_staging_records_import_run_id_tenant_id_busine_fkey"
            columns: ["import_run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_import_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      memory_records: {
        Row: {
          applicability: Json
          archived_at: string | null
          authoritative_created_at: string
          authoritative_updated_at: string
          body: string
          business_id: string | null
          confidence: number
          created_at: string
          created_by: string | null
          entity_id: string
          entity_table: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          expires_at: string | null
          id: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          scope: Database["public"]["Enums"]["knowledge_scope"]
          search_document: unknown
          source_refs: Json
          tenant_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          authoritative_created_at: string
          authoritative_updated_at: string
          body: string
          business_id?: string | null
          confidence: number
          created_at?: string
          created_by?: string | null
          entity_id: string
          entity_table: string
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          expires_at?: string | null
          id?: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          review_due_at?: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          scope: Database["public"]["Enums"]["knowledge_scope"]
          search_document: unknown
          source_refs?: Json
          tenant_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          authoritative_created_at?: string
          authoritative_updated_at?: string
          body?: string
          business_id?: string | null
          confidence?: number
          created_at?: string
          created_by?: string | null
          entity_id?: string
          entity_table?: string
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          search_document?: unknown
          source_refs?: Json
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      memory_state_transitions: {
        Row: {
          actor_user_id: string | null
          business_id: string | null
          created_at: string
          entity_id: string
          entity_table: string
          evidence_refs: Json
          from_state: Database["public"]["Enums"]["memory_state"]
          id: string
          reason: string
          requirements_check: Json
          scope: Database["public"]["Enums"]["knowledge_scope"]
          tenant_id: string | null
          to_state: Database["public"]["Enums"]["memory_state"]
        }
        Insert: {
          actor_user_id?: string | null
          business_id?: string | null
          created_at?: string
          entity_id: string
          entity_table: string
          evidence_refs?: Json
          from_state: Database["public"]["Enums"]["memory_state"]
          id?: string
          reason: string
          requirements_check?: Json
          scope: Database["public"]["Enums"]["knowledge_scope"]
          tenant_id?: string | null
          to_state: Database["public"]["Enums"]["memory_state"]
        }
        Update: {
          actor_user_id?: string | null
          business_id?: string | null
          created_at?: string
          entity_id?: string
          entity_table?: string
          evidence_refs?: Json
          from_state?: Database["public"]["Enums"]["memory_state"]
          id?: string
          reason?: string
          requirements_check?: Json
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          tenant_id?: string | null
          to_state?: Database["public"]["Enums"]["memory_state"]
        }
        Relationships: []
      }
      paid_ads_canaries: {
        Row: {
          account_binding_hash: string
          account_currency: string
          account_timezone: string
          business_id: string
          canary_token: string
          capability_evidence_hash: string
          created_at: string
          credential_revision: number
          currency_minor_unit: number
          daily_cap_minor: number
          diagnosis_hash: string
          ends_at: string
          hard_stop_minor: number
          id: string
          last_state_evidence_hash: string | null
          ledger_experiment_id: string
          measurement_fresh_until: string
          measurement_snapshot_hash: string
          measurement_snapshot_id: string
          meta_ad_account_id: string
          meta_business_id: string
          package: Json
          package_hash: string
          planner_proposal_hash: string
          proposed_at: string
          proposed_by: string
          provider_connection_id: string
          quality_assessment_ids: string[]
          starts_at: string
          state: Database["public"]["Enums"]["paid_ads_canary_state"]
          stop_reason_codes: string[]
          stopped_at: string | null
          tenant_id: string
          total_cap_minor: number
          updated_at: string
        }
        Insert: {
          account_binding_hash: string
          account_currency: string
          account_timezone: string
          business_id: string
          canary_token: string
          capability_evidence_hash: string
          created_at?: string
          credential_revision: number
          currency_minor_unit: number
          daily_cap_minor: number
          diagnosis_hash: string
          ends_at: string
          hard_stop_minor: number
          id: string
          last_state_evidence_hash?: string | null
          ledger_experiment_id: string
          measurement_fresh_until: string
          measurement_snapshot_hash: string
          measurement_snapshot_id: string
          meta_ad_account_id: string
          meta_business_id: string
          package: Json
          package_hash: string
          planner_proposal_hash: string
          proposed_at: string
          proposed_by: string
          provider_connection_id: string
          quality_assessment_ids: string[]
          starts_at: string
          state?: Database["public"]["Enums"]["paid_ads_canary_state"]
          stop_reason_codes?: string[]
          stopped_at?: string | null
          tenant_id: string
          total_cap_minor: number
          updated_at?: string
        }
        Update: {
          account_binding_hash?: string
          account_currency?: string
          account_timezone?: string
          business_id?: string
          canary_token?: string
          capability_evidence_hash?: string
          created_at?: string
          credential_revision?: number
          currency_minor_unit?: number
          daily_cap_minor?: number
          diagnosis_hash?: string
          ends_at?: string
          hard_stop_minor?: number
          id?: string
          last_state_evidence_hash?: string | null
          ledger_experiment_id?: string
          measurement_fresh_until?: string
          measurement_snapshot_hash?: string
          measurement_snapshot_id?: string
          meta_ad_account_id?: string
          meta_business_id?: string
          package?: Json
          package_hash?: string
          planner_proposal_hash?: string
          proposed_at?: string
          proposed_by?: string
          provider_connection_id?: string
          quality_assessment_ids?: string[]
          starts_at?: string
          state?: Database["public"]["Enums"]["paid_ads_canary_state"]
          stop_reason_codes?: string[]
          stopped_at?: string | null
          tenant_id?: string
          total_cap_minor?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canaries_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "paid_ads_canaries_ledger_experiment_id_tenant_id_business__fkey"
            columns: ["ledger_experiment_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "experiment_ledger_experiments"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canaries_measurement_snapshot_id_tenant_id_busine_fkey"
            columns: ["measurement_snapshot_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_snapshots"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      paid_ads_canary_approvals: {
        Row: {
          account_binding_hash: string
          approval_hash: string
          approved_at: string
          approved_by: string
          approved_role: Database["public"]["Enums"]["tenant_role"]
          business_id: string
          canary_id: string
          consequential_hash: string
          created_at: string
          creative_ids: Json
          daily_budget_minor: number
          ends_at: string
          expected_package_hash: string
          expires_at: string
          id: string
          idempotency_key: string
          ledger_experiment_id: string
          provider_account_id: string
          provider_business_id: string
          provider_connection_id: string
          reason: string
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          starts_at: string
          state: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          stop_policy_hash: string
          tenant_id: string
          total_budget_minor: number
          typed_confirmation: string
        }
        Insert: {
          account_binding_hash: string
          approval_hash: string
          approved_at: string
          approved_by: string
          approved_role: Database["public"]["Enums"]["tenant_role"]
          business_id: string
          canary_id: string
          consequential_hash: string
          created_at?: string
          creative_ids: Json
          daily_budget_minor: number
          ends_at: string
          expected_package_hash: string
          expires_at: string
          id: string
          idempotency_key: string
          ledger_experiment_id: string
          provider_account_id: string
          provider_business_id: string
          provider_connection_id: string
          reason: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at: string
          state?: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          stop_policy_hash: string
          tenant_id: string
          total_budget_minor: number
          typed_confirmation: string
        }
        Update: {
          account_binding_hash?: string
          approval_hash?: string
          approved_at?: string
          approved_by?: string
          approved_role?: Database["public"]["Enums"]["tenant_role"]
          business_id?: string
          canary_id?: string
          consequential_hash?: string
          created_at?: string
          creative_ids?: Json
          daily_budget_minor?: number
          ends_at?: string
          expected_package_hash?: string
          expires_at?: string
          id?: string
          idempotency_key?: string
          ledger_experiment_id?: string
          provider_account_id?: string
          provider_business_id?: string
          provider_connection_id?: string
          reason?: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
          state?: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          stop_policy_hash?: string
          tenant_id?: string
          total_budget_minor?: number
          typed_confirmation?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_approvals_canary_id_tenant_id_business_id_fkey"
            columns: ["canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canaries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      paid_ads_canary_creative_reviews: {
        Row: {
          ad_name: string
          business_id: string
          created_at: string
          creative_review_hash: string
          creative_review_id: string
          destination_url: string
          idempotency_key: string
          policy_review_id: string
          provider_creative_hash: string
          provider_creative_id: string
          reason: string
          review_expires_at: string
          reviewed_at: string
          reviewed_by: string
          reviewed_role: Database["public"]["Enums"]["tenant_role"]
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          rights_review_id: string
          state: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          tenant_id: string
          variant_id: string
        }
        Insert: {
          ad_name: string
          business_id: string
          created_at?: string
          creative_review_hash: string
          creative_review_id: string
          destination_url: string
          idempotency_key: string
          policy_review_id: string
          provider_creative_hash: string
          provider_creative_id: string
          reason: string
          review_expires_at: string
          reviewed_at: string
          reviewed_by: string
          reviewed_role: Database["public"]["Enums"]["tenant_role"]
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          rights_review_id: string
          state?: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          tenant_id: string
          variant_id: string
        }
        Update: {
          ad_name?: string
          business_id?: string
          created_at?: string
          creative_review_hash?: string
          creative_review_id?: string
          destination_url?: string
          idempotency_key?: string
          policy_review_id?: string
          provider_creative_hash?: string
          provider_creative_id?: string
          reason?: string
          review_expires_at?: string
          reviewed_at?: string
          reviewed_by?: string
          reviewed_role?: Database["public"]["Enums"]["tenant_role"]
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          rights_review_id?: string
          state?: Database["public"]["Enums"]["paid_ads_canary_approval_state"]
          tenant_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_creative_reviews_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      paid_ads_canary_events: {
        Row: {
          business_id: string
          canary_id: string | null
          event_type: string
          id: string
          occurred_at: string
          payload: Json
          run_id: string | null
          tenant_id: string
        }
        Insert: {
          business_id: string
          canary_id?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          payload: Json
          run_id?: string | null
          tenant_id: string
        }
        Update: {
          business_id?: string
          canary_id?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          payload?: Json
          run_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_events_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_events_canary_id_tenant_id_business_id_fkey"
            columns: ["canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canaries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_events_run_id_tenant_id_business_id_fkey"
            columns: ["run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canary_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      paid_ads_canary_governors: {
        Row: {
          account_binding_hash: string
          account_currency: string
          business_daily_ceiling_minor: number
          business_id: string
          campaign_ceiling_minor: number
          configured_by: string
          created_at: string
          daily_ceiling_minor: number
          execution_enabled: boolean
          experiment_total_ceiling_minor: number
          kill_switch_enabled: boolean
          max_active_canary_campaigns: number
          max_campaign_duration_hours: number
          meta_ad_account_id: string
          policy_version: string
          tenant_id: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          account_binding_hash: string
          account_currency: string
          business_daily_ceiling_minor: number
          business_id: string
          campaign_ceiling_minor: number
          configured_by: string
          created_at?: string
          daily_ceiling_minor: number
          execution_enabled?: boolean
          experiment_total_ceiling_minor: number
          kill_switch_enabled?: boolean
          max_active_canary_campaigns?: number
          max_campaign_duration_hours?: number
          meta_ad_account_id: string
          policy_version: string
          tenant_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          account_binding_hash?: string
          account_currency?: string
          business_daily_ceiling_minor?: number
          business_id?: string
          campaign_ceiling_minor?: number
          configured_by?: string
          created_at?: string
          daily_ceiling_minor?: number
          execution_enabled?: boolean
          experiment_total_ceiling_minor?: number
          kill_switch_enabled?: boolean
          max_active_canary_campaigns?: number
          max_campaign_duration_hours?: number
          meta_ad_account_id?: string
          policy_version?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_governors_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      paid_ads_canary_monitoring_snapshots: {
        Row: {
          approval_valid: boolean
          attribution_is_incrementality: boolean
          business_id: string
          campaign_payload_hash: string
          canary_id: string
          created_at: string
          guardrail_healthy: boolean
          id: string
          measurement_health_hash: string
          measurement_healthy: boolean
          measurement_snapshot_hash: string
          measurement_snapshot_id: string
          observed_at: string
          provider_data_fresh: boolean
          provider_identity_matches: boolean
          receipt_hash: string
          run_id: string
          spend_minor: number
          stop_reason_codes: string[]
          tenant_id: string
          tracking_definition_unchanged: boolean
        }
        Insert: {
          approval_valid: boolean
          attribution_is_incrementality?: boolean
          business_id: string
          campaign_payload_hash: string
          canary_id: string
          created_at?: string
          guardrail_healthy: boolean
          id: string
          measurement_health_hash: string
          measurement_healthy: boolean
          measurement_snapshot_hash: string
          measurement_snapshot_id: string
          observed_at: string
          provider_data_fresh: boolean
          provider_identity_matches: boolean
          receipt_hash: string
          run_id: string
          spend_minor: number
          stop_reason_codes?: string[]
          tenant_id: string
          tracking_definition_unchanged: boolean
        }
        Update: {
          approval_valid?: boolean
          attribution_is_incrementality?: boolean
          business_id?: string
          campaign_payload_hash?: string
          canary_id?: string
          created_at?: string
          guardrail_healthy?: boolean
          id?: string
          measurement_health_hash?: string
          measurement_healthy?: boolean
          measurement_snapshot_hash?: string
          measurement_snapshot_id?: string
          observed_at?: string
          provider_data_fresh?: boolean
          provider_identity_matches?: boolean
          receipt_hash?: string
          run_id?: string
          spend_minor?: number
          stop_reason_codes?: string[]
          tenant_id?: string
          tracking_definition_unchanged?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_monitoring_sn_canary_id_tenant_id_business_fkey"
            columns: ["canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canaries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_monitoring_sn_measurement_snapshot_id_tena_fkey"
            columns: ["measurement_snapshot_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "measurement_snapshots"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_monitoring_sn_run_id_tenant_id_business_id_fkey"
            columns: ["run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canary_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      paid_ads_canary_runs: {
        Row: {
          approval_hash: string
          approval_id: string
          business_id: string
          canary_id: string
          id: string
          last_monitor_observed_at: string | null
          last_spend_minor: number
          monitoring_started_at: string | null
          package_hash: string
          prepared_at: string
          provider_ad_ids: Json
          provider_ad_set_id: string | null
          provider_campaign_id: string | null
          spend_authority_id: string
          spend_policy_version: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          approval_hash: string
          approval_id: string
          business_id: string
          canary_id: string
          id: string
          last_monitor_observed_at?: string | null
          last_spend_minor?: number
          monitoring_started_at?: string | null
          package_hash: string
          prepared_at?: string
          provider_ad_ids?: Json
          provider_ad_set_id?: string | null
          provider_campaign_id?: string | null
          spend_authority_id?: string
          spend_policy_version: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          approval_hash?: string
          approval_id?: string
          business_id?: string
          canary_id?: string
          id?: string
          last_monitor_observed_at?: string | null
          last_spend_minor?: number
          monitoring_started_at?: string | null
          package_hash?: string
          prepared_at?: string
          provider_ad_ids?: Json
          provider_ad_set_id?: string | null
          provider_campaign_id?: string | null
          spend_authority_id?: string
          spend_policy_version?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_runs_approval_id_canary_id_tenant_id_busin_fkey"
            columns: ["approval_id", "canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canary_approvals"
            referencedColumns: ["id", "canary_id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_runs_canary_id_tenant_id_business_id_fkey"
            columns: ["canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canaries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      paid_ads_canary_spend_reservations: {
        Row: {
          business_id: string
          canary_id: string
          created_at: string
          id: string
          ledger_experiment_id: string
          local_day: string
          meta_ad_account_id: string
          released_at: string | null
          reserved_minor: number
          run_id: string
          state: Database["public"]["Enums"]["paid_ads_canary_reservation_state"]
          tenant_id: string
        }
        Insert: {
          business_id: string
          canary_id: string
          created_at?: string
          id?: string
          ledger_experiment_id: string
          local_day: string
          meta_ad_account_id: string
          released_at?: string | null
          reserved_minor: number
          run_id: string
          state?: Database["public"]["Enums"]["paid_ads_canary_reservation_state"]
          tenant_id: string
        }
        Update: {
          business_id?: string
          canary_id?: string
          created_at?: string
          id?: string
          ledger_experiment_id?: string
          local_day?: string
          meta_ad_account_id?: string
          released_at?: string | null
          reserved_minor?: number
          run_id?: string
          state?: Database["public"]["Enums"]["paid_ads_canary_reservation_state"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_ads_canary_spend_reserva_canary_id_tenant_id_business_fkey"
            columns: ["canary_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canaries"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
          {
            foreignKeyName: "paid_ads_canary_spend_reserva_run_id_tenant_id_business_id_fkey"
            columns: ["run_id", "tenant_id", "business_id"]
            isOneToOne: false
            referencedRelation: "paid_ads_canary_runs"
            referencedColumns: ["id", "tenant_id", "business_id"]
          },
        ]
      }
      playbook_steps: {
        Row: {
          conditions: Json
          created_at: string
          created_by: string
          expected_outputs: Json
          failure_conditions: Json
          guardrails: string | null
          id: string
          instruction: string
          playbook_id: string
          required_inputs: Json
          step_order: number
          title: string
          updated_at: string
        }
        Insert: {
          conditions?: Json
          created_at?: string
          created_by: string
          expected_outputs?: Json
          failure_conditions?: Json
          guardrails?: string | null
          id?: string
          instruction: string
          playbook_id: string
          required_inputs?: Json
          step_order: number
          title?: string
          updated_at?: string
        }
        Update: {
          conditions?: Json
          created_at?: string
          created_by?: string
          expected_outputs?: Json
          failure_conditions?: Json
          guardrails?: string | null
          id?: string
          instruction?: string
          playbook_id?: string
          required_inputs?: Json
          step_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "playbook_steps_playbook_id_fkey"
            columns: ["playbook_id"]
            isOneToOne: false
            referencedRelation: "playbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      playbooks: {
        Row: {
          applicability: Json
          archived_at: string | null
          business_id: string | null
          business_types: Json
          channels: Json
          confidence: number
          created_at: string
          created_by: string
          description: string | null
          evidence_quality: Database["public"]["Enums"]["evidence_quality"]
          exceptions: Json
          expires_at: string | null
          id: string
          memory_state: Database["public"]["Enums"]["memory_state"]
          memory_type: Database["public"]["Enums"]["memory_type"]
          prerequisites: Json
          professional_release_id: string | null
          prohibited_actions: Json
          recommended_actions: Json
          required_information: Json
          review_due_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          scale_conditions: Json
          scope: Database["public"]["Enums"]["knowledge_scope"]
          stop_conditions: Json
          success_metrics: Json
          tenant_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
        Insert: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          business_types?: Json
          channels?: Json
          confidence?: number
          created_at?: string
          created_by: string
          description?: string | null
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          exceptions?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          prerequisites?: Json
          professional_release_id?: string | null
          prohibited_actions?: Json
          recommended_actions?: Json
          required_information?: Json
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scale_conditions?: Json
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          stop_conditions?: Json
          success_metrics?: Json
          tenant_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Update: {
          applicability?: Json
          archived_at?: string | null
          business_id?: string | null
          business_types?: Json
          channels?: Json
          confidence?: number
          created_at?: string
          created_by?: string
          description?: string | null
          evidence_quality?: Database["public"]["Enums"]["evidence_quality"]
          exceptions?: Json
          expires_at?: string | null
          id?: string
          memory_state?: Database["public"]["Enums"]["memory_state"]
          memory_type?: Database["public"]["Enums"]["memory_type"]
          prerequisites?: Json
          professional_release_id?: string | null
          prohibited_actions?: Json
          recommended_actions?: Json
          required_information?: Json
          review_due_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          scale_conditions?: Json
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          stop_conditions?: Json
          success_metrics?: Json
          tenant_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "playbooks_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "playbooks_professional_release_id_fkey"
            columns: ["professional_release_id"]
            isOneToOne: false
            referencedRelation: "professional_brain_releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playbooks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_brain_route_plan_tickets: {
        Row: {
          actor_user_id: string
          business_id: string
          created_at: string
          expires_at: string
          id: string
          problem_types: string[]
          query_hash: string
          route_ids: string[]
          route_plan_hash: string
          task_hash: string
          tenant_id: string
        }
        Insert: {
          actor_user_id: string
          business_id: string
          created_at?: string
          expires_at?: string
          id?: string
          problem_types: string[]
          query_hash: string
          route_ids: string[]
          route_plan_hash: string
          task_hash: string
          tenant_id: string
        }
        Update: {
          actor_user_id?: string
          business_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          problem_types?: string[]
          query_hash?: string
          route_ids?: string[]
          route_plan_hash?: string
          task_hash?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_brain_route_plan_tickets_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "product_brain_route_plan_tickets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_brain_releases: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          contract_hash: string
          contract_version: string
          created_at: string
          expires_at: string | null
          id: string
          release_key: string
          released_at: string | null
          review_status: Database["public"]["Enums"]["review_status"]
          rights_status: Database["public"]["Enums"]["rights_status"]
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          contract_hash: string
          contract_version: string
          created_at?: string
          expires_at?: string | null
          id?: string
          release_key: string
          released_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          rights_status?: Database["public"]["Enums"]["rights_status"]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          contract_hash?: string
          contract_version?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          release_key?: string
          released_at?: string | null
          review_status?: Database["public"]["Enums"]["review_status"]
          rights_status?: Database["public"]["Enums"]["rights_status"]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      source_versions: {
        Row: {
          archived_at: string | null
          content_hash: string | null
          created_at: string
          created_by: string
          effective_from: string | null
          effective_until: string | null
          id: string
          locator: string | null
          notes: string | null
          provenance: Json
          retrieved_at: string | null
          source_id: string
          source_published_at: string | null
          version_label: string
        }
        Insert: {
          archived_at?: string | null
          content_hash?: string | null
          created_at?: string
          created_by: string
          effective_from?: string | null
          effective_until?: string | null
          id?: string
          locator?: string | null
          notes?: string | null
          provenance?: Json
          retrieved_at?: string | null
          source_id: string
          source_published_at?: string | null
          version_label: string
        }
        Update: {
          archived_at?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string
          effective_from?: string | null
          effective_until?: string | null
          id?: string
          locator?: string | null
          notes?: string | null
          provenance?: Json
          retrieved_at?: string | null
          source_id?: string
          source_published_at?: string | null
          version_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_versions_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          accessed_at: string | null
          archived_at: string | null
          attribution: string | null
          author_name: string | null
          business_id: string | null
          canonical_url: string | null
          commercial_internal_use: boolean
          create_embeddings: boolean
          created_at: string
          created_by: string
          external_reference: string | null
          fine_tune: boolean
          id: string
          metadata: Json
          permitted_use: string | null
          published_at: string | null
          publisher: string | null
          redistribute: boolean
          review_status: Database["public"]["Enums"]["review_status"]
          rights_expires_at: string | null
          rights_notes: string | null
          rights_status: Database["public"]["Enums"]["rights_status"]
          scope: Database["public"]["Enums"]["knowledge_scope"]
          source_type: Database["public"]["Enums"]["source_type"]
          store_full_text: boolean
          store_metadata: boolean
          store_original_summary: boolean
          store_short_excerpt: boolean
          summary: string | null
          tenant_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          accessed_at?: string | null
          archived_at?: string | null
          attribution?: string | null
          author_name?: string | null
          business_id?: string | null
          canonical_url?: string | null
          commercial_internal_use?: boolean
          create_embeddings?: boolean
          created_at?: string
          created_by: string
          external_reference?: string | null
          fine_tune?: boolean
          id?: string
          metadata?: Json
          permitted_use?: string | null
          published_at?: string | null
          publisher?: string | null
          redistribute?: boolean
          review_status?: Database["public"]["Enums"]["review_status"]
          rights_expires_at?: string | null
          rights_notes?: string | null
          rights_status?: Database["public"]["Enums"]["rights_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          source_type: Database["public"]["Enums"]["source_type"]
          store_full_text?: boolean
          store_metadata?: boolean
          store_original_summary?: boolean
          store_short_excerpt?: boolean
          summary?: string | null
          tenant_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accessed_at?: string | null
          archived_at?: string | null
          attribution?: string | null
          author_name?: string | null
          business_id?: string | null
          canonical_url?: string | null
          commercial_internal_use?: boolean
          create_embeddings?: boolean
          created_at?: string
          created_by?: string
          external_reference?: string | null
          fine_tune?: boolean
          id?: string
          metadata?: Json
          permitted_use?: string | null
          published_at?: string | null
          publisher?: string | null
          redistribute?: boolean
          review_status?: Database["public"]["Enums"]["review_status"]
          rights_expires_at?: string | null
          rights_notes?: string | null
          rights_status?: Database["public"]["Enums"]["rights_status"]
          scope?: Database["public"]["Enums"]["knowledge_scope"]
          source_type?: Database["public"]["Enums"]["source_type"]
          store_full_text?: boolean
          store_metadata?: boolean
          store_original_summary?: boolean
          store_short_excerpt?: boolean
          summary?: string | null
          tenant_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sources_business_id_tenant_id_fkey"
            columns: ["business_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sources_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_memberships: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["tenant_role"]
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["tenant_role"]
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["tenant_role"]
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      import_business_profile: {
        Args: { p_tenant_id: string; p_profile: Json }
        Returns: Json
      }
      ack_paid_ads_canary_outbox: {
        Args: { p_event_id: string; p_outbox_id: string }
        Returns: string
      }
      add_business_member: {
        Args: {
          p_business_id: string
          p_role: Database["public"]["Enums"]["tenant_role"]
          p_user_id: string
        }
        Returns: string
      }
      approve_measurement_event_definition: {
        Args: { p_definition_id: string }
        Returns: string
      }
      approve_measurement_identity_definition: {
        Args: { p_definition_id: string }
        Returns: string
      }
      approve_measurement_metric_definition: {
        Args: { p_definition_id: string }
        Returns: string
      }
      approve_paid_ads_canary: {
        Args: {
          p_approval_id: string
          p_canary_id: string
          p_confirmation: string
          p_expected_package_hash: string
          p_expires_at: string
          p_idempotency_key: string
          p_reason: string
          p_request_id: string
        }
        Returns: Json
      }
      assert_paid_ads_canary_activation_ready: {
        Args: {
          p_expected_approval_id: string
          p_expected_package_hash: string
          p_run_id: string
        }
        Returns: boolean
      }
      assert_paid_ads_canary_operation_execution_authorized: {
        Args: {
          p_authority: Database["public"]["Enums"]["paid_ads_canary_operation_authority"]
          p_checked_at: string
          p_expected_account_binding_hash: string
          p_expected_approval_id: string
          p_expected_kind: Database["public"]["Enums"]["paid_ads_canary_operation_kind"]
          p_expected_operation_key: string
          p_expected_package_hash: string
          p_lease_token: string
          p_operation_id: string
          p_request_hash: string
          p_run_id: string
          p_spend_authority_id: string
          p_spend_policy_version: string
        }
        Returns: boolean
      }
      can_edit_own_memory_draft: {
        Args: {
          row_created_by: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_edit_own_scoped_draft: {
        Args: {
          row_business_id: string
          row_created_by: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_manage_business_context: {
        Args: { target_business_id: string; target_tenant_id: string }
        Returns: boolean
      }
      can_manage_memory: { Args: { row_tenant_id: string }; Returns: boolean }
      can_manage_scoped_context: {
        Args: {
          row_business_id: string
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_read_business_context: {
        Args: {
          row_archived_at: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          target_business_id: string
          target_tenant_id: string
        }
        Returns: boolean
      }
      can_read_memory: {
        Args: {
          row_archived_at: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_read_own_memory_draft: {
        Args: {
          row_created_by: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_read_own_scoped_draft: {
        Args: {
          row_business_id: string
          row_created_by: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_read_scoped_context: {
        Args: {
          row_archived_at: string
          row_business_id: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      can_submit_own_memory_draft: {
        Args: {
          row_created_by: string
          row_review_status: Database["public"]["Enums"]["review_status"]
          row_scope: Database["public"]["Enums"]["knowledge_scope"]
          row_tenant_id: string
        }
        Returns: boolean
      }
      cancel_product_brain_website_ingestion: {
        Args: { p_ingestion_run_id: string }
        Returns: string
      }
      change_business_member_role: {
        Args: {
          p_business_id: string
          p_role: Database["public"]["Enums"]["tenant_role"]
          p_user_id: string
        }
        Returns: string
      }
      checkpoint_product_brain_website_page_v2: {
        Args: {
          p_candidates: Json
          p_content_hash: string
          p_fetched_at: string
          p_ingestion_run_id: string
          p_lease_token: string
          p_metadata?: Json
          p_page_kind: string
          p_planned_url: string
          p_source_url: string
        }
        Returns: Json
      }
      claim_paid_ads_canary_operation: {
        Args: {
          p_authority: Database["public"]["Enums"]["paid_ads_canary_operation_authority"]
          p_checked_at: string
          p_expected_account_binding_hash: string
          p_expected_approval_id: string
          p_expected_package_hash: string
          p_kind: Database["public"]["Enums"]["paid_ads_canary_operation_kind"]
          p_operation_key: string
          p_request_hash: string
          p_request_material: Json
          p_run_id: string
          p_spend_authority_id: string
          p_spend_policy_version: string
        }
        Returns: Json
      }
      claim_paid_ads_canary_outbox: {
        Args: { p_limit?: number }
        Returns: Json
      }
      claim_product_brain_website_ingestion_run: {
        Args: { p_ingestion_run_id: string }
        Returns: Json
      }
      claim_product_brain_website_ingestion_run_v2: {
        Args: { p_ingestion_run_id: string; p_lease_owner: string }
        Returns: Json
      }
      commit_measurement_import: {
        Args: { p_import_run_id: string }
        Returns: Json
      }
      complete_paid_ads_canary_operation: {
        Args: {
          p_lease_token: string
          p_operation_id: string
          p_receipt: Json
          p_request_hash: string
          p_run_id: string
        }
        Returns: string
      }
      configure_paid_ads_canary_governor: {
        Args: {
          p_account_binding_hash: string
          p_account_currency: string
          p_business_daily_ceiling_minor: number
          p_business_id: string
          p_campaign_ceiling_minor: number
          p_confirmation: string
          p_daily_ceiling_minor: number
          p_experiment_total_ceiling_minor: number
          p_max_campaign_duration_hours: number
          p_meta_ad_account_id: string
          p_policy_version: string
          p_request_id: string
        }
        Returns: Json
      }
      confirm_paid_ads_canary_stopped: {
        Args: {
          p_campaign_id: string
          p_pause_receipt_hash: string
          p_run_id: string
          p_verification_receipt_hash: string
        }
        Returns: Database["public"]["Enums"]["paid_ads_canary_state"]
      }
      confirm_product_fact_from_evidence: {
        Args: {
          p_evidence_id: string
          p_fact_key: string
          p_label: string
          p_subject_entity_id?: string
        }
        Returns: string
      }
      create_authoritative_experiment_ledger_draft: {
        Args: {
          p_authority_id: string
          p_definition: Json
          p_definition_hash: string
          p_precondition_hash: string
        }
        Returns: Json
      }
      create_experiment_ledger_experiment: {
        Args: { p_definition: Json; p_definition_hash: string }
        Returns: string
      }
      create_measurement_attribution_claim: {
        Args: {
          p_business_id: string
          p_campaign_id?: string
          p_channel?: string
          p_confidence?: number
          p_method: string
          p_model_version: string
          p_outcome_record_id: string
          p_outcome_record_type: string
          p_source_identity?: string
          p_source_provider?: string
          p_supersedes_claim_id?: string
          p_touchpoint_ids?: Json
          p_weight?: number
          p_window_days?: number
          p_window_kind: string
        }
        Returns: string
      }
      create_measurement_financial_coverage: {
        Args: {
          p_business_id: string
          p_component_statuses?: Json
          p_evaluated_at?: string
          p_included_cost_categories?: Json
          p_metric_definition_id?: string
          p_metric_definition_version?: number
          p_missing_cost_categories?: Json
          p_reporting_currency?: string
          p_source?: string
          p_status?: string
        }
        Returns: string
      }
      create_measurement_identity_link: {
        Args: {
          p_business_id: string
          p_confidence?: number
          p_identity_definition_id?: string
          p_identity_kind: string
          p_identity_value_hash: string
          p_resolution_method?: string
          p_resolved_entity_id?: string
          p_resolved_entity_kind?: string
          p_source_identity?: string
          p_source_provider?: string
          p_status?: string
          p_supersedes_link_id?: string
          p_valid_from?: string
          p_valid_until?: string
          p_version: number
        }
        Returns: string
      }
      create_measurement_import: {
        Args: {
          p_atomicity_policy?: string
          p_business_id: string
          p_idempotency_key?: string
          p_input_format?: string
          p_input_hash: string
        }
        Returns: string
      }
      create_measurement_quality_assessment: {
        Args: {
          p_business_id: string
          p_policy_version: string
          p_window_from: string
          p_window_to: string
        }
        Returns: string
      }
      create_measurement_snapshot: {
        Args: {
          p_business_id: string
          p_effective_at?: string
          p_quality_assessment_id: string
          p_window_from: string
          p_window_to: string
        }
        Returns: string
      }
      create_measurement_source_watermark: {
        Args: {
          p_business_id: string
          p_captured_at?: string
          p_definition_version?: string
          p_expected_delay_seconds?: number
          p_known_gaps?: Json
          p_last_successful_import?: string
          p_late_data_threshold_seconds?: number
          p_occurred_through: string
          p_received_through: string
          p_source_health?: string
          p_source_identity: string
          p_source_provider: string
          p_source_status?: string
        }
        Returns: string
      }
      create_paid_ads_canary_draft: {
        Args: {
          p_expected_package_hash: string
          p_package: Json
          p_request_id: string
        }
        Returns: string
      }
      create_product_brain_website_ingestion_run: {
        Args: {
          p_business_id: string
          p_canonical_url: string
          p_domain_ownership: Json
          p_idempotency_key: string
          p_max_pages: number
          p_processing_authorization: Json
          p_robots: Json
        }
        Returns: string
      }
      create_tenant_with_owner: {
        Args: { tenant_name: string; tenant_slug: string }
        Returns: string
      }
      erase_product_brain_business: {
        Args: { p_business_id: string; p_confirmation: string }
        Returns: Json
      }
      evaluate_paid_ads_canary_heartbeat: {
        Args: { p_check_id: string; p_run_id: string }
        Returns: Json
      }
      experiment_ledger_analysis_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_compare: {
        Args: { p_observed: number; p_operator: string; p_threshold: number }
        Returns: boolean
      }
      experiment_ledger_context_pins_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_definition_is_safe: {
        Args: { p_definition: Json }
        Returns: boolean
      }
      experiment_ledger_expected_causal_status: {
        Args: { p_definition: Json; p_result: Json }
        Returns: Database["public"]["Enums"]["experiment_ledger_causal_status"]
      }
      experiment_ledger_initial_lesson_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_lesson_transition_allowed: {
        Args: {
          p_from: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          p_to: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
        }
        Returns: boolean
      }
      experiment_ledger_result_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_snapshot_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_string_array_is_safe: {
        Args: {
          p_max_length: number
          p_min_items: number
          p_unique?: boolean
          p_uuid_items?: boolean
          p_value: Json
        }
        Returns: boolean
      }
      experiment_ledger_transition_allowed: {
        Args: {
          p_from: Database["public"]["Enums"]["experiment_ledger_state"]
          p_to: Database["public"]["Enums"]["experiment_ledger_state"]
        }
        Returns: boolean
      }
      experiment_ledger_transition_evidence_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      experiment_ledger_version_map_is_safe: {
        Args: { p_value: Json }
        Returns: boolean
      }
      export_product_brain_business: {
        Args: { p_business_id: string }
        Returns: Json
      }
      fail_paid_ads_canary_operation: {
        Args: {
          p_error_code: string
          p_lease_token: string
          p_operation_id: string
          p_outcome: string
          p_request_hash: string
          p_run_id: string
        }
        Returns: string
      }
      fail_paid_ads_canary_outbox: {
        Args: { p_error_code: string; p_event_id: string; p_outbox_id: string }
        Returns: string
      }
      finish_product_brain_ingestion: {
        Args: {
          p_error_code?: string
          p_ingestion_run_id: string
          p_status: Database["public"]["Enums"]["product_ingestion_status"]
        }
        Returns: string
      }
      finish_product_brain_website_ingestion: {
        Args: {
          p_error_code?: string
          p_ingestion_run_id: string
          p_status: Database["public"]["Enums"]["product_ingestion_status"]
        }
        Returns: string
      }
      finish_product_brain_website_ingestion_v2: {
        Args: {
          p_error_code?: string
          p_ingestion_run_id: string
          p_lease_token: string
          p_status: Database["public"]["Enums"]["product_ingestion_status"]
        }
        Returns: string
      }
      get_business_role: {
        Args: { p_business_id: string }
        Returns: Database["public"]["Enums"]["tenant_role"]
      }
      has_business_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["tenant_role"][]
          target_business_id: string
          target_tenant_id: string
        }
        Returns: boolean
      }
      has_tenant_role: {
        Args: {
          allowed_roles: Database["public"]["Enums"]["tenant_role"][]
          target_tenant_id: string
        }
        Returns: boolean
      }
      heartbeat_product_brain_website_ingestion_run: {
        Args: { p_ingestion_run_id: string; p_lease_token: string }
        Returns: string
      }
      is_business_member: {
        Args: { target_business_id: string; target_tenant_id: string }
        Returns: boolean
      }
      is_tenant_member: { Args: { target_tenant_id: string }; Returns: boolean }
      load_business_members: {
        Args: { p_business_id: string }
        Returns: {
          created_at: string
          role: Database["public"]["Enums"]["tenant_role"]
          user_id: string
        }[]
      }
      load_measurement_snapshot_record_hashes: {
        Args: { p_business_id: string; p_records: Json; p_tenant_id: string }
        Returns: {
          amount_minor: string
          record_hash: string
          record_id: string
          record_kind: Database["public"]["Enums"]["measurement_snapshot_record_kind"]
        }[]
      }
      load_paid_ads_canary_run: { Args: { p_run_id: string }; Returns: Json }
      load_paid_ads_canary_spend_context: {
        Args: {
          p_expected_approval_id: string
          p_expected_package_hash: string
          p_run_id: string
        }
        Returns: Json
      }
      load_product_brain_context_v2: {
        Args: {
          p_business_id: string
          p_query: string
          p_record_limit?: number
          p_route_plan_id: string
          p_task: string
        }
        Returns: Json
      }
      load_product_confirmation_records: {
        Args: { p_business_id: string }
        Returns: Json
      }
      load_product_website_versions: {
        Args: { p_business_id: string }
        Returns: Json
      }
      mark_paid_ads_canary_reconciliation_required: {
        Args: {
          p_operation_id: string
          p_reason_code: string
          p_run_id: string
        }
        Returns: Database["public"]["Enums"]["paid_ads_canary_state"]
      }
      mark_paid_ads_canary_stop_unverified: {
        Args: {
          p_evidence_hash: string
          p_reason_code: string
          p_run_id: string
        }
        Returns: Database["public"]["Enums"]["paid_ads_canary_state"]
      }
      measurement_business_erasure_authorized: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      measurement_coverage_components_valid: {
        Args: { component_statuses: Json }
        Returns: boolean
      }
      measurement_exchange_rate_valid: {
        Args: { value: Json }
        Returns: boolean
      }
      measurement_has_required_fields: {
        Args: { required_fields: Json; value: Json }
        Returns: boolean
      }
      measurement_identity_kinds_valid: {
        Args: { identity_kinds: Json }
        Returns: boolean
      }
      measurement_identity_refs_valid: {
        Args: { identity_refs: Json }
        Returns: boolean
      }
      measurement_required_fields_valid: {
        Args: { required_fields: Json }
        Returns: boolean
      }
      measurement_sha256: { Args: { value: string }; Returns: string }
      measurement_uuid: { Args: never; Returns: string }
      plan_product_brain_website_ingestion_pages: {
        Args: {
          p_ingestion_run_id: string
          p_lease_token: string
          p_pages: Json
        }
        Returns: Json
      }
      prepare_paid_ads_canary_run: {
        Args: {
          p_approval_id: string
          p_canary_id: string
          p_request_id: string
          p_run_id: string
        }
        Returns: Json
      }
      product_json_has_forbidden_keys: {
        Args: { p_forbidden_keys: string[]; p_value: Json }
        Returns: boolean
      }
      product_jsonb_dedupe_records: { Args: { p_records: Json }; Returns: Json }
      promote_experiment_ledger_lesson: {
        Args: {
          p_evidence_analysis_ids: string[]
          p_evidence_experiment_ids: string[]
          p_expected_from_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          p_lesson_id: string
          p_occurred_at: string
          p_reason: string
          p_to_state: Database["public"]["Enums"]["experiment_ledger_lesson_state"]
          p_transition_id: string
        }
        Returns: string
      }
      read_decision_source_revisions: {
        Args: { p_business_id: string }
        Returns: Json
      }
      record_experiment_ledger_result_and_analysis: {
        Args: {
          p_analysis: Json
          p_analysis_hash: string
          p_lesson_candidate?: Json
          p_lesson_candidate_hash?: string
          p_result: Json
          p_result_hash: string
        }
        Returns: Json
      }
      record_paid_ads_canary_monitoring_snapshot: {
        Args: {
          p_measurement_health: Json
          p_monitor_id: string
          p_receipt: Json
          p_run_id: string
        }
        Returns: Json
      }
      record_product_brain_ingestion_item: {
        Args: {
          p_content_hash: string
          p_fetched_at: string
          p_ingestion_run_id: string
          p_metadata?: Json
          p_page_kind: string
          p_source_url: string
          p_source_version_id?: string
        }
        Returns: string
      }
      record_product_brain_website_ingestion_retry: {
        Args: { p_error: string; p_ingestion_run_id: string }
        Returns: string
      }
      record_product_brain_website_ingestion_retry_v2: {
        Args: {
          p_error: string
          p_ingestion_run_id: string
          p_lease_token: string
        }
        Returns: string
      }
      record_user_correction_evidence: {
        Args: {
          p_business_id: string
          p_claim_category: string
          p_corrected_value: Json
          p_target_record_id: string
          p_target_record_table: string
        }
        Returns: string
      }
      register_closed_loop_decision_authority: {
        Args: {
          p_actor_user_id: string
          p_precondition: Json
          p_precondition_hash: string
        }
        Returns: Json
      }
      register_paid_ads_canary_creative_review: {
        Args: {
          p_ad_name: string
          p_business_id: string
          p_confirmation: string
          p_creative_review_id: string
          p_destination_url: string
          p_idempotency_key: string
          p_policy_review_id: string
          p_provider_creative_hash: string
          p_provider_creative_id: string
          p_reason: string
          p_request_id: string
          p_review_expires_at: string
          p_rights_review_id: string
          p_variant_id: string
        }
        Returns: Json
      }
      register_product_brain_route_plan: {
        Args: {
          p_actor_user_id: string
          p_business_id: string
          p_problem_types: string[]
          p_query: string
          p_route_ids: string[]
          p_route_plan_hash: string
          p_task: string
        }
        Returns: string
      }
      remove_business_member: {
        Args: { p_business_id: string; p_user_id: string }
        Returns: string
      }
      request_paid_ads_canary_approval: {
        Args: {
          p_canary_id: string
          p_expected_package_hash: string
          p_request_id: string
        }
        Returns: string
      }
      request_paid_ads_canary_stop: {
        Args: {
          p_reason_codes: string[]
          p_request_id: string
          p_run_id: string
        }
        Returns: Database["public"]["Enums"]["paid_ads_canary_state"]
      }
      reserve_paid_ads_canary_spend_authority: {
        Args: {
          p_checked_at: string
          p_expected_account_id: string
          p_expected_approval_id: string
          p_expected_package_hash: string
          p_expected_policy_version: string
          p_run_id: string
        }
        Returns: Json
      }
      resolve_product_claim_authority: {
        Args: { p_claim_category: string; p_evidence_id: string }
        Returns: {
          authority: Database["public"]["Enums"]["product_claim_authority"]
          reason: string
        }[]
      }
      review_product_brain_candidate: {
        Args: {
          p_candidate_id: string
          p_corrected_value?: Json
          p_disposition: string
        }
        Returns: string
      }
      revoke_paid_ads_canary_approval: {
        Args: {
          p_approval_id: string
          p_expected_approval_hash: string
          p_reason: string
          p_request_id: string
        }
        Returns: Json
      }
      revoke_paid_ads_canary_creative_review: {
        Args: {
          p_confirmation: string
          p_creative_review_id: string
          p_expected_review_hash: string
          p_reason: string
          p_request_id: string
        }
        Returns: Json
      }
      set_business_directive: {
        Args: {
          p_business_id: string
          p_directive_type: Database["public"]["Enums"]["product_directive_type"]
          p_priority?: number
          p_statement: string
          p_value?: Json
        }
        Returns: string
      }
      set_paid_ads_canary_kill_switch: {
        Args: {
          p_business_id: string
          p_confirmation: string
          p_kill_switch_enabled: boolean
          p_reason: string
          p_request_id: string
        }
        Returns: Json
      }
      stage_measurement_records: {
        Args: { p_import_run_id: string; p_records: Json }
        Returns: number
      }
      stage_product_brain_extraction_candidate: {
        Args: {
          p_candidate_type: string
          p_confidence: number
          p_ingestion_item_id: string
          p_payload: Json
          p_prompt_injection_flags?: Json
          p_source_locator?: string
        }
        Returns: string
      }
      start_product_brain_ingestion: {
        Args: {
          p_business_id: string
          p_metadata?: Json
          p_source_kind: string
        }
        Returns: string
      }
      submit_measurement_event_definition: {
        Args: {
          p_business_id: string
          p_canonical_event_name: string
          p_effective_from?: string
          p_effective_until?: string
          p_mapping_rule?: Json
          p_required_fields?: Json
          p_source_constraints?: Json
          p_supersedes_definition_id?: string
          p_version: number
        }
        Returns: string
      }
      submit_measurement_identity_definition: {
        Args: {
          p_business_id: string
          p_effective_from?: string
          p_effective_until?: string
          p_identity_key: string
          p_identity_kinds: Json
          p_resolution_rules?: Json
          p_supersedes_definition_id?: string
          p_version: number
        }
        Returns: string
      }
      submit_measurement_metric_definition: {
        Args: {
          p_business_id: string
          p_cohort_window?: Json
          p_definition_payload?: Json
          p_effective_from?: string
          p_effective_until?: string
          p_event_names?: Json
          p_financial_entry_kinds?: Json
          p_included_cost_categories?: Json
          p_kind: string
          p_metric_key: string
          p_reporting_currency?: string
          p_supersedes_definition_id?: string
          p_version: number
        }
        Returns: string
      }
      supersede_business_fact: {
        Args: {
          previous_fact_id: string
          replacement_category: string
          replacement_confidence: number
          replacement_confidence_basis: string
          replacement_fact_key: string
          replacement_label: string
          replacement_source_version_id?: string
          replacement_statement: string
          replacement_value: Json
          replacement_verification_method: string
          supersession_reason?: string
        }
        Returns: string
      }
      transition_experiment_ledger_experiment: {
        Args: {
          p_evidence?: Json
          p_expected_from_state: Database["public"]["Enums"]["experiment_ledger_state"]
          p_experiment_id: string
          p_occurred_at: string
          p_reason: string
          p_to_state: Database["public"]["Enums"]["experiment_ledger_state"]
          p_transition_id: string
        }
        Returns: string
      }
      transition_memory_state: {
        Args: {
          evidence_refs?: Json
          explicit_confirmation?: boolean
          replication_count?: number
          requirements_check?: Json
          target_entity_id: string
          target_entity_table: string
          target_state: Database["public"]["Enums"]["memory_state"]
          transition_reason: string
        }
        Returns: string
      }
      transition_paid_ads_canary_run: {
        Args: {
          p_evidence_hash: string
          p_expected_from_state: Database["public"]["Enums"]["paid_ads_canary_state"]
          p_reason_code: string
          p_run_id: string
          p_to_state: Database["public"]["Enums"]["paid_ads_canary_state"]
        }
        Returns: Database["public"]["Enums"]["paid_ads_canary_state"]
      }
      validate_measurement_import: {
        Args: { p_import_run_id: string }
        Returns: Json
      }
    }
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
        | "METRIC"
      evidence_quality:
        | "UNVERIFIED"
        | "SOURCE_SUPPORTED"
        | "EXPERT_REVIEWED"
        | "OBSERVATIONAL"
        | "EXPERIMENT_SUPPORTED"
        | "REPLICATED"
      evidence_relationship:
        | "SUPPORTS"
        | "CONTRADICTS"
        | "QUALIFIES"
        | "DUPLICATES"
        | "SUPERSEDES"
      experiment_ledger_causal_status:
        | "DESCRIPTIVE_ONLY"
        | "OBSERVATIONAL_ASSOCIATION"
        | "QUASI_EXPERIMENTAL"
        | "RANDOMIZED_EXPERIMENT"
        | "CAUSAL_NOT_ESTABLISHED"
        | "INVALID_MEASUREMENT"
        | "INSUFFICIENT_SAMPLE"
      experiment_ledger_lesson_state:
        | "OBSERVATION"
        | "LOCAL_LESSON_CANDIDATE"
        | "REVIEWED_LOCAL_LESSON"
        | "REPLICATED_LOCAL_LESSON"
      experiment_ledger_state:
        | "DRAFT"
        | "READY_FOR_REVIEW"
        | "APPROVED"
        | "SCHEDULED"
        | "RUNNING"
        | "PAUSED"
        | "STOPPED"
        | "COMPLETED"
        | "ANALYZED"
        | "LESSON_CANDIDATE"
        | "REJECTED"
        | "INVALIDATED"
      extraction_candidate_status:
        | "PENDING"
        | "CONFIRMED"
        | "CORRECTED"
        | "REJECTED"
        | "DEFERRED"
        | "ARCHIVED"
      knowledge_scope: "GLOBAL" | "TENANT" | "BUSINESS"
      measurement_affected_use:
        | "FUNNEL_ANALYSIS"
        | "RETENTION_ANALYSIS"
        | "REVENUE_ANALYSIS"
        | "CONTRIBUTION_MARGIN_ANALYSIS"
        | "ATTRIBUTION_REPORTING"
        | "EXPERIMENT_ANALYSIS"
        | "GROWTH_DIAGNOSIS"
        | "ACTIVATION_ANALYSIS"
        | "UNIT_ECONOMICS"
        | "PERIOD_COMPARISON"
      measurement_attribution_status: "ACTIVE" | "SUPERSEDED" | "REJECTED"
      measurement_comparability: "COMPARABLE" | "PARTIAL" | "NOT_COMPARABLE"
      measurement_coverage_status:
        | "COMPLETE"
        | "PARTIAL"
        | "UNAVAILABLE"
        | "UNKNOWN"
        | "CONFLICTED"
      measurement_definition_status:
        | "DRAFT"
        | "APPROVED"
        | "REJECTED"
        | "SUPERSEDED"
        | "ARCHIVED"
      measurement_duplicate_status:
        | "UNASSESSED"
        | "UNIQUE"
        | "DUPLICATE"
        | "CONFLICT"
        | "EXACT_DUPLICATE"
        | "POTENTIAL_DUPLICATE"
        | "CANONICAL"
        | "SUPERSEDED"
      measurement_financial_entry_kind:
        | "REVENUE"
        | "REFUND"
        | "COST"
        | "FEE"
        | "TAX"
        | "CREDIT"
        | "CHARGEBACK"
        | "AD_SPEND"
        | "PROCESSING_FEE"
        | "VARIABLE_COST"
        | "FULFILMENT_COST"
        | "DISCOUNT"
        | "OTHER_COST"
      measurement_identity_kind:
        | "ANONYMOUS"
        | "DEVICE"
        | "SESSION"
        | "USER"
        | "CUSTOMER"
        | "ACCOUNT"
      measurement_identity_status:
        | "UNRESOLVED"
        | "RESOLVED"
        | "CONFLICT"
        | "REJECTED"
      measurement_import_status:
        | "OPEN"
        | "VALIDATING"
        | "READY"
        | "COMMITTED"
        | "FAILED"
        | "CANCELLED"
      measurement_lineage_kind:
        | "ORIGINAL"
        | "CORRECTION"
        | "REVERSAL"
        | "REFUND"
        | "SUPERSESSION"
      measurement_metric_kind:
        | "ACTIVATION"
        | "RETENTION"
        | "QUALIFIED_LEAD"
        | "PURCHASE"
        | "REVENUE"
        | "COST"
        | "CAC"
        | "CPA"
        | "LTV"
        | "REFUND_RATE"
        | "CONTRIBUTION_MARGIN"
        | "PAYBACK_PERIOD"
        | "OTHER"
      measurement_outcome_type: "BEHAVIORAL_EVENT" | "FINANCIAL_ENTRY"
      measurement_quality_status: "PASS" | "PARTIAL" | "FAIL"
      measurement_record_type: "BEHAVIORAL_EVENT" | "FINANCIAL_ENTRY"
      measurement_snapshot_record_kind:
        | "BEHAVIORAL_EVENT"
        | "FINANCIAL_ENTRY"
        | "EVENT_DEFINITION"
        | "METRIC_DEFINITION"
        | "IDENTITY_DEFINITION"
        | "IDENTITY_LINK"
        | "ATTRIBUTION_CLAIM"
        | "SOURCE_WATERMARK"
        | "FINANCIAL_COVERAGE"
        | "QUALITY_ASSESSMENT"
      measurement_staging_status:
        | "PENDING"
        | "ACCEPTED"
        | "REJECTED"
        | "COMMITTED"
      measurement_watermark_status: "COMPLETE" | "PARTIAL" | "STALE"
      memory_state:
        | "FACT"
        | "HYPOTHESIS"
        | "OBSERVATION"
        | "LOCAL_LESSON"
        | "REPLICATED_LESSON"
        | "INDUSTRY_CANDIDATE"
        | "GLOBAL_LESSON"
        | "REJECTED"
        | "STALE"
      memory_type:
        | "SEMANTIC"
        | "PROCEDURAL"
        | "EPISODIC"
        | "BUSINESS"
        | "CAUSAL"
        | "TEMPORAL"
        | "PREFERENCE"
      paid_ads_canary_approval_state: "APPROVED" | "REVOKED"
      paid_ads_canary_operation_authority:
        | "READ_ONLY"
        | "GOVERNED_MUTATION"
        | "EMERGENCY_STOP"
      paid_ads_canary_operation_kind:
        | "PREFLIGHT_EXACT_SCOPE"
        | "VALIDATE_AD_SET"
        | "CREATE_PAUSED_CAMPAIGN"
        | "CREATE_PAUSED_AD_SET"
        | "CREATE_PAUSED_AD"
        | "VERIFY_PAUSED_TREE"
        | "READ_EXACT_TREE"
        | "ACTIVATE_AD"
        | "ACTIVATE_AD_SET"
        | "ACTIVATE_CAMPAIGN"
        | "READ_STATUS_AND_SPEND"
        | "PAUSE_CAMPAIGN"
        | "VERIFY_CAMPAIGN_PAUSED"
      paid_ads_canary_operation_state:
        | "CLAIMED"
        | "SUCCEEDED"
        | "FAILED_SAFE"
        | "RECONCILIATION_REQUIRED"
      paid_ads_canary_reservation_state: "RESERVED" | "RELEASED"
      paid_ads_canary_state:
        | "DRAFT"
        | "APPROVAL_PENDING"
        | "APPROVED"
        | "PREFLIGHTED"
        | "PROVISIONING_PAUSED"
        | "READY_TO_ACTIVATE"
        | "ACTIVATING"
        | "RUNNING"
        | "STOP_REQUESTED"
        | "STOP_UNVERIFIED"
        | "STOPPED_VERIFIED"
        | "RECONCILIATION_REQUIRED"
        | "BLOCKED"
        | "EXPIRED"
        | "CANCELLED"
      product_claim_authority: "UNTRUSTED" | "USER_CONFIRMED" | "VERIFIED"
      product_directive_type:
        | "OBJECTIVE"
        | "CONSTRAINT"
        | "PREFERENCE"
        | "PROHIBITION"
        | "BUDGET_POLICY"
        | "APPROVAL_POLICY"
      product_evidence_kind:
        | "USER_CORRECTION"
        | "MANUAL_INPUT"
        | "WEBSITE_CLAIM"
        | "ANALYTICS_EVENT"
        | "BILLING_RECORD"
        | "USER_DIRECTIVE"
        | "EXTERNAL_REFERENCE"
        | "SYSTEM_VERIFICATION"
        | "USER_CONFIRMATION"
      product_ingestion_status:
        | "QUEUED"
        | "RUNNING"
        | "SUCCEEDED"
        | "FAILED"
        | "CANCELLED"
      product_unknown_status:
        | "OPEN"
        | "IN_RESEARCH"
        | "RESOLVED"
        | "DEFERRED"
        | "REJECTED"
      review_status:
        | "DRAFT"
        | "IN_REVIEW"
        | "APPROVED"
        | "REJECTED"
        | "ARCHIVED"
      rights_status:
        | "UNKNOWN"
        | "USER_OWNED"
        | "PUBLIC_DOMAIN"
        | "AUTHORIZED_INTERNAL"
        | "LICENSED_COMMERCIAL"
        | "RESTRICTED"
        | "REFERENCE_ONLY"
        | "CREATIVE_COMMONS"
      source_type:
        | "OFFICIAL_DOCUMENTATION"
        | "BOOK"
        | "COURSE"
        | "RESEARCH_PAPER"
        | "CASE_STUDY"
        | "EXPERT"
        | "CUSTOMER_DATA"
        | "INTERNAL"
        | "OTHER"
      tenant_role: "owner" | "admin" | "editor" | "viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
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
      evidence_relationship: [
        "SUPPORTS",
        "CONTRADICTS",
        "QUALIFIES",
        "DUPLICATES",
        "SUPERSEDES",
      ],
      experiment_ledger_causal_status: [
        "DESCRIPTIVE_ONLY",
        "OBSERVATIONAL_ASSOCIATION",
        "QUASI_EXPERIMENTAL",
        "RANDOMIZED_EXPERIMENT",
        "CAUSAL_NOT_ESTABLISHED",
        "INVALID_MEASUREMENT",
        "INSUFFICIENT_SAMPLE",
      ],
      experiment_ledger_lesson_state: [
        "OBSERVATION",
        "LOCAL_LESSON_CANDIDATE",
        "REVIEWED_LOCAL_LESSON",
        "REPLICATED_LOCAL_LESSON",
      ],
      experiment_ledger_state: [
        "DRAFT",
        "READY_FOR_REVIEW",
        "APPROVED",
        "SCHEDULED",
        "RUNNING",
        "PAUSED",
        "STOPPED",
        "COMPLETED",
        "ANALYZED",
        "LESSON_CANDIDATE",
        "REJECTED",
        "INVALIDATED",
      ],
      extraction_candidate_status: [
        "PENDING",
        "CONFIRMED",
        "CORRECTED",
        "REJECTED",
        "DEFERRED",
        "ARCHIVED",
      ],
      knowledge_scope: ["GLOBAL", "TENANT", "BUSINESS"],
      measurement_affected_use: [
        "FUNNEL_ANALYSIS",
        "RETENTION_ANALYSIS",
        "REVENUE_ANALYSIS",
        "CONTRIBUTION_MARGIN_ANALYSIS",
        "ATTRIBUTION_REPORTING",
        "EXPERIMENT_ANALYSIS",
        "GROWTH_DIAGNOSIS",
        "ACTIVATION_ANALYSIS",
        "UNIT_ECONOMICS",
        "PERIOD_COMPARISON",
      ],
      measurement_attribution_status: ["ACTIVE", "SUPERSEDED", "REJECTED"],
      measurement_comparability: ["COMPARABLE", "PARTIAL", "NOT_COMPARABLE"],
      measurement_coverage_status: [
        "COMPLETE",
        "PARTIAL",
        "UNAVAILABLE",
        "UNKNOWN",
        "CONFLICTED",
      ],
      measurement_definition_status: [
        "DRAFT",
        "APPROVED",
        "REJECTED",
        "SUPERSEDED",
        "ARCHIVED",
      ],
      measurement_duplicate_status: [
        "UNASSESSED",
        "UNIQUE",
        "DUPLICATE",
        "CONFLICT",
        "EXACT_DUPLICATE",
        "POTENTIAL_DUPLICATE",
        "CANONICAL",
        "SUPERSEDED",
      ],
      measurement_financial_entry_kind: [
        "REVENUE",
        "REFUND",
        "COST",
        "FEE",
        "TAX",
        "CREDIT",
        "CHARGEBACK",
        "AD_SPEND",
        "PROCESSING_FEE",
        "VARIABLE_COST",
        "FULFILMENT_COST",
        "DISCOUNT",
        "OTHER_COST",
      ],
      measurement_identity_kind: [
        "ANONYMOUS",
        "DEVICE",
        "SESSION",
        "USER",
        "CUSTOMER",
        "ACCOUNT",
      ],
      measurement_identity_status: [
        "UNRESOLVED",
        "RESOLVED",
        "CONFLICT",
        "REJECTED",
      ],
      measurement_import_status: [
        "OPEN",
        "VALIDATING",
        "READY",
        "COMMITTED",
        "FAILED",
        "CANCELLED",
      ],
      measurement_lineage_kind: [
        "ORIGINAL",
        "CORRECTION",
        "REVERSAL",
        "REFUND",
        "SUPERSESSION",
      ],
      measurement_metric_kind: [
        "ACTIVATION",
        "RETENTION",
        "QUALIFIED_LEAD",
        "PURCHASE",
        "REVENUE",
        "COST",
        "CAC",
        "CPA",
        "LTV",
        "REFUND_RATE",
        "CONTRIBUTION_MARGIN",
        "PAYBACK_PERIOD",
        "OTHER",
      ],
      measurement_outcome_type: ["BEHAVIORAL_EVENT", "FINANCIAL_ENTRY"],
      measurement_quality_status: ["PASS", "PARTIAL", "FAIL"],
      measurement_record_type: ["BEHAVIORAL_EVENT", "FINANCIAL_ENTRY"],
      measurement_snapshot_record_kind: [
        "BEHAVIORAL_EVENT",
        "FINANCIAL_ENTRY",
        "EVENT_DEFINITION",
        "METRIC_DEFINITION",
        "IDENTITY_DEFINITION",
        "IDENTITY_LINK",
        "ATTRIBUTION_CLAIM",
        "SOURCE_WATERMARK",
        "FINANCIAL_COVERAGE",
        "QUALITY_ASSESSMENT",
      ],
      measurement_staging_status: [
        "PENDING",
        "ACCEPTED",
        "REJECTED",
        "COMMITTED",
      ],
      measurement_watermark_status: ["COMPLETE", "PARTIAL", "STALE"],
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
      paid_ads_canary_approval_state: ["APPROVED", "REVOKED"],
      paid_ads_canary_operation_authority: [
        "READ_ONLY",
        "GOVERNED_MUTATION",
        "EMERGENCY_STOP",
      ],
      paid_ads_canary_operation_kind: [
        "PREFLIGHT_EXACT_SCOPE",
        "VALIDATE_AD_SET",
        "CREATE_PAUSED_CAMPAIGN",
        "CREATE_PAUSED_AD_SET",
        "CREATE_PAUSED_AD",
        "VERIFY_PAUSED_TREE",
        "READ_EXACT_TREE",
        "ACTIVATE_AD",
        "ACTIVATE_AD_SET",
        "ACTIVATE_CAMPAIGN",
        "READ_STATUS_AND_SPEND",
        "PAUSE_CAMPAIGN",
        "VERIFY_CAMPAIGN_PAUSED",
      ],
      paid_ads_canary_operation_state: [
        "CLAIMED",
        "SUCCEEDED",
        "FAILED_SAFE",
        "RECONCILIATION_REQUIRED",
      ],
      paid_ads_canary_reservation_state: ["RESERVED", "RELEASED"],
      paid_ads_canary_state: [
        "DRAFT",
        "APPROVAL_PENDING",
        "APPROVED",
        "PREFLIGHTED",
        "PROVISIONING_PAUSED",
        "READY_TO_ACTIVATE",
        "ACTIVATING",
        "RUNNING",
        "STOP_REQUESTED",
        "STOP_UNVERIFIED",
        "STOPPED_VERIFIED",
        "RECONCILIATION_REQUIRED",
        "BLOCKED",
        "EXPIRED",
        "CANCELLED",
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
      product_ingestion_status: [
        "QUEUED",
        "RUNNING",
        "SUCCEEDED",
        "FAILED",
        "CANCELLED",
      ],
      product_unknown_status: [
        "OPEN",
        "IN_RESEARCH",
        "RESOLVED",
        "DEFERRED",
        "REJECTED",
      ],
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
} as const
