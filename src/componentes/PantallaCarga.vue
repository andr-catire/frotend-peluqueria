<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * Pantalla de bienvenida que cubre la aplicación mientras termina de cargar.
 * Se muestra una sola vez por carga completa de la página; no interfiere con
 * la navegación entre rutas.
 */
const DURACION_VISIBLE = 2400;
const DURACION_REDUCIDA = 900;
const letrasMarca = 'Armandeus'.split('');

const visible = ref(true);
let temporizador = null;

function ocultar() {
  visible.value = false;
  document.documentElement.classList.remove('pantalla-carga-activa');
}

onMounted(() => {
  const prefiereReducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('pantalla-carga-activa');
  // Tiempo para apreciar la secuencia de marca sin retrasar en exceso la entrada.
  temporizador = window.setTimeout(
    ocultar,
    prefiereReducido ? DURACION_REDUCIDA : DURACION_VISIBLE
  );
});

onBeforeUnmount(() => {
  if (temporizador) window.clearTimeout(temporizador);
  document.documentElement.classList.remove('pantalla-carga-activa');
});
</script>

<template>
  <Transition name="carga">
    <div
      v-if="visible"
      class="pantalla-carga"
      role="status"
      aria-live="polite"
      aria-label="Cargando Armandeus, bienvenido"
    >
      <div class="pantalla-carga__halo pantalla-carga__halo--uno" aria-hidden="true"></div>
      <div class="pantalla-carga__halo pantalla-carga__halo--dos" aria-hidden="true"></div>
      <div class="pantalla-carga__velo" aria-hidden="true"></div>

      <div class="pantalla-carga__contenido">
        <div class="pantalla-carga__emblema" aria-hidden="true">
          <svg class="pantalla-carga__aro" viewBox="0 0 128 128" focusable="false">
            <circle class="pantalla-carga__trazo" cx="64" cy="64" r="58" pathLength="100" />
            <circle
              class="pantalla-carga__trazo pantalla-carga__trazo--interior"
              cx="64"
              cy="64"
              r="51.5"
              pathLength="100"
            />
            <path class="pantalla-carga__destello" d="M64 0.8l2.2 3.2L64 7.2 61.8 4z" />
          </svg>
          <span class="pantalla-carga__monograma">A</span>
        </div>

        <p class="pantalla-carga__marca" aria-label="Armandeus">
          <span
            v-for="(letra, indice) in letrasMarca"
            :key="indice"
            class="pantalla-carga__letra"
            :style="{ '--i': indice }"
            aria-hidden="true"
            ><span>{{ letra }}</span></span
          >
          <span class="pantalla-carga__brillo" aria-hidden="true"></span>
        </p>

        <div class="pantalla-carga__firma" aria-hidden="true">
          <span class="pantalla-carga__filete"></span>
          <span class="pantalla-carga__ubicacion">Las Mercedes · Peluquería</span>
          <span class="pantalla-carga__filete"></span>
        </div>

        <p class="pantalla-carga__bienvenida" aria-hidden="true">Bienvenido</p>
      </div>

      <div class="pantalla-carga__progreso" aria-hidden="true">
        <span></span>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.pantalla-carga {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  overflow: hidden;
  place-items: center;
  background:
    radial-gradient(circle at 50% 34%, rgb(30 104 168 / 44%) 0%, transparent 52%),
    radial-gradient(circle at 14% 86%, rgb(16 79 137 / 30%) 0%, transparent 48%),
    linear-gradient(155deg, #05162d 0%, #0a2342 48%, #0f3a68 100%);
  color: #f4f8ff;
  isolation: isolate;
}

.pantalla-carga__velo {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, transparent 42%, rgb(2 10 22 / 48%) 100%);
  pointer-events: none;
}

.pantalla-carga__halo {
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
  opacity: 0.55;
  pointer-events: none;
}

.pantalla-carga__halo--uno {
  top: -22vmax;
  right: -14vmax;
  width: 54vmax;
  height: 54vmax;
  background: radial-gradient(circle, rgb(108 184 240 / 28%) 0%, transparent 65%);
  animation: halo-deriva 5.2s ease-in-out infinite alternate;
}

.pantalla-carga__halo--dos {
  bottom: -26vmax;
  left: -16vmax;
  width: 58vmax;
  height: 58vmax;
  background: radial-gradient(circle, rgb(61 159 224 / 20%) 0%, transparent 66%);
  animation: halo-deriva 6.4s ease-in-out infinite alternate-reverse;
}

.pantalla-carga__contenido {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-6);
  text-align: center;
}

.pantalla-carga__emblema {
  position: relative;
  display: grid;
  width: 128px;
  height: 128px;
  place-items: center;
  animation: emblema-entra 560ms var(--ease-out) both;
}

