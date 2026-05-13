/**
 * AiModule — instantiates the OvhAiClient + HalalClassifier + ReceiptOcr from
 * environment config and exports them as injectable singletons.
 *
 * The OVH API key never leaves this module; only the typed clients are exported.
 */
import { Global, Module, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HalalClassifier, OvhAiClient, ReceiptOcr, type AiLogger } from '@zubbi/ai';
import type { Env } from '../../common/config/env.schema';
import { AiHealth } from './ai.health';
import { OVH_AI_CLIENT, HALAL_CLASSIFIER, RECEIPT_OCR } from './ai.tokens';

export { OVH_AI_CLIENT, HALAL_CLASSIFIER, RECEIPT_OCR } from './ai.tokens';

function bridgeLogger(name: string): AiLogger {
  const log = new Logger(name);
  return {
    debug: (msg, meta) => log.debug(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
    warn: (msg, meta) => log.warn(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
    error: (msg, meta) => log.error(meta ? `${msg} ${JSON.stringify(meta)}` : msg),
  };
}

@Global()
@Module({
  providers: [
    {
      provide: OVH_AI_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): OvhAiClient => {
        return new OvhAiClient({
          baseUrl: config.get('OVH_AI_ENDPOINT_URL', { infer: true }),
          apiKey: config.get('OVH_AI_API_KEY', { infer: true }),
          textModel: config.get('OVH_AI_TEXT_MODEL', { infer: true }),
          embeddingModel: config.get('OVH_AI_EMBEDDING_MODEL', { infer: true }),
          visionModel: config.get('OVH_AI_VISION_MODEL', { infer: true }),
          logger: bridgeLogger('OvhAiClient'),
        });
      },
    },
    {
      provide: HALAL_CLASSIFIER,
      inject: [OVH_AI_CLIENT],
      useFactory: (ovh: OvhAiClient): HalalClassifier => {
        return new HalalClassifier({
          ovh,
          llmFallback: true,
          logger: bridgeLogger('HalalClassifier'),
        });
      },
    },
    {
      provide: RECEIPT_OCR,
      inject: [OVH_AI_CLIENT],
      useFactory: (ovh: OvhAiClient): ReceiptOcr => {
        return new ReceiptOcr({
          ovh,
          logger: bridgeLogger('ReceiptOcr'),
        });
      },
    },
    AiHealth,
  ],
  exports: [OVH_AI_CLIENT, HALAL_CLASSIFIER, RECEIPT_OCR],
})
export class AiModule {}
