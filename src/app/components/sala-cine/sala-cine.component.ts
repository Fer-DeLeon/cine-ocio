import { Component, OnInit, signal, inject } from '@angular/core'; // <-- Sumamos inject aquí
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router'; 

interface Butaca {
  id: string;
  fila: string;
  numero: number;
  tipo: 'normal' | 'vip' | 'accesible';
  estado: 'disponible' | 'ocupada' | 'seleccionada';
}

interface FilaMapa {
  letra: string;
  izquierda: Butaca[];
  centro: Butaca[];
  derecha: Butaca[];
}

@Component({
  selector: 'app-sala-cine',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sala-cine.component.html',
  styleUrl: './sala-cine.component.css'
})
export class SalaCineComponent implements OnInit {
  // Dejamos un solo bloque de variables y el router
  butacasSeleccionadas = signal<Butaca[]>([]);
  mapaDelCine: FilaMapa[] = [];
  tieneButacaVip = false;
  router = inject(Router);

  // <-- BORRAMOS EL BLOQUE REPETIDO QUE ESTABA ACÁ

  ngOnInit() {
    this.generarMapa();
  }

  generarMapa() {
    const letras = 'ABCDEFGHIJKLMNOPQRST'.split('');
    let numeroButacaGlobal = 1;

    this.mapaDelCine = letras.map(letra => {
      let cantIzq = 4, cantCentro = 20, cantDer = 4;
      let tipoButaca: 'normal' | 'vip' | 'accesible' = 'normal';

      // Configuración filas J y K para personas con discapacidad[cite: 8, 9]
      if (letra === 'J' || letra === 'K') {
        cantIzq = 2;
        cantCentro = 10;
        cantDer = 2;
        tipoButaca = 'accesible';
      }
      
      // Configuración últimas 3 filas (R, S, T) como VIP[cite: 8, 9]
      if (letra === 'R' || letra === 'S' || letra === 'T') {
        tipoButaca = 'vip';
      }

      const generarBloque = (cantidad: number) => {
        const bloque = [];
        for (let i = 0; i < cantidad; i++) {
          bloque.push({
            id: `${letra}${numeroButacaGlobal}`,
            fila: letra,
            numero: numeroButacaGlobal++,
            tipo: tipoButaca,
            // Simulamos algunas butacas ocupadas al azar para visualización
            estado: Math.random() > 0.85 ? 'ocupada' : 'disponible' 
          } as Butaca);
        }
        return bloque;
      };

      const fila = {
        letra,
        izquierda: generarBloque(cantIzq),
        centro: generarBloque(cantCentro),
        derecha: generarBloque(cantDer)
      };

      // Reseteamos el contador global por fila para que cada fila empiece en 1
      numeroButacaGlobal = 1; 
      return fila;
    });
  }

  toggleButaca(butaca: Butaca) {
    if (butaca.estado === 'ocupada') return;

    if (butaca.estado === 'disponible') {
      butaca.estado = 'seleccionada';
      this.butacasSeleccionadas.update(actuales => [...actuales, butaca]);
    } else {
      butaca.estado = 'disponible';
      this.butacasSeleccionadas.update(actuales => actuales.filter(b => b.id !== butaca.id));
    }

    // Verificamos si hay alguna VIP seleccionada para avisarle al usuario antes de pagar[cite: 8, 9]
    this.tieneButacaVip = this.butacasSeleccionadas().some(b => b.tipo === 'vip');
  }

  continuarCompra() {
    if (this.butacasSeleccionadas().length > 0) {
      console.log('Avanzando con butacas:', this.butacasSeleccionadas());
      
      // 3. Ejecutamos la navegación hacia la ruta que ya creaste
      this.router.navigate(['/candy-bar']);
    }
  }
}
