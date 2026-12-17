<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import InsigniaEstado from '../componentes/InsigniaEstado.vue';
import ModalModificarCita from '../componentes/ModalModificarCita.vue';
import TarjetaCifra from '../componentes/TarjetaCifra.vue';
import { useAlmacenConfiguracion } from '../almacenes/configuracion.js';
import { fechaHoyCaracas, formatearPrecio } from '../recursos/formato.js';
import { obtenerMisCitas } from '../servicios/servicioCitas.js';

const router = useRouter();
const config = useAlmacenConfiguracion();

const citas = ref([]);
const cargando = ref(true);
const error = ref('');

// Cita que se está reprogramando en el modal
const citaAEditar = ref(null);

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function capitalizar(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

/** "Jueves 17 de diciembre" a partir de la fecha ISO que devuelve la API. */
function formatearFecha(iso) {
  if (!iso) return 'Por confirmar';

  const [anio, mes, dia] = iso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);

  return capitalizar(
    fecha.toLocaleDateString('es-VE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  );
}

function diaCorto(iso) {
  if (!iso) return '--';
  return iso.split('-')[2];
}

function mesCorto(iso) {
  if (!iso) return '';
  const mes = Number(iso.split('-')[1]);
  return `${MESES[mes - 1] ?? ''} ${iso.split('-')[0]}`;
}

function horaTexto(cita) {
  const inicio = (cita.horaInicio || '').substring(0, 5);
  const fin = (cita.horaFin || '').substring(0, 5);
  return fin ? `${inicio} a ${fin}` : inicio;
}

function claveOrden(cita) {
  return `${cita.fecha || ''} ${cita.horaInicio || ''}`;
}

const hoy = fechaHoyCaracas();

const proximas = computed(() =>
  citas.value
    .filter(
      (cita) =>
        (cita.estado === 'PENDIENTE' || cita.estado === 'CONFIRMADA') &&
        (cita.fecha || '') >= hoy
    )
    .sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)))
);

const anteriores = computed(() =>
  citas.value
    .filter(
      (cita) =>
        !(
          (cita.estado === 'PENDIENTE' || cita.estado === 'CONFIRMADA') &&
          (cita.fecha || '') >= hoy
        )
    )
    .sort((a, b) => claveOrden(b).localeCompare(claveOrden(a)))
);

const atendidas = computed(
  () => citas.value.filter((cita) => cita.estado === 'COMPLETADA').length
);

function puedeModificar(cita) {
  return cita?.estado === 'PENDIENTE' || cita?.estado === 'CONFIRMADA';
}

async function cargarCitas() {
  cargando.value = true;
  error.value = '';

  try {
    const datos = await obtenerMisCitas();
    citas.value = Array.isArray(datos) ? datos : [];
  } catch (excepcion) {
    error.value = excepcion?.response?.data?.message || 'No se pudieron cargar tus citas.';
  } finally {
    cargando.value = false;
  }
}

function abrirModificar(cita) {
  citaAEditar.value = cita;
}

function alModificarCita(citaModificada) {
  const indice = citas.value.findIndex((cita) => cita.id === citaModificada?.id);
  if (indice >= 0) citas.value.splice(indice, 1, citaModificada);
  citaAEditar.value = null;
}

function irAAgendar() {
  router.push({ name: 'agendar' });
}

onMounted(cargarCitas);
</script>

