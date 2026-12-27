# 🎬 Cine Ocio

Aplicación web de venta de entradas de cine: el cliente elige película, función y butacas, suma productos del candy bar y descarga su entrada en PDF con código QR. El cine administra cartelera, funciones, precios, empleados y reportes desde paneles con roles y permisos configurables.

**🔗 Demo:** [proyecto-cine-jet.vercel.app](https://proyecto-cine-jet.vercel.app)
En la pantalla de ingreso hay botones de acceso rápido para probar la app sin registrarse: Cliente (compra completa), Empleado (validación de entradas) y Admin Demo (reportes y gráficos, sin permisos de modificación).

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?logo=pwa&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

---

## Capturas

| Cartelera | Selección de butacas |
| --- | --- |
| ![Cartelera](docs/capturas/cartelera.png) | ![Selección de butacas](docs/capturas/butacas.png) |

| Entrada en PDF con QR | Panel de administración |
| --- | --- |
| ![Entrada](docs/capturas/entrada.png) | ![Panel de administración](docs/capturas/panel-admin.png) |

---

## Funcionalidades

**Clientes**
- Cartelera con funciones por día, formato (2D, 3D, 4D, 5D), idioma y restricción de edad.
- Selección de butacas en un mapa de la sala que se actualiza **en tiempo real** cuando otro cliente compra.
- Candy bar, descuentos (primera compra, por edad, combo destacado) y sistema de puntos canjeables.
- Entrada en PDF con código QR para presentar en el cine.
- Cancelación de la compra hasta 2 horas antes, con el importe acreditado en la cuenta.
- **Lista de espera** para funciones agotadas: si se libera una butaca, el primero de la fila recibe una notificación push y tiene 15 minutos para comprar.
- Reseñas con estrellas, propuestas de películas y aviso de preventa de los próximos estrenos.

**Administración y personal**
- ABM de películas, funciones, precios, productos y empleados. Las películas se cargan buscando sus datos en la **API de TMDB**.
- **Roles y permisos configurables:** el administrador crea roles nuevos (por ejemplo, "solo reportes") y se los asigna a un usuario.
- Suspensión de funciones: las entradas vendidas pasan a crédito de cada cliente, las butacas se liberan y se avisa a los afectados.
- Reporte de facturación en PDF, gráficos de películas más vistas y productos más vendidos, y registro de actividad de los empleados.
- Validación de entradas en la puerta escaneando el QR con la cámara.

---

## Tecnologías

| Tecnología | Uso |
| --- | --- |
| **Angular 22** | Frontend |
| **Supabase** | Base de datos PostgreSQL, autenticación, almacenamiento de imágenes, tiempo real y Edge Functions |
| **PWA** (service worker de Angular) | App instalable con notificaciones push (Web Push) |
| **Vercel** | Despliegue |
| **TMDB API** | Datos de películas para el panel de administración |
| `html2pdf.js` | PDF de la entrada y del reporte de facturación |
| `angularx-qrcode` / `@zxing/browser` | Generación y lectura de códigos QR |
| `chart.js` | Gráficos de estadísticas |

---

## Arquitectura y decisiones técnicas

```
Angular (Vercel)  ──►  SupabaseService  ──►  Supabase: PostgreSQL · Auth · Storage · Realtime
                                     └──►  Edge Functions (Deno): notificaciones push y tareas del servidor
```

- **Un único servicio de acceso a datos.** Los componentes no consultan la base directamente: todo pasa por `SupabaseService`, así la lógica de datos queda en un solo lugar.
- **Cancelación atómica.** La suspensión de una función se resuelve en una función de PostgreSQL (`suspender_funcion_y_reembolsar`) que se ejecuta dentro de una transacción: se acredita a todos los compradores o a ninguno.
- **Sin ventas duplicadas.** La tabla `asientos_ocupados` tiene una restricción `UNIQUE` por función y butaca, así una butaca no puede venderse dos veces aunque dos clientes compren al mismo tiempo.
- **Permisos en la base de datos.** Los roles no están fijos en el código: las tablas `roles`, `permisos` y `rol_permisos` definen qué ve cada usuario, y los guards de Angular los consultan.
- **Edge Functions** para lo que no puede correr en el navegador: envío de notificaciones push con claves privadas (VAPID) y el control periódico de los 15 minutos de la lista de espera.

### Base de datos (tablas principales)

| Tabla | Qué guarda |
| --- | --- |
| `peliculas` | Datos de cada película, funciones, formatos, idiomas, preventa y restricción de edad |
| `tickets` | Cada compra: película, función, butacas, candy, total, crédito y puntos usados, estado y validación |
| `asientos_ocupados` | Una fila por butaca vendida (con `UNIQUE` para que no se venda dos veces) |
| `Usuarios` | Datos del registro, rol, puntos y crédito |
| `roles`, `permisos`, `rol_permisos` | Roles configurables y qué permisos tiene cada uno |
| `productos_candy` | Productos del candy bar con categoría, precio y puntos |
| `configuraciones` | Precios de las entradas (común, VIP, discapacidad), puntos de canje y descuentos |
| `resenas` | Calificación con estrellas y comentario de cada película |
| `propuestas_peliculas` | Películas que proponen los clientes |
| `lista_espera` | Fila de espera de una función llena |
| `funciones_canceladas` | Funciones suspendidas por el cine |
| `historial_puntos` | Puntos ganados y canjeados |
| `log_actividad` | Quién hizo qué y cuándo (panel de actividades) |
| `suscripciones_push`, `Suscripciones_Notificaciones` | Suscripciones para las notificaciones push |

### Roles

| Rol | Qué puede hacer |
| --- | --- |
| Cliente registrado | Comprar, sumar y canjear puntos, usar crédito, cancelar hasta 2 h antes, reseñar, proponer películas, anotarse en la lista de espera |
| Cliente anónimo | Comprar entradas y candy (sin puntos ni crédito) |
| Empleado | Validar entradas y candy (QR o código a mano) |
| Supervisor | Cronograma de funciones y salas, y suspensión de funciones |
| Admin | Todo, incluso crear roles y asignar permisos |

También hay roles intermedios (controlador de cartelera, gerente de precios, facturación), y se pueden crear roles nuevos desde el panel de administración.

---

## Cómo correrlo localmente

Requisitos: Node.js 20 o superior y un proyecto de [Supabase](https://supabase.com).

```bash
git clone https://github.com/Fer-DeLeon/cine-ocio.git
cd cine-ocio
npm install
```

1. Completá `src/environments/environment.development.ts` con la URL y la clave pública (*publishable key*) de tu proyecto de Supabase.
2. Levantá la app:

```bash
npm start
```

La app queda en `http://localhost:4200`.

Las Edge Functions están en `supabase/functions/` y necesitan las variables `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC`, `VAPID_SECRET` y `VAPID_MAIL`, configuradas como *secrets* en Supabase.

---

## Próximas mejoras

- Mapa con la ubicación de cada sala dentro del cine.
- Tests unitarios de los servicios principales.

---

## Autor

**Fernando De León** — Técnico Universitario en Programación (UTN, Facultad Regional Avellaneda)
[LinkedIn](https://www.linkedin.com/in/fernando-nicolas-de-leon) · [GitHub](https://github.com/Fer-DeLeon)

Proyecto individual desarrollado para la materia Programación IV (2026).
