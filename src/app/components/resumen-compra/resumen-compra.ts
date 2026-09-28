import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { QRCodeComponent } from 'angularx-qrcode';
import html2pdf from 'html2pdf.js';

@Component({
  selector: 'app-resumen-compra',
  standalone: true,
  imports: [CommonModule, RouterModule, QRCodeComponent],
  templateUrl: './resumen-compra.html',
  styleUrl: './resumen-compra.css'
})
export class ResumenCompraComponent implements OnInit {
  supabase = inject(SupabaseService);
  router = inject(Router);

  carrito = this.supabase.carrito;
  
  // Variables para la lógica del usuario
  usuarioLogueadoId = signal<string | null>(null);
  esPrimeraCompra = signal<boolean>(false);

  // Cálculos reactivos
  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  
  // Calculamos el 20% de descuento sobre el valor de las entradas si es su primera compra
  descuento = computed(() => {
    if (this.esPrimeraCompra()) {
      const porcentaje = this.supabase.descuentoGlobal() / 100; // Si es 20, lo hace 0.20. Si es 50, lo hace 0.50
      return (this.subtotalComunes() + this.subtotalVip()) * porcentaje;
    }
    return 0;
  });

  totalEntradas = computed(() => this.subtotalComunes() + this.subtotalVip() - this.descuento());
  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());

  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  async ngOnInit() {
    await this.supabase.cargarConfiguraciones(); // AGREGAR ESTA LÍNEA
    // Apenas carga el resumen, verificamos si hay sesión activa
    const sesion = await this.supabase.obtenerSesion();
    if (sesion?.user?.id) {
      this.usuarioLogueadoId.set(sesion.user.id);
      // Validamos si tiene compras anteriores
      const primera = await this.supabase.verificarPrimeraCompra(sesion.user.id);
      this.esPrimeraCompra.set(primera);
    }
  }

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, dia: '', formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 5000, entradasVip: 0, precioVip: 7000, candy: []
    });
    this.router.navigate(['/cartelera']);
  }

  async finalizarCompra() {
    this.procesandoCompra.set(true);

  const datosBD = {
      pelicula: this.carrito().pelicula?.titulo || 'Desconocida',
      total: this.totalGeneral(),
      usado: false,
      usuario_id: this.usuarioLogueadoId(),
      // --- AGREGAMOS LOS DATOS DE LA FUNCIÓN ---
      fecha_funcion: this.carrito().dia,  // O la propiedad donde guardes el día elegido
      horario: this.carrito().horario     // La hora seleccionada (ej: "18:30")
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    if (idGenerado) {
      this.ticketGeneradoId.set(idGenerado);

      // --- NUEVO LÓGICA DE PUNTOS ---
      // Si el usuario inició sesión, le sumamos el total gastado como puntos
      if (this.usuarioLogueadoId()) {
        await this.supabase.sumarPuntosUsuario(this.usuarioLogueadoId()!, this.totalGeneral());
      }
      // ------------------------------

      setTimeout(() => {
        this.descargarPDF();
      }, 1000);
    } else {
      alert('Hubo un error al procesar el pago.');
      this.procesandoCompra.set(false);
    }
  }

  descargarPDF() {
    const elementoParaConvertir = document.querySelector('.ticket-imprimible') as HTMLElement;
    
    if (!elementoParaConvertir) {
      console.error('No se encontró el ticket en el HTML');
      return;
    }

    const opcionesPdf: any = {
      margin: 10,
      filename: `Entrada_${this.carrito().pelicula.titulo}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opcionesPdf).from(elementoParaConvertir).save().then(() => {
      alert('¡Compra finalizada! Tu entrada se descargó en PDF.');
      this.cancelarCompra(); 
    });
  }
}