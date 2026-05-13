/**
 * @zubbi/ai — public surface.
 *
 * All AI calls go through this package so the OVH API key never leaves the
 * server. The NestJS module wires `OvhAiClient` with credentials read from
 * the environment; consumers receive an instance via DI.
 */

// OVH client + errors
export {
  OvhAiClient,
  normalizeBaseUrl,
  type OvhAiClientOptions,
  type ChatInput,
  type ChatOutput,
  type VisionInput,
  type VisionOutput,
  type EmbedOutput,
  type AiLogger,
  type ChatTextMessage,
  type ChatVisionMessage,
  type AnyChatMessage,
} from './ovh/client.js';

export {
  OvhAiError,
  classifyHttpStatus,
  type OvhAiErrorKind,
} from './ovh/errors.js';

export type {
  JsonSchemaSpec,
  ResponseFormatJsonSchema,
  ChatRequestBody,
  ChatCompletionResponse,
  EmbeddingsRequestBody,
  EmbeddingsResponse,
  VisionContentPart,
  VisionTextPart,
  VisionImagePart,
} from './ovh/types.js';

// Halal classifier
export {
  HalalClassifier,
  stripUntrusted,
  type HalalClassifierOptions,
} from './classify/classifier.js';
export {
  buildRuleContext,
  containsKeyword,
  normalizeForMatch,
  checkRiba,
  checkMaysir,
  checkAlcohol,
  checkPork,
  checkInsurance,
  checkAllowlist,
  ORDERED_RULES,
  type RuleContext,
  type RuleId,
  type RuleMatch,
} from './classify/rules.js';

// Receipt OCR
export {
  ReceiptOcr,
  type ReceiptOcrOptions,
  type ReceiptOcrInput,
} from './ocr/receipt-ocr.js';
export {
  OCR_SYSTEM_PROMPT,
  OCR_FEW_SHOT_EXAMPLES,
  buildOcrUserPrompt,
  buildOcrRetryPrompt,
} from './ocr/prompts.js';

// Embeddings
export {
  Embedder,
  type EmbedderOptions,
  type EmbedResult,
} from './embed/embeddings.js';
