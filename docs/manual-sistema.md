# Manual del sistema

## 1. Propósito y alcance

Este manual describe la instalación, configuración, operación y mantenimiento del
Sistema de Práctica Profesional. El sistema administra órdenes de servicio técnico
y los datos relacionados: clientes, personas de contacto, técnicos, tipos de
servicio, reclamos, visitas técnicas, usuarios y reportes.

Está dirigido a quienes instalan o mantienen la aplicación y a quienes administran
su base de datos. Los comandos de ejemplo son para Windows; cuando se indica
`cmd.exe`, no se deben pegar directamente en PowerShell.

## 2. Descripción general

La aplicación es un sistema web cliente-servidor:

- El navegador presenta las pantallas de inicio de sesión, panel, clientes,
  órdenes, técnicos, agenda, reclamos, reportes y usuarios.
- Un servidor Node.js con Express sirve los archivos estáticos y ofrece una API
  REST para consultar y modificar información.
- MySQL/MariaDB almacena los datos en tablas relacionales conectadas mediante
  claves foráneas.
- La mayoría de las operaciones API requieren un token JWT. La administración de
  usuarios requiere, además, el rol `admin`.

El proyecto no incluye Docker, un instalador gráfico, un servicio de Windows ni
un proceso de compilación del frontend. En producción, el proceso Node.js y la
base de datos deben ser administrados por servicios externos.

## 3. Arquitectura

```text
Navegador
  ├─ HTML, CSS y JavaScript en public/
  ├─ Guarda token y usuario en localStorage
  └─ Solicitudes HTTP/JSON con Authorization: Bearer <token>
       ↓
Express (src/app.js)
  ├─ Sirve public/
  ├─ Middleware JSON, CORS y registro de solicitudes
  ├─ Middleware JWT y control de roles
  ├─ Rutas REST en src/routes/
  └─ Modelos en src/models/
       ↓
Pool de conexiones mysql2
       ↓
MySQL/MariaDB
```

### Capas principales

- **Presentación:** `public/*.html`, `public/css/` y `public/js/`. El frontend usa
  JavaScript del navegador, sin framework de interfaz.
- **Servidor y API:** `src/app.js` registra las rutas, middleware y archivos
  públicos.
- **Autenticación y autorización:** `src/routes/authroutes.js` crea tokens; el
  middleware `src/middleware/auth.js` valida el JWT y los roles.
- **Acceso a datos:** los modelos en `src/models/` realizan consultas mediante
  el pool definido en `src/config/db.js`.
- **Base de datos:** `BaseDeDatos.sql` contiene el esquema y registros de ejemplo;
  las migraciones incrementales están en `docs/`.
- **Pruebas y utilidades:** `tests/` contiene pruebas Jest/Supertest y
  `src/scripts/` incluye herramientas de preparación y comprobación de datos.

### Entidades de datos

El esquema contiene, entre otras, las tablas `persona`, `cliente`, `tecnico`,
`usuario`, `tipo_servicio`, `orden_servicio`, `reclamos`, `visita_tecnica` y
`persona_referencia`. `orden_servicio` enlaza clientes, técnicos y tipos de
servicio; las visitas se relacionan con una orden, y un reclamo puede asociarse a
una visita.

### Módulos de la aplicación

- **Clientes:** datos comerciales y datos personales/contacto.
- **Técnicos:** directorio de técnicos y consulta de órdenes asignadas.
- **Órdenes:** seguimiento del estado, prioridad, fechas, costo, cliente y técnico.
- **Visitas técnicas:** programación y seguimiento de visitas vinculadas a órdenes.
- **Reclamos:** registro y consulta de incidencias.
- **Agenda y reportes:** visualización de actividad y datos operativos.
- **Usuarios:** gestión de cuentas y roles; acceso restringido a administradores.

Las rutas de páginas se sirven en URLs como `/login`, `/dashboard`, `/clientes`,
`/tecnicos`, `/ordenes`, `/reclamos`, `/agenda`, `/reportes` y `/usuarios`.
Los endpoints API se agrupan bajo `/api/`.

### Validación de formularios

