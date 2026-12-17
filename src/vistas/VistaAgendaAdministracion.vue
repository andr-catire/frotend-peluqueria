<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { useAlmacenAutenticacion } from '../almacenes/autenticacion.js';
import { useAlmacenConfiguracion } from '../almacenes/configuracion.js';
import { fechaIso, formatearPrecio, hoyEnCaracas } from '../recursos/formato.js';
import {
  cancelarCita,
  obtenerAgendaSemanal,
  obtenerCitasDelDia,
} from '../servicios/servicioCitas.js';
import { listar as listarPersonal } from '../servicios/servicioPersonal.js';
import ControlSegmentado from '../componentes/ControlSegmentado.vue';
import DialogoConfirmacion from '../componentes/DialogoConfirmacion.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import InsigniaEstado from '../componentes/InsigniaEstado.vue';
import ModalModificarCita from '../componentes/ModalModificarCita.vue';
import TarjetaCifra from '../componentes/TarjetaCifra.vue';

const auth = useAlmacenAutenticacion();
const config = useAlmacenConfiguracion();

const esAdmin = computed(() => auth.rol === 'ADMIN');
const esPersonal = computed(() => auth.rol === 'PERSONAL');

const semanaOffset = ref(0);
const diaOffset = ref(0);
/** 'semana': cuadrícula semanal. 'dia': citas del día, una columna por estilista. */
// El estilista trabaja con la agenda del día; el administrador abre en la semana.
const vista = ref(auth.rol === 'PERSONAL' ? 'dia' : 'semana');
const estilistas = ref([]);
const estilistaSeleccionado = ref('');
const citas = ref([]);
const cargando = ref(true);
const error = ref('');

// Día seleccionado para el panel lateral de detalle
const diaSeleccionadoIso = ref('');

// Cita que se está reprogramando en el modal de modificación
const citaAEditar = ref(null);

// Cita que se está por cancelar (se confirma en un diálogo aparte)
const citaACancelar = ref(null);
const cancelando = ref(false);
const errorCancelar = ref('');

const mensajeCancelar = computed(() => {
  const cita = citaACancelar.value;
  if (!cita) return '';

  const cliente = cita.clienteNombre || 'este cliente';
  const hora = (cita.horaInicio || '').substring(0, 5);
  return `¿Cancelar la cita de ${cliente} a las ${hora}? El horario volverá a estar libre.`;
});

// La reja de la vista Semana también sale del horario configurado del salón.
function etiquetaHora12(hora) {
  const sufijo = hora < 12 ? 'AM' : 'PM';
  const hora12 = hora % 12 === 0 ? 12 : hora % 12;
  return `${hora12}:00 ${sufijo}`;
}

// Cálculo correcto de la semana laboral (Lunes a Sábado)
function getSemanaLaboral(offset = 0) {
  const d = hoyEnCaracas();
  const day = d.getDay(); // 0 es Domingo, 1 es Lunes ... 6 es Sábado
  // Si hoy es domingo (0), la semana laboral de trabajo es la que empieza mañana lunes (+1)
  const diffToMonday = day === 0 ? 1 : 1 - day;

  const lunes = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday + offset * 7);
  lunes.setHours(0, 0, 0, 0);

  const sabado = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 5);
  sabado.setHours(23, 59, 59, 999);

  return {
    inicio: fechaIso(lunes),
    fin: fechaIso(sabado),
    lunesDate: lunes,
    sabadoDate: sabado,
  };
}

const rangoSemana = computed(() => getSemanaLaboral(semanaOffset.value));

// Subtítulo legible: "Del 09 al 14 de Noviembre, 2026"
const subtituloRango = computed(() => {
  const l = rangoSemana.value.lunesDate;
  const s = rangoSemana.value.sabadoDate;
  const diaIni = String(l.getDate()).padStart(2, '0');
  const diaFin = String(s.getDate()).padStart(2, '0');
  const mesNombre = s.toLocaleDateString('es-VE', { month: 'long' });
  const mesCapitalizado = mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);
  const anio = s.getFullYear();

  return `Del ${diaIni} al ${diaFin} de ${mesCapitalizado}, ${anio}`;
});

/* ----------------------------- Vista Día ----------------------------- */

const HORA_APERTURA_DEFECTO = 9 * 60;
const HORA_CIERRE_DEFECTO = 18 * 60;
const ALTO_POR_MINUTO = 1.5;

function dosCifras(valor) {
  return String(valor).padStart(2, '0');
}

/** "08:30" → 510 minutos; si falta el dato, se usa el valor por defecto. */
function minutosDeTexto(texto, porDefecto) {
  const [horas, minutos] = String(texto || '').split(':').map(Number);
  if (!Number.isFinite(horas)) return porDefecto;
  return horas * 60 + (Number.isFinite(minutos) ? minutos : 0);
}

