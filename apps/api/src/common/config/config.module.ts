import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.schema';
import * as path from 'node:path';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Walks up to the monorepo root .env (apps/api -> repo root)
      envFilePath: [
        path.resolve(process.cwd(), '.env'),
        path.resolve(process.cwd(), '../../.env'),
      ],
      validate: validateEnv,
      cache: true,
    }),
  ],
})
export class AppConfigModule {}

// Re-export under the name imported by the AppModule.
export { AppConfigModule as ConfigModule };
