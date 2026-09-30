// app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./components/home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'cartelera',
    loadComponent: () => import('./components/cartelera/cartelera.component').then(m => m.CarteleraComponent)
  },
  {
    path: 'admin', // Esta será la ruta principal de tu panel
    loadComponent: () => import('./components/panel-admin/panel-admin').then(m => m.PanelAdminComponent)
  },
  {
    path: 'admin/modificar-peliculas', // Renombramos la ruta para que tenga sentido
    loadComponent: () => import('./components/admin-peliculas/admin-peliculas').then(m => m.AdminPeliculasComponent)
  },
  {
    path: 'peliculas/:id',
    loadComponent: () => import('./components/pelicula-detalle/pelicula-detalle.component').then(m => m.PeliculaDetalleComponent)
  },
    {
    path: 'login',
    loadComponent: () => import('./components/login/login').then(m => m.LoginComponent)
  },
  {
    path: 'registro',
    loadComponent: () => import('./components/registro/registro').then(m => m.RegistroComponent)
  },
    {
    path: 'perfil',
    loadComponent: () => import('./components/perfil/perfil.component').then(m => m.PerfilComponent)
  },
  {
    path: 'sala-cine',
    loadComponent: () => import('./components/sala-cine/sala-cine.component').then(m => m.SalaCineComponent)
  },
  {
    path: 'candy-bar',
    loadComponent: () => import('./components/candy-bar/candy-bar.component').then(m => m.CandyBarComponent)
  },
  {
    path: 'admin/modificar-candy',
    loadComponent: () => import('./components/modificar-candy/modificar-candy').then(m => m.ModificarCandyComponent)
  },
  {
    path: 'resumen',
    // Asegurate de que la ruta del import coincida con la carpeta donde creaste el componente
    loadComponent: () => import('./components/resumen-compra/resumen-compra').then(m => m.ResumenCompraComponent)
  },
    {
    path: 'graficos/vistas',
    // Asegurate de que la ruta del import coincida con la carpeta donde creaste el componente
    loadComponent: () => import('./components/graficos-admin/graficos-admin').then(m => m.GraficosAdminComponent)
  },
    {
    path: 'graficos/ventas',
    // Asegurate de que la ruta del import coincida con la carpeta donde creaste el componente
    loadComponent: () => import('./components/graficos-admin/graficos-admin').then(m => m.GraficosAdminComponent)
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  }
];