import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet], 
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App {
  
  // Mock del estreno. A futuro esto se llena con un servicio que consulta a Supabase
  estrenoProximo = {
    titulo: 'Pelicula Estreno',
    // Usamos una imagen de prueba genérica que no bloquee hotlinking para que la veas ya mismo
    imagen: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=800&auto=format&fit=crop'
  };

  precioCombo: number = 8500;
}