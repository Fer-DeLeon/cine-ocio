import { Routes } from '@angular/router';
import { roleGuard } from '../services/role';
import { accesoGuard } from '../services/acceso';

export const routes: Routes = [
  {
    path: 'bienvenida',
    loadComponent: () => import('./components/bienvenida/bienvenida').then(m => m.BienvenidaComponent)
  },
  {
    path: 'home',
    loadComponent: () => import('./components/home/home.component').then(m => m.HomeComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'cartelera',
    loadComponent: () => import('./components/cartelera/cartelera.component').then(m => m.CarteleraComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'admin',
    loadComponent: () => import('./components/panel-admin/panel-admin').then(m => m.PanelAdminComponent),
    canActivate: [roleGuard],
    data: { permisos: ['cartelera', 'precios', 'candy', 'facturacion'] }
  },
  {
    path: 'admin/reporte-facturacion',
    loadComponent: () => import('./components/reporte-facturacion/reporte-facturacion').then(m => m.ReporteFacturacionComponent),
    canActivate: [roleGuard],
    data: { permisos: ['facturacion'] }
  },
  {
    path: 'admin/actividades',
    loadComponent: () => import('./components/panel-actividades/panel-actividades').then(m => m.PanelActividadesComponent),
    canActivate: [roleGuard],
    data: { soloAdmin: true }  
  },
  {
    path: 'admin/crear-pelicula',
    loadComponent: () => import('./components/crear-pelicula/crear-pelicula').then(m => m.CrearPeliculaComponent),
    canActivate: [roleGuard],
    data: { permisos: ['cartelera'] }
  },
  {
    path: 'admin/modificar-peliculas',
    loadComponent: () => import('./components/admin-peliculas/admin-peliculas').then(m => m.AdminPeliculasComponent),
    canActivate: [roleGuard],
    data: { permisos: ['cartelera'] }
  },
  {
    path: 'peliculas/:id',
    loadComponent: () => import('./components/pelicula-detalle/pelicula-detalle.component').then(m => m.PeliculaDetalleComponent),
    canActivate: [accesoGuard]
  },
    {
    path: 'login',
    loadComponent: () => import('./components/login/login').then(m => m.LoginComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'registro',
    loadComponent: () => import('./components/registro/registro').then(m => m.RegistroComponent),
    canActivate: [accesoGuard]
  },
    {
    path: 'perfil',
    loadComponent: () => import('./components/perfil/perfil.component').then(m => m.PerfilComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'sala-cine',
    loadComponent: () => import('./components/sala-cine/sala-cine.component').then(m => m.SalaCineComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'candy-bar',
    loadComponent: () => import('./components/candy-bar/candy-bar.component').then(m => m.CandyBarComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'admin/modificar-candy',
    loadComponent: () => import('./components/modificar-candy/modificar-candy').then(m => m.ModificarCandyComponent),
    canActivate: [roleGuard],
    data: { permisos: ['candy'] }
  },
  {
    path: 'supervisor',
    loadComponent: () => import('./components/panel-supervisor/panel-supervisor').then(m => m.PanelSupervisorComponent),
    canActivate: [roleGuard],
    data: { permisos: ['salas'] }
  },
  {
    path: 'resumen',
    loadComponent: () => import('./components/resumen-compra/resumen-compra').then(m => m.ResumenCompraComponent),
    canActivate: [accesoGuard]
  },
    {
    path: 'graficos/vistas',
    loadComponent: () => import('./components/graficos-admin/graficos-admin').then(m => m.GraficosAdminComponent),
    canActivate: [roleGuard],
    data: { permisos: ['facturacion'] }
  },
    {
    path: 'graficos/ventas',
    loadComponent: () => import('./components/graficos-admin/graficos-admin').then(m => m.GraficosAdminComponent),
    canActivate: [roleGuard],
    data: { permisos: ['facturacion'] }
  },
  {
    path: 'empleado/validar',
    loadComponent: () => import('./components/validador-entradas/validador-entradas').then(m => m.ValidadorEntradasComponent),
    canActivate: [roleGuard],
    data: { permisos: ['validar'] }
  },
  {
    path: 'proximamente',
    loadComponent: () => import('./components/proximamente/proximamente').then(m => m.ProximamenteComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'proponer',
    loadComponent: () => import('./components/proponer-pelicula/proponer-pelicula').then(m => m.ProponerPeliculaComponent),
    canActivate: [accesoGuard]
  },
  {
    path: 'admin/propuestas',
    loadComponent: () => import('./components/admin-propuestas/admin-propuestas').then(m => m.AdminPropuestasComponent),
    canActivate: [roleGuard],
    data: { permisos: ['cartelera'] }
  },
  {
    path: '',
    redirectTo: 'bienvenida',
    pathMatch: 'full'
  }
];