import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';

const CLAVE_TEMA = 'peluqueria.tema';
const TEMA_CLARO = 'claro';
const TEMA_OSCURO = 'oscuro';

function temaInicial() {
  if (typeof window === 'undefined') return TEMA_CLARO;

  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    if (guardado === TEMA_CLARO || guardado === TEMA_OSCURO) return guardado;
  } catch {
    // Sin acceso a localStorage: se usa la preferencia del sistema.
  }

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? TEMA_OSCURO : TEMA_CLARO;
}

export const useAlmacenTema = defineStore('tema', () => {
  const tema = ref(temaInicial());
  const esOscuro = computed(() => tema.value === TEMA_OSCURO);

  function aplicar(valor) {
    if (typeof document === 'undefined') return;

    const raiz = document.documentElement;
    if (valor === TEMA_OSCURO) {
      raiz.setAttribute('data-theme', 'dark');
    } else {
      raiz.removeAttribute('data-theme');
    }
    raiz.style.colorScheme = valor === TEMA_OSCURO ? 'dark' : 'light';
  }

  function guardar(valor) {
    try {
      window.localStorage.setItem(CLAVE_TEMA, valor);
    } catch {
      // Si el navegador bloquea el almacenamiento, el tema sigue funcionando en memoria.
    }
  }

  /** Alterna sol/luna y suaviza el cambio de colores de toda la interfaz. */
  function alternar() {
    const siguiente = esOscuro.value ? TEMA_CLARO : TEMA_OSCURO;
    const raiz = document.documentElement;

    if (typeof window !== 'undefined' && raiz) {
      raiz.classList.add('cambiando-tema');
      tema.value = siguiente;
      window.setTimeout(() => raiz.classList.remove('cambiando-tema'), 260);
    } else {
      tema.value = siguiente;
    }
  }

  watch(
    tema,
    (valor) => {
      aplicar(valor);
      guardar(valor);
    },
    { immediate: true }
  );

  return { tema, esOscuro, alternar, aplicar };
});
