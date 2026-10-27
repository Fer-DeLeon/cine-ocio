import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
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
  alerta = inject(AlertaService);

  carrito = this.supabase.carrito;
  
  usuarioLogueadoId = signal<string | null>(null);
  esPrimeraCompra = signal<boolean>(false);
  edadUsuario = signal<number>(0);
  
  puntosUsuario = signal<number>(0);
  creditoUsuario = signal<number>(0);
  usarBilletera = signal<boolean>(false);
  creditoAUsarInput = signal<number>(0);
  
  itemsCanjeados = signal<any[]>([]);
  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  subtotalDisca = computed(() => (this.carrito().entradasDisca || 0) * (this.carrito().precioDisca || 0));

  descuento = computed(() => {
    if (this.esPrimeraCompra()) {
      return (this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca()) * (this.supabase.descuentoGlobal() / 100);
    }
    return 0;
  });

  descuentoPorEdad = computed(() => {
    if (this.edadUsuario() >= this.supabase.edadMinima() && this.supabase.descuentoEdad() > 0) {
      return (this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca()) * (this.supabase.descuentoEdad() / 100);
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
        const precioPrev = peli.precio_preventa || (this.supabase.precioComun() * 0.75);
        const costoNormal = this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca();
        const totalEntradas = this.carrito().entradasComunes + this.carrito().entradasVip + (this.carrito().entradasDisca || 0);
        const costoConPreventa = totalEntradas * precioPrev;
        
        return costoNormal - costoConPreventa; 
      }
    }
    return 0;
  });

  descuentoComboDestacado = computed(() => {
    const totalEntradas = this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca();
    const tieneCombo = this.carrito().candy.some(c => c.id === 'combo_destacado_1');
    
    if (tieneCombo) {
      return totalEntradas; 
    }
    return 0;
  });

  totalEntradas = computed(() => {
    let bruto = this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca();
    let final = bruto - this.descuentoComboDestacado();
    return final > 0 ? final : 0;
  });

  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  totalGeneral = computed(() => {
    const bruto = this.totalEntradas() + this.totalCandy();
    return bruto - this.descuento() - this.descuentoPorEdad() - this.descuentoPreventa();
  });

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
    if (this.carrito().entradasDisca > 0) {
      opciones.push({ 
        id: 'e_disca', 
        nombre: '1 Entrada Discapacitado', 
        puntos: this.supabase.obtenerPuntosDeEntrada('disca'), 
        descuentoPesos: this.carrito().precioDisca 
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

  seleccionarCanje(event: any) {
    const idSeleccionado = event.target.value;
    if (!idSeleccionado) return;

    const opcion = this.opcionesCanje().find(o => o.id === idSeleccionado);
    if (!opcion) return;

    const yaExiste = this.itemsCanjeados().find(i => i.id === opcion.id);
    if (yaExiste) {
      this.alerta.mostrar("Ya agregaste este beneficio. Si tenés más de este producto, pronto dejaremos agregar cantidades.", "info");
      event.target.value = ""; 
      return;
    }

    if ((this.puntosUsadosTotal() + opcion.puntos) > this.puntosUsuario()) {
      this.alerta.mostrar("No tenés puntos suficientes para agregar este canje.", "error");
      event.target.value = ""; 
      return;
    }

    this.itemsCanjeados.update(items => [...items, opcion]);
    event.target.value = ""; 
  }

  removerCanje(id: string) {
    this.itemsCanjeados.update(items => items.filter(item => item.id !== id));
  }

  actualizarCredito(event: any) {
    const valor = Number(event.target.value) || 0;
    this.creditoAUsarInput.set(valor);
  }

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, dia: '', formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 0, entradasVip: 0, precioVip: 0, entradasDisca: 0, precioDisca: 0, candy: [], esPreventa: false, asientosSeleccionados: []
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
      this.alerta.mostrar('¡Compra finalizada! Tu entrada se descargó en PDF.', 'exito');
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

    const carritoGuardado = this.carrito();
    if (!carritoGuardado.pelicula || !carritoGuardado.dia || !carritoGuardado.horario || !carritoGuardado.asientosSeleccionados || carritoGuardado.asientosSeleccionados.length === 0) {
      this.alerta.mostrar('La sesión de compra expiró o los datos están incompletos. Por favor, iniciá el proceso nuevamente.', 'error');
      this.router.navigate(['/home']);
      return;
    }
    const pelicula = carritoGuardado.pelicula;
    
   if (pelicula && (pelicula.restriccion_edad === '+13' || pelicula.restriccion_edad === '+18')) {
      const edadAviso = pelicula.restriccion_edad.replace('+', ''); 
      const confirmacion = await this.alerta.confirmar(`Esta película es apta para mayores de ${edadAviso} años. En caso de ser menor de esa edad, no podrás ingresar sin un adulto. ¿Deseás continuar con la compra?`);
      
      if (!confirmacion) {
        return; 
      }
    }
    this.procesandoCompra.set(true);

    const datosBD = {
      pelicula: carritoGuardado.pelicula.titulo,
      total: this.totalAPagarFinal(), 
      usado: false,
      estado: 'activo',
      usuario_id: this.usuarioLogueadoId(),
      fecha_funcion: carritoGuardado.dia,  
      horario: carritoGuardado.horario,
      candy: carritoGuardado.candy,
      sala: carritoGuardado.sala || 'Sala 1',
      butacas: carritoGuardado.asientosSeleccionados.join(', ')
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    if (idGenerado) {
      try {
        const compraAgrupada = {
          pelicula: carritoGuardado.pelicula.titulo,
          dia: carritoGuardado.dia,
          horario: carritoGuardado.horario,
          sala: carritoGuardado.sala || 'Sala 1',
          butaca_id: carritoGuardado.asientosSeleccionados.join(', ')
        };

        await this.supabase.ocuparAsientos([compraAgrupada]);

        await this.supabase.Sup.from('lista_espera')
          .update({ estado: 'comprado' })
          .eq('usuario_id', this.usuarioLogueadoId())
          .eq('pelicula', carritoGuardado.pelicula.titulo)
          .eq('dia', carritoGuardado.dia)
          .eq('horario', carritoGuardado.horario)
          .eq('sala', carritoGuardado.sala)
          .eq('estado', 'notificado');
          
      } catch (error) {
        console.error('Error al guardar las butacas:', error);
      }

      this.ticketGeneradoId.set(idGenerado);
      if (this.usuarioLogueadoId()) {
        const uid = this.usuarioLogueadoId()!;
        const puntosGastados = this.puntosUsadosTotal();
        const creditoGastado = this.creditoAplicado();
        
        if (puntosGastados > 0 || creditoGastado > 0) {
          await this.supabase.descontarSaldos(uid, puntosGastados, creditoGastado);
        }

        if (this.itemsCanjeados().length > 0) {
          for (let item of this.itemsCanjeados()) {
            await this.supabase.registrarHistorialPuntos(uid, 'canjeado', item.puntos, `Canje por ${item.nombre}`);
          }
        }

        const totalPagadoEnPesos = this.totalAPagarFinal();
        if (totalPagadoEnPesos > 0) {
          await this.supabase.sumarPuntosUsuario(uid, totalPagadoEnPesos);
          await this.supabase.registrarHistorialPuntos(uid, 'ganado', totalPagadoEnPesos, `Suma por compra de entradas (${datosBD.pelicula})`);
        }
      }
      this.procesandoCompra.set(false);

    } else {
      this.alerta.mostrar('Hubo un error al procesar el pago.', 'error');
      this.procesandoCompra.set(false);
    }
  }
}