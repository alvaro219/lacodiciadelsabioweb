import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'La Codicia del Sabio — Sistema de Rol de Mesa',
    loadComponent: () => import('./pages/home/home').then(m => m.Home)
  },
  {
    // Sin título fijo: lo pone la página con el nombre de la clase.
    path: 'clases/:id',
    loadComponent: () => import('./pages/class-detail/class-detail').then(m => m.ClassDetail)
  },
  {
    path: 'razas/:id',
    loadComponent: () => import('./pages/race-detail/race-detail').then(m => m.RaceDetail)
  },
  {
    path: 'que-es',
    title: '¿Qué es La Codicia del Sabio?',
    loadComponent: () => import('./pages/que-es/que-es').then(m => m.QueEs)
  },
  {
    path: 'condiciones',
    title: 'Condiciones — La Codicia del Sabio',
    loadComponent: () => import('./pages/conditions/conditions').then(m => m.Conditions)
  },
  {
    path: 'armas',
    title: 'Armas — La Codicia del Sabio',
    loadComponent: () => import('./pages/weapons/weapons').then(m => m.Weapons)
  },
  {
    path: 'mecanicas',
    title: 'Mecánicas — La Codicia del Sabio',
    loadComponent: () => import('./pages/mechanics/mechanics').then(m => m.Mechanics)
  },
  {
    path: 'bestiario',
    title: 'Bestiario — La Codicia del Sabio',
    loadComponent: () => import('./pages/bestiary/bestiary').then(m => m.Bestiary)
  },
  {
    path: 'accesorios',
    title: 'Accesorios — La Codicia del Sabio',
    loadComponent: () => import('./pages/accessories/accessories').then(m => m.Accessories)
  },
  {
    path: 'campanas',
    title: 'Campañas — La Codicia del Sabio',
    loadComponent: () => import('./pages/campaigns/campaigns').then(m => m.Campaigns)
  },
  {
    path: 'mundo',
    title: 'El mundo de Magna — La Codicia del Sabio',
    loadComponent: () => import('./pages/world/world').then(m => m.World)
  },
  {
    path: 'mundo/lore/:id',
    loadComponent: () => import('./pages/lore-entry/lore-entry').then(m => m.LoreEntry)
  },
  {
    path: 'mundo/paises/:id',
    loadComponent: () => import('./pages/country/country').then(m => m.Country)
  },
  {
    path: 'manuales',
    title: 'Manuales — La Codicia del Sabio',
    loadComponent: () => import('./pages/guides/guides').then(m => m.Guides)
  },
  {
    path: 'manuales/:id',
    title: 'Manuales — La Codicia del Sabio',
    loadComponent: () => import('./pages/guide-detail/guide-detail').then(m => m.GuideDetail)
  },
  {
    path: 'guias',
    redirectTo: 'manuales'
  },
  {
    path: 'guias/:id',
    redirectTo: 'manuales/:id'
  },
  {
    path: 'novedades',
    title: 'Novedades — La Codicia del Sabio',
    loadComponent: () => import('./pages/novedades/novedades').then(m => m.Novedades)
  },
  {
    path: 'novedades/:slug',
    loadComponent: () => import('./pages/novedad-detail/novedad-detail').then(m => m.NovedadDetail)
  },
  {
    path: 'admin/novedades',
    title: 'Admin Novedades — La Codicia del Sabio',
    loadComponent: () => import('./pages/admin/admin-novedades').then(m => m.AdminNovedades)
  },
  {
    path: 'eventos',
    title: 'Eventos — La Codicia del Sabio',
    loadComponent: () => import('./pages/eventos/eventos').then(m => m.Eventos)
  },
  {
    path: 'creaciones',
    title: 'Creaciones — La Codicia del Sabio',
    loadComponent: () => import('./pages/creaciones/creaciones').then(m => m.Creaciones)
  },
  {
    path: 'comunidad',
    redirectTo: 'creaciones'
  },
  {
    path: 'privacidad',
    title: 'Política de Privacidad — La Codicia del Sabio',
    loadComponent: () => import('./pages/privacy-policy/privacy-policy').then(m => m.PrivacyPolicy)
  },
  {
    path: 'eliminar-cuenta',
    title: 'Eliminar Cuenta — La Codicia del Sabio',
    loadComponent: () => import('./pages/delete-account/delete-account').then(m => m.DeleteAccount)
  },
  {
    path: 'admin',
    title: 'Admin — La Codicia del Sabio',
    loadComponent: () => import('./pages/admin/admin-events').then(m => m.AdminEvents)
  },
  {
    path: 'admin/alertas',
    title: 'Admin Alertas — La Codicia del Sabio',
    loadComponent: () => import('./pages/admin/admin-alertas').then(m => m.AdminAlertas)
  },
  {
    path: 'admin/creaciones',
    title: 'Admin Creaciones — La Codicia del Sabio',
    loadComponent: () => import('./pages/admin/admin-creaciones').then(m => m.AdminCreaciones)
  },
  {
    path: 'mis-creaciones',
    title: 'Mis Creaciones — La Codicia del Sabio',
    loadComponent: () => import('./pages/my-creations/my-creations').then(m => m.MyCreations)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