Los formularios limitan los campos en el navegador y la API vuelve a validar los
datos antes de guardarlos. Las entradas inválidas se responden con HTTP 400.

- **Clientes:** razón social (máximo 200 caracteres), CUIT de 11 dígitos
  (admite el formato `20-12345678-9`), nombre y apellido de referencia (máximo
  100), correo obligatorio y válido (máximo 100) y teléfono obligatorio con 10
  dígitos locales. El teléfono admite separadores y los prefijos `+54`, `+54 9`
  o `+54 0`.
- **Técnicos:** nombre, apellido, correo y teléfono son obligatorios; se aplican
  los mismos límites de longitud y formato que a los datos de contacto del cliente.
- **Órdenes:** cliente, tipo de servicio, técnico y fechas válidas; la fecha del
  servicio debe ser posterior al día actual. El estado y la prioridad deben
  pertenecer a las opciones del sistema. El costo no puede ser negativo, superar
  `99999999.99` ni tener más de dos decimales; las observaciones admiten hasta
  2000 caracteres.
- **Visitas técnicas:** fecha, técnico y estado válidos; dirección de hasta 255
  caracteres y descripción y observaciones de hasta 2000. Si se indican ambas
  horas, el cierre debe ser posterior al inicio.
- **Reclamos:** detalle obligatorio de hasta 400 caracteres, fecha válida y
  vínculo opcional con una visita técnica.
- **Usuarios:** nombre de usuario obligatorio de hasta 50 caracteres y rol
  permitido. La contraseña debe tener al menos 8 caracteres y no superar los
  72 bytes que admite bcrypt.
- **Tipos de servicio:** nombre obligatorio de hasta 100 caracteres; la
  descripción, si se envía, admite hasta 100.

## 4. Tecnologías y dependencias

Las versiones indicadas son las declaradas en `package.json`; el archivo
`package-lock.json` fija las versiones concretas de instalación.

### Plataforma

| Tecnología | Versión declarada | Uso |
|---|---:|---|
| Node.js | `>=16` en `engines` | Ejecuta el backend. Express 5 requiere Node.js 18 o posterior; use una versión LTS mantenida, como Node 22 o 24. |
| npm | La incluida con Node.js | Instala dependencias y ejecuta scripts del proyecto. |
| Express | `^5.1.0` | Servidor HTTP, middleware, API REST y contenido estático. |
| MySQL/MariaDB | Ver requisitos de software | Persistencia relacional; el proyecto usa InnoDB y consultas SQL. |
| Navegador moderno | Versión vigente | Ejecuta HTML, CSS y JavaScript del cliente. |

El volcado incluido se generó en MariaDB 10.4.32. El README del proyecto declara
MySQL 5.7+ o MariaDB 10.4+; se recomienda validar la importación y las consultas
en la misma familia y versión de base de datos que se usará en el despliegue.

### Bibliotecas de ejecución

| Paquete | Versión declarada | Por qué se usa |
|---|---:|---|
| `mysql2` | `^3.14.5` | Cliente MySQL con API Promise, consultas parametrizadas y pool de conexiones. |
| `jsonwebtoken` | `^9.0.3` | Firma y verificación de tokens de acceso JWT. |
| `bcryptjs` | `^3.0.3` | Hash y verificación de contraseñas en el modelo de usuarios. |
| `bcrypt` | `^6.0.0` | Hash/verificación en el endpoint de inicio de sesión heredado y el script de creación de usuarios. |
| `cors` | `^2.8.5` | Middleware de Cross-Origin Resource Sharing. La configuración actual usa los valores predeterminados del paquete. |
| `dotenv` | `^17.2.3` | Carga variables desde `.env`; véase la advertencia de configuración más abajo. |
| `pino` | `^10.2.0` | Registro estructurado de eventos y errores. |
| `pino-pretty` | `^13.1.3` | Presentación legible de logs durante el desarrollo. |

El calendario usa FullCalendar Global `6.1.8` desde jsDelivr en `public/agenda.html`;
se carga desde CDN, no desde `package.json`. La página de agenda requiere acceso
al CDN para cargar esa biblioteca.

### Dependencias de desarrollo y pruebas