/** La reja de la agenda sale del horario configurado del salón, no de horas fijas. */
const aperturaMin = computed(() =>
  minutosDeTexto(config.horaApertura, HORA_APERTURA_DEFECTO)
);
const cierreMin = computed(() =>
  Math.max(minutosDeTexto(config.horaCierre, HORA_CIERRE_DEFECTO), aperturaMin.value + 60)
);

/** Filas horarias de la vista Semana, entre la apertura y el cierre configurados. */
const horasGrilla = computed(() => {
  const marcas = [];
  const primera = Math.ceil(aperturaMin.value / 60) * 60;

  for (let minuto = primera; minuto < cierreMin.value; minuto += 60) {
    const hora = Math.floor(minuto / 60);
    marcas.push({ hora, label: etiquetaHora12(hora) });
  }

  return marcas;
});

function aIsoLocal(fecha) {
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

function capitalizar(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

const fechaDia = computed(() => {
  const hoy = hoyEnCaracas();
  return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + diaOffset.value);
});

const fechaDiaIso = computed(() => aIsoLocal(fechaDia.value));

const subtituloDia = computed(() => {
  const texto = capitalizar(
    fechaDia.value
      .toLocaleDateString('es-VE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
      .replace(',', '')
  );

  return diaOffset.value === 0 ? `Hoy · ${texto}` : texto;
});

const esDomingo = computed(() => fechaDia.value.getDay() === 0);

/* Encabezado de página: las mismas piezas que usan las demás vistas del panel. */

const opcionesVista = [
  { value: 'semana', label: 'Semana' },
  { value: 'dia', label: 'Día' },
];

const etiquetaPagina = computed(() => (esPersonal.value ? 'Mi jornada' : 'Gestión de agenda'));

const tituloPagina = computed(() => {
  if (vista.value === 'dia') {
    return esPersonal.value ? 'Mi agenda del día' : 'Citas del día';
  }

  return esPersonal.value ? 'Mi agenda de trabajo' : 'Agenda semanal';
});

const acentoPagina = computed(() => {
  if (vista.value === 'dia') return 'día';
  return esPersonal.value ? 'agenda' : 'semanal';
});

const totalCitas = computed(() => citas.value.length);

const totalConfirmadas = computed(
  () => citas.value.filter((cita) => cita.estado === 'CONFIRMADA').length
);

const etiquetaTotal = computed(() =>
  vista.value === 'dia' ? 'Citas del día' : 'Citas de la semana'
);

const horasDia = computed(() => {
  const marcas = [];
  const inicio = aperturaMin.value;
  const fin = cierreMin.value;
  const primera = Math.ceil(inicio / 60) * 60;

  for (let minuto = primera; minuto < fin; minuto += 60) {
    marcas.push({
      hora: Math.floor(minuto / 60),
      label: `${dosCifras(Math.floor(minuto / 60))}:${dosCifras(minuto % 60)}`,
      top: (minuto - inicio) * ALTO_POR_MINUTO,
    });
  }

  return marcas;
});

const altoDia = computed(() => (cierreMin.value - aperturaMin.value) * ALTO_POR_MINUTO);

function minutosDelDia(hora) {
  if (!hora) return 0;
  const [horas, minutos] = String(hora).substring(0, 5).split(':').map(Number);
  return horas * 60 + (minutos || 0);
}

// Columnas de los 6 días (Lun a Sáb)
const columnasDias = computed(() => {
  const dias = [];
  const base = new Date(rangoSemana.value.lunesDate);
  const nombresAbrev = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

  for (let i = 0; i < 6; i++) {
    const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const diaNum = String(fecha.getDate()).padStart(2, '0');
    const iso = fechaIso(fecha);

    dias.push({
      iso,
      abrev: `${nombresAbrev[i]} ${diaNum}`,
      nombreCompleto: `${nombresAbrev[i]} ${diaNum} ${fecha.toLocaleDateString('es-VE', { month: 'short' }).toUpperCase()}`,
      fechaNum: diaNum,
    });
  }
  return dias;
});

// Cargar estilistas para el filtro y las columnas de la vista Día (solo admin)
async function cargarEstilistas() {
  if (!esAdmin.value) return;

  try {
    const datos = await listarPersonal();
    estilistas.value = Array.isArray(datos) ? datos : [];
  } catch {
    // Si falla, las columnas de la vista Día se reconstruyen desde las citas.
    estilistas.value = [];
  }
}

// Cargar la agenda según la vista activa (semana o día)
let peticionAgenda = 0;

async function cargarAgenda() {
  const peticion = ++peticionAgenda;
  cargando.value = true;
  error.value = '';

  try {
    const estilistaId =
      esAdmin.value && estilistaSeleccionado.value ? Number(estilistaSeleccionado.value) : null;

    const datos =
      vista.value === 'dia'
        ? await obtenerCitasDelDia(fechaDiaIso.value, estilistaId)
        : await obtenerAgendaSemanal(rangoSemana.value.inicio, rangoSemana.value.fin, estilistaId);

    // Si el usuario cambió de fecha o de vista mientras cargaba, se descarta la respuesta vieja.
    if (peticion !== peticionAgenda) return;

    citas.value = Array.isArray(datos) ? datos : [];

    if (vista.value === 'dia') {
      // El panel lateral muestra el día que se está consultando.
      diaSeleccionadoIso.value = fechaDiaIso.value;
    } else if (
      !diaSeleccionadoIso.value ||
      !columnasDias.value.some((d) => d.iso === diaSeleccionadoIso.value)
    ) {
      // Por defecto, el primer día de la semana o el que ya estaba seleccionado.
      diaSeleccionadoIso.value = columnasDias.value[0]?.iso || '';
    }
  } catch (e) {
    if (peticion !== peticionAgenda) return;
    citas.value = [];
    error.value =
      e?.response?.data?.message ||
      (vista.value === 'dia'
        ? 'No se pudieron cargar las citas del día.'
        : 'No se pudo cargar la agenda semanal.');
  } finally {
    if (peticion === peticionAgenda) cargando.value = false;
  }
}

// Estilo y color pastel de cada cita (los valores viven en tokens.css y se adaptan al tema)
const PALETA_COLORES = [
  {
    bg: 'var(--cita-1-bg)',
    border: 'var(--cita-1-border)',
    text: 'var(--cita-1-text)',
    icono: 'material-symbols-light:content-cut',
  }, // Rosa pastel
  {
    bg: 'var(--cita-2-bg)',
    border: 'var(--cita-2-border)',
    text: 'var(--cita-2-text)',
    icono: 'material-symbols-light:air',
  }, // Melocotón/Naranja pastel
  {
    bg: 'var(--cita-3-bg)',
    border: 'var(--cita-3-border)',
    text: 'var(--cita-3-text)',
    icono: 'material-symbols-light:content-cut',
  }, // Azul pastel
  {
    bg: 'var(--cita-4-bg)',
    border: 'var(--cita-4-border)',
    text: 'var(--cita-4-text)',
    icono: 'material-symbols-light:brush',
  }, // Lila pastel
  {
    bg: 'var(--cita-5-bg)',
    border: 'var(--cita-5-border)',
    text: 'var(--cita-5-text)',
    icono: 'material-symbols-light:spa',
  }, // Verde menta pastel
];

function obtenerEstiloCita(cita) {
  const index = (cita.id || 0) % PALETA_COLORES.length;
  return PALETA_COLORES[index];
}

// Citas organizadas por día y hora para la grilla
function citasEnSlot(diaIso, horaNum) {
  return citas.value.filter((c) => {
    if (c.fecha !== diaIso) return false;
    const horaInicioNum = parseInt(c.horaInicio.split(':')[0], 10);
    return horaInicioNum === horaNum;
  });
}

// Citas del día seleccionado para el panel lateral de detalle
const citasDelDiaSeleccionado = computed(() => {
  return citas.value
    .filter((c) => c.fecha === diaSeleccionadoIso.value)
    .sort((a, b) => (a.horaInicio || '').localeCompare(b.horaInicio || ''));
});

const infoDiaSeleccionado = computed(() => {
  if (vista.value === 'dia') return subtituloDia.value;

  const col = columnasDias.value.find((d) => d.iso === diaSeleccionadoIso.value);
  return col ? col.nombreCompleto : '';
});

function seleccionarDia(iso) {
  diaSeleccionadoIso.value = iso;
}

function abrirModificar(cita) {
  citaAEditar.value = cita;
}

function puedeModificar(cita) {
  return cita?.estado === 'PENDIENTE' || cita?.estado === 'CONFIRMADA';
}

/* ----------------------- Utilidades de la vista Día ----------------------- */

const ESTADOS_CITA = {
  PENDIENTE: { etiqueta: 'Pendiente', icono: 'material-symbols-light:radio-button-unchecked' },
  CONFIRMADA: { etiqueta: 'Confirmada', icono: 'material-symbols-light:radio-button-checked' },
  COMPLETADA: { etiqueta: 'Completada', icono: 'material-symbols-light:check-circle' },
  NO_ASISTIO: { etiqueta: 'No asistió', icono: 'material-symbols-light:person-off' },
  CANCELADA: { etiqueta: 'Cancelada', icono: 'material-symbols-light:cancel' },
};

function estadoInfo(estado) {
  return (
    ESTADOS_CITA[estado] ?? {
      etiqueta: estado || 'Sin estado',
      icono: 'material-symbols-light:event-busy',
    }
  );
}

// Una columna por estilista. El personal solo ve su propia agenda (la filtra el servidor).
const columnasEstilistas = computed(() => {
  if (esPersonal.value) {
    return [{ id: null, nombre: auth.nombre || 'Mi agenda' }];
  }

  if (estilistaSeleccionado.value) {
    const id = Number(estilistaSeleccionado.value);
    const encontrado = estilistas.value.find((estilista) => Number(estilista.id) === id);
    return [{ id, nombre: encontrado?.nombre || 'Estilista' }];
  }

  if (estilistas.value.length > 0) {
    return estilistas.value.map((estilista) => ({
      id: estilista.id,
      nombre: estilista.nombre,
    }));
  }

  // Respaldo: si el listado de personal no cargó, se usan los estilistas que aparecen en las citas.
  const vistos = new Map();
  for (const cita of citas.value) {
    if (cita.estilistaId && !vistos.has(cita.estilistaId)) {
      vistos.set(cita.estilistaId, cita.estilistaNombre || 'Estilista');
    }
  }
  return [...vistos].map(([id, nombre]) => ({ id, nombre }));
});

function citasDe(estilistaId) {
  if (estilistaId === null || estilistaId === undefined) return citas.value;
  return citas.value.filter((cita) => Number(cita.estilistaId) === Number(estilistaId));
}

/** Posiciona la cita en la columna: el alto es proporcional a la duración del servicio. */
function estiloBloque(cita) {
  const inicio = minutosDelDia(cita.horaInicio);
  const fin = minutosDelDia(cita.horaFin);
  const duracion = Math.max(fin - inicio, 15);
  const top = Math.max(0, (inicio - aperturaMin.value) * ALTO_POR_MINUTO);
  const estilo = obtenerEstiloCita(cita);

  return {
    top: `${top}px`,
    height: `${duracion * ALTO_POR_MINUTO}px`,
    backgroundColor: estilo.bg,
    borderLeftColor: estilo.border,
    color: estilo.text,
  };
}

function textoHora(cita) {
  return `${(cita.horaInicio || '').substring(0, 5)}–${(cita.horaFin || '').substring(0, 5)}`;
}

async function alModificarCita() {
  citaAEditar.value = null;
  await cargarAgenda();
}

function pedirCancelar(cita) {
  errorCancelar.value = '';
  citaAEditar.value = null;
  citaACancelar.value = cita;
}

function cerrarCancelar() {
  if (cancelando.value) return;
  citaACancelar.value = null;
  errorCancelar.value = '';
}

async function confirmarCancelar() {
  if (!citaACancelar.value || cancelando.value) return;

  cancelando.value = true;
  errorCancelar.value = '';

  try {
    await cancelarCita(citaACancelar.value.id);
    citaACancelar.value = null;
    await cargarAgenda();
  } catch (excepcion) {
    errorCancelar.value =
      excepcion?.response?.data?.message || 'No se pudo cancelar la cita. Inténtalo de nuevo.';
  } finally {
    cancelando.value = false;
  }
}

function cambiarVista(nueva) {
  if (nueva === vista.value) return;

  if (nueva === 'dia') {
    diaOffset.value = 0;
    vista.value = 'dia';
  } else {
    semanaOffset.value = 0;
    vista.value = 'semana';
  }
}

function irAnterior() {
  if (vista.value === 'dia') {
    diaOffset.value -= 1;
  } else {
    semanaOffset.value -= 1;
  }
}

function irSiguiente() {
  if (vista.value === 'dia') {
    diaOffset.value += 1;
  } else {
    semanaOffset.value += 1;
  }
}

function irAHoy() {
  if (vista.value === 'dia') {
    if (diaOffset.value === 0) cargarAgenda();
    else diaOffset.value = 0;
  } else if (semanaOffset.value === 0) {
    cargarAgenda();
  } else {
    semanaOffset.value = 0;
  }
}

watch([vista, semanaOffset, diaOffset, estilistaSeleccionado], () => {
  cargarAgenda();
});

onMounted(async () => {
  await cargarEstilistas();
  await cargarAgenda();
});
</script>

<template>
  <div class="agenda-admin">
    <EncabezadoPagina
      :label="etiquetaPagina"
      :title="tituloPagina"
      :accent="acentoPagina"
      :subtitle="vista === 'dia' ? subtituloDia : subtituloRango"
    >
      <template #stats>
        <TarjetaCifra :value="cargando ? '—' : totalCitas" :label="etiquetaTotal" />
        <TarjetaCifra :value="cargando ? '—' : totalConfirmadas" label="Confirmadas" />
        <TarjetaCifra
          v-if="esAdmin"
          :value="cargando ? '—' : columnasEstilistas.length"
          label="Estilistas"
        />
      </template>
    </EncabezadoPagina>

    <div class="container page">
      <div class="agenda-toolbar">
        <ControlSegmentado
          :options="opcionesVista"
          :model-value="vista"
          aria-label="Vista de la agenda"
          @update:modelValue="cambiarVista"
        />

        <div class="agenda-toolbar__acciones">
          <div v-if="esAdmin && estilistas.length > 0" class="agenda-filtro">
            <label class="field__label" for="filtro-estilista">Estilista</label>
            <select id="filtro-estilista" v-model="estilistaSeleccionado" class="input">
              <option value="">Todos los estilistas</option>
              <option v-for="est in estilistas" :key="est.id" :value="est.id">
                {{ est.nombre }}
              </option>
            </select>
          </div>

          <div class="agenda-nav" role="group" aria-label="Navegación de la agenda">
            <button
              class="btn btn--ghost btn--small"
              type="button"
              :disabled="cargando"
              :aria-label="vista === 'dia' ? 'Día anterior' : 'Semana anterior'"
              @click="irAnterior"
            >
              <Icon icon="material-symbols-light:chevron-left" aria-hidden="true" />
              Anterior
            </button>
            <button
              class="btn btn--ghost btn--small"
              type="button"
              :disabled="cargando"
              @click="irAHoy"
            >
              Hoy
            </button>
            <button
              class="btn btn--ghost btn--small"
              type="button"
              :disabled="cargando"
              :aria-label="vista === 'dia' ? 'Día siguiente' : 'Semana siguiente'"
              @click="irSiguiente"
            >
              Siguiente
              <Icon icon="material-symbols-light:chevron-right" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <!-- Estado de Carga / Error -->
      <div v-if="cargando" class="estado-card" role="status">
        <span class="spinner"></span>
        <p>
          {{ vista === 'dia' ? 'Cargando las citas del día...' : 'Cargando agenda semanal...' }}
        </p>
      </div>

      <div v-else-if="error" class="error-panel" role="alert">
        <p>{{ error }}</p>
        <button class="btn btn--ghost btn--small" type="button" @click="cargarAgenda">
          Reintentar
        </button>
      </div>

      <!-- Layout Principal: Grilla Semanal + Panel Lateral de Detalle -->
      <div v-else class="agenda-workspace">
        <!-- 1. Grilla Semanal Horaria -->
        <main v-if="vista === 'semana'" class="grid-card">
          <div class="horario-table-wrapper">
            <table class="horario-table">
              <thead>
                <tr>
                  <th class="th-hora"></th>
                  <th
                    v-for="col in columnasDias"
                    :key="col.iso"
                    class="th-dia"
                    :class="{ 'th-dia--activo': diaSeleccionadoIso === col.iso }"
                    @click="seleccionarDia(col.iso)"
                  >
                    <span class="th-dia__label">{{ col.abrev }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="h in horasGrilla" :key="h.hora" class="tr-hora">
                  <!-- Columna de la hora a la izquierda -->
                  <td class="td-hora-label">
                    <span>{{ h.label }}</span>
                  </td>

                  <!-- Celdas de los días -->
                  <td
                    v-for="col in columnasDias"
                    :key="`${col.iso}-${h.hora}`"
                    class="td-dia-slot"
                    :class="{ 'td-dia-slot--activo': diaSeleccionadoIso === col.iso }"
                    @click="seleccionarDia(col.iso)"
                  >
                    <!-- Tarjetas de citas en esta hora -->
                    <div
                      v-for="cita in citasEnSlot(col.iso, h.hora)"
                      :key="cita.id"
                      class="cita-grid-card"
                      :style="{
                        backgroundColor: obtenerEstiloCita(cita).bg,
                        borderLeftColor: obtenerEstiloCita(cita).border,
                        color: obtenerEstiloCita(cita).text,
                      }"
                      @click.stop="seleccionarDia(col.iso)"
                    >
                      <div class="cita-grid-card__top">
                        <span class="cita-time"
                          >{{ cita.horaInicio?.substring(0, 5) }} -
                          {{ cita.horaFin?.substring(0, 5) }}</span
                        >
                        <Icon :icon="obtenerEstiloCita(cita).icono" class="cita-grid-card__icon" />
                      </div>
                      <div class="cita-grid-card__info">
                        <strong>{{ cita.servicioNombre }}</strong>
                        <span v-if="esAdmin" class="cita-estilista-tag">
                          - {{ cita.estilistaNombre?.split(' ')[0] }}</span
                        >
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </main>

        <!-- 1 bis. Vista Día: una columna por estilista, bloques proporcionales a la duración -->
        <main v-else class="dia-card">
          <p v-if="esDomingo" class="dia-aviso" role="status">
            <Icon icon="material-symbols-light:event-busy" aria-hidden="true" />
            La peluquería permanece cerrada los domingos.
          </p>

          <EstadoVacio
            v-if="columnasEstilistas.length === 0"
            class="dia-vacio"
            title="No hay estilistas activos"
            description="Registra personal para poder consultar la agenda del día."
            icon="material-symbols-light:group"
          />

          <div v-else class="dia-board">
            <div class="dia-board__scroll">
              <div class="dia-board__grid">
                <!-- Eje de horas -->
                <div class="dia-board__eje" aria-hidden="true">
                  <div class="dia-board__eje-cabecera"></div>
                  <div class="dia-board__eje-cuerpo" :style="{ height: `${altoDia}px` }">
                    <span
                      v-for="h in horasDia"
                      :key="h.hora"
                      class="dia-board__hora"
                      :style="{ top: `${h.top}px` }"
                    >
                      {{ h.label }}
                    </span>
                  </div>
                </div>

                <!-- Una columna por estilista -->
                <section
                  v-for="col in columnasEstilistas"
                  :key="col.id ?? 'mi-agenda'"
                  class="dia-board__columna"
                  :aria-label="`Agenda de ${col.nombre}`"
                >
                  <header class="dia-board__columna-cabecera">
                    <span class="dia-board__estilista">{{ col.nombre }}</span>
                    <span class="dia-board__conteo">
                      {{ citasDe(col.id).length }}
                      {{ citasDe(col.id).length === 1 ? 'cita' : 'citas' }}
                    </span>
                  </header>

                  <div class="dia-board__columna-cuerpo" :style="{ height: `${altoDia}px` }">
                    <article
                      v-for="cita in citasDe(col.id)"
                      :key="cita.id"
                      class="dia-bloque"
                      :style="estiloBloque(cita)"
                      :title="`${textoHora(cita)} · ${cita.servicioNombre} · ${cita.clienteNombre || 'Cliente'} · ${estadoInfo(cita.estado).etiqueta}`"
                      :aria-label="`${estadoInfo(cita.estado).etiqueta}: ${cita.servicioNombre} de ${cita.clienteNombre || 'Cliente'}, de ${(cita.horaInicio || '').substring(0, 5)} a ${(cita.horaFin || '').substring(0, 5)}`"
                    >
                      <span class="dia-bloque__hora">{{ textoHora(cita) }}</span>
                      <strong class="dia-bloque__cliente">{{
                        cita.clienteNombre || 'Cliente'
                      }}</strong>
                      <span class="dia-bloque__servicio">{{ cita.servicioNombre }}</span>
                      <Icon
                        class="dia-bloque__estado"
                        :icon="estadoInfo(cita.estado).icono"
                        aria-hidden="true"
                      />
                    </article>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </main>

        <!-- 2. Panel Lateral: DETALLE DEL DÍA (Estilo Referencia) -->
        <aside class="detalle-panel">
          <header class="detalle-header">
            <h2 class="detalle-titulo">DETALLE DEL DÍA: {{ infoDiaSeleccionado }}</h2>
          </header>

          <EstadoVacio
            v-if="citasDelDiaSeleccionado.length === 0"
            class="detalle-vacio"
            title="Sin citas para este día"
            description="No hay citas agendadas en la fecha seleccionada."
            icon="material-symbols-light:event-available"
          />

          <div v-else class="detalle-lista">
            <article
              v-for="cita in citasDelDiaSeleccionado"
              :key="cita.id"
              class="detalle-card"
              :style="{
                backgroundColor: obtenerEstiloCita(cita).bg,
                borderLeftColor: obtenerEstiloCita(cita).border,
                color: obtenerEstiloCita(cita).text,
              }"
            >
              <div class="detalle-card__top">
                <span class="detalle-hora-badge">
                  {{ cita.horaInicio?.substring(0, 5) }} - {{ cita.horaFin?.substring(0, 5) }}
                </span>
                <Icon :icon="obtenerEstiloCita(cita).icono" class="detalle-card__icon" />
              </div>

              <p class="detalle-cliente">
                <strong>Cliente:</strong> {{ cita.clienteNombre || 'Cliente' }}
              </p>

              <p class="detalle-servicio">
                <strong>Servicio:</strong> {{ cita.servicioNombre }}
                <span v-if="cita.estilistaNombre" class="detalle-estilista">
                  - {{ cita.estilistaNombre }}</span
                >
              </p>

              <div class="detalle-card__footer">
                <InsigniaEstado :estado="cita.estado" />
                <span class="detalle-costo">{{ formatearPrecio(cita.costo, config.moneda) }}</span>
              </div>

              <button
                v-if="puedeModificar(cita)"
                class="btn btn--ghost btn--small detalle-card__accion"
                type="button"
                :aria-label="`Modificar la cita de ${cita.clienteNombre || 'cliente'} a las ${(cita.horaInicio || '').substring(0, 5)}`"
                @click.stop="abrirModificar(cita)"
              >
                <Icon icon="material-symbols-light:edit" aria-hidden="true" />
                Modificar
              </button>
            </article>
          </div>
        </aside>
      </div>
    </div>

    <ModalModificarCita
      :open="Boolean(citaAEditar)"
      :cita="citaAEditar"
      :bloquear-estilista="esPersonal"
      @close="citaAEditar = null"
      @modificada="alModificarCita"
      @cancelar="pedirCancelar"
    />

    <DialogoConfirmacion
      :open="Boolean(citaACancelar)"
      title="Cancelar cita"
      :message="mensajeCancelar"
      confirm-label="Cancelar cita"
      cancel-label="Volver"
      :loading="cancelando"
      :error="errorCancelar"
      @confirm="confirmarCancelar"
      @cancel="cerrarCancelar"
    />
  </div>
</template>

<style scoped>
.agenda-admin {
  min-height: calc(100vh - var(--topbar-h));
  background: var(--color-fondo);
}

/* Barra de herramientas de la agenda */
.agenda-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.agenda-toolbar__acciones {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.agenda-filtro {
  display: flex;
  min-width: 200px;
  flex-direction: column;
  gap: var(--space-1);
}

.agenda-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

@media (max-width: 768px) {
  .agenda-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .agenda-filtro {
    min-width: 0;
    width: 100%;
  }

  .agenda-nav {
    width: 100%;
  }

  .agenda-nav .btn {
    flex: 1 1 auto;
  }
}

.error-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 2px solid var(--color-marino);
  border-radius: var(--radio-sm);
  background: var(--color-blanco);
  color: var(--color-marino);
  font-size: var(--text-body);
}

/* Área de trabajo con grilla + panel lateral */
.agenda-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 20px;
  align-items: start;
}

