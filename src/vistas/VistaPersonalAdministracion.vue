<script setup>
import { computed, onMounted, ref } from 'vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import TarjetaCifra from '../componentes/TarjetaCifra.vue';
import TablaDatos from '../componentes/TablaDatos.vue';
import ModalEstilista from '../componentes/ModalEstilista.vue';
import ModalFormulario from '../componentes/ModalFormulario.vue';
import {
  eliminar as eliminarEmpleado,
  listar,
  obtenerImpactoEliminacion,
} from '../servicios/servicioPersonal.js';

const empleados = ref([]);
const cargando = ref(true);
const error = ref('');
const modalAbierto = ref(false);
const mensajeExito = ref('');
const avisoServicios = ref('');

const empleadoAEliminar = ref(null);
const cargandoImpacto = ref(false);
const impactoEliminacion = ref(null);
const errorImpacto = ref('');
const eliminando = ref(false);

const columnas = [
  { key: 'nombre', label: 'Nombre' },
  { key: 'email', label: 'Correo' },
  { key: 'servicios', label: 'Servicios' },
  { key: 'acciones', label: 'Acciones', align: 'right' },
];

const estilistasActivos = computed(() => empleados.value.length);

const citasPendientes = computed(() => impactoEliminacion.value?.citasPendientes ?? 0);
const citasTotales = computed(() => impactoEliminacion.value?.citasTotales ?? 0);
const serviciosSinEstilistas = computed(
  () => impactoEliminacion.value?.serviciosSinEstilistas ?? []
);

async function cargarEmpleados() {
  cargando.value = true;
  error.value = '';

  try {
    const datos = await listar();
    empleados.value = Array.isArray(datos) ? datos : [];
  } catch (excepcion) {
    error.value =
      excepcion?.response?.data?.message || 'No se pudieron cargar los estilistas.';
  } finally {
    cargando.value = false;
  }
}

onMounted(cargarEmpleados);

function abrirModal() {
  mensajeExito.value = '';
  avisoServicios.value = '';
  modalAbierto.value = true;
}

function alRegistrar(empleado) {
  modalAbierto.value = false;
  mensajeExito.value = 'Empleado registrado correctamente.';
  avisoServicios.value = '';
  empleados.value = empleados.value.filter((actual) => actual.id !== empleado.id);
  empleados.value = [...empleados.value, empleado].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es')
  );
}

async function pedirEliminar(empleado) {
  mensajeExito.value = '';
  avisoServicios.value = '';
  errorImpacto.value = '';
  impactoEliminacion.value = null;
  empleadoAEliminar.value = empleado;
  cargandoImpacto.value = true;

  try {
    impactoEliminacion.value = await obtenerImpactoEliminacion(empleado.id);
  } catch (excepcion) {
    errorImpacto.value =
      excepcion?.response?.data?.message ||
      'No se pudo verificar si el empleado tiene citas o servicios asociados.';
  } finally {
    cargandoImpacto.value = false;
  }
}

function cancelarEliminar() {
  if (eliminando.value) return;
  empleadoAEliminar.value = null;
  impactoEliminacion.value = null;
  errorImpacto.value = '';
}

async function confirmarEliminar() {
  if (!empleadoAEliminar.value || cargandoImpacto.value) return;

  eliminando.value = true;
  errorImpacto.value = '';

  try {
    const resultado = await eliminarEmpleado(empleadoAEliminar.value.id);
    empleados.value = empleados.value.filter(
      (actual) => actual.id !== empleadoAEliminar.value.id
    );

    const citasEliminadas = resultado?.citasEliminadas ?? 0;
    const nombreEliminado = resultado?.nombre || empleadoAEliminar.value.nombre;
    mensajeExito.value =
      citasEliminadas > 0
        ? `Empleado «${nombreEliminado}» eliminado correctamente junto con ${citasEliminadas} ${citasEliminadas === 1 ? 'cita' : 'citas'} de su historial.`
        : `Empleado «${nombreEliminado}» eliminado correctamente.`;

    const vacios = resultado?.serviciosSinEstilistas ?? [];
    if (vacios.length) {
      avisoServicios.value = `Aviso: Los siguientes servicios quedaron sin estilistas que los ofrezcan y siguen activos con normalidad: ${vacios.join(', ')}.`;
    }

    empleadoAEliminar.value = null;
    impactoEliminacion.value = null;
  } catch (excepcion) {
    errorImpacto.value =
      excepcion?.response?.data?.message || 'No se pudo eliminar el empleado.';
  } finally {
    eliminando.value = false;
  }
}

function serviciosDe(empleado) {
  return (empleado.servicios ?? []).map((servicio) => servicio.nombre).join(', ') || '—';
}
</script>