| Paquete | Versión declarada | Uso |
|---|---:|---|
| `jest` | `^29.7.0` | Ejecución de pruebas unitarias y de integración. |
| `supertest` | `^7.0.0` | Pruebas HTTP de la API Express. |
| `nodemon` | `^3.0.1` | Reinicio automático del servidor durante el desarrollo. |
| `cross-env` | `^7.0.3` | Define variables de entorno de forma compatible entre plataformas para pruebas. |

No hay un linter configurado en los scripts del paquete. El script llamado
`lint:audit` ejecuta una auditoría de npm pero también fuerza código de salida
exitoso si encuentra un error; no debe considerarse una validación de seguridad
que bloquee un despliegue.

## 5. Requisitos del sistema

Los recursos de la tabla son estimaciones para una instalación pequeña; no son
límites de rendimiento medidos. Aumente CPU, memoria y almacenamiento según la
cantidad de usuarios, datos y concurrencia.

| Recurso | Mínimo orientativo (desarrollo/prueba) | Recomendado (servidor pequeño) |
|---|---|---|
| CPU | 2 núcleos | 2–4 núcleos |
| RAM | 2 GB para ejecutar Node.js y una base local | 4 GB o más |
| Disco | 2 GB libres, aparte de los datos | 10 GB o más, con espacio separado para copias |
| Red | Acceso local al puerto de la aplicación y a MySQL | Red privada para la base y HTTPS para usuarios |
| Pantalla | 1280 × 720 | 1920 × 1080 |

### Requisitos de software

- Windows 10/11 de 64 bits para instalación de escritorio; para servidor, Windows
  Server o una distribución Linux mantenida. Estas plataformas son recomendaciones,
  no una certificación exhaustiva de compatibilidad.
- Node.js 18 o posterior; se recomienda Node.js 22 o 24 LTS. Aunque `engines` en
  `package.json` permite Node 16, Express 5 requiere Node 18+.
- npm incluido con la instalación de Node.js.
- MySQL 5.7+ o MariaDB 10.4+ según los requisitos declarados en el README; se
  recomienda MariaDB 10.4.32 o MySQL 8.0 para aproximarse al entorno del volcado,
  probando la restauración antes de producción.
- Cliente de línea de comandos `mysql`/`mariadb` o MySQL Workbench para crear,
  importar y respaldar la base.
- Navegador actualizado (por ejemplo, Chrome, Edge o Firefox). Para la agenda,
  permitir el acceso a `cdn.jsdelivr.net`.
- Git para obtener el código y administrar versiones.

## 6. Instalación paso a paso

### 6.1 Obtener el código

Abra PowerShell en la carpeta donde almacenará el proyecto:

```powershell
git clone https://github.com/AlexKelm/SistemaPracticaProfesional.git
Set-Location .\SistemaPracticaProfesional
```

Si ya tiene una copia local, actualícela según el flujo de ramas del equipo y no
sobrescriba cambios locales sin revisarlos.

### 6.2 Instalar y comprobar Node.js

Instale Node.js LTS desde su distribución oficial y abra una terminal nueva:

```powershell
node --version
npm --version
```

Confirme que Node.js sea 18 o posterior. Si `node` o `npm` no se reconocen, cierre
y vuelva a abrir la terminal después de instalar Node.js y compruebe el `PATH`.

### 6.3 Instalar paquetes

Desde la raíz del repositorio:

```powershell
npm ci
```

`npm ci` utiliza `package-lock.json` para instalar las dependencias bloqueadas. Si
se modifica intencionalmente `package.json`, actualice y revise el lockfile con
`npm install` antes de distribuir el cambio.

### 6.4 Preparar la base de datos

1. Inicie el servicio MySQL/MariaDB y compruebe que el puerto de base de datos esté
   disponible.
2. Cree una base vacía, por ejemplo `proyecto_test`, con codificación `utf8mb4`.
   Puede hacerlo desde MySQL Workbench o desde el cliente:

   ```sql
   CREATE DATABASE proyecto_test
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_general_ci;
   ```

