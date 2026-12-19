# 🍽️ Casino Online · Sistema de pedidos

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)

Sistema web para que los estudiantes **pidan su almuerzo en el casino desde el celular**, paguen (incluido el beneficio **JUNAEB**) y retiren su pedido con un **código QR**. El casino, por su parte, administra el menú, el stock del día y las ventas.

---

## 🎯 El problema

A la hora de almuerzo se forman filas largas, el casino no sabe cuántas porciones preparar y no hay forma de medir qué platos gustan. Con pedidos anticipados, el estudiante no hace fila y el casino trabaja con datos.

## ✨ Funcionalidades

### 👩‍🎓 Estudiantes
- Registro e inicio de sesión.
- Menú del día con stock disponible y carrito de compras.
- Pago con **beneficio JUNAEB**, tarjeta, débito, transferencia o efectivo.
- **Código QR** para retirar el pedido.
- Historial de pedidos y **calificación** de lo que comieron.

### 🧑‍🍳 Administración del casino
- Gestión del menú y del **stock diario**.
- Gestión de usuarios.
- **Analítica**: ventas por día o por rango de fechas, y calificaciones de los platos.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    E[📱 Estudiante] --> APP[Next.js<br/>App Router]
    A[🧑‍🍳 Administración] --> APP
    APP --> API[API Routes<br/>auth · orders · menu-day · payments · analytics]
    API --> DB[(PostgreSQL)]
```

- **API REST** con rutas para autenticación, pedidos, menú del día, pagos, calificaciones y analítica.
- Contraseñas protegidas con **bcrypt** y sesión en una **cookie firmada** (HMAC); cada ruta valida el rol en el servidor.
- Interfaz con **Tailwind CSS** y componentes accesibles de **shadcn/ui** (Radix).

## 🚀 Levantarlo

```bash
cp .env.example .env        # DATABASE_URL=postgresql://usuario:clave@localhost:5432/casino_online
                            # SESSION_SECRET=<salida de: openssl rand -hex 32>
npm install
psql "postgresql://usuario:clave@localhost:5432/casino_online" -f db/schema.sql   # solo en una base vacía
npm run seed:menu           # opcional: carga un menú de ejemplo
npm run dev
```

Abrir `http://localhost:3000`.
