<script setup>
import { computed, onMounted, ref } from 'vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import TarjetaCifra from '../componentes/TarjetaCifra.vue';
import TablaDatos from '../componentes/TablaDatos.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import {
  listarPendientesVerificacion,
  obtenerResumen,
  verificarCita,
} from '../servicios/servicioProduccion.js';
import { fechaHoyCaracas, fechaIso } from '../recursos/formato.js';
import { useAlmacenConfiguracion } from '../almacenes/configuracion.js';

const config = useAlmacenConfiguracion();

const PERIODOS = [
  { id: 'HOY', label: 'Día' },
  { id: 'SEMANA', label: 'Semana' },
  { id: 'MES', label: 'Mes' },
  { id: 'ANIO', label: 'Año' },
];

const hoyCaracas = fechaHoyCaracas();
const seccionActiva = ref('resumen');
const periodo = ref('HOY');
const fechaDia = ref(hoyCaracas);
const fechaSemana = ref(hoyCaracas);
const mesSeleccionado = ref(hoyCaracas.slice(0, 7));
const metricaGrafica = ref('ingresos');

const resumen = ref(null);
const cargandoResumen = ref(true);
const errorResumen = ref('');

const pendientes = ref([]);
const cargandoPendientes = ref(true);
const errorPendientes = ref('');
const procesandoCitaId = ref(null);

const mensajeExito = ref('');
const errorAccion = ref('');

const columnasServicios = [
  { key: 'nombreServicio', label: 'Servicio' },
  { key: 'cantidadRealizada', label: 'Veces realizado', align: 'right' },
  { key: 'citasRealizadas', label: 'Citas realizadas', align: 'right' },
  { key: 'totalGenerado', label: 'Total generado', align: 'right' },
  { key: 'porcentajeParticipacion', label: 'Participación', align: 'right' },
];

const columnasPendientes = [
  { key: 'fecha', label: 'Fecha' },
  { key: 'horario', label: 'Horario' },
  { key: 'clienteNombre', label: 'Cliente' },
  { key: 'estilistaNombre', label: 'Estilista' },
  { key: 'servicioNombre', label: 'Servicio' },
  { key: 'costo', label: 'Monto', align: 'right' },
  { key: 'acciones', label: 'Verificar', align: 'right' },
];

const serviciosResumen = computed(() => resumen.value?.servicios ?? []);

const maxValorGrafica = computed(() => {
  if (!serviciosResumen.value.length) return 1;
  if (metricaGrafica.value === 'cantidad') {
    return Math.max(...serviciosResumen.value.map((s) => Number(s.cantidadRealizada) || 0), 1);
  }
  return Math.max(...serviciosResumen.value.map((s) => Number(s.totalGenerado) || 0), 1);
});

const rangoTexto = computed(() => {
  if (!resumen.value?.desde || !resumen.value?.hasta) return '';
  if (resumen.value.desde === resumen.value.hasta) {
    return formatearFecha(resumen.value.desde);
  }
  return `${formatearFecha(resumen.value.desde)} – ${formatearFecha(resumen.value.hasta)}`;
});

function formatearMoneda(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '—';

  if (config.moneda) {
    try {
      return new Intl.NumberFormat('es-VE', {
        style: 'currency',
        currency: config.moneda,
      }).format(numero);
    } catch {
      // Si la moneda configurada no es válida, se formatea como número.
    }
  }

  return `$${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numero)}`;
}

function formatearFecha(iso) {
  if (!iso) return '—';
  const [anio, mes, dia] = iso.split('-');
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : iso;
}

function formatearHora(hora) {
  return hora ? hora.slice(0, 5) : '—';
}

function anchoBarra(servicio) {
  const valor =
    metricaGrafica.value === 'cantidad'
      ? Number(servicio.cantidadRealizada) || 0
      : Number(servicio.totalGenerado) || 0;
  const porcentaje = (valor / maxValorGrafica.value) * 100;
  return `${Math.max(porcentaje, valor > 0 ? 4 : 0)}%`;
}

