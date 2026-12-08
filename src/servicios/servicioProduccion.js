import api from './api.js';

/** Obtiene el resumen de producción filtrado por periodo (HOY, SEMANA, MES, ANIO) y fecha opcional. */
export async function obtenerResumen(periodo = 'HOY', fecha = undefined) {
  const params = fecha ? { periodo, fecha } : { periodo };
  const { data } = await api.get('/produccion/resumen', { params });
  return data;
}

/** Lista las citas cuyo horario de fin ya pasó y esperan verificación del administrador. */
export async function listarPendientesVerificacion() {
  const { data } = await api.get('/citas/pendientes-verificacion');
  return data;
}

/** Verifica una cita vencida como REALIZADA, NO_ASISTIO o CANCELADA. */
export async function verificarCita(idCita, accion) {
  const { data } = await api.post(`/citas/${idCita}/verificar`, { accion });
  return data;
}
