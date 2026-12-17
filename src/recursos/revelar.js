/**
 * Directiva `v-revelar`: hace aparecer los bloques con un fundido y un leve
 * desplazamiento cuando entran en el viewport al bajar, y los desvanece cuando
 * salen por abajo al subir. Los elementos que salen por arriba permanecen
 * visibles para no "borrar" contenido que el usuario ya pasó.
 *
 * Respeta `prefers-reduced-motion`: si está activo, no oculta ni anima nada.
 * El valor de la directiva es el retardo opcional en milisegundos.
 */
const DURACION_ENTRADA = 280;
const DURACION_SALIDA = 220;
const RETARDO_MAXIMO = 200;
const EASING = 'cubic-bezier(0.23, 1, 0.32, 1)';

function prefiereMenosMovimiento() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export const revelar = {
  mounted(el, binding) {
    if (typeof IntersectionObserver === 'undefined' || prefiereMenosMovimiento()) {
      return;
    }

    const retardo = Math.min(Math.max(Number(binding.value) || 0, 0), RETARDO_MAXIMO);
    const estado = {
      visible: false,
      animacion: null,
      observador: null,
      primeraRevision: true,
    };

    el.classList.add('revelar-oculto');

    function mostrar() {
      if (estado.visible) return;
      estado.visible = true;
      estado.animacion?.cancel();
      el.classList.remove('revelar-oculto');
      estado.animacion = el.animate(
        [
          { opacity: 0, transform: 'translate3d(0, 16px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: DURACION_ENTRADA,
          delay: retardo,
          easing: EASING,
          fill: 'backwards',
        }
      );
    }

    function ocultar() {
      if (!estado.visible) return;
      estado.visible = false;
      estado.animacion?.cancel();

      if (prefiereMenosMovimiento()) {
        el.classList.add('revelar-oculto');
        return;
      }

      const animacion = el.animate(
        [
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
        ],
        {
          duration: DURACION_SALIDA,
          easing: EASING,
          fill: 'forwards',
        }
      );
      estado.animacion = animacion;
      animacion.onfinish = () => {
        if (!estado.visible) {
          el.classList.add('revelar-oculto');
        }
        animacion.cancel();
      };
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          const rect = entrada.boundingClientRect;
          if (entrada.isIntersecting) {
            mostrar();
          } else if (!estado.primeraRevision && rect.top > 0) {
            // Salió por la parte inferior (el usuario subió): se desvanece.
            ocultar();
          }
          // Si salió por arriba (el usuario bajó), se queda visible.
          estado.primeraRevision = false;
        }
      },
      { threshold: 0, rootMargin: '0px 0px -6% 0px' }
    );

    estado.observador = observador;
    el._revelar = estado;
    observador.observe(el);
  },

  unmounted(el) {
    el._revelar?.observador?.disconnect();
    el._revelar?.animacion?.cancel();
    delete el._revelar;
  },
};
