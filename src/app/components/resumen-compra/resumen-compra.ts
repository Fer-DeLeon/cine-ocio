import { Component, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { QRCodeComponent } from 'angularx-qrcode'; // NUEVO
import html2pdf from 'html2pdf.js'; // NUEVO

@Component({
  selector: 'app-resumen-compra',
  standalone: true,
  imports: [CommonModule, RouterModule, QRCodeComponent], // Agregamos QRCodeComponent
  templateUrl: './resumen-compra.html',
  styleUrl: './resumen-compra.css'
})
export class ResumenCompraComponent {
  supabase = inject(SupabaseService);
  router = inject(Router);

  carrito = this.supabase.carrito;

  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  descuento = computed(() => 0); 
  totalEntradas = computed(() => this.subtotalComunes() + this.subtotalVip() - this.descuento());
  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());

  // NUEVAS VARIABLES PARA EL TICKET
  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 5000, entradasVip: 0, precioVip: 7000, candy: []
    });
    this.router.navigate(['/cartelera']);
  }

  async finalizarCompra() {
    this.procesandoCompra.set(true);

    // 1. Preparamos los datos básicos para la BD
    const datosBD = {
      pelicula: this.carrito().pelicula?.titulo || 'Desconocida',
      total: this.totalGeneral(),
      usado: false
    };

    // 2. Guardamos en Supabase y obtenemos el UUID
    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    if (idGenerado) {
      this.ticketGeneradoId.set(idGenerado); // Esto hace que el HTML del ticket aparezca

      // 3. Le damos 1 segundo a Angular para que dibuje el QR en pantalla antes de sacar la "foto" del PDF
      setTimeout(() => {
        this.descargarPDF();
      }, 1000);
    } else {
      alert('Hubo un error al procesar el pago.');
      this.procesandoCompra.set(false);
    }
  }

descargarPDF() {
    // 1. Agregamos 'as HTMLElement' para asegurarle a TypeScript que el elemento no es null
    const elementoParaConvertir = document.querySelector('.ticket-imprimible') as HTMLElement;
    
    // Si por alguna razón no lo encuentra, cortamos la ejecución para evitar fallos
    if (!elementoParaConvertir) {
      console.error('No se encontró el ticket en el HTML');
      return;
    }

    // 2. Le ponemos ': any' a las opciones para que no moleste con el tipado estricto de 'jpeg'
    const opcionesPdf: any = {
      margin: 10,
      filename: `Entrada_${this.carrito().pelicula.titulo}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opcionesPdf).from(elementoParaConvertir).save().then(() => {
      // Una vez descargado, limpiamos el carrito y volvemos al inicio
      alert('¡Compra finalizada! Tu entrada se descargó en PDF.');
      this.cancelarCompra(); 
    });
  }
}