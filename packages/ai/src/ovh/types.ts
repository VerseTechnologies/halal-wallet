/**
 * Internal OpenAI-compatible message shapes used by the OVH client.
 * Kept here so the public types in `index.ts` stay narrow.
 */

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatTextMessage {
  role: ChatRole;
  content: string;
}

export interface VisionTextPart {
  type: 'text';
  text: string;
}

export interface VisionImagePart {
  type: 'image_url';
  image_url: { url: string };
}

export type VisionContentPart = VisionTextPart | VisionImagePart;

export interface ChatVisionMessage {
  role: 'user';
  content: VisionContentPart[];
}

export type AnyChatMessage = ChatTextMessage | ChatVisionMessage;

/**
 * Subset of the OpenAI chat-completions response that we actually use.
 */
export interface ChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: Array<{
    index?: number;
    message?: { role?: string; content?: string };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

export interface EmbeddingsResponse {
  data?: Array<{ embedding?: number[]; index?: number }>;
  model?: string;
  usage?: { prompt_tokens?: number; total_tokens?: number };
}

export interface JsonSchemaSpec {
  name: string;
  schema: Record<string, unknown>;
  strict?: boolean;
  description?: string;
}

export interface ResponseFormatJsonSchema {
  type: 'json_schema';
  json_schema: JsonSchemaSpec;
}

export interface ChatRequestBody {
  model: string;
  messages: AnyChatMessage[];
  temperature?: number;
  max_tokens?: number;
  response_format?: ResponseFormatJsonSchema;
}

export interface EmbeddingsRequestBody {
  model: string;
  input: string[];
}