const fechaReferenciaConsulta = computed(() => {
  if (periodo.value === 'HOY') return fechaDia.value || hoyCaracas;
  if (periodo.value === 'SEMANA') return fechaSemana.value || hoyCaracas;
  if (periodo.value === 'MES') return mesSeleccionado.value ? `${mesSeleccionado.value}-01` : hoyCaracas;
  return undefined;
});

async function cargarResumen() {
  cargandoResumen.value = true;
  errorResumen.value = '';

  try {
    resumen.value = await obtenerResumen(periodo.value, fechaReferenciaConsulta.value);
  } catch (excepcion) {
    errorResumen.value =
      excepcion?.response?.data?.message || 'No se pudo cargar el resumen de producción.';
  } finally {
    cargandoResumen.value = false;
  }
}

function moverDia(deltaDias) {
  const base = new Date(`${fechaDia.value || hoyCaracas}T00:00:00`);
  base.setDate(base.getDate() + deltaDias);
  fechaDia.value = fechaIso(base);
  cargarResumen();
}

function moverSemana(deltaDias) {
  const base = new Date(`${fechaSemana.value || hoyCaracas}T00:00:00`);
  base.setDate(base.getDate() + deltaDias);
  fechaSemana.value = fechaIso(base);
  cargarResumen();
}

