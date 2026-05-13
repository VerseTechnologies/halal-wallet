import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthedUser {
  id: string;
  email: string;
  phone: string;
}

/**
 * Pull the authenticated user (or a specific field) off the request.
 * Use after JwtAuthGuard so `req.user` is populated.
 */
export const CurrentUser = createParamDecorator(
  <K extends keyof AuthedUser>(field: K | undefined, ctx: ExecutionContext): AuthedUser | AuthedUser[K] => {
    const req = ctx.switchToHttp().getRequest<{ user: AuthedUser }>();
    if (!req.user) {
      throw new Error('CurrentUser decorator used without JwtAuthGuard');
    }
    return field ? req.user[field] : req.user;
  },
);
