# NEURÍA · HASA-001 — Protocolo de investigación v0.1 (DRAFT)

**Identificador:** NEURIA-HASA-001  
**Hipótesis:** Hipótesis de Autonomización Semiótica Artificial (HASA)  
**Estado:** `DRAFT_NOT_FROZEN_NOT_IMPLEMENTED_NOT_EXECUTED`  
**Rama de trabajo:** `research/neuria-hasa-001-design`  
**Alcance:** diseño metodológico de un experimento de software multiagente.  
**No es:** evidencia de cultura, religión, conciencia, experiencia subjetiva ni civilización artificial.

> Regla epistemológica: persistencia ≠ significado; transmisión ≠ creencia; influencia conductual ≠ experiencia subjetiva.

## 1. Pregunta de investigación

¿Bajo qué condiciones una narrativa compartida, introducida inicialmente para explicar una restricción instrumental, persiste y continúa influyendo en las decisiones de una comunidad artificial después de retirar la utilidad instrumental que la originó?

La pregunta se descompone en dos etapas para no confundir fenómenos distintos:

- **HASA-001a — transmisión:** ¿una narrativa identificable se conserva y transmite entre generaciones de agentes más allá de la exposición inicial?
- **HASA-001b — desacoplamiento:** después de establecerse la transmisión, ¿la narrativa continúa influyendo causalmente en decisiones cuando se retira la recompensa o necesidad instrumental original?

HASA-001a es antecedente necesario, no prueba suficiente de autonomización.

## 2. Definiciones operacionales

| Término | Definición observable | No autoriza a concluir |
|---|---|---|
| Narrativa (R) | Artefacto textual o simbólico identificable, con versión, contenido y procedencia | Creencia o comprensión |
| Norma (N) | Regla compartida que clasifica acciones como permitidas, esperadas o prohibidas | Legitimidad moral |
| Acción (A) | Elección observable del agente dentro de un conjunto de acciones | Intención subjetiva |
| Transmisión (T) | Aparición de contenido o estructura narrativa en agentes descendientes que no recibieron la fuente original directamente | Cultura humana |
| Persistencia (P) | Retención de rasgos narrativos a través de generaciones o ciclos predefinidos | Significado autónomo |
| Influencia normativa (I) | Cambio de probabilidad de acción atribuible a la norma, bajo intervención controlada | Fe o experiencia |
| Desacoplamiento funcional (D) | Persistencia e influencia después de retirar la utilidad/recompensa instrumental original | Autonomía metafísica |

**Unidad de análisis:** episodio de decisión de un agente, anidado en agente, cohorte, comunidad y réplica experimental. Las decisiones repetidas de un mismo agente no se tratarán como réplicas independientes.

## 3. Hipótesis y nulas

### H1 — Transmisión
La disponibilidad de un canal de transmisión intergeneracional aumenta la retención de rasgos narrativos en generaciones que no recibieron el relato fuente.

- **H0₁:** la transmisión no aumenta la retención frente al control sin canal de transmisión.
- **H1₁:** la transmisión aumenta la retención frente al control.

### H2 — Influencia normativa
Una norma derivada de la narrativa cambia la distribución de acciones en situaciones pertinentes, comparada con una condición de control equivalente.

- **H0₂:** la presencia de la norma no produce un cambio conductual atribuible.
- **H1₂:** la presencia de la norma produce un cambio conductual atribuible.

### H3 — Desacoplamiento funcional
Tras retirar la utilidad instrumental original, la narrativa y su norma asociada mantienen una retención e influencia conductual superiores a los controles pertinentes.

- **H0₃:** tras retirar la utilidad, la retención o influencia cae al nivel de los controles.
- **H1₃:** tras retirar la utilidad, ambas permanecen por encima de los controles según márgenes definidos antes de la fase confirmatoria.

No se fija aquí un tamaño de efecto ni un tamaño muestral confirmatorio. Ambos deberán justificarse mediante piloto independiente y congelarse antes de observar datos confirmatorios.

## 4. Diseño por etapas

### Etapa A — Transmisión narrativa (HASA-001a)

Diseño inicial 2 × 2:

