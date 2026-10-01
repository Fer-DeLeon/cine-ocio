import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service'; // <-- Importamos nuestro servicio de alertas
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
  alerta = inject(AlertaService); // <-- Lo inyectamos para usarlo en toda la clase

  carrito = this.supabase.carrito;
  
  // Variables del usuario
  usuarioLogueadoId = signal<string | null>(null);
  esPrimeraCompra = signal<boolean>(false);
  edadUsuario = signal<number>(0);
  
  // Variables de Fidelización
  puntosUsuario = signal<number>(0);
  creditoUsuario = signal<number>(0);
  usarBilletera = signal<boolean>(false);
  creditoAUsarInput = signal<number>(0);
  
  // Array para guardar múltiples opciones de canje
  itemsCanjeados = signal<any[]>([]);

  // Cálculos reactivos base
  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  
  descuento = computed(() => {
    if (this.esPrimeraCompra()) {
      return (this.subtotalComunes() + this.subtotalVip()) * (this.supabase.descuentoGlobal() / 100);
    }
    return 0;
  });

  descuentoPorEdad = computed(() => {
    if (this.edadUsuario() >= this.supabase.edadMinima() && this.supabase.descuentoEdad() > 0) {
      return (this.subtotalComunes() + this.subtotalVip()) * (this.supabase.descuentoEdad() / 100);
    }
    return 0;
  });

  descuentoPreventa = computed(() => {
    const peli = this.carrito().pelicula;
    if (peli && peli.fecha_estreno) {
      const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00');
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      if (fechaEstreno > hoy) {
        return (this.subtotalComunes() + this.subtotalVip()) * 0.30; 
      }
    }
    return 0;
  });

  totalEntradas = computed(() => 
    this.subtotalComunes() + this.subtotalVip() - this.descuento() - this.descuentoPorEdad() - this.descuentoPreventa()
  );

  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());

  // --- LÓGICA DE BILLETERA ---
  
  // Genera dinámicamente las opciones de canje leyendo los puntos reales
  opcionesCanje = computed(() => {
    const opciones = [];
    if (this.carrito().entradasComunes > 0) {
      opciones.push({ 
        id: 'e_comun', 
        nombre: '1 Entrada Común', 
        puntos: this.supabase.obtenerPuntosDeEntrada('comun'), 
        descuentoPesos: this.carrito().precioComun 
      });
    }
    if (this.carrito().entradasVip > 0) {
      opciones.push({ 
        id: 'e_vip', 
        nombre: '1 Entrada VIP', 
        puntos: this.supabase.obtenerPuntosDeEntrada('vip'), 
        descuentoPesos: this.carrito().precioVip 
      });
    }
    this.carrito().candy.forEach(item => {
       opciones.push({ 
         id: `c_${item.id}`, 
         nombre: `1 ${item.nombre}`, 
         puntos: item.puntos || 150, 
         descuentoPesos: item.precio 
       });
    });
    return opciones;
  });

  // Suma total de puntos y descuentos en base al arreglo de canjes
  puntosUsadosTotal = computed(() => this.itemsCanjeados().reduce((total, item) => total + item.puntos, 0));
  descuentoPorPuntos = computed(() => this.itemsCanjeados().reduce((total, item) => total + item.descuentoPesos, 0));

  creditoAplicado = computed(() => {
    let aplicar = this.creditoAUsarInput();
    if (aplicar > this.creditoUsuario()) aplicar = this.creditoUsuario(); 
    if (aplicar < 0) aplicar = 0;
    
    const restanteAPagar = this.totalGeneral() - this.descuentoPorPuntos();
    if (aplicar > restanteAPagar) aplicar = restanteAPagar;
    
    return aplicar;
  });

  totalAPagarFinal = computed(() => {
    let total = this.totalGeneral() - this.descuentoPorPuntos() - this.creditoAplicado();
    return total > 0 ? total : 0;
  });

  // --- EVENTOS DEL HTML ---
  
  // Agregar canjes a la lista
  seleccionarCanje(event: any) {
    const idSeleccionado = event.target.value;
    if (!idSeleccionado) return;

    const opcion = this.opcionesCanje().find(o => o.id === idSeleccionado);
    if (!opcion) return;

    const yaExiste = this.itemsCanjeados().find(i => i.id === opcion.id);
    if (yaExiste) {
      // REEMPLAZO ALERTA 1
      this.alerta.mostrar("Ya agregaste este beneficio. Si tenés más de este producto, pronto dejaremos agregar cantidades.", "info");
      event.target.value = ""; 
      return;
    }

    if ((this.puntosUsadosTotal() + opcion.puntos) > this.puntosUsuario()) {
      // REEMPLAZO ALERTA 2
      this.alerta.mostrar("No tenés puntos suficientes para agregar este canje.", "error");
      event.target.value = ""; 
      return;
    }

    this.itemsCanjeados.update(items => [...items, opcion]);
    event.target.value = ""; 
  }

  // Quitar canje
  removerCanje(id: string) {
    this.itemsCanjeados.update(items => items.filter(item => item.id !== id));
  }

  actualizarCredito(event: any) {
    const valor = Number(event.target.value) || 0;
    this.creditoAUsarInput.set(valor);
  }

  // --- FLUJO DE COMPRA ---
  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, dia: '', formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 5000, entradasVip: 0, precioVip: 7000, candy: [], esPreventa: false
    });
    this.router.navigate(['/home']);
  }

  descargarPDF() {
    const elementoParaConvertir = document.querySelector('.ticket-imprimible') as HTMLElement;
    if (!elementoParaConvertir) return;

    const opcionesPdf: any = {
      margin: 10,
      filename: `Entrada_${this.carrito().pelicula.titulo}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opcionesPdf).from(elementoParaConvertir).save().then(() => {
      // REEMPLAZO ALERTA 3
      this.alerta.mostrar('¡Compra finalizada! Tu entrada se descargó en PDF.', 'exito');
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

      const perfil = await this.supabase.getPerfilUsuario(sesion.user.id);
      if (perfil) {
        this.puntosUsuario.set(perfil.puntos || 0);
        this.creditoUsuario.set(perfil.credito || 0);

        if (perfil.fecha_nacimiento) {
          const hoy = new Date();
          const fechaNac = new Date(perfil.fecha_nacimiento);
          let edad = hoy.getFullYear() - fechaNac.getFullYear();
          const mes = hoy.getMonth() - fechaNac.getMonth();
          if (mes < 0 || (mes === 0 && hoy.getDate() < fechaNac.getDate())) {
            edad--;
          }
          this.edadUsuario.set(edad); 
        }
      }
    }
  }

  async finalizarCompra() {
    this.procesandoCompra.set(true);

    const datosBD = {
      pelicula: this.carrito().pelicula?.titulo || 'Desconocida',
      total: this.totalAPagarFinal(), 
      usado: false,
      estado: 'activo',
      usuario_id: this.usuarioLogueadoId(),
      fecha_funcion: this.carrito().dia,  
      horario: this.carrito().horario,
      candy: this.carrito().candy    
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    if (idGenerado) {
      this.ticketGeneradoId.set(idGenerado);

      // --- PROCESAMIENTO DE FIDELIZACIÓN ---
      if (this.usuarioLogueadoId()) {
        const uid = this.usuarioLogueadoId()!;
        
        // 1. Usamos la nueva suma total de puntos gastados
        const puntosGastados = this.puntosUsadosTotal();
        const creditoGastado = this.creditoAplicado();
        
        if (puntosGastados > 0 || creditoGastado > 0) {
          await this.supabase.descontarSaldos(uid, puntosGastados, creditoGastado);
        }

        // 2. Guardamos en el historial CADA ítem que canjeó
        if (this.itemsCanjeados().length > 0) {
          for (let item of this.itemsCanjeados()) {
            await this.supabase.registrarHistorialPuntos(uid, 'canjeado', item.puntos, `Canje por ${item.nombre}`);
          }
        }

        // 3. Le sumamos los puntos nuevos por lo que SÍ pagó
        const totalPagadoEnPesos = this.totalAPagarFinal();
        if (totalPagadoEnPesos > 0) {
          await this.supabase.sumarPuntosUsuario(uid, totalPagadoEnPesos);
          await this.supabase.registrarHistorialPuntos(uid, 'ganado', totalPagadoEnPesos, `Suma por compra de entradas (${datosBD.pelicula})`);
        }
      }

      setTimeout(() => {
        this.descargarPDF();
      }, 1000);
    } else {
      // REEMPLAZO ALERTA 4
      this.alerta.mostrar('Hubo un error al procesar el pago.', 'error');
      this.procesandoCompra.set(false);
    }
  }
}