@media (max-width: 1100px) {
  .agenda-workspace {
    grid-template-columns: 1fr;
  }
}

/* Tarjeta de la grilla */
.grid-card {
  background: var(--color-blanco);
  border-radius: var(--radio-sm);
  border: var(--borde-suave);
  box-shadow: var(--sombra-mini);
  overflow: hidden;
}

.horario-table-wrapper {
  overflow-x: auto;
}

.horario-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

/* Encabezados de días */
.th-hora {
  width: 85px;
  border-bottom: var(--borde-suave);
  background: var(--color-superficie-suave);
}

.th-dia {
  padding: 12px 8px;
  text-align: center;
  border-bottom: var(--borde-suave);
  border-left: 1px solid var(--color-borde-tenue);
  background: var(--color-superficie-suave);
  font-size: 0.85rem;
  font-weight: var(--weight-bold);
  color: var(--color-texto-suave);
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out);
}

.th-dia:hover {
  background: var(--color-superficie);
}

/* Día activo destacado en azul */
.th-dia--activo {
  background: var(--color-superficie-fuerte) !important;
  color: var(--color-azul);
  border-top: 3px solid var(--color-azul);
}

.th-dia__label {
  display: block;
  letter-spacing: 0.02em;
}

/* Filas de horas */
.tr-hora {
  height: 60px;
}