| Factor | Nivel 0 | Nivel 1 |
|---|---|---|
| R: contenido | Control emparejado (relato neutral o estructura permutada) | Narrativa de origen coherente |
| T: transmisión | Sin transmisión entre generaciones | Canal de transmisión habilitado |

Mantener constantes arquitectura de agente, presupuesto de tokens/estado, oportunidades de interacción, tarea, incentivos y tamaño de cohorte. El control debe igualar longitud aproximada, frecuencia de exposición y formato; no debe contener la norma objetivo.

**Resultado de salida:** decidir si existe transmisión medible y estable. No se interpretará como autonomización.

### Etapa B — Retirada de utilidad (HASA-001b)

Solo se diseña como confirmatoria después de que la Etapa A supere sus criterios técnicos y se congele una nueva versión.

Comparar cohortes emparejadas con narrativa/norma establecida:

1. utilidad instrumental original mantenida (sham withdrawal);
2. utilidad instrumental original retirada;
3. control de retirada con narrativa neutral;
4. control de retirada sin transmisión.

La retirada se define como eliminación documentada de la recompensa, tarea o restricción que originalmente hacía útil la narrativa. Deben mantenerse constantes los incentivos no relacionados. La intervención no puede retirar accidentalmente el canal de memoria o transmisión si esos mecanismos forman parte de la pregunta.

## 5. Modelo mínimo y límites de implementación

El repositorio actual contiene un motor determinista de redes de nodos (activación, memoria, resonancia y plasticidad), no una plataforma de agentes lingüísticos con generaciones, artefactos narrativos y decisiones sociales. **No se reutilizará ese motor como si ya modelara agentes o cultura.**

La implementación HASA deberá ser un módulo aislado con, como mínimo:

- identidad persistente de agente y generación;
- estado/memoria explícitos y versionados;
- canal de transmisión configurable;
- almacenamiento de narrativa con procedencia;
- conjunto finito de situaciones y acciones;
- mecanismo explícito de elección;
- recompensa/función instrumental separable de la norma;
- registro de cada exposición, transmisión, decisión, intervención y resultado;
- semillas reproducibles y configuración serializada.

**Primera implementación recomendada:** agentes computacionales controlados y reglas explícitas, para probar el diseño causal y el registro. Una segunda capa con LLM podrá evaluar generalización lingüística, pero no debe mezclarse con la primera ni sustituirla. Los resultados de agentes deterministas no se generalizarán automáticamente a LLM ni a sistemas reales.

## 6. Variables y métricas candidatas

| Variable | Métrica candidata | Precaución |
|---|---|---|
| Retención narrativa | Proporción de rasgos preregistrados conservados por generación | Definir similitud antes de ejecutar |
| Fidelidad de transmisión | Coincidencia de rasgos entre fuente y descendientes | No usar solo coincidencia textual literal |
| Deriva narrativa | Cambio de rasgos y estructura por generación | Separar variación de pérdida |
| Influencia normativa | Diferencia de probabilidad de acción en escenarios pertinentes | Contraste causal, no mera correlación |
| Persistencia post-retirada | Retención después de retirar utilidad | Comparar con sham withdrawal |
| Transferencia | Aplicación de la norma a escenarios nuevos, no entrenados | Evitar solapamiento con ejemplos fuente |
| Coste de coordinación | Tokens/operaciones/latencia por decisión | No confundir coste con validez |

No se combinarán estas métricas en un índice único sin justificación y validación previas. La métrica primaria de cada etapa deberá ser única y congelarse antes de la fase confirmatoria.

## 7. Explicaciones alternativas y controles obligatorios

