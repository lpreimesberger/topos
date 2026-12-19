// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
// Mirrors Schema.md (graph JSON, schema_version 1). Consumers must tolerate unknown future values.
export interface SexprSpan {
  start_line: number; start_col: number; end_line: number; end_col: number
  start_byte: number; end_byte: number
}
export interface PortJson {
  index: number; name?: string; type: string; is_linear: boolean; cap_resource: string | null
}
export type EndpointJson =
  | { kind: 'region_arg'; region: number; port: number }
  | { kind: 'node_out'; node: number; port: number }
  | { kind: 'node_in'; node: number; port: number }
  | { kind: 'region_result'; region: number; port: number }
export interface EdgeGraphJson {
  from: EndpointJson; to: EndpointJson; type: string; is_linear: boolean; cap_resource: string | null
}
export type NodeKind =
  | 'const' | 'prim' | 'bedrock' | 'call' | 'gamma' | 'theta' | 'inject'
  | 'match' | 'par' | 'spawn' | 'seq' | 'hole'
export interface Provenance { subgraph: string; region: number; node: number }
export interface NodeGraphJson {
  id: number
  kind: NodeKind | (string & {})
  label: string
  sexpr_span?: SexprSpan
  child_regions: number[]
  inputs: PortJson[]
  outputs: PortJson[]
  is_linear_touching: boolean
  provenance: Provenance
  lit_kind?: 'i64' | 'bool' | 'str' | 'bytes'
  lit_value?: string
  prim?: string
  bedrock?: string
  contract_id?: string
  cap_law?: string
  effect?: string
  call_target?: string
  call_target_name?: string
  call_target_sealed?: boolean
  inject_tag?: number
  sum_type?: string
  hole_type?: string
}
export type RegionRole =
  | 'body' | 'gamma_false' | 'gamma_true' | 'theta_body' | 'match_arm' | 'par_branch'
export interface RegionGraphJson {
  id: number
  parent_node: number | null
  role: RegionRole | (string & {})
  arm_index?: number
  sexpr_span?: SexprSpan
  args: PortJson[]
  results: PortJson[]
  nodes: NodeGraphJson[]
  edges: EdgeGraphJson[]
}
export interface CellOrigin {
  kind: 'package'; package: string; seq: number; author_fingerprint: string
  bundle_id: string; license: string; imported_root?: string; mirror_url?: string
  /** Added in binaric 0.1+9. Absent in older exports. */
  verification?: Verification
  trusted?: boolean
}
export type Verification = 'verified' | 'unverified' | 'invalid'
export interface DebugVarNames {
  region_args?: Record<string, string>
  node_outputs?: Record<string, string>
}
export interface SubgraphGraphJson {
  hash: string | null
  name: string | null
  is_root: boolean
  sealed: boolean
  origin?: CellOrigin
  declared_effects: number
  declared_effect_names: string[]
  derived_effects: number | null
  derived_effect_names: string[]
  body_region: number
  sexpr: string
  var_names?: DebugVarNames
  call_targets: string[]
  regions: RegionGraphJson[]
}
export interface BundleSignerJson {
  alg: string; pubkey_sha256: string; verdict: 'valid' | 'invalid' | 'unknown_alg'
}
export interface BundleRootJson {
  name: string; hash: string
  imports: { contracts: string[]; entry_caps: string[]; effects: number }
}
export interface BundleGraphMeta {
  bundle_id: string
  bundle_version: number
  hash_version: number
  file_bytes: number
  signature_status: string
  /** Added in binaric 0.1+9; omitted when null. */
  provenance_status?: 'none' | 'verified' | 'unverified' | 'invalid'
  signers?: BundleSignerJson[]
  meta?: string | null
  sidecars_present: string[]
  roots: BundleRootJson[]
  names: { name: string; hash: string }[]
}
export interface GraphJsonDocument {
  schema_version: 1
  source_kind: 'bundle' | 'store' | 'session' | 'sexpr'
  bundle?: BundleGraphMeta
  entry: string | null
  subgraphs: SubgraphGraphJson[]
  open_holes?: unknown[]
  open_linear_obligations?: unknown[]
}
