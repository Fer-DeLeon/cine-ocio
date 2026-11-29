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
  subtotalEntradas = computed(() => this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca());

  esCombo = computed(() => this.carrito().candy.some(c => c.id === 'combo_destacado_1'));

  // Preventa
  enPreventa = computed(() => {
    const peli = this.carrito().pelicula;
    if (!peli?.fecha_estreno) return false;
    const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00');
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return fechaEstreno > hoy;
  });

  porcentajePreventa = computed(() => {
    if (!this.enPreventa() || this.esCombo()) return 0;   // el combo ya tiene precio fijo
    const pct = Number(this.carrito().pelicula?.descuento_preventa) || 0;
    return Math.min(Math.max(pct, 0), 100);
  });

  descuentoPreventa = computed(() => Math.round(this.subtotalEntradas() * this.porcentajePreventa() / 100));

  // Combo destacado
  descuentoComboDestacado = computed(() => this.esCombo() ? this.subtotalEntradas() : 0);

  totalEntradasSinCupones = computed(() =>
    Math.max(this.subtotalEntradas() - this.descuentoPreventa() - this.descuentoComboDestacado(), 0)
  );

  // Cupones
  descuento = computed(() => {
    if (!this.esPrimeraCompra()) return 0;
    return Math.round(this.totalEntradasSinCupones() * this.supabase.descuentoGlobal() / 100);
  });

  descuentoPorEdad = computed(() => {
    if (this.edadUsuario() >= this.supabase.edadMinima() && this.supabase.descuentoEdad() > 0) {
      return Math.round(this.totalEntradasSinCupones() * this.supabase.descuentoEdad() / 100);
    }
    return 0;
  });

  // Total de entradas 
  totalEntradas = computed(() => {
    if (this.esSoloCandy()) return 0;   // compra de solo candy: no hay entradas
    return Math.max(this.totalEntradasSinCupones() - this.descuento() - this.descuentoPorEdad(), 0);
  });

  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());


  private precioRealEntrada(precioLista: number): number {
    const conPreventa = precioLista * (1 - this.porcentajePreventa() / 100);
    const base = this.totalEntradasSinCupones();
    const factorCupones = base > 0 ? this.totalEntradas() / base : 0;
    return Math.round(conPreventa * factorCupones);
  }

  opcionesCanje = computed(() => {
    const opciones: { id: string, nombre: string, puntos: number, descuentoPesos: number, maximo: number }[] = [];
    const puedeCanjearEntradas = !this.esCombo() && !this.esSoloCandy();   // en el combo las entradas ya están incluidas
    if (puedeCanjearEntradas && this.carrito().entradasComunes > 0) {
      opciones.push({
        id: 'e_comun',
        nombre: 'Entrada Común',
        puntos: this.supabase.obtenerPuntosDeEntrada('comun'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioComun),
        maximo: this.carrito().entradasComunes
      });
    }
    if (puedeCanjearEntradas && this.carrito().entradasVip > 0) {
      opciones.push({
        id: 'e_vip',
        nombre: 'Entrada VIP',
        puntos: this.supabase.obtenerPuntosDeEntrada('vip'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioVip),
        maximo: this.carrito().entradasVip
      });
    }
    if (puedeCanjearEntradas && this.carrito().entradasDisca > 0) {
      opciones.push({
        id: 'e_disca',
        nombre: 'Entrada Discapacitado',
        puntos: this.supabase.obtenerPuntosDeEntrada('disca'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioDisca),
        maximo: this.carrito().entradasDisca
      });
    }
    this.carrito().candy.forEach(item => {
      opciones.push({
        id: `c_${item.id}`,
        nombre: item.nombre,
        puntos: item.puntos || 150,
        descuentoPesos: item.precio,
        maximo: item.cantidad || 1
      });
    });
    return opciones;
  });

  cantidadCanjeada(id: string): number {
    return this.itemsCanjeados().filter(i => i.id === id).length;
  }

  puedeAgregarCanje(opcion: { id: string, puntos: number, maximo: number }): boolean {
    return this.cantidadCanjeada(opcion.id) < opcion.maximo &&
           this.puntosUsadosTotal() + opcion.puntos <= this.puntosUsuario();
  }

  canjesAgrupados = computed(() => {
    const grupos: { id: string, nombre: string, cantidad: number, puntos: number }[] = [];
    for (const item of this.itemsCanjeados()) {
      const grupo = grupos.find(g => g.id === item.id);
      if (grupo) { grupo.cantidad++; grupo.puntos += item.puntos; }
      else grupos.push({ id: item.id, nombre: item.nombre, cantidad: 1, puntos: item.puntos });
    }
    return grupos;
  });

  puntosUsadosTotal = computed(() => this.usarBilletera() ? this.itemsCanjeados().reduce((total, item) => total + item.puntos, 0) : 0);
  descuentoPorPuntos = computed(() => this.usarBilletera() ? this.itemsCanjeados().reduce((total, item) => total + item.descuentoPesos, 0) : 0);

 
  maxCredito = computed(() => {
    const restanteAPagar = Math.max(this.totalGeneral() - this.descuentoPorPuntos(), 0);
    return Math.min(this.creditoUsuario(), restanteAPagar);
  });

  creditoAplicado = computed(() => {
    if (!this.usarBilletera()) return 0;
    return Math.min(Math.max(this.creditoAUsarInput(), 0), this.maxCredito());
  });

  totalAPagarFinal = computed(() => {
    let total = this.totalGeneral() - this.descuentoPorPuntos() - this.creditoAplicado();
    return total > 0 ? total : 0;
  });

  elegirBilletera(usar: boolean) {
    this.usarBilletera.set(usar);
    if (!usar) {
      this.itemsCanjeados.set([]);
      this.creditoAUsarInput.set(0);
    }
  }

  seleccionarCanje(event: any) {
    const idSeleccionado = event.target.value;
    event.target.value = '';
    if (!idSeleccionado) return;

    const opcion = this.opcionesCanje().find(o => o.id === idSeleccionado);
    if (!opcion) return;

    if (this.cantidadCanjeada(opcion.id) >= opcion.maximo) {
      this.alerta.mostrar(`Ya canjeaste todas las unidades de "${opcion.nombre}" que estás comprando (${opcion.maximo}).`, 'info');
      return;
    }
    if (this.puntosUsadosTotal() + opcion.puntos > this.puntosUsuario()) {
      this.alerta.mostrar('No tenés puntos suficientes para agregar este canje.', 'error');
      return;
    }

    this.itemsCanjeados.update(items => [...items, opcion]);
    this.ajustarCreditoAlMaximo();
  }

  removerCanje(id: string) {
    this.itemsCanjeados.update(items => {
      const indice = items.map(i => i.id).lastIndexOf(id);
      return indice === -1 ? items : items.filter((_, i) => i !== indice);
    });
  }

  actualizarCredito(event: any) {
    let valor = Math.floor(Number(event.target.value) || 0);
    if (valor < 0) valor = 0;
    if (valor > this.maxCredito()) valor = this.maxCredito();
    this.creditoAUsarInput.set(valor);
    event.target.value = valor;   // si escribió de más, el campo muestra el máximo permitido
  }

  usarCreditoMaximo() {
    this.creditoAUsarInput.set(this.maxCredito());
  }

  private ajustarCreditoAlMaximo() {
    if (this.creditoAUsarInput() > this.maxCredito()) {
      this.creditoAUsarInput.set(this.maxCredito());
    }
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
      filename: this.esSoloCandy() ? 'Retiro_de_candy.pdf' : `Entrada_${this.carrito().pelicula?.titulo}.pdf`,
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

  /** Compra de SOLO candy */
  esSoloCandy = computed(() => {
    const c = this.carrito();
    const sinEntradas = !c.pelicula || !c.asientosSeleccionados || c.asientosSeleccionados.length === 0;
    return sinEntradas && c.candy.length > 0;
  });

  async finalizarCompra() {

    const carritoGuardado = this.carrito();
    const soloCandy = this.esSoloCandy();
    const compraDeEntradasCompleta = !!carritoGuardado.pelicula && !!carritoGuardado.dia && !!carritoGuardado.horario &&
      !!carritoGuardado.asientosSeleccionados && carritoGuardado.asientosSeleccionados.length > 0;

    if (!soloCandy && !compraDeEntradasCompleta) {
      this.alerta.mostrar('La sesión de compra expiró o los datos están incompletos. Por favor, iniciá el proceso nuevamente.', 'error');
      this.router.navigate(['/home']);
      return;
    }
    const pelicula = soloCandy ? null : carritoGuardado.pelicula;
    
   if (pelicula && (pelicula.restriccion_edad === '+13' || pelicula.restriccion_edad === '+18')) {
      const edadAviso = pelicula.restriccion_edad.replace('+', ''); 
      const confirmacion = await this.alerta.confirmar(`Esta película es apta para mayores de ${edadAviso} años. En caso de ser menor de esa edad, no podrás ingresar sin un adulto. ¿Deseás continuar con la compra?`);
      
      if (!confirmacion) {
        return; 
      }
    }
    this.procesandoCompra.set(true);

    const funcion = {
      pelicula: soloCandy ? this.supabase.TICKET_SOLO_CANDY : carritoGuardado.pelicula.titulo,
      dia: soloCandy ? '' : carritoGuardado.dia,
      horario: soloCandy ? '' : carritoGuardado.horario,
      sala: soloCandy ? '' : (carritoGuardado.sala || 'Sala 1')
    };
    const butacas: string[] = soloCandy ? [] : carritoGuardado.asientosSeleccionados;


    if (!soloCandy) {
      try {
        await this.supabase.ocuparAsientos(funcion, butacas);
      } catch (error: any) {
        this.procesandoCompra.set(false);
        if (error?.code === '23505') {
          this.alerta.mostrar('Una o más de las butacas que elegiste acaban de ser compradas por otra persona. Por favor, elegí otras.', 'error');
          this.router.navigate(['/sala-cine']);
        } else {
          console.error('Error al reservar las butacas:', error);
          this.alerta.mostrar('No se pudieron reservar las butacas. Intentá nuevamente.', 'error');
        }
        return;
      }
    }

    // creamos el ticket.
    const logueado = !!this.usuarioLogueadoId();
    const datosBD = {
      pelicula: funcion.pelicula,
      total: this.totalAPagarFinal(),
      credito_usado: logueado ? this.creditoAplicado() : 0,
      puntos_usados: logueado ? this.puntosUsadosTotal() : 0,
      usado: false,
      estado: 'activo',
      usuario_id: this.usuarioLogueadoId(),
      fecha_funcion: soloCandy ? null : funcion.dia,   // solo candy: sin función
      horario: soloCandy ? null : funcion.horario,
      candy: carritoGuardado.candy,
      sala: soloCandy ? null : funcion.sala,
      butacas: soloCandy ? null : butacas.join(', ')
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    // Si el ticket falla, devolvemos las butacas
    if (!idGenerado) {
      if (!soloCandy) await this.supabase.liberarAsientos(funcion, butacas);
      this.alerta.mostrar('Hubo un error al procesar el pago.', 'error');
      this.procesandoCompra.set(false);
      return;
    }

    // Si venía de la lista de espera, marcamos su turno como usado.
    if (!soloCandy) {
      try {
        await this.supabase.Sup.from('lista_espera')
          .update({ estado: 'comprado' })
          .eq('usuario_id', this.usuarioLogueadoId())
          .eq('pelicula', funcion.pelicula)
          .eq('dia', funcion.dia)
          .eq('horario', funcion.horario)
          .eq('sala', funcion.sala)
          .eq('estado', 'notificado');
      } catch (error) {
        console.error('Error actualizando la lista de espera:', error);
      }
    }

    this.ticketGeneradoId.set(idGenerado);
    if (this.usuarioLogueadoId()) {
      const uid = this.usuarioLogueadoId()!;
      const puntosGastados = this.puntosUsadosTotal();
      const creditoGastado = this.creditoAplicado();
      
      if (puntosGastados > 0 || creditoGastado > 0) {
        await this.supabase.descontarSaldos(uid, puntosGastados, creditoGastado);
      }

      if (puntosGastados > 0) {
        for (let item of this.itemsCanjeados()) {
          await this.supabase.registrarHistorialPuntos(uid, 'canjeado', item.puntos, `Canje por ${item.nombre}`);
        }
      }

      const totalPagadoEnPesos = this.totalAPagarFinal();
      if (totalPagadoEnPesos > 0) {
        const descripcion = soloCandy ? 'Suma por compra de candy' : `Suma por compra de entradas (${datosBD.pelicula})`;
        await this.supabase.sumarPuntosUsuario(uid, totalPagadoEnPesos);
        await this.supabase.registrarHistorialPuntos(uid, 'ganado', totalPagadoEnPesos, descripcion);
      }
    }
    this.procesandoCompra.set(false);
  }
}
