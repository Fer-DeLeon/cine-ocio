import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router'; // Necesario si luego agregamos routerLinks

@Component({
  selector: 'app-resumen-compra',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './resumen-compra.html',
  styleUrl: './resumen-compra.css'
})
export class ResumenCompraComponent {
  // Por ahora dejamos la clase vacía. 
  // Más adelante acá recibiremos los datos del carrito (entradas y candy) para reemplazar los textos fijos.
}