import { Component, inject, signal, ViewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BrowserQRCodeReader, IScannerControls } from '@zxing/browser';
import { SupabaseService } from '../../../services/supabase';

@Component({
  selector: 'app-validador-entradas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './validador-entradas.html',
  styleUrl: './validador-entradas.css'
})
export class ValidadorEntradasComponent implements AfterViewInit, OnDestroy {
  supabase = inject(SupabaseService);

  codigoInput = signal<string>('');
  procesando = signal<boolean>(false);
  camaraActiva = signal<boolean>(false);
  errorCamara = signal<string | null>(null);

  camarasDisponibles = signal<MediaDeviceInfo[]>([]);
  deviceIdActual: string | undefined;

  estadoValidacion = signal<'exito' | 'error' | null>(null);
  mensajeValidacion = signal<string>('');
  ticketValidado = signal<any>(null);

  // Validación por separado: entrada (puerta de la sala) y candy (mostrador)
  validandoEntrada = signal<boolean>(false);
  validandoCandy = signal<boolean>(false);
  entradaValidadaAhora = signal<boolean>(false);   // true = se validó en esta pantalla (verde); false + usado = ya venía validada (rojo)
  candyValidadoAhora = signal<boolean>(false);
  errorAccion = signal<string>('');

  @ViewChild('inputCodigo') inputElemento!: ElementRef;
  @ViewChild('video') videoElemento!: ElementRef<HTMLVideoElement>;

  private reader = new BrowserQRCodeReader();
  private controls?: IScannerControls;
  private iniciando = false; // evita llamadas dobles

  ngAfterViewInit() {
    this.enfocarInput();
  }

  ngOnDestroy() {
    this.detenerCamara();
  }

  enfocarInput() {
    if (this.inputElemento && !this.camaraActiva()) {
      this.inputElemento.nativeElement.focus();
    }
  }

  async toggleCamara() {
    if (this.camaraActiva()) {
      this.detenerCamara();
    } else {
      await this.iniciarCamara();
    }
  }