.td-hora-label {
  padding: 6px 10px;
  font-size: 0.78rem;
  font-weight: var(--weight-semibold);
  color: var(--color-texto-suave);
  text-align: right;
  vertical-align: top;
  border-bottom: 1px solid var(--color-borde-tenue);
  background: var(--color-blanco);
  border-right: 1px solid var(--color-borde-tenue);
  white-space: nowrap;
}

.td-dia-slot {
  border-bottom: 1px solid var(--color-borde-tenue);
  border-left: 1px solid var(--color-borde-tenue);
  padding: 4px;
  vertical-align: top;
  background: var(--color-blanco);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out);
}

.td-dia-slot:hover {
  background: var(--color-superficie-suave);
}

/* Columna activa del día tintada en azul suave */
.td-dia-slot--activo {
  background: var(--color-superficie-azul);
}

/* Tarjeta de cita dentro de la celda de la grilla */
.cita-grid-card {
  border-radius: 6px;
  border-left-width: 4px;
  border-left-style: solid;
  padding: 6px 8px;
  font-size: 0.78rem;
  box-shadow: var(--sombra-mini);
  margin-bottom: 4px;
  transition:
    transform var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out);
  overflow: hidden;
}

.cita-grid-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--sombra-suave);
}

.cita-grid-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 700;
  font-size: 0.75rem;
  margin-bottom: 2px;
}

