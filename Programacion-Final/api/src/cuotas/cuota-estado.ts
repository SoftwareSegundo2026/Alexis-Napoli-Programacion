import type { EstadoCuotaGuardado } from './entities/cuota.entity.js';

/** Estados que informa la API: los guardados más `VENCIDA`, que se calcula (RF-34). */
export const ESTADOS_CUOTA = ['PENDIENTE', 'PAGA', 'VENCIDA'] as const;
export type EstadoCuota = (typeof ESTADOS_CUOTA)[number];

/**
 * Estado que se informa (plan, decisión 6): una cuota `PENDIENTE` cuyo último
 * día cubierto ya pasó está `VENCIDA`. Las fechas `AAAA-MM-DD` se comparan
 * como texto: el orden alfabético coincide con el de las fechas.
 */
export function estadoInformado(estado: EstadoCuotaGuardado, fechaFin: string, hoy: string): EstadoCuota {
  return estado === 'PENDIENTE' && fechaFin < hoy ? 'VENCIDA' : estado;
}
