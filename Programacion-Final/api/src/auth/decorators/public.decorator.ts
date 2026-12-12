import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Declara pública una ruta (o un controller entero): el guard de sesión la
 * deja pasar sin token. Todo lo que NO lleva este decorador exige token, así
 * una ruta nueva que alguien olvide decorar queda protegida (principio 5).
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
