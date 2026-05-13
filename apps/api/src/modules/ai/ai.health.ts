/**
 * AiHealth — startup model probe for OVH AI Endpoints.
 *
 * On module init we GET /v1/models to confirm the deployment actually exposes
 * the configured vision model. If it doesn't, we try the documented fallback
 * (`pixtral-12b`). If neither is available we log a hard warning but DO NOT
 * crash the API — vision endpoints will fail at request time with a clear
 * error, which is better than refusing to boot.
 *
 * If `/v1/models` itself isn't supported by OVH, we log once and proceed with
 * the configured name (no further probing).
 */
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { OvhAiClient, OvhAiError } from '@zubbi/ai';
import { OVH_AI_CLIENT } from './ai.tokens';

const FALLBACK_VISION_MODEL = 'pixtral-12b';

@Injectable()
export class AiHealth implements OnModuleInit {
  private readonly logger = new Logger(AiHealth.name);

  constructor(@Inject(OVH_AI_CLIENT) private readonly ovh: OvhAiClient) {}

  async onModuleInit(): Promise<void> {
    const configured = this.ovh.getConfiguredVisionModel();
    let models: string[] = [];
    try {
      const list = await this.ovh.listModels();
      models = list.map((m) => m.id);
    } catch (err) {
      const kind = err instanceof OvhAiError ? err.kind : 'unknown';
      // 404 / 405 / unknown → OVH probably doesn't expose /v1/models on this
      // deployment. Log once and trust the env config.
      this.logger.warn(
        `OVH /v1/models probe failed (kind=${kind}); proceeding with configured vision model "${configured}"`,
      );
      return;
    }

    this.logger.log(
      `OVH AI deployment exposes ${models.length} model(s): ${models.join(', ')}`,
    );

    if (models.includes(configured)) {
      this.logger.log(`Vision model "${configured}" is available.`);
      return;
    }

    this.logger.warn(
      `Configured vision model "${configured}" is NOT in /v1/models output.`,
    );

    if (models.includes(FALLBACK_VISION_MODEL)) {
      this.logger.warn(
        `Falling back to documented vision model "${FALLBACK_VISION_MODEL}".`,
      );
      this.ovh.setResolvedVisionModel(FALLBACK_VISION_MODEL);
      return;
    }

    this.logger.error(
      `Neither "${configured}" nor fallback "${FALLBACK_VISION_MODEL}" is exposed by OVH. Vision (OCR) endpoints will fail with a clear error when invoked. Configure OVH_AI_VISION_MODEL to one of: ${models.join(', ')}`,
    );
  }
}
