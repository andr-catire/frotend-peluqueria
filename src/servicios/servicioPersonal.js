import api from './api.js';

/** Lista los estilistas activos. La usa VistaPersonalAdministracion. */
export async function listar() {
  const { data } = await api.get('/personal');
  return data;
}

/** Registra una cuenta de estilista. La usa ModalEstilista. */
export async function registrar(datos) {
  const { data } = await api.post('/personal', datos);
  return data;
}

/** Consulta las citas pendientes y servicios que quedarían sin estilistas antes de eliminar. */
export async function obtenerImpactoEliminacion(id) {
  const { data } = await api.get(`/personal/${id}/impacto-eliminacion`);
  return data;
}

/** Elimina definitivamente un estilista de la base de datos. */
export async function eliminar(id) {
  const { data } = await api.delete(`/personal/${id}`);
  return data;
}
