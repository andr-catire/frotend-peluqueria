import { createRouter, createWebHistory } from 'vue-router';
import { useAlmacenAutenticacion } from '../almacenes/autenticacion.js';
import VistaEnConstruccion from '../vistas/VistaEnConstruccion.vue';
import VistaServiciosAdministracion from '../vistas/VistaServiciosAdministracion.vue';
import VistaPersonalAdministracion from '../vistas/VistaPersonalAdministracion.vue';
import VistaAsistenciaAdministracion from '../vistas/VistaAsistenciaAdministracion.vue';
import VistaSalud from '../vistas/VistaSalud.vue';
import VistaPerfil from '../vistas/VistaPerfil.vue';
import VistaLogin from '../vistas/VistaLogin.vue';
import VistaRegistro from '../vistas/VistaRegistro.vue';
import VistaServicios from '../vistas/VistaServicios.vue';
import VistaAgendar from '../vistas/VistaAgendar.vue';
import VistaVisitas from '../vistas/VistaVisitas.vue';
import VistaAgendaAdministracion from '../vistas/VistaAgendaAdministracion.vue';
import VistaAsistencia from '../vistas/VistaAsistencia.vue';
import VistaProduccionAdministracion from '../vistas/VistaProduccionAdministracion.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: VistaLogin,
    meta: { layout: 'auth', guestOnly: true, title: 'Iniciar sesión' },
  },
  {
    path: '/registro',
    name: 'registro',
    component: VistaRegistro,
    meta: { layout: 'auth', guestOnly: true, title: 'Crear cuenta' },
  },
  {
    path: '/',
    name: 'inicio',
    redirect: { name: 'servicios' },
  },
  {
    path: '/servicios',
    name: 'servicios',
    component: VistaServicios,
    meta: { layout: 'cliente', title: 'Servicios' },
  },
  {
    path: '/agendar',
    name: 'agendar',
    component: VistaAgendar,
    meta: {
      layout: 'cliente',
      requiresAuth: true,
      roles: ['CLIENTE', 'ADMIN'],
      title: 'Agendar cita',
    },
  },
  {
    path: '/visitas',
    name: 'visitas',
    component: VistaVisitas,
    meta: {
      layout: 'cliente',
      requiresAuth: true,
      roles: ['CLIENTE', 'ADMIN'],
      title: 'Visitas',
    },
  },
  {
    path: '/mis-citas',
    redirect: { name: 'visitas' },
  },
  {
    path: '/perfil',
    name: 'perfil',
    component: VistaPerfil,
    meta: {
      layout: 'cliente',
      requiresAuth: true,
      roles: ['CLIENTE'],
      title: 'Mi perfil',
    },
  },
  {
    path: '/admin',
    redirect: { name: 'admin-servicios' },
  },
  {
    path: '/admin/servicios',
    name: 'admin-servicios',
    component: VistaServiciosAdministracion,
    meta: { layout: 'admin', requiresAuth: true, roles: ['ADMIN'], title: 'Servicios' },
  },
  {
    path: '/admin/personal',
    name: 'admin-personal',
    component: VistaPersonalAdministracion,
    meta: { layout: 'admin', requiresAuth: true, roles: ['ADMIN'], title: 'Personal' },
  },
  {
    path: '/admin/agenda',
    name: 'admin-agenda',
    component: VistaAgendaAdministracion,
    meta: { layout: 'admin', requiresAuth: true, roles: ['ADMIN', 'PERSONAL'], title: 'Agenda' },
  },
  {
    path: '/admin/asistencia',
    name: 'admin-asistencia',
    component: VistaAsistenciaAdministracion,
    meta: { layout: 'admin', requiresAuth: true, roles: ['ADMIN'], title: 'Asistencia' },
  },
  {
    path: '/admin/produccion',
    name: 'admin-produccion',
    component: VistaProduccionAdministracion,
    meta: { layout: 'admin', requiresAuth: true, roles: ['ADMIN'], title: 'Productividad' },
  },
  {
    path: '/personal/asistencia',
    name: 'personal-asistencia',
    component: VistaAsistencia,
    meta: { layout: 'admin', requiresAuth: true, roles: ['PERSONAL'], title: 'Mi asistencia' },
  },
  {
    path: '/no-autorizado',
    name: 'no-autorizado',
    component: VistaEnConstruccion,
    meta: { layout: 'blank', title: 'Acceso restringido' },
  },
  {
    path: '/estado',
    name: 'estado',
    component: VistaSalud,
    meta: { layout: 'blank', title: 'Estado del backend' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'no-encontrado',
    component: VistaEnConstruccion,
    meta: { layout: 'blank', title: 'Página no encontrada' },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const auth = useAlmacenAutenticacion();

  if (to.meta.guestOnly && auth.estaAutenticado) {
    return auth.rutaInicio;
  }

  if (to.meta.requiresAuth && !auth.estaAutenticado) {
    return {
      name: 'login',
      query: { redirect: to.fullPath },
    };
  }

  if (to.meta.roles && !to.meta.roles.includes(auth.rol)) {
    return { name: 'no-autorizado' };
  }

  return true;
});

router.afterEach((to) => {
  const titulo = to.meta.title ? `${to.meta.title} · Peluquería` : 'Peluquería';
  document.title = titulo;
});

export default router;