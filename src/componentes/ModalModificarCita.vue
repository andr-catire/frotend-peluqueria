<script setup>
import { computed, ref, watch } from 'vue';
import ModalFormulario from './ModalFormulario.vue';
import {
  modificarCita,
  obtenerDisponibilidad,
  obtenerEstilistasPorServicio,
} from '../servicios/servicioCitas.js';

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  cita: {
    type: Object,
    default: null,
  },
  /** PERSONAL solo puede reprogramar dentro de su propia agenda: el estilista no se elige. */
  bloquearEstilista: {
    type: Boolean,
    default: false,
  },
  /** El cliente reprograma, pero cancelar una cita lo hace el personal del salón. */
  permitirCancelar: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(['close', 'modificada', 'cancelar']);

const MAX_DIAS = 7;

const fecha = ref('');
const horaInicio = ref('');
const estilistaId = ref('');
const estilistas = ref([]);
const horas = ref([]);
const cargandoEstilistas = ref(false);
const cargandoHoras = ref(false);
const guardando = ref(false);
const error = ref('');
const errorFecha = ref('');
const errorHora = ref('');
const errorEstilista = ref('');

let inicializando = false;
let peticionHoras = 0;
let peticionEstilistas = 0;

function hoyIso() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

function sumarDias(iso, dias) {
  const [anio, mes, dia] = iso.split('-').map(Number);
  const d = new Date(anio, mes - 1, dia + dias);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

const fechaMinima = computed(() => hoyIso());
const fechaMaxima = computed(() => sumarDias(hoyIso(), MAX_DIAS));

const horaActualCita = computed(() => (props.cita?.horaInicio || '').substring(0, 5));

/** Solo se pueden cancelar citas que todavía no se han realizado. */
const puedeCancelar = computed(
  () => props.cita?.estado === 'PENDIENTE' || props.cita?.estado === 'CONFIRMADA'
);

const opcionesEstilista = computed(() => {
  if (!props.bloquearEstilista) return estilistas.value;

  const id = props.cita?.estilistaId;
  if (!id) return [];

  return [{ id, nombre: props.cita?.estilistaNombre || 'Mi agenda' }];
});

const horasDisponibles = computed(() => {
  const lista = [...horas.value];
  const mismaFecha = props.cita?.fecha === fecha.value;
  const mismoEstilista = String(props.cita?.estilistaId) === String(estilistaId.value);

  // La cita que se está moviendo ocupa su propio horario: se muestra para poder conservarlo.
  if (mismaFecha && mismoEstilista && horaActualCita.value && !lista.includes(horaActualCita.value)) {
    lista.unshift(horaActualCita.value);
    lista.sort();
  }

  return lista;
});

function limpiar() {
  fecha.value = '';
  horaInicio.value = '';
  estilistaId.value = '';
  estilistas.value = [];
  horas.value = [];
  error.value = '';
  errorFecha.value = '';
  errorHora.value = '';
  errorEstilista.value = '';
  cargandoEstilistas.value = false;
  cargandoHoras.value = false;
  guardando.value = false;
  peticionHoras += 1;
  peticionEstilistas += 1;
}

async function cargarEstilistas() {
  estilistas.value = [];

  if (props.bloquearEstilista || !props.cita?.servicioId) return;

  const peticion = ++peticionEstilistas;
  cargandoEstilistas.value = true;

  try {
    const datos = await obtenerEstilistasPorServicio(props.cita.servicioId);
    if (peticion !== peticionEstilistas) return;
    estilistas.value = Array.isArray(datos) ? datos : [];
  } catch (excepcion) {
    if (peticion !== peticionEstilistas) return;
    error.value =
      excepcion?.response?.data?.message || 'No se pudieron cargar los estilistas del servicio.';
  } finally {
    if (peticion === peticionEstilistas) cargandoEstilistas.value = false;
  }
}

async function cargarHoras() {
  const peticion = ++peticionHoras;
  horas.value = [];

  if (!props.cita?.servicioId || !fecha.value || !estilistaId.value) {
    cargandoHoras.value = false;
    return;
  }

  cargandoHoras.value = true;

  try {
    const datos = await obtenerDisponibilidad(
      props.cita.servicioId,
      Number(estilistaId.value),
      fecha.value
    );

    if (peticion !== peticionHoras) return;

    horas.value = Array.isArray(datos) ? datos.map((hora) => String(hora).substring(0, 5)) : [];

    // Si la hora elegida dejó de estar libre, se limpia para que el usuario elija otra.
    if (horaInicio.value && !horasDisponibles.value.includes(horaInicio.value)) {
      horaInicio.value = '';
    }
  } catch (excepcion) {
    if (peticion !== peticionHoras) return;
    error.value =
      excepcion?.response?.data?.message || 'No se pudieron consultar los horarios disponibles.';
  } finally {
    if (peticion === peticionHoras) cargandoHoras.value = false;
  }
}

async function inicializar() {
  limpiar();
  if (!props.cita) return;

  inicializando = true;
  fecha.value = props.cita.fecha || '';
  horaInicio.value = horaActualCita.value;
  estilistaId.value = props.cita.estilistaId ? String(props.cita.estilistaId) : '';

  await cargarEstilistas();
  inicializando = false;

  await cargarHoras();
}

watch(
  () => props.open,
  (abierto) => {
    if (abierto) {
      inicializar();
    } else {
      limpiar();
    }
  }
);

watch([fecha, estilistaId], () => {
  error.value = '';
  errorFecha.value = '';
  errorEstilista.value = '';
  errorHora.value = '';

  if (inicializando) return;
  cargarHoras();
});

watch(horaInicio, () => {
  errorHora.value = '';
  error.value = '';
});

function cerrar() {
  if (guardando.value) return;
  emit('close');
}

/** La confirmación se pide fuera del modal: la vista es la que abre el diálogo. */
function solicitarCancelar() {
  if (guardando.value || !props.cita) return;
  emit('cancelar', props.cita);
}

function validar() {
  error.value = '';
  errorFecha.value = '';
  errorHora.value = '';
  errorEstilista.value = '';

  if (cargandoEstilistas.value || cargandoHoras.value) {
    error.value = 'Espera a que terminen de cargar los estilistas y los horarios.';
    return false;
  }

  if (!fecha.value) {
    errorFecha.value = 'Selecciona la nueva fecha.';
  } else if (fecha.value < fechaMinima.value) {
    errorFecha.value = 'La fecha no puede ser anterior a hoy.';
  } else if (fecha.value > fechaMaxima.value) {
    errorFecha.value = `Solo se puede reprogramar con hasta ${MAX_DIAS} días de anticipación.`;
  }

  if (!estilistaId.value) {
    errorEstilista.value = 'Selecciona el estilista que atenderá la cita.';
  }

  if (!horaInicio.value) {
    errorHora.value = 'Selecciona la nueva hora.';
  }

  if (errorFecha.value) {
    document.getElementById('modificar-cita-fecha')?.focus();
    return false;
  }

  if (errorEstilista.value) {
    document.getElementById('modificar-cita-estilista')?.focus();
    return false;
  }

  if (errorHora.value) {
    document.getElementById('modificar-cita-hora')?.focus();
    return false;
  }

  return true;
}

async function guardar() {
  if (!validar() || !props.cita) return;

  guardando.value = true;

  try {
    const cita = await modificarCita(props.cita.id, {
      fecha: fecha.value,
      horaInicio: horaInicio.value,
      estilistaId: Number(estilistaId.value),
    });

    emit('modificada', cita);
    emit('close');
  } catch (excepcion) {
    const codigo = excepcion?.response?.data?.error;
    const mensaje = excepcion?.response?.data?.message;

    if (codigo === 'STYLIST_BUSY') {
      errorHora.value = mensaje || 'Ese horario ya está ocupado para el estilista.';
      await cargarHoras();
    } else if (codigo === 'CLIENT_BUSY') {
      errorHora.value = mensaje || 'El cliente ya tiene otra cita en ese horario.';
    } else if (codigo === 'SERVICE_NOT_OFFERED' || codigo === 'INACTIVE_STYLIST') {
      errorEstilista.value = mensaje || 'El estilista no está disponible para esta cita.';
    } else if (
      codigo === 'NOT_MODIFIABLE' ||
      codigo === 'PAST_DATE' ||
      codigo === 'PAST_TIME' ||
      codigo === 'DATE_OUT_OF_RANGE' ||
      codigo === 'CLOSED_DAY' ||
      codigo === 'OUT_OF_HOURS'
    ) {
      errorFecha.value = mensaje || 'La fecha u hora elegida no es válida.';
    } else if (codigo === 'FORBIDDEN') {
      error.value = mensaje || 'No tienes permisos para modificar esta cita.';
    } else {
      error.value = mensaje || 'No se pudo modificar la cita. Inténtalo de nuevo.';
    }
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <ModalFormulario
    :open="open"
    title="Modificar cita"
    submit-label="Guardar cambios"
    cancel-label="Cerrar"
    loading-label="Guardando..."
    :loading="guardando"
    :error="error"
    @close="cerrar"
    @submit="guardar"
  >
    <p v-if="cita" class="resumen">
      <strong>{{ cita.servicioNombre }}</strong> · Cliente: {{ cita.clienteNombre || 'Cliente' }}
    </p>

    <div class="field">
      <label class="field__label" for="modificar-cita-fecha">Nueva fecha</label>
      <input
        id="modificar-cita-fecha"
        v-model="fecha"
        class="input"
        type="date"
        :min="fechaMinima"
        :max="fechaMaxima"
        :aria-invalid="Boolean(errorFecha)"
        :aria-describedby="errorFecha ? 'modificar-cita-fecha-error' : 'modificar-cita-fecha-ayuda'"
      />
      <p id="modificar-cita-fecha-ayuda" class="field__help">
        Desde hoy hasta {{ MAX_DIAS }} días. La peluquería cierra los domingos.
      </p>
      <p v-if="errorFecha" id="modificar-cita-fecha-error" class="field__error">
        {{ errorFecha }}
      </p>
    </div>

    <div class="field">
      <label class="field__label" for="modificar-cita-estilista">Estilista</label>
      <select
        id="modificar-cita-estilista"
        v-model="estilistaId"
        class="select"
        :disabled="bloquearEstilista || cargandoEstilistas || opcionesEstilista.length === 0"
        :aria-invalid="Boolean(errorEstilista)"
        :aria-describedby="errorEstilista ? 'modificar-cita-estilista-error' : undefined"
      >
        <option value="" disabled>
          {{ cargandoEstilistas ? 'Cargando estilistas...' : 'Selecciona un estilista' }}
        </option>
        <option v-for="estilista in opcionesEstilista" :key="estilista.id" :value="String(estilista.id)">
          {{ estilista.nombre }}
        </option>
      </select>
      <p v-if="bloquearEstilista" class="field__help">
        Solo puedes reprogramar citas dentro de tu propia agenda.
      </p>
      <p v-if="errorEstilista" id="modificar-cita-estilista-error" class="field__error">
        {{ errorEstilista }}
      </p>
    </div>

    <div class="field">
      <label class="field__label" for="modificar-cita-hora">Nueva hora</label>
      <select
        id="modificar-cita-hora"
        v-model="horaInicio"
        class="select"
        :disabled="cargandoHoras || horasDisponibles.length === 0"
        :aria-invalid="Boolean(errorHora)"
        :aria-describedby="errorHora ? 'modificar-cita-hora-error' : 'modificar-cita-hora-ayuda'"
      >
        <option value="" disabled>
          {{ cargandoHoras ? 'Consultando horarios...' : 'Selecciona una hora' }}
        </option>
        <option v-for="hora in horasDisponibles" :key="hora" :value="hora">
          {{ hora }}
        </option>
      </select>
      <p id="modificar-cita-hora-ayuda" class="field__help">
        Solo se muestran los horarios libres del estilista para esa fecha.
      </p>
      <p v-if="errorHora" id="modificar-cita-hora-error" class="field__error">
        {{ errorHora }}
      </p>
      <p
        v-else-if="!cargandoHoras && fecha && estilistaId && horasDisponibles.length === 0"
        class="field__help"
      >
        No hay horarios libres para ese estilista en esa fecha. Prueba con otro día u otro estilista.
      </p>
    </div>

    <div v-if="puedeCancelar && permitirCancelar" class="accion-cancelar">
      <p class="field__help">
        Si la cita ya no se va a realizar, cancélala. Queda en el historial como cancelada y el
        horario vuelve a estar libre para otro cliente.
      </p>
      <button
        class="btn btn--ghost btn--small"
        type="button"
        :disabled="guardando"
        @click="solicitarCancelar"
      >
        Cancelar cita
      </button>
    </div>
  </ModalFormulario>
</template>

<style scoped>
.resumen {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--text-body);
}

.accion-cancelar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  border-top: var(--borde-suave);
  padding-top: var(--space-4);
}
</style>