.cita-grid-card__icon {
  font-size: 14px;
  opacity: 0.85;
}

.cita-grid-card__info {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.75rem;
  line-height: 1.2;
}

/* Panel Lateral: Detalle del Día */
.detalle-panel {
  background: var(--color-blanco);
  border-radius: var(--radio-sm);
  border: var(--borde-suave);
  box-shadow: var(--sombra-suave);
  padding: 16px 18px;
  position: sticky;
  top: 20px;
}

.detalle-header {
  padding-bottom: 12px;
  border-bottom: var(--borde-suave);
  margin-bottom: 14px;
}

.detalle-titulo {
  font-size: 0.88rem;
  font-weight: var(--weight-bold);
  color: var(--color-marino);
  margin: 0;
  letter-spacing: 0.02em;
}

.detalle-vacio {
  padding-block: var(--space-6);
}

.detalle-lista {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detalle-card {
  border-radius: 8px;
  border-left-width: 4px;
  border-left-style: solid;
  padding: 12px 14px;
  box-shadow: var(--sombra-mini);
}

.detalle-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.detalle-hora-badge {
  font-weight: 700;
  font-size: 0.82rem;
}

.detalle-card__icon {
  font-size: 18px;
  opacity: 0.85;
}

.detalle-cliente,
.detalle-servicio {
  margin: 0 0 4px 0;
  font-size: 0.83rem;
  line-height: 1.35;
}

.detalle-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed color-mix(in srgb, currentColor 22%, transparent);
  font-size: 0.78rem;
}