<template>
  <div class="personal-admin">
    <EncabezadoPagina
      label="Gestión de personal"
      title="Equipo de estilistas"
      accent="estilistas"
      subtitle="Registra las cuentas del personal y consulta los servicios que atienden."
    >
      <template #stats>
        <TarjetaCifra :value="estilistasActivos" label="Estilistas activos" />
      </template>
    </EncabezadoPagina>

    <div class="container page">
      <div v-revelar class="toolbar">
        <div class="toolbar__messages">
          <p v-if="mensajeExito" class="success-message" role="status">{{ mensajeExito }}</p>
          <p v-if="avisoServicios" class="notice-message" role="status">{{ avisoServicios }}</p>
        </div>
        <button class="btn btn--primary" type="button" @click="abrirModal">
          Registrar empleado
        </button>
      </div>

      <TablaDatos
        :columns="columnas"
        :rows="empleados"
        row-key="id"
        caption="Estilistas activos de la peluquería"
        :loading="cargando"
        :error="error"
        empty-title="Aún no hay estilistas"
        empty-description="Registra la primera cuenta del personal para que pueda atender citas."
        @retry="cargarEmpleados"
      >
        <template #cell-servicios="{ row }">{{ serviciosDe(row) }}</template>
        <template #cell-acciones="{ row }">
          <button
            class="btn btn--ghost btn--small"
            type="button"
            @click="pedirEliminar(row)"
          >
            Eliminar
          </button>
        </template>
        <template #empty-action>
          <button class="btn btn--ghost" type="button" @click="abrirModal">
            Registrar empleado
          </button>
        </template>
      </TablaDatos>
    </div>

    <ModalEstilista
      :open="modalAbierto"
      @close="modalAbierto = false"
      @creado="alRegistrar"
    />

    <ModalFormulario
      :open="Boolean(empleadoAEliminar)"
      title="Eliminar empleado"
      submit-label="Eliminar"
      cancel-label="Cancelar"
      loading-label="Eliminando..."
      :loading="eliminando || cargandoImpacto"
      :error="errorImpacto"
      size="sm"
      @close="cancelarEliminar"
      @submit="confirmarEliminar"
    >
      <div class="delete-confirm">
        <p class="delete-confirm__lead">
          ¿Estás seguro de que deseas eliminar definitivamente a
          <strong>{{ empleadoAEliminar?.nombre }}</strong>? Esta acción eliminará su cuenta
          completamente de la base de datos y no se puede deshacer.
        </p>

        <p v-if="cargandoImpacto" class="delete-confirm__loading">
          Verificando citas agendadas y servicios asociados...
        </p>

        <template v-else-if="impactoEliminacion">
          <div v-if="citasPendientes > 0" class="impact-box impact-box--warning" role="alert">
            <p class="impact-box__title">
              Tiene {{ citasPendientes }}
              {{ citasPendientes === 1 ? 'cita agendada pendiente' : 'citas agendadas pendientes' }}
            </p>
            <p class="impact-box__text">
              Si eliminas a este empleado, esas citas pendientes también se eliminarán.
            </p>
          </div>

          <div v-if="citasTotales > 0" class="impact-box impact-box--warning" role="alert">
            <p class="impact-box__title">
              Se borrará todo su historial: {{ citasTotales }}
              {{ citasTotales === 1 ? 'cita' : 'citas' }} en total
            </p>
            <p class="impact-box__text">
              Incluye las citas ya atendidas y las canceladas. Esta información no se puede
              recuperar.
            </p>
          </div>

          <div v-if="serviciosSinEstilistas.length" class="impact-box impact-box--info">
            <p class="impact-box__title">Servicios que quedarán sin estilistas</p>
            <p class="impact-box__text">
              Al eliminarlo, se desvinculará de sus servicios y los siguientes quedarán sin
              empleados que los ofrezcan (permanecerán activos con normalidad):
            </p>
            <ul class="impact-box__list">
              <li v-for="nombreServicio in serviciosSinEstilistas" :key="nombreServicio">
                {{ nombreServicio }}
              </li>
            </ul>
          </div>
        </template>
      </div>
    </ModalFormulario>
  </div>
</template>

<style scoped>
.personal-admin {
  min-height: calc(100vh - var(--topbar-h));
  background: var(--color-fondo);
}

.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.toolbar__messages {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-2);
}

.success-message,
.notice-message,
.error-message {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radio-sm);
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.success-message {
  border: var(--borde-suave);
  background: var(--color-superficie);
}

.notice-message {
  border: 1px solid var(--color-azul);
  background: var(--color-blanco);
}

.error-message {
  border: 2px solid var(--color-marino);
  background: var(--color-blanco);
}

.delete-confirm {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.delete-confirm__lead {
  margin: 0;
  color: var(--color-marino);
  font-size: var(--text-body-lg);
  font-weight: var(--weight-regular);
  line-height: 1.6;
}

.delete-confirm__loading {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
}

.impact-box {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radio-sm);
  border: var(--borde-suave);
  background: var(--color-superficie);
}

.impact-box--warning {
  border-color: var(--color-marino);
  background: var(--color-superficie-fuerte);
}

.impact-box--info {
  border-color: var(--color-azul);
  background: var(--color-superficie);
}

.impact-box__title {
  margin: 0 0 var(--space-1);
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-semibold);
}

.impact-box__text {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
  line-height: 1.5;
}

.impact-box__list {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-4);
  color: var(--color-marino);
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

@media (max-width: 640px) {
  .toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .toolbar .btn {
    width: 100%;
  }
}
</style>