.pantalla-carga__aro {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.pantalla-carga__trazo {
  fill: none;
  stroke: #93d1fb;
  stroke-width: 1.1;
  stroke-linecap: round;
  stroke-dasharray: 100;
  animation: trazo-aro 920ms var(--ease-out) 80ms both;
}

.pantalla-carga__trazo--interior {
  stroke: rgb(147 209 251 / 34%);
  stroke-width: 0.75;
  animation-delay: 180ms;
}

.pantalla-carga__destello {
  fill: #eaf4ff;
  transform-box: fill-box;
  transform-origin: center;
  animation: destello-entra 520ms var(--ease-out) 720ms both;
}

.pantalla-carga__monograma {
  padding-bottom: 0.06em;
  font-family: var(--fuente-titulo);
  font-size: 62px;
  line-height: 1;
  color: #ffffff;
  text-shadow: 0 10px 26px rgb(3 18 40 / 45%);
  animation: monograma-entra 660ms var(--ease-out) 320ms both;
}

.pantalla-carga__marca {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  margin: var(--space-6) 0 0;
  padding: 0 0.12em 0.08em;
  overflow: hidden;
  font-family: var(--fuente-titulo);
  font-size: clamp(48px, 13.5vw, 92px);
  font-weight: var(--weight-regular);
  letter-spacing: 0.01em;
  line-height: 0.95;
  color: #ffffff;
  text-shadow: 0 18px 42px rgb(2 12 28 / 40%);
}

.pantalla-carga__letra {
  display: inline-block;
  margin-bottom: -0.08em;
  padding-bottom: 0.08em;
  overflow: hidden;
}

.pantalla-carga__letra > span {
  display: inline-block;
  animation: letra-sube 640ms var(--ease-out) calc(240ms + var(--i) * 58ms) both;
}

.pantalla-carga__brillo {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    105deg,
    transparent 36%,
    rgb(255 255 255 / 38%) 50%,
    transparent 64%
  );
  mix-blend-mode: screen;
  pointer-events: none;
  animation: brillo-pasa 760ms var(--ease-out) 1080ms both;
}

.pantalla-carga__firma {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(var(--space-2), 3vw, var(--space-4));
  margin-top: var(--space-5);
  animation: texto-entra 560ms var(--ease-out) 880ms both;
}

.pantalla-carga__filete {
  display: block;
  width: clamp(22px, 8vw, 54px);
  height: 1px;
  background: linear-gradient(90deg, transparent, #93d1fb);
  transform-origin: right center;
  animation: filete-crece 560ms var(--ease-out) 880ms both;
}

.pantalla-carga__filete:last-child {
  background: linear-gradient(90deg, #93d1fb, transparent);
  transform-origin: left center;
}

.pantalla-carga__ubicacion {
  font-size: clamp(10px, 2.8vw, 12px);
  font-weight: var(--weight-semibold);
  letter-spacing: clamp(0.14em, 1.2vw, 0.26em);
  line-height: 1.4;
  text-transform: uppercase;
  white-space: nowrap;
  color: #93d1fb;
}

.pantalla-carga__bienvenida {
  margin: var(--space-4) 0 0;
  font-family: var(--fuente-titulo);
  font-size: clamp(18px, 4vw, 24px);
  font-style: italic;
  color: rgb(234 244 255 / 82%);
  animation: texto-entra 560ms var(--ease-out) 1120ms both;
}

.pantalla-carga__progreso {
  position: absolute;
  bottom: 10%;
  left: 50%;
  width: min(190px, 46vw);
  height: 2px;
  overflow: hidden;
  border-radius: var(--radio-pill);
  background: rgb(147 209 251 / 16%);
  transform: translateX(-50%);
}

.pantalla-carga__progreso span {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, rgb(61 159 224 / 35%), #93d1fb 60%, #ffffff);
  transform-origin: left center;
  animation: progreso-carga 2200ms cubic-bezier(0.23, 1, 0.32, 1) 80ms both;
}

.carga-leave-active {
  transition:
    opacity 280ms var(--ease-out),
    transform 280ms var(--ease-out);
}

.carga-leave-to {
  opacity: 0;
  transform: scale(1.012);
}

@keyframes emblema-entra {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes trazo-aro {
  from {
    stroke-dashoffset: 100;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes destello-entra {
  from {
    opacity: 0;
    transform: scale(0.3) rotate(-45deg);
  }
  to {
    opacity: 1;
    transform: scale(1) rotate(0);
  }
}

@keyframes monograma-entra {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.86);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes letra-sube {
  from {
    transform: translateY(115%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes brillo-pasa {
  from {
    transform: translateX(-110%);
  }
  to {
    transform: translateX(110%);
  }
}

@keyframes filete-crece {
  from {
    opacity: 0;
    transform: scaleX(0);
  }
  to {
    opacity: 1;
    transform: scaleX(1);
  }
}

@keyframes texto-entra {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes progreso-carga {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes halo-deriva {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(-3%, 4%, 0) scale(1.06);
  }
}

@media (max-width: 480px) {
  .pantalla-carga__emblema {
    width: 106px;
    height: 106px;
  }

  .pantalla-carga__monograma {
    font-size: 52px;
  }

  .pantalla-carga__marca {
    margin-top: var(--space-5);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pantalla-carga__emblema,
  .pantalla-carga__trazo,
  .pantalla-carga__destello,
  .pantalla-carga__monograma,
  .pantalla-carga__letra > span,
  .pantalla-carga__brillo,
  .pantalla-carga__firma,
  .pantalla-carga__filete,
  .pantalla-carga__bienvenida,
  .pantalla-carga__progreso span,
  .pantalla-carga__halo {
    animation: none;
  }

  .pantalla-carga__brillo {
    display: none;
  }

  .carga-leave-active {
    transition-duration: 0.01ms;
  }
}
</style>