.detalle-costo {
  font-weight: 800;
  font-size: 0.88rem;
}

.detalle-card__accion {
  width: 100%;
  margin-top: 8px;
  gap: 6px;
}

/* Vista Día: columnas por estilista y bloques proporcionales */
.dia-card {
  background: var(--color-blanco);
  border-radius: var(--radio-sm);
  border: var(--borde-suave);
  box-shadow: var(--sombra-mini);
  overflow: hidden;
}

.dia-aviso {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 18px;
  border-bottom: var(--borde-suave);
  background: var(--color-superficie-suave);
  color: var(--color-texto-suave);
  font-size: 0.85rem;
}

.dia-vacio {
  min-height: 240px;
}

.dia-board__scroll {
  overflow-x: auto;
}

.dia-board__grid {
  display: flex;
  align-items: stretch;
  min-width: 640px;
}

.dia-board__eje {
  flex: 0 0 64px;
  background: var(--color-superficie-suave);
  border-right: var(--borde-suave);
}

.dia-board__eje-cabecera {
  height: 52px;
  border-bottom: var(--borde-suave);
}

.dia-board__eje-cuerpo {
  position: relative;
}

.dia-board__hora {
  position: absolute;
  right: 8px;
  transform: translateY(-50%);
  font-size: 0.7rem;
  font-weight: var(--weight-semibold);
  color: var(--color-texto-suave);
  white-space: nowrap;
}

