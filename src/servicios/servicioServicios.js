import api from './api.js';

// Versión fija de la URL de imagen: invalida copias viejas que el navegador hubiera guardado
// con la caché anterior. El backend revalida con ETag para mostrar cualquier cambio al instante.
const VERSION_IMAGEN = '2';

function normalizarServicio(servicio, versionarImagen = false) {
  if (!servicio?.imagenUrl || /^(https?:|blob:|data:)/.test(servicio.imagenUrl)) {
    return servicio;
  }

  const base = (api.defaults.baseURL || '').replace(/\/api\/?$/, '');
  const url = `${base}${servicio.imagenUrl}`;
  // Al modificar añadimos un parámetro de versión para que el navegador no muestre la imagen vieja.
  const consulta = versionarImagen ? `?t=${Date.now()}` : `?v=${VERSION_IMAGEN}`;
  return { ...servicio, imagenUrl: `${url}${consulta}` };
}

/** Lista los servicios activos. La usan el catálogo y la agenda. */
export async function listar() {
  const { data } = await api.get('/servicios');
  return Array.isArray(data) ? data.map((servicio) => normalizarServicio(servicio)) : [];
}

/** Crea un servicio y, si hay imagen, la envía como WebP. La usa ModalServicio. */
export async function crear(datos, imagen = null) {
  if (imagen) {
    const formulario = new FormData();
    formulario.append('servicio', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    formulario.append('imagen', imagen, 'servicio.webp');

    const { data } = await api.post('/servicios', formulario);
    return normalizarServicio(data);
  }

  const { data } = await api.post('/servicios', datos);
  return normalizarServicio(data);
}

/**
 * Modifica un servicio existente. Envía multipart si hay imagen nueva y JSON si no.
 * `eliminarImagen` borra la imagen actual cuando no se envía otra.
 */
export async function actualizar(id, datos, imagen = null, eliminarImagen = false) {
  const parametros = eliminarImagen ? { eliminarImagen: true } : undefined;

  if (imagen) {
    const formulario = new FormData();
    formulario.append('servicio', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    formulario.append('imagen', imagen, 'servicio.webp');

    const { data } = await api.put(`/servicios/${id}`, formulario, { params: parametros });
    return normalizarServicio(data, true);
  }

  const { data } = await api.put(`/servicios/${id}`, datos, { params: parametros });
  return normalizarServicio(data, true);
}

/** Elimina definitivamente un servicio. Solo ADMIN. */
export async function eliminar(id) {
  await api.delete(`/servicios/${id}`);
}
