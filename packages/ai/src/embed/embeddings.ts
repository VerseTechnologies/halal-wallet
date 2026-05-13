/**
 * Embedder — thin wrapper around `OvhAiClient.embed`.
 *
 * Kept as a class (rather than a bare function) so callers can hold a single
 * dependency-injectable instance, mirroring the shape of HalalClassifier and
 * ReceiptOcr.
 */

import type { OvhAiClient } from '../ovh/client.js';

export interface EmbedderOptions {
  ovh: OvhAiClient;
  /** Override the embedding model on every call. Defaults to client default. */
  model?: string;
}

export interface EmbedResult {
  vectors: number[][];
  dimension: number;
}

export class Embedder {
  private readonly ovh: OvhAiClient;
  private readonly model: string | undefined;

  constructor(opts: EmbedderOptions) {
    if (!opts.ovh) {
      throw new Error('Embedder: ovh client is required');
    }
    this.ovh = opts.ovh;
    this.model = opts.model;
  }

  /**
   * Generate embeddings for one or more texts.
   * Returns parallel arrays: `vectors[i]` is the embedding for `texts[i]`.
   */
  async generate(texts: string[]): Promise<EmbedResult> {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new Error('Embedder.generate: texts must be a non-empty array');
    }
    return this.ovh.embed(texts, this.model);
  }
}