  async iniciarCamara(deviceId?: string) {
    if (this.iniciando) return;
    this.iniciando = true;
    this.errorCamara.set(null);

    // Liberamos cualquier stream previo antes de pedir otro
    this.controls?.stop();
    this.controls = undefined;
    this.camaraActiva.set(true);

    try {
      const callback = (result: any) => {
        if (result) {
          this.detenerCamara();
          this.codigoInput.set(result.getText());
          this.procesarCodigo();
        }
      };

      const video = this.videoElemento.nativeElement;

      if (deviceId) {
        this.controls = await this.reader.decodeFromVideoDevice(deviceId, video, callback);
      } else {
        // Cámara trasera por defecto
        this.controls = await this.reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          video,
          callback
        );
      }

      const camaras = await BrowserQRCodeReader.listVideoInputDevices();
      this.camarasDisponibles.set(camaras);
    } catch (error: any) {
      this.camaraActiva.set(false);
      this.manejarErrorCamara(error);
    } finally {
      this.iniciando = false;
    }
  }

  detenerCamara() {
    this.controls?.stop();
    this.controls = undefined;
    this.camaraActiva.set(false);
    this.enfocarInput();
  }

  async cambiarCamara(event: Event) {
    const deviceId = (event.target as HTMLSelectElement).value;
    this.deviceIdActual = deviceId;
    await this.iniciarCamara(deviceId);
  }

  private manejarErrorCamara(error: any) {
    console.warn('Error de cámara:', error);
    switch (error?.name) {
      case 'NotAllowedError':
        this.errorCamara.set('Permiso denegado. Habilitá la cámara en el navegador.');
        break;
      case 'NotFoundError':
        this.errorCamara.set('No se encontró ninguna cámara.');
        break;
      case 'NotReadableError':
        this.errorCamara.set('La cámara no se pudo abrir (ocupada o bloqueada por el sistema).');
        break;
      default:
        this.errorCamara.set('No se pudo iniciar la cámara: ' + (error?.message ?? 'error desconocido'));
    }
  }

  async procesarCodigo() {
    const codigo = this.codigoInput().trim();
    if (!codigo) return;

    this.procesando.set(true);
    this.limpiarResultado();

    // Escanear solo BUSCA el ticket: la entrada y el candy se validan con sus botones
    const resultado = await this.supabase.buscarTicketParaValidar(codigo);

    if (resultado.exito) {
      this.estadoValidacion.set('exito');
      this.ticketValidado.set(resultado.ticket);
    } else {
      this.estadoValidacion.set('error');
    }

    this.mensajeValidacion.set(resultado.mensaje);
    this.codigoInput.set('');
    this.procesando.set(false);
    this.enfocarInput();
  }

  // ----- Estado del ticket mostrado -----

  get tieneCandy(): boolean {
    const candy = this.ticketValidado()?.candy;
    return Array.isArray(candy) && candy.length > 0;
  }

  get entradaUsada(): boolean {
    return this.ticketValidado()?.usado === true;
  }

  get candyEntregado(): boolean {
    return this.ticketValidado()?.candy_entregado === true;
  }

  /** true cuando no queda nada por validar (solo se muestra el botón OK). */
  get todoValidado(): boolean {
    return this.entradaUsada && (!this.tieneCandy || this.candyEntregado);
  }

  /** El ticket ya venía usado por completo al escanearlo (no se validó nada en esta pantalla). */
  get yaVeniaUsado(): boolean {
    return this.todoValidado && !this.entradaValidadaAhora() && !this.candyValidadoAhora();
  }

  /** Color de la tarjeta: rojo si hubo error o si el ticket ya venía usado por completo; verde si no. */
  get claseTarjeta(): 'exito' | 'error' {
    return this.estadoValidacion() === 'error' || this.yaVeniaUsado ? 'error' : 'exito';
  }

  get tituloTarjeta(): string {
    if (this.estadoValidacion() === 'error') return this.mensajeValidacion();
    if (this.yaVeniaUsado) return '¡ALERTA! Este ticket ya fue usado por completo.';
    if (this.todoValidado) return 'Todo validado correctamente.';
    return 'Ticket encontrado. Validá lo que corresponda.';
  }

  // ----- Acciones -----

  async validarEntrada() {
    const ticket = this.ticketValidado();
    if (!ticket || this.entradaUsada || this.validandoEntrada()) return;

    this.validandoEntrada.set(true);
    this.errorAccion.set('');
    const resultado = await this.supabase.validarEntrada(ticket.id);

    if (resultado.exito) {
      this.ticketValidado.set({ ...ticket, usado: true });
      this.entradaValidadaAhora.set(true);
    } else {
      this.errorAccion.set(resultado.mensaje);
    }
    this.validandoEntrada.set(false);
  }

  async validarCandy() {
    const ticket = this.ticketValidado();
    if (!ticket || this.candyEntregado || this.validandoCandy()) return;

    this.validandoCandy.set(true);
    this.errorAccion.set('');
    const resultado = await this.supabase.validarCandy(ticket.id);

    if (resultado.exito) {
      this.ticketValidado.set({ ...this.ticketValidado(), candy_entregado: true });
      this.candyValidadoAhora.set(true);
    } else {
      this.errorAccion.set(resultado.mensaje);
    }
    this.validandoCandy.set(false);
  }

  private limpiarResultado() {
    this.estadoValidacion.set(null);
    this.ticketValidado.set(null);
    this.mensajeValidacion.set('');
    this.entradaValidadaAhora.set(false);
    this.candyValidadoAhora.set(false);
    this.errorAccion.set('');
  }

  reiniciarValidador() {
    this.limpiarResultado();
    this.codigoInput.set('');
    this.enfocarInput(); 
  }
}