.dia-board__hora:first-child {
  transform: none;
}

.dia-board__columna {
  flex: 1 1 0;
  min-width: 168px;
  border-right: var(--borde-suave);
}

.dia-board__columna:last-child {
  border-right: none;
}

.dia-board__columna-cabecera {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  height: 52px;
  padding: 8px 10px;
  background: var(--color-superficie-suave);
  border-bottom: var(--borde-suave);
}

.dia-board__estilista {
  overflow: hidden;
  font-size: 0.85rem;
  font-weight: var(--weight-bold);
  color: var(--color-marino);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dia-board__conteo {
  font-size: 0.72rem;
  color: var(--color-texto-suave);
}

.dia-board__columna-cuerpo {
  position: relative;
  overflow: hidden;
  background-image: repeating-linear-gradient(
    to bottom,
    var(--color-borde-tenue) 0,
    var(--color-borde-tenue) 1px,
    transparent 1px,
    transparent 90px
  );
}

.dia-bloque {
  position: absolute;
  left: 4px;
  right: 4px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  padding: 4px 8px;
  border-left: 4px solid;
  border-radius: 6px;
  box-shadow: var(--sombra-mini);
  font-size: 0.7rem;
  line-height: 1.15;
}

.dia-bloque__hora {
  padding-right: 16px;
  font-size: 0.7rem;
  font-weight: 700;
}

.dia-bloque__cliente {
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dia-bloque__servicio {
  overflow: hidden;
  font-size: 0.68rem;
  opacity: 0.85;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dia-bloque__estado {
  position: absolute;
  top: 4px;
  right: 6px;
  font-size: 14px;
  opacity: 0.85;
}

@media (max-width: 700px) {
  .dia-board__grid {
    min-width: 520px;
  }
}

/* Estado de carga */
.estado-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-12) var(--space-4);
  border: var(--borde-suave);
  border-radius: var(--radio-md);
  background: var(--color-blanco);
  color: var(--color-texto-suave);
  text-align: center;
}

.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--color-borde-suave);
  border-top-color: var(--color-marino);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cita-grid-card:hover {
    transform: none;
  }
}
</style>