3. En una instalación nueva de prueba, importe `BaseDeDatos.sql` en esa base
   vacía. Desde MySQL Workbench: seleccione la base como destino, abra el archivo
   y ejecute el script. Si usa la consola `cmd.exe`, desde la raíz del proyecto:

   ```cmd
   mysql -h 127.0.0.1 -u root -p proyecto_test < BaseDeDatos.sql
   ```

   El archivo incluye `DROP TABLE IF EXISTS` y datos de muestra: no lo ejecute
   sobre una base existente con información que quiera conservar. Consulte
   [Configuración y despliegue de la base de datos](#7-configuración-y-despliegue-de-la-base-de-datos)
   antes de restaurar o migrar una instalación existente.

### 6.5 Configurar variables de entorno

La aplicación utiliza estas variables:

| Variable | Propósito | Valor predeterminado / recomendación |
|---|---|---|
| `DB_HOST` | Host de MySQL/MariaDB | `localhost` |
| `DB_USER` | Usuario de la base | `root` en el valor predeterminado local; crear un usuario dedicado en producción. |
| `DB_PASSWORD` | Contraseña de la base | Vacía por defecto; establecer una contraseña segura. |
| `DB_NAME` | Nombre de la base | `proyecto_test` |
| `PORT` | Puerto HTTP de Express | `3000` |
| `JWT_SECRET` | Secreto para firmar/verificar tokens | No tiene valor predeterminado; generar uno aleatorio y mantenerlo secreto. |
| `JWT_EXPIRES_IN` | Vigencia del JWT | `24h` |
| `NODE_ENV` | Entorno de ejecución | Establecer `production` en producción; el logger cambia su salida. |
| `LOG_LEVEL` | Nivel del logger Pino | `info` |

Genere un secreto aleatorio con Node.js; guárdelo en el gestor de secretos del
servidor, no en el repositorio:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Importante sobre `.env`:** el servidor invoca `dotenv.config()`, pero actualmente
lo hace después de cargar `src/config/db.js`, que ya construyó la configuración
del pool. Por eso las variables `DB_HOST`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`
definidas solamente en `.env` pueden no aplicarse al pool. Hasta corregir el orden
de carga en la aplicación, defina al menos las variables de base de datos en el
entorno del proceso antes de iniciar Node.js. Ejemplo para la sesión actual de
PowerShell:

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_USER = "app_user"
$env:DB_PASSWORD = "REEMPLAZAR_POR_UN_SECRETO"
$env:DB_NAME = "proyecto_test"
$env:JWT_SECRET = "REEMPLAZAR_POR_EL_SECRETO_ALEATORIO"
$env:PORT = "3000"
```

No escriba contraseñas reales en comandos que quedarán en el historial o en
capturas. Para producción, configure estas variables en el servicio o gestor de
secretos que inicia la aplicación. Nunca suba `.env` a Git; está excluido por
`.gitignore`.

### 6.6 Crear o validar una cuenta

El volcado de ejemplo incluye un usuario `admin` de demostración con la contraseña
conocida `admin123`. Cambie esa contraseña y no conserve esa cuenta para un entorno
expuesto. El comando siguiente intenta crear la misma cuenta si todavía no existe:

```powershell
npm run crear-usuario
```

Este script también usa valores de conexión predeterminados si no encuentra las
variables en el entorno. Verifique que está apuntando a la base correcta antes de
ejecutarlo. Para un entorno real, use una credencial única y configure acceso
administrativo de forma controlada.

### 6.7 Iniciar la aplicación

Desarrollo, con recarga automática:

```powershell
npm run dev
```

Ejecución normal:

```powershell
npm start
```

Abra `http://localhost:3000/login`. El servidor imprime en los logs la dirección
de escucha. Para detenerlo en una terminal interactiva, presione `Ctrl+C`.

### 6.8 Verificar instalación

En la misma terminal donde configuró las variables de entorno:

```powershell
npm test
```

Para generar reporte de cobertura:

```powershell
npm run coverage
```

La cobertura se escribe en `coverage/`, carpeta excluida del control de versiones.
Compruebe además que puede iniciar sesión, cargar las pantallas principales y
consultar la API desde el navegador.

## 7. Configuración y despliegue de la base de datos

### Instalación nueva

- Cree una base nueva con `utf8mb4` y cargue el esquema completo una sola vez.
- `BaseDeDatos.sql` es un volcado de `proyecto_test`, no un sistema de migraciones.
  Incluye registros de ejemplo y sentencias que eliminan y recrean tablas.
- El volcado puede contener información personal de ejemplo. Revíselo y
  anonimícelo antes de compartirlo o cargarlo en un entorno real.
- No habilite acceso remoto a MySQL salvo que sea necesario; prefiera una red
  privada y permita conexiones únicamente desde el servidor de la aplicación.
- Configure un usuario MySQL propio para la aplicación con los permisos mínimos
  necesarios sobre su esquema. Use credenciales administrativas solo para crear
  la base, importar o migrar.

### Instalaciones existentes y migraciones

Antes de cambiar el esquema, haga un respaldo y determine qué columnas/tablas ya
existen. Los archivos de `docs/` son migraciones SQL de aplicación manual y deben
ejecutarse una sola vez en la base correspondiente:

1. `docs/migracion-visitas-tecnicas.sql`: actualiza una tabla `visita_tecnica`
   anterior agregando campos de horario, dirección, descripción y estado, y
   renombra `observacion` a `observaciones`.
2. `docs/migracion-reclamo-visita-tecnica.sql`: agrega a `reclamos` la referencia
   a `visita_tecnica`; requiere que la tabla y su columna `id` ya existan.
3. `docs/migracion-fecha-creacion-tecnico.sql`: agrega `fecha_creacion` a técnicos
   existentes.

No ejecute una migración si la columna/tabla ya existe, ni importe el volcado
completo encima de una base activa. Revise las precondiciones y el resultado de
cada `ALTER TABLE` con el administrador de la base de datos. Las migraciones no
son idempotentes y el repositorio no incluye un ejecutor automático ni un
registro de versiones de esquema.

### Despliegue de la aplicación

1. Despliegue el código desde una versión etiquetada o commit revisado.
2. Instale dependencias con `npm ci`.
3. Aplique manualmente las migraciones pendientes, después de respaldar.
4. Configure las variables de entorno y valide el acceso a la base de datos.
5. Inicie con `NODE_ENV=production` y `npm start`, bajo un administrador de
   procesos/servicios apropiado para el sistema operativo. En PowerShell
   interactivo, establezca antes `$env:NODE_ENV = "production"`; en un servicio,
   configure `NODE_ENV` en las variables del propio servicio.
6. Publique la aplicación detrás de un proxy inverso con HTTPS. Mantenga la base
   de datos inaccesible desde Internet y habilite monitoreo de disponibilidad,
   espacio y logs.

El repositorio no proporciona configuración de proxy, TLS, firewall ni servicio
de producción; el administrador debe incorporarlos y probarlos en el entorno de
destino.

## 8. Seguridad

### Controles existentes

- Las contraseñas creadas por el modelo de usuarios se guardan como hashes bcrypt
  con costo 10; no se guardan en texto plano.
- El inicio de sesión de `/api/auth/login` verifica credenciales activas y emite
  un JWT con vigencia configurable (`JWT_EXPIRES_IN`, predeterminado `24h`).
- El middleware valida el JWT en la mayoría de las rutas API y permite restringir
  usuarios mediante roles.
- Las consultas de los modelos usan parámetros para los valores de entrada.
- El endpoint de administración `/api/usuarios` exige rol `admin`.

### Limitaciones y medidas obligatorias antes de exponer el servicio

- **Secreto JWT:** `JWT_SECRET` no tiene valor seguro predeterminado. Si no está
  configurado, la firma de tokens no funcionará. Use un secreto largo, aleatorio,
  distinto por entorno, y rótelo si se filtra.
- **Rutas con protección desigual:** `/api/tipo-servicio` se registra sin el
  middleware JWT en `src/app.js`; además existe una ruta heredada `POST /login`
  que comprueba contraseña pero no emite JWT. Revise y proteja/elimine estas rutas
  antes de publicar la aplicación en una red no confiable.
- **Archivos estáticos:** Express entrega `public/` sin autenticación del lado del
  servidor. La ocultación o redirección de páginas desde JavaScript no reemplaza
  controles de acceso en la API.
- **Almacenamiento del token:** el navegador guarda el JWT en `localStorage`.
  Proteja las páginas contra XSS y evalúe una estrategia de sesión más segura para
  el nivel de riesgo de la organización.
- **HTTPS:** Express no configura TLS por sí mismo. Use HTTPS extremo a extremo
  o un proxy inverso confiable; no envíe credenciales ni tokens por HTTP público.
- **CORS:** la aplicación usa `cors()` con configuración predeterminada. Defina
  explícitamente los orígenes permitidos para el despliegue y no confíe en CORS
  como mecanismo de autenticación.
- **Cuenta demo:** la contraseña `admin123` es pública en el script/README y no
  debe mantenerse activa.
- **Permisos y registros:** no ejecute Node.js ni la base como administrador del
  sistema operativo. Restrinja quién puede leer `logs/`, respaldos y variables de
  entorno; evite registrar contraseñas, tokens o datos personales innecesarios.
- **Actualizaciones:** revise periódicamente dependencias vulnerables. `npm audit
  --omit=dev` es una comprobación útil, pero requiere evaluar y resolver cada
  hallazgo; la tarea `npm run lint:audit` no informa fallos mediante su código de
  salida.

## 9. Respaldos y mantenimiento

### Copia de seguridad

Programe respaldos de la base según el volumen y los objetivos de recuperación.
En Windows se puede usar MySQL Workbench (Data Export) o `mysqldump`. Ejemplo
desde `cmd.exe`, después de crear la carpeta de respaldo:

```cmd
mysqldump -h 127.0.0.1 -u backup_user -p --single-transaction --routines --triggers proyecto_test > backups\proyecto_test.sql
```

El cliente solicitará la contraseña. No la agregue al comando. Guarde copias
cifradas fuera del servidor, limite su acceso y establezca un período de retención
acorde con las políticas de la organización.

Pruebe periódicamente la restauración en una base aislada. Una copia que no se ha
restaurado de prueba no garantiza recuperación. Para restaurar, cree una base
separada y use MySQL Workbench o, desde `cmd.exe`:

```cmd
mysql -h 127.0.0.1 -u restore_user -p proyecto_test_restore < backups\proyecto_test.sql
```

El volcado `BaseDeDatos.sql` del repositorio no sustituye un respaldo de los datos
de producción.

### Rutinas recomendadas

- **Diario:** comprobar que la aplicación responde, la conexión a la base funciona
  y hay espacio disponible.
- **Semanal:** revisar errores y crecimiento de `logs/app.log`, comprobar tareas
  de respaldo y alertas de espacio.
- **Mensual:** revisar actualizaciones de Node.js, dependencias, MySQL/MariaDB,
  cuentas activas, roles, permisos y política de retención de respaldos.
- **Antes de publicar cambios:** ejecutar pruebas, revisar el diff, respaldar la
  base y documentar las migraciones requeridas.
- Mantenga los entornos de prueba y producción separados. No cargue datasets de
  demostración en producción; `npm run seed-demo-data -- --apply` inserta datos
  de muestra y requiere una base ya preparada.

Los logs se escriben en `logs/app.log`; fuera de producción también se envían a
consola en formato legible. La rotación/retención debe configurarse en el sistema
operativo o plataforma de despliegue.

## 10. Solución de problemas comunes

| Síntoma | Causas probables | Acción |
|---|---|---|
| `node` o `npm` no se reconoce | Node.js no está instalado o no está en `PATH` | Instale Node.js LTS, abra una terminal nueva y valide `node --version` y `npm --version`. |
| `npm ci` falla o falta un módulo | Instalación incompleta, versión de Node incompatible o fallo de red | Use Node 18+, ejecute `npm ci` desde la raíz y revise el mensaje de npm/red. No elimine el lockfile para ocultar el error. |
| Error `ECONNREFUSED` a MySQL | Servicio detenido, host/puerto incorrecto o firewall | Inicie MySQL/MariaDB y compruebe `DB_HOST`, el puerto y la conectividad desde la máquina de Node. |
| `Access denied for user` | Usuario, contraseña o permisos incorrectos | Verifique las credenciales del proceso y otorgue permisos sobre la base correcta al usuario dedicado. |
| `Unknown database 'proyecto_test'` | La base aún no existe o `DB_NAME` no coincide | Cree la base y revise la variable `DB_NAME`. |
| Login devuelve 401 | Usuario inactivo/no existente o contraseña incorrecta | Verifique la cuenta en `usuario`; use `/api/auth/login` y cambie las credenciales demo. |
| Error al firmar/verificar JWT | `JWT_SECRET` ausente, cambiado entre instancias o inconsistente | Configure el mismo secreto seguro en todas las instancias y reinicie Node.js. Los tokens existentes dejan de validarse si se rota. |
| API devuelve 401/403 | Falta token Bearer, token vencido o rol insuficiente | Inicie sesión de nuevo; confirme que el cliente envía `Authorization: Bearer <token>` y use una cuenta con el rol correcto. |
| `.env` no cambia la conexión de base | El pool se inicializa antes de cargar dotenv | Defina las variables en el entorno del proceso antes de ejecutar la aplicación; revise la advertencia de configuración de este manual. |
| Error `ER_NO_SUCH_TABLE` o columna inexistente | Esquema sin importar o migración pendiente | Compare el esquema con `BaseDeDatos.sql`; haga respaldo y aplique solo la migración compatible que falte. |
| Error de clave foránea al borrar/insertar | Registro relacionado ausente o restricción referencial | Compruebe los IDs relacionados y el orden de inserción; no desactive restricciones para ocultar inconsistencias. |
| Agenda sin calendario | CDN inaccesible o bloqueado | Compruebe la conexión a `cdn.jsdelivr.net` y la carga del archivo FullCalendar `6.1.8`. |
| Puerto 3000 ocupado | Otro proceso usa el puerto | Configure `PORT` con un puerto libre o identifique el proceso que lo ocupa. |
| No aparecen logs en consola de producción | En producción Pino escribe JSON en archivo | Revise `logs/app.log` y la política de permisos/rotación de logs. |
| `npm test` falla | Test roto, configuración incompatible o DB no disponible para una prueba | Lea la salida de Jest; revise `NODE_ENV=test` y la configuración de pruebas antes de cambiar datos compartidos. |

No elimine tablas ni restablezca contraseñas directamente en producción como primer
paso de diagnóstico. Registre el error, respalde los datos relevantes y aplique
cambios controlados.

## 11. Dependencias y ciclo de actualización

- `package.json` especifica dependencias directas, scripts y el rango de Node.js.
- `package-lock.json` fija el árbol de versiones usado por `npm ci`.
- `node_modules/` es generado localmente y está excluido de Git.
- Para actualizar dependencias: cree una rama, modifique paquetes de forma
  deliberada, actualice el lockfile, ejecute `npm test`, revise `npm audit
  --omit=dev` y pruebe la aplicación con una copia aislada de la base.
- No actualice paquetes directamente en producción ni copie `node_modules` entre
  sistemas operativos.

## 12. Control de versiones

El proyecto utiliza Git y GitHub. Flujo sugerido:

1. Mantener `main` como rama estable y crear una rama por cambio, por ejemplo
   `feature/reportes` o `fix/autenticacion`.
2. Revisar `git status` y `git diff` antes de confirmar cambios.
3. No agregar `.env`, contraseñas, tokens, respaldos, logs ni datos personales.
   `.gitignore` excluye `.env`, `logs/`, `node_modules/` y `coverage/`.
4. Incluir en la misma revisión el código, pruebas y documentación/migraciones
   necesarias.
5. Ejecutar `npm test` y pruebas manuales relevantes antes de integrar.
6. Revisar cambios de esquema con respaldo y precondiciones documentadas; las
   migraciones de este repositorio se aplican manualmente.
7. Etiquetar las versiones desplegadas y conservar una referencia al commit y al
   respaldo correspondiente para facilitar una reversión.

La licencia indicada en `package.json` es ISC. Confirme además las licencias y
condiciones de los paquetes y del CDN usados antes de redistribuir el sistema.