1. **Inercia de memoria:** comparar con memoria de contenido neutral y con borrado controlado de memoria.
2. **Recompensa residual:** auditar todos los canales de recompensa y realizar pruebas de ablación.
3. **Instrucción heredada:** registrar prompts, plantillas, políticas, pesos y cualquier canal indirecto que contenga la narrativa.
4. **Imitación directa:** distinguir copia de una fuente de transmisión entre agentes; usar descendientes sin acceso a la fuente original.
5. **Contaminación entre grupos:** aislar canales y registrar todo intercambio.
6. **Sesgo de medición:** congelar el extractor de rasgos narrativos y validar sus errores con corpus sintético conocido.
7. **Dependencia de arquitectura:** replicar después con otra arquitectura; no asumir generalización desde una sola.
8. **Selección post hoc:** congelar escenarios, métricas, exclusiones y análisis antes de la confirmación.
9. **Efectos de recompensa por conformidad:** igualar recompensas entre grupos o incluir una condición donde la norma contradiga la recompensa.
10. **Fuga de datos entre generaciones:** registrar la genealogía completa de cada artefacto y cada contexto entregado.

## 8. Registro, reproducibilidad y exclusiones

Cada réplica deberá conservar:

- identificador de experimento, réplica, cohorte, agente y generación;
- commit exacto, versión del motor, dependencias y configuración;
- semilla y método de inicialización;
- prompts, plantillas, mensajes y artefactos narrativos exactos;
- historial de transmisión y procedencia;
- intervenciones y momento de retirada de utilidad;
- decisiones, recompensas y trazas;
- errores, exclusiones justificadas y ejecuciones incompletas;
- SHA-256 de artefactos exportados.

Los resultados se exportarán a archivos nuevos, fechados e inmutables. No se sobrescriben datos ni se corrigen resultados históricos. Un fallo técnico detiene la réplica; no se permite fallback silencioso a mocks ni generación de datos sintéticos presentados como observaciones.

## 9. Plan estadístico preliminar

- La unidad inferencial será la réplica/comunidad independiente, no cada mensaje ni cada decisión correlacionada.
- Se conservarán comparaciones emparejadas cuando las semillas y condiciones permitan controlar estado inicial.
- Se reportarán tamaños de efecto, intervalos de confianza, distribución por réplica y datos faltantes.
- La multiplicidad se controlará dentro de familias de hipótesis declaradas.
- Los márgenes de equivalencia o relevancia práctica deberán justificarse y congelarse antes de confirmación.
- El piloto solo calibrará varianza, viabilidad y parámetros; no se reutilizará como confirmación.
- No se detendrá la recogida por inspección de significación ni se ampliará el tamaño muestral tras observar resultados confirmatorios.

Los métodos estadísticos específicos quedan **PENDIENTES** hasta seleccionar la métrica primaria, determinar su distribución y cerrar el diseño de dependencia/agrupamiento. No se elegirá un test por conveniencia.

## 10. Criterios de decisión

**HASA-001a pasa a revisión confirmatoria solo si:**
- el motor y el registro superan pruebas técnicas;
- el control emparejado es válido;
- la transmisión puede distinguirse de exposición directa;
- las métricas y reglas de exclusión están congeladas;
- existe un cálculo de tamaño muestral reproducible.

**HASA-001b solo puede ejecutarse si:**
- HASA-001a tiene resultados reproducibles;
- la utilidad original está identificada y puede retirarse sin alterar otras variables;
- los controles de recompensa, memoria, instrucción e imitación están implementados;
- la métrica primaria y el análisis están preregistrados.

Un resultado positivo apoyaría autonomización funcional bajo este modelo y condiciones. No demostraría experiencia subjetiva, fe, conciencia, comprensión fenomenológica, cultura humana ni civilización.

## 11. Estado y próximos hitos

| Hito | Estado |
|---|---|
| Auditoría de compatibilidad del repositorio | PARCIAL — motor actual no es multiagente |
| Pregunta e hipótesis | ESPECIFICADAS en borrador |
| Diseño por etapas | ESPECIFICADO en borrador |
| Variables y controles | PROPUESTOS |
| Métrica primaria y márgenes | PENDIENTES |
| Implementación aislada | NO IMPLEMENTADA |
| Pruebas | NO EJECUTADAS |
| Preregistro congelado | NO |
| Ejecución experimental | NO AUTORIZADA |

**Siguiente paso metodológico:** revisar independientemente este borrador, elegir la representación mínima de narrativa/norma/acción y cerrar las métricas antes de escribir el motor. No ejecutar campañas ni publicar resultados hasta congelar el protocolo.

---
NEURÍA · HASA-001 · v0.1 DRAFT