<template>
  <div class="visitas-vista">
    <EncabezadoPagina
      label="Mi cuenta"
      title="Mis citas"
      accent="citas"
      :subtitle="`Consulta y reprograma las citas que tienes en ${config.nombre}.`"
    >
      <template #stats>
        <TarjetaCifra :value="cargando ? '—' : proximas.length" label="Próximas" />
        <TarjetaCifra :value="cargando ? '—' : atendidas" label="Atendidas" />
      </template>
    </EncabezadoPagina>

    <div class="container page">
      <div class="visitas-toolbar">
        <p class="caption">
          <template v-if="!cargando && !error">
            {{ citas.length }} {{ citas.length === 1 ? 'cita registrada' : 'citas registradas' }}
          </template>
          <template v-else>Tu historial de citas</template>
        </p>

        <button class="btn btn--primary btn--small" type="button" @click="irAAgendar">
          <Icon icon="material-symbols-light:add-circle" aria-hidden="true" />
          Agendar cita
        </button>
      </div>

      <div v-if="cargando" class="visitas-grid" aria-busy="true" aria-label="Cargando tus citas">
        <div v-for="fila in 4" :key="fila" class="cita-skeleton" aria-hidden="true"></div>
      </div>

      <div v-else-if="error" class="visitas-error" role="alert">
        <Icon icon="material-symbols-light:error" class="visitas-error__icon" aria-hidden="true" />
        <p>{{ error }}</p>
        <button class="btn btn--outline btn--small" type="button" @click="cargarCitas">
          Reintentar
        </button>
      </div>

      <EstadoVacio
        v-else-if="citas.length === 0"
        title="Aún no tienes citas"
        :description="`Cuando reserves una cita en ${config.nombre} aparecerá aquí, con su fecha, hora y estilista.`"
        icon="material-symbols-light:event-note"
      >
        <template #action>
          <button class="btn btn--outline btn--small" type="button" @click="irAAgendar">
            Agendar mi primera cita
          </button>
        </template>
      </EstadoVacio>

      <template v-else>
        <section
          v-if="proximas.length"
          class="visitas-grupo"
          aria-labelledby="titulo-citas-proximas"
        >
          <h2 id="titulo-citas-proximas" class="visitas-grupo__titulo">Próximas</h2>

          <div class="visitas-grid">
            <article v-for="cita in proximas" :key="cita.id" class="cita-card">
              <div class="cita-card__fecha" aria-hidden="true">
                <span class="cita-card__dia">{{ diaCorto(cita.fecha) }}</span>
                <span class="cita-card__mes">{{ mesCorto(cita.fecha) }}</span>
              </div>

              <div class="cita-card__cuerpo">
                <p class="cita-card__hora">
                  <Icon icon="material-symbols-light:schedule" aria-hidden="true" />
                  {{ horaTexto(cita) }}
                </p>

                <h3 class="cita-card__servicio">{{ cita.servicioNombre }}</h3>

                <p class="cita-card__detalle">
                  {{ formatearFecha(cita.fecha) }}
                  <span v-if="cita.estilistaNombre"> · {{ cita.estilistaNombre }}</span>
                </p>

                <div class="cita-card__meta">
                  <InsigniaEstado :estado="cita.estado" />
                  <span class="cita-card__costo">
                    {{ formatearPrecio(cita.costo, config.moneda) }}
                  </span>
                </div>
              </div>

              <div class="cita-card__acciones">
                <button
                  v-if="puedeModificar(cita)"
                  class="btn btn--ghost btn--small"
                  type="button"
                  :aria-label="`Modificar la cita de ${cita.servicioNombre} del ${formatearFecha(cita.fecha)}`"
                  @click="abrirModificar(cita)"
                >
                  <Icon icon="material-symbols-light:edit" aria-hidden="true" />
                  Modificar
                </button>
              </div>
            </article>
          </div>
        </section>

        <section
          v-if="anteriores.length"
          class="visitas-grupo"
          aria-labelledby="titulo-citas-anteriores"
        >
          <h2 id="titulo-citas-anteriores" class="visitas-grupo__titulo">Anteriores</h2>

          <div class="visitas-grid">
            <article
              v-for="cita in anteriores"
              :key="cita.id"
              class="cita-card cita-card--pasada"
            >
              <div class="cita-card__fecha" aria-hidden="true">
                <span class="cita-card__dia">{{ diaCorto(cita.fecha) }}</span>
                <span class="cita-card__mes">{{ mesCorto(cita.fecha) }}</span>
              </div>

              <div class="cita-card__cuerpo">
                <p class="cita-card__hora">
                  <Icon icon="material-symbols-light:schedule" aria-hidden="true" />
                  {{ horaTexto(cita) }}
                </p>

                <h3 class="cita-card__servicio">{{ cita.servicioNombre }}</h3>

                <p class="cita-card__detalle">
                  {{ formatearFecha(cita.fecha) }}
                  <span v-if="cita.estilistaNombre"> · {{ cita.estilistaNombre }}</span>
                </p>

                <div class="cita-card__meta">
                  <InsigniaEstado :estado="cita.estado" />
                  <span class="cita-card__costo">
                    {{ formatearPrecio(cita.costo, config.moneda) }}
                  </span>
                </div>
              </div>

              <div class="cita-card__acciones">
                <button
                  v-if="puedeModificar(cita)"
                  class="btn btn--ghost btn--small"
                  type="button"
                  :aria-label="`Modificar la cita de ${cita.servicioNombre} del ${formatearFecha(cita.fecha)}`"
                  @click="abrirModificar(cita)"
                >
                  <Icon icon="material-symbols-light:edit" aria-hidden="true" />
                  Modificar
                </button>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>

    <ModalModificarCita
      :open="Boolean(citaAEditar)"
      :cita="citaAEditar"
      :permitir-cancelar="false"
      @close="citaAEditar = null"
      @modificada="alModificarCita"
    />
  </div>
