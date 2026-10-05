import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { Location, CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase';
import { Router } from '@angular/router'; 

interface ProductoCandy {
  id: number;
  nombre: string;
  categoria: 'Bebidas' | 'Pochoclos' | 'Combos';
  tamano?: 'Chico' | 'Mediano' | 'Grande';
  precio: number;
  imagen: string;
  cantidad: number;
}

@Component({
  selector: 'app-candy-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './candy-bar.component.html',
  styleUrl: './candy-bar.component.css'
})
export class CandyBarComponent implements OnInit {
  supabase = inject(SupabaseService);
  router = inject(Router);
  cdr = inject(ChangeDetectorRef);
  location = inject(Location);
  
  productos: ProductoCandy[] = [];
  categoriaActiva: string = 'GENERAL'; 
  categorias: string[] = ['GENERAL', 'COMBOS', 'POCHOCLOS', 'BEBIDAS'];
  
  paginaActual: number = 1;
  itemsPorPagina: number = 8; 
  productosFiltrados: ProductoCandy[] = [];
  productosPaginados: ProductoCandy[] = [];

  async ngOnInit() {
    const datosBD = await this.supabase.getProductosCandy();
    if (datosBD) {
      this.productos = datosBD.map((prod: any) => ({
        ...prod,
        cantidad: 0 
      }));

      this.filtrarPorCategoria('GENERAL');
    }
    this.cdr.detectChanges();
  }

  filtrarPorCategoria(categoria: string) {
    this.categoriaActiva = categoria;
    this.paginaActual = 1; 
    
    if (categoria === 'GENERAL') { //si es general traemos todos los productos.
      this.productosFiltrados = [...this.productos];
    } else {
      this.productosFiltrados = this.productos.filter(
        p => p.categoria.toUpperCase() === categoria.toUpperCase()
      );
    }
    
    this.actualizarPaginacion();
  }

  actualizarPaginacion() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    this.productosPaginados = this.productosFiltrados.slice(inicio, fin);
  }

  cambiarPagina(incremento: number) {
    const totalPaginas = Math.ceil(this.productosFiltrados.length / this.itemsPorPagina);
    const nuevaPagina = this.paginaActual + incremento;
    
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.actualizarPaginacion();
    }
  }

  agregarAlCarrito(producto: ProductoCandy) {
    producto.cantidad = 1;
  }

  modificarCantidad(producto: ProductoCandy, incremento: number) {
    producto.cantidad += incremento;
    if (producto.cantidad < 0) {
      producto.cantidad = 0;
    }
  }
  
  irAlResumen() {
    const candySeleccionado = this.productos.filter(p => p.cantidad > 0); //guardo productos que la cantidad es >0.

    this.supabase.carrito.update(estadoActual => ({
      ...estadoActual,
      candy: candySeleccionado
    }));

    this.router.navigate(['/resumen']); 
  }

  volver() {
    this.location.back();
  }

}