# Blood contra TypeScript, medido con brand-forge

El mismo motor HTTP escrito en [Blood](https://github.com/anomalyco/blood) 0.0.19 y en TypeScript, con tres mediciones
separadas: runtime, agentes y verificación. El contrato de los dos está en [`SPEC.md`](SPEC.md).

El motor junta la lógica de brand-forge que se puede portar sin arrastrar la interfaz ni Supabase: ubicar tiles en el canvas
(`lib/canvas/placement.ts`), leer paletas (`lib/palette.ts`), armar prompts (`supabase/functions/_shared/prompts.ts`) y el
cupo diario con el estado de cada generación (`supabase/functions/_shared/quota.ts`). No toca la app: guarda todo en memoria.

## Preparar

Linux o macOS (en Windows, WSL2), Node 22.18 o más y Clang 16 o más. Node
tiene que ser el de [nodejs.org](https://nodejs.org): el paquete de Ubuntu 26.04 viene sin soporte para TypeScript y el motor no arranca.

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh --version 0.0.19
cargo install oha                       # sólo para medir runtime
export PATH="$HOME/.blood/bin:$PATH"
cd bench/blood && (cd ts && npm install) && (cd blood && blood pkg fetch)
node harness/conform.mjs                # los dos motores contra SPEC.md
```

## Medir

| Qué | Comando | Tarda | Gasta tokens |
|---|---|---|---|
| Runtime | `node harness/runtime.mjs` | 3 min | no |
| Verificación | `node harness/verify.mjs` | 4 min | no |
| Que las tareas sean justas | `node harness/check-tasks.mjs` | 3 min | no |
| Agentes | `node harness/agents.mjs --runs 5 --model claude-sonnet-5-6` | horas | **sí** |

**Agentes.** Son 12 tareas (4 bugs, 6 features, 1 de performance, 1 de escribir tests), en los dos lenguajes, 5 veces: 120
corridas de Claude Code, que tiene que estar instalado y con sesión iniciada. `--budget` corta cada corrida en 3 dólares, así que
el techo es 360; para conocer el gasto real, empezá con `--runs 1 --task 01,08`. Si se interrumpe, el mismo comando sigue donde quedó.
Cada corrida trabaja en una copia temporal y se corrige con tests que el agente no ve. Si abre esta carpeta, la corrida se descarta.
`node harness/agents-report.mjs` vuelve a mostrar el resumen: porcentaje resuelto con su intervalo de 95 %, costo por tarea
resuelta, tiempo y compilaciones.

**Verificación.** `mutants.json` tiene 18 bugs, escritos igual en los dos lenguajes, y 4 cambios equivalentes que nadie debería
marcar. `verify.mjs` muestra qué capa frena cada uno: compilador, ejemplos, propiedades, modelo o recién los tests ocultos.

## Resultados del 23/12/2026

Máquina virtual compartida de 4 CPUs (Xeon 2,8 GHz), cliente y servidor en la misma máquina, Node 22.24. Sirven para comparar
los dos motores entre sí, no como números absolutos. Detalle en [`results/`](results).

| | Blood | TypeScript |
|---|---|---|
| Cupo: pedidos por segundo, al máximo | 80.329 | 13.491 |
| Cupo: p50 / p99 a 6.745 por segundo | 0,32 / 0,75 ms | 0,70 / 5,89 ms |
| Ubicar un tile entre 40: pedidos por segundo, al máximo | 1.622 | 616 |
| Ubicar un tile entre 40: p50 / p99 a 308 por segundo | 0,95 / 1,75 ms | 2,03 / 11,71 ms |
| Memoria máxima | 2,5 MB | 82 MB |
| Arranque en frío | 7 ms | 133 ms |
| Recompilar tras cambiar una línea (TypeScript: chequear tipos) | 2,9 s | 1,7 s |

| 18 bugs inyectados | Blood | TypeScript |
|---|---|---|
| Los frena el compilador | 2 | 3 |
| Los frena algún test propio | 13 | 12 |
| Se escapan hasta los tests ocultos | 3 | 3 |
| Falsas alarmas, sobre 4 cambios equivalentes y el original | 0 | 0 |

- El bug que sólo frena TypeScript es usar una generación sin comprobar que exista. En Blood compila, y en un servidor corta el
  proceso entero.
- Los ejemplos y las propiedades son los mismos en los dos lenguajes, así que ahí el empate es esperable. Lo que se compara es el
  compilador y el modelo: `verify.spec` recorre todos los estados alcanzables; fast-check prueba 500 historias al azar.
- Los tests los escribió el mismo autor que los bugs. Para saber si un agente escribe buenos tests está la tarea 12.

### Agentes

Una sola corrida por tarea y lenguaje (24 en total), con Claude Sonnet 5.6, en una notebook con WSL2. Es un indicio, no una
conclusión: faltan las otras 96 corridas del benchmark completo.

| | Blood | TypeScript |
|---|---|---|
| Resueltas | 11 de 12 | 11 de 12 |
| Intervalo de 95 % | 65 a 99 % | 65 a 99 % |
| Costo total, sin la tarea 09 | US$ 2,08 | US$ 1,16 |
| Tiempo por tarea (mediana), sin la tarea 09 | 166 s | 38 s |
| Tarea 12: bugs que atrapan los tests del agente | 9 de 9 | 9 de 9 |
| Tarea 11: mejora sobre la versión original del mismo lenguaje | 11,6 veces | 7 veces |

- **La tarea 09 es dudosa en los dos lenguajes.** En TypeScript pasó sus 3 tests ocultos, pero en otras 3 pruebas el motor no
  llegó a arrancar. En Blood se cortó a los 20 minutos, con el código sin compilar. La máquina andaba muy lenta en ese rato y
  puede ser la causa, pero no se confirmó ni se repitió. Después se subió de 15 a 60 segundos la espera del arranque.
- Blood costó más en las 11 tareas restantes. El tiempo es menos confiable que el costo, porque la máquina se trabó por momentos.
- El costo es el que calcula Claude Code. El de la corrida de Blood que se cortó no quedó registrado.
- Ninguna corrida abrió la carpeta del benchmark.

## Límites

- Es un motor chico y sin base de datos: no dice nada de Postgres, TLS ni programas grandes.
- Blood es pre-alpha y cambia sin compatibilidad. La versión está fijada en `blood/package.blood`.
- Con 5 corridas por tarea, una diferencia de pocos puntos entre lenguajes es ruido. Mirá el intervalo, no el porcentaje.