</template>

<style scoped>
.visitas-vista {
  min-height: calc(100vh - var(--topbar-h));
  background: var(--color-fondo);
}

.visitas-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.visitas-grupo + .visitas-grupo {
  margin-top: var(--space-8);
}

.visitas-grupo__titulo {
  margin-bottom: var(--space-4);
  color: var(--color-marino);
  font-size: var(--text-heading-sm);
  font-weight: var(--weight-regular);
}

.visitas-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: var(--space-4);
}

.visitas-grid > * {
  animation: aparecer-escala 280ms var(--ease-out) both;
}

.visitas-grid > *:nth-child(2) {
  animation-delay: 40ms;
}

.visitas-grid > *:nth-child(3) {
  animation-delay: 80ms;
}

.visitas-grid > *:nth-child(4) {
  animation-delay: 120ms;
}

.visitas-grid > *:nth-child(n + 5) {
  animation-delay: 160ms;
}

.cita-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--space-4);
  padding: var(--space-4);
  border: var(--borde-suave);
  border-radius: var(--radio-md);
  background: var(--color-blanco);
  transition:
    border-color var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.cita-card:hover {
  border-color: color-mix(in srgb, var(--color-azul) 40%, var(--color-borde-suave));
  box-shadow: var(--sombra-suave);
  transform: translateY(-2px);
}

.cita-card--pasada {
  background: var(--color-superficie);
}

.cita-card__fecha {
  display: flex;
  width: 64px;
  height: 64px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 2px;
  border: var(--borde-suave);
  border-radius: var(--radio-sm);
  background: var(--color-blanco);
}

.cita-card__dia {
  color: var(--color-marino);
  font-family: var(--fuente-titulo);
  font-size: 28px;
  line-height: 1;
}

.cita-card__mes {
  color: var(--color-texto-suave);
  font-size: var(--text-caption);
  text-align: center;
  text-transform: lowercase;
}

.cita-card__cuerpo {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--space-1);
}

.cita-card__hora {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-azul);
  font-size: var(--text-caption);
  font-weight: var(--weight-semibold);
}

.cita-card__hora :deep(svg) {
  width: 16px;
  height: 16px;
}

.cita-card__servicio {
  margin: 0;
  color: var(--color-marino);
  font-size: var(--text-body-lg);
  font-weight: var(--weight-medium);
  line-height: 1.3;
}

.cita-card__detalle {
  color: var(--color-texto-suave);
  font-size: var(--text-caption);
}

.cita-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.cita-card__costo {
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.cita-card__acciones {
  display: flex;
  grid-column: 1 / -1;
  justify-content: flex-end;
  border-top: var(--borde-suave);
  padding-top: var(--space-3);
}

.cita-card__acciones:empty {
  display: none;
}

.cita-skeleton {
  min-height: 150px;
  border: var(--borde-suave);
  border-radius: var(--radio-md);
  background: var(--color-superficie);
}

.visitas-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-12) var(--space-4);
  border: var(--borde-suave);
  border-radius: var(--radio-md);
  background: var(--color-blanco);
  text-align: center;
}

.visitas-error__icon {
  width: 32px;
  height: 32px;
  color: var(--color-marino);
}

.visitas-error p {
  color: var(--color-texto-suave);
  font-size: var(--text-body);
}

@media (max-width: 768px) {
  .visitas-toolbar {
    align-items: flex-start;
    flex-direction: column;
    gap: var(--space-3);
  }

  .visitas-toolbar .btn {
    width: 100%;
  }

  .visitas-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cita-card:hover {
    transform: none;
  }
}
</style>
