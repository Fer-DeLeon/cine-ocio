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
  edadUsuario = signal<number>(0);

  // Cálculos reactivos
  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());
  
  // Calculamos el 20% de descuento sobre el valor de las entradas si es su primera compra
  descuento = computed(() => {
    if (this.esPrimeraCompra()) {
      const porcentaje = this.supabase.descuentoGlobal() / 100; // Si es 20, lo hace 0.20. Si es 50, lo hace 0.50
      return (this.subtotalComunes() + this.subtotalVip()) * porcentaje;
    }
    return 0;
  });

  // Calculamos el descuento por edad
  descuentoPorEdad = computed(() => {
    // Si cumple la edad y el descuento es mayor a 0
    if (this.edadUsuario() >= this.supabase.edadMinima() && this.supabase.descuentoEdad() > 0) {
      const porcentaje = this.supabase.descuentoEdad() / 100;
      return (this.subtotalComunes() + this.subtotalVip()) * porcentaje;
    }
    return 0;
  });

  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  

  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  descuentoPreventa = computed(() => {
    const peli = this.carrito().pelicula;
    
    // Si la película existe y tiene fecha de estreno configurada
    if (peli && peli.fecha_estreno) {
      const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00');
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);

      // Si la fecha de estreno es mayor a HOY, le aplicamos el 30% OFF automáticamente
      if (fechaEstreno > hoy) {
        return (this.subtotalComunes() + this.subtotalVip()) * 0.30; 
      }
    }
    return 0;
  });

  // MODIFICAMOS el totalEntradas para que también reste la preventa
  totalEntradas = computed(() => 
    this.subtotalComunes() + this.subtotalVip() - this.descuento() - this.descuentoPorEdad() - this.descuentoPreventa()
  );

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, dia: '', formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 5000, entradasVip: 0, precioVip: 7000, candy: [], esPreventa: false
    });
    this.router.navigate(['/cartelera']);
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

  async ngOnInit() {
    await this.supabase.cargarConfiguraciones(); 
    
    const sesion = await this.supabase.obtenerSesion();
    if (sesion?.user?.id) {
      this.usuarioLogueadoId.set(sesion.user.id);
      
      const primera = await this.supabase.verificarPrimeraCompra(sesion.user.id);
      this.esPrimeraCompra.set(primera);

      // Traemos el perfil para saber la fecha de nacimiento
      const perfil = await this.supabase.getPerfilUsuario(sesion.user.id);
      if (perfil && perfil.fecha_nacimiento) {
        // Cálculo matemático de la edad exacta
        const hoy = new Date();
        const fechaNac = new Date(perfil.fecha_nacimiento);
        let edad = hoy.getFullYear() - fechaNac.getFullYear();
        const mes = hoy.getMonth() - fechaNac.getMonth();
        
        // Si todavía no cumplió años este año, le restamos 1
        if (mes < 0 || (mes === 0 && hoy.getDate() < fechaNac.getDate())) {
          edad--;
        }
        this.edadUsuario.set(edad); // Guardamos la edad en la Signal
      }
    }
  }

  async finalizarCompra() {
    this.procesandoCompra.set(true);

    const datosBD = {
      pelicula: this.carrito().pelicula?.titulo || 'Desconocida',
      total: this.totalGeneral(), // Guardamos el valor real de los tickets para reembolsar bien si cancelan
      usado: false,
      estado: 'activo', // Guardamos como activo explícitamente
      usuario_id: this.usuarioLogueadoId(),
      fecha_funcion: this.carrito().dia,  
      horario: this.carrito().horario    
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    if (idGenerado) {
      this.ticketGeneradoId.set(idGenerado);

      // --- LÓGICA DE PUNTOS ---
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
}