function moverMes(deltaMeses) {
  const [anio, mes] = (mesSeleccionado.value || hoyCaracas.slice(0, 7)).split('-').map(Number);
  const base = new Date(anio, (mes || 1) - 1 + deltaMeses, 1);
  mesSeleccionado.value = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`;
  cargarResumen();
}

async function cargarPendientes() {
  cargandoPendientes.value = true;
  errorPendientes.value = '';

  try {
    const datos = await listarPendientesVerificacion();
    pendientes.value = Array.isArray(datos) ? datos : [];
  } catch (excepcion) {
    errorPendientes.value =
      excepcion?.response?.data?.message || 'No se pudieron cargar las citas por verificar.';
  } finally {
    cargandoPendientes.value = false;
  }
}

async function cambiarPeriodo(nuevoPeriodo) {
  if (periodo.value === nuevoPeriodo) return;
  periodo.value = nuevoPeriodo;
  await cargarResumen();
}

async function manejarVerificacion(cita, accion) {
  if (procesandoCitaId.value) return;

  procesandoCitaId.value = cita.id;
  mensajeExito.value = '';
  errorAccion.value = '';

  try {
    await verificarCita(cita.id, accion);
    pendientes.value = pendientes.value.filter((item) => item.id !== cita.id);
    mensajeExito.value =
      accion === 'REALIZADA'
        ? `Cita de ${cita.clienteNombre} (${cita.servicioNombre}) registrada en producción.`
        : `Cita de ${cita.clienteNombre} marcada como no asistió.`;

    await cargarResumen();
  } catch (excepcion) {
    errorAccion.value =
      excepcion?.response?.data?.message || 'No se pudo verificar la cita seleccionada.';
  } finally {
    procesandoCitaId.value = null;
  }
}

onMounted(() => {
  cargarResumen();
  cargarPendientes();
});
</script>

<template>
  <div class="produccion-admin">
    <EncabezadoPagina
      label="Control operativo"
      title="Productividad diaria"
      accent="Productividad"
      subtitle="Verifica las citas finalizadas y consulta el rendimiento económico por servicio."
    >
      <template #stats>
        <TarjetaCifra
          :value="formatearMoneda(resumen?.totalGenerado ?? 0)"
          label="Total generado"
        />
        <TarjetaCifra
          :value="pendientes.length"
          label="Por verificar"
        />
      </template>
    </EncabezadoPagina>

    <div class="container page">
      <div class="section-tabs" role="tablist" aria-label="Vistas de productividad">
        <button
          class="tab-pill"
          :class="{ 'tab-pill--active': seccionActiva === 'resumen' }"
          type="button"
          role="tab"
          :aria-selected="seccionActiva === 'resumen'"
          @click="seccionActiva = 'resumen'"
        >
          Resumen de producción
        </button>
        <button
          class="tab-pill"
          :class="{ 'tab-pill--active': seccionActiva === 'verificar' }"
          type="button"
          role="tab"
          :aria-selected="seccionActiva === 'verificar'"
          @click="seccionActiva = 'verificar'"
        >
          Verificar citas
          <span v-if="pendientes.length" class="tab-pill__badge">{{ pendientes.length }}</span>
        </button>
      </div>

      <p v-if="mensajeExito" class="success-message" role="status">{{ mensajeExito }}</p>
      <div v-if="errorAccion" class="error-panel" role="alert">
        <p>{{ errorAccion }}</p>
      </div>

      <template v-if="seccionActiva === 'resumen'">
        <div class="period-bar">
          <div class="period-pills" role="group" aria-label="Filtrar por periodo">
            <button
              v-for="item in PERIODOS"
              :key="item.id"
              class="period-pill"
              :class="{ 'period-pill--active': periodo === item.id }"
              type="button"
              @click="cambiarPeriodo(item.id)"
            >
              {{ item.label }}
            </button>
          </div>

          <div class="period-controls">
            <div v-if="periodo === 'HOY'" class="date-nav">
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Día anterior"
                @click="moverDia(-1)"
              >
                ◀
              </button>
              <input
                v-model="fechaDia"
                class="input input--compact"
                type="date"
                aria-label="Seleccionar día"
                @change="cargarResumen"
              />
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Día siguiente"
                @click="moverDia(1)"
              >
                ▶
              </button>
            </div>

            <div v-else-if="periodo === 'SEMANA'" class="date-nav">
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Semana anterior"
                @click="moverSemana(-7)"
              >
                ◀
              </button>
              <input
                v-model="fechaSemana"
                class="input input--compact"
                type="date"
                aria-label="Seleccionar fecha de la semana"
                @change="cargarResumen"
              />
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Semana siguiente"
                @click="moverSemana(7)"
              >
                ▶
              </button>
            </div>

            <div v-else-if="periodo === 'MES'" class="date-nav">
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Mes anterior"
                @click="moverMes(-1)"
              >
                ◀
              </button>
              <input
                v-model="mesSeleccionado"
                class="input input--compact"
                type="month"
                aria-label="Seleccionar mes"
                @change="cargarResumen"
              />
              <button
                class="btn btn--ghost btn--small"
                type="button"
                aria-label="Mes siguiente"
                @click="moverMes(1)"
              >
                ▶
              </button>
            </div>

            <p v-if="rangoTexto" class="period-range">{{ rangoTexto }}</p>
          </div>
        </div>

        <div class="kpi-grid">
          <TarjetaCifra
            :value="formatearMoneda(resumen?.totalGenerado ?? 0)"
            label="Total generado en el periodo"
          />
          <TarjetaCifra
            :value="resumen?.totalServiciosRealizados ?? 0"
            label="Servicios realizados"
          />
          <TarjetaCifra
            :value="resumen?.totalCitasRealizadas ?? 0"
            label="Citas realizadas"
          />
        </div>

        <div v-if="errorResumen" class="error-panel" role="alert">
          <p>{{ errorResumen }}</p>
          <button class="btn btn--ghost btn--small" type="button" @click="cargarResumen">
            Reintentar
          </button>
        </div>

        <template v-else>
          <section v-if="!cargandoResumen && serviciosResumen.length" class="chart-card">
            <div class="chart-card__header">
              <div>
                <h2 class="chart-card__title">Rendimiento por servicio</h2>
                <p class="chart-card__subtitle">
                  Comparativa de los servicios realizados en el periodo seleccionado.
                </p>
              </div>
              <div class="metric-toggle" role="group" aria-label="Métrica de la gráfica">
                <button
                  class="metric-toggle__btn"
                  :class="{ 'metric-toggle__btn--active': metricaGrafica === 'ingresos' }"
                  type="button"
                  @click="metricaGrafica = 'ingresos'"
                >
                  Ingresos
                </button>
                <button
                  class="metric-toggle__btn"
                  :class="{ 'metric-toggle__btn--active': metricaGrafica === 'cantidad' }"
                  type="button"
                  @click="metricaGrafica = 'cantidad'"
                >
                  Cantidad
                </button>
              </div>
            </div>

            <div class="bars-list">
              <div
                v-for="item in serviciosResumen"
                :key="`${item.servicioId}-${item.nombreServicio}`"
                class="bar-row"
              >
                <div class="bar-row__meta">
                  <span class="bar-row__name">{{ item.nombreServicio }}</span>
                  <span class="bar-row__value">
                    <template v-if="metricaGrafica === 'ingresos'">
                      {{ formatearMoneda(item.totalGenerado) }}
                      <span class="bar-row__pct">({{ item.porcentajeParticipacion }}%)</span>
                    </template>
                    <template v-else>
                      {{ item.cantidadRealizada }}
                      {{ item.cantidadRealizada === 1 ? 'vez' : 'veces' }}
                    </template>
                  </span>
                </div>
                <div class="bar-track" aria-hidden="true">
                  <div
                    class="bar-fill"
                    :class="{ 'bar-fill--secondary': metricaGrafica === 'cantidad' }"
                    :style="{ width: anchoBarra(item) }"
                  ></div>
                </div>
              </div>
            </div>
          </section>

          <TablaDatos
            :columns="columnasServicios"
            :rows="serviciosResumen"
            row-key="nombreServicio"
            caption="Detalle de producción por servicio"
            :loading="cargandoResumen"
            empty-title="Sin producción en este periodo"
            empty-description="Cuando verifiques citas finalizadas como realizadas, sus ingresos y métricas aparecerán aquí."
            @retry="cargarResumen"
          >
            <template #cell-totalGenerado="{ value }">
              <strong>{{ formatearMoneda(value) }}</strong>
            </template>
            <template #cell-porcentajeParticipacion="{ value }">
              {{ value }}%
            </template>
          </TablaDatos>
        </template>
      </template>

      <template v-else>
        <div class="verify-header">
          <p class="verify-header__desc">
            Aquí aparecen automáticamente las citas cuyo horario de fin ya pasó para confirmar si
            se realizaron o si el cliente no asistió.
          </p>
          <button
            class="btn btn--ghost btn--small"
            type="button"
            :disabled="cargandoPendientes"
            @click="cargarPendientes"
          >
            Actualizar lista
          </button>
        </div>

        <TablaDatos
          v-if="cargandoPendientes || errorPendientes || pendientes.length"
          :columns="columnasPendientes"
          :rows="pendientes"
          row-key="id"
          caption="Citas finalizadas pendientes de verificación"
          :loading="cargandoPendientes"
          :error="errorPendientes"
          @retry="cargarPendientes"
        >
          <template #cell-fecha="{ value }">{{ formatearFecha(value) }}</template>
          <template #cell-horario="{ row }">
            {{ formatearHora(row.horaInicio) }} – {{ formatearHora(row.horaFin) }}
          </template>
          <template #cell-costo="{ value }">{{ formatearMoneda(value) }}</template>
          <template #cell-acciones="{ row }">
            <div class="verify-actions">
              <button
                class="btn btn--primary btn--small"
                type="button"
                :disabled="procesandoCitaId === row.id"
                @click="manejarVerificacion(row, 'REALIZADA')"
              >
                Realizada
              </button>
              <button
                class="btn btn--ghost btn--small"
                type="button"
                :disabled="procesandoCitaId === row.id"
                @click="manejarVerificacion(row, 'NO_ASISTIO')"
              >
                No asistió
              </button>
            </div>
          </template>
        </TablaDatos>

        <EstadoVacio
          v-else
          title="No hay citas pendientes de verificar"
          description="Todas las citas cuyo horario ya finalizó están al día."
          icon="material-symbols-light:check-circle-outline"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.produccion-admin {
  min-height: calc(100vh - var(--topbar-h));
  background: var(--color-fondo);
}

.section-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-6);
}

.tab-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 18px;
  border: var(--borde-suave);
  border-radius: var(--radio-pill);
  background: var(--color-blanco);
  color: var(--color-texto-suave);
  font-family: var(--fuente-texto);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
  cursor: pointer;
  transition: background var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out);
}

.tab-pill:hover {
  border-color: var(--color-marino);
  color: var(--color-marino);
}

.tab-pill--active {
  border-color: var(--color-marino);
  background: var(--color-marino);
  color: var(--color-blanco);
}

.tab-pill--active:hover {
  color: var(--color-blanco);
}

.tab-pill__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: var(--radio-pill);
  background: var(--color-azul);
  color: var(--color-blanco);
  font-size: var(--text-caption);
  font-weight: var(--weight-semibold);
}

.period-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.period-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.period-pill {
  padding: 8px 14px;
  border: var(--borde-suave);
  border-radius: var(--radio-sm);
  background: var(--color-blanco);
  color: var(--color-marino);
  font-family: var(--fuente-texto);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
  cursor: pointer;
}

.period-pill--active {
  border-color: var(--color-azul);
  background: var(--color-superficie);
  color: var(--color-marino);
  font-weight: var(--weight-semibold);
}

.period-range {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.period-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}

.date-nav {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.input--compact {
  width: auto;
  min-height: 36px;
  padding: 6px 10px;
  font-size: var(--text-body);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.chart-card {
  margin-bottom: var(--space-6);
  padding: var(--space-6);
  border: var(--borde-suave);
  border-radius: var(--radio-md);
  background: var(--color-blanco);
}

.chart-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.chart-card__title {
  margin: 0 0 var(--space-1);
  color: var(--color-marino);
  font-family: var(--fuente-titulo);
  font-size: 22px;
  font-weight: var(--weight-regular);
}

.chart-card__subtitle {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
}

.metric-toggle {
  display: inline-flex;
  padding: 3px;
  border: var(--borde-suave);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
}

.metric-toggle__btn {
  padding: 6px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-texto-suave);
  font-family: var(--fuente-texto);
  font-size: var(--text-caption);
  font-weight: var(--weight-semibold);
  cursor: pointer;
}

.metric-toggle__btn--active {
  background: var(--color-blanco);
  color: var(--color-marino);
  box-shadow: 0 1px 3px rgb(13 43 82 / 10%);
}

.bars-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bar-row__meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

.bar-row__name {
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.bar-row__value {
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-semibold);
}

.bar-row__pct {
  color: var(--color-texto-suave);
  font-weight: var(--weight-regular);
}

.bar-track {
  width: 100%;
  height: 10px;
  border-radius: var(--radio-pill);
  background: var(--color-superficie);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: var(--radio-pill);
  background: linear-gradient(90deg, var(--color-marino), var(--color-azul));
  transition: width var(--dur-base) var(--ease-out);
}

.bar-fill--secondary {
  background: var(--color-azul);
}

.verify-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.verify-header__desc {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
}

.verify-actions {
  display: inline-flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

.success-message {
  margin: 0 0 var(--space-4);
  padding: var(--space-3) var(--space-4);
  border: var(--borde-suave);
  border-radius: var(--radio-sm);
  background: var(--color-superficie);
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.error-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
  padding: var(--space-4);
  border: 2px solid var(--color-marino);
  border-radius: var(--radio-sm);
  background: var(--color-blanco);
  color: var(--color-marino);
  font-size: var(--text-body);
}

@media (max-width: 768px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }

  .verify-actions {
    flex-direction: column;
  }
}
</style>
