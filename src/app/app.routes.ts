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
    path: 'admin/peliculas',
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
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  }
];