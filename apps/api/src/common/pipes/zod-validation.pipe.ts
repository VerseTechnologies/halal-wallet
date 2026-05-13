/**
 * Adapter pipe that lets callers wrap a Zod schema and use it like a Nest
 * pipe. Useful where `class-validator` is overkill (e.g. complex query objects).
 */
import { BadRequestException, PipeTransform } from '@nestjs/common';
import type { ZodSchema } from 'zod';

export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        path: i.path.join('.') || '(root)',
        message: i.message,
      }));
      throw new BadRequestException({
        code: 'validation_failed',
        message: 'Request validation failed',
        details: issues,
      });
    }
    return result.data;
  }
}
