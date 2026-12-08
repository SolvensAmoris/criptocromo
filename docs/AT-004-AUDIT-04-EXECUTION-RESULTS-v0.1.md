# AT-004 — Auditoría independiente de ejecución y resultados v0.1

**Estado:** EXECUTION_VERIFIED / ARTIFACT_INTEGRITY_VERIFIED / METRICS_REPRODUCED  
**Límite:** SCIENTIFIC_VALIDITY_NOT_ESTABLISHED / NUMERICAL_CONVERGENCE_NOT_ESTABLISHED  
**Fecha de auditoría:** 2026-12-08  
**Campaña:** `ATANOR-AT004-001` · **Protocolo:** `ATANOR-AT004-001-AMENDMENT-01-v1.0.0`

## 1. Identidad y cadena de ejecución

- Workflow: [AT-004 frozen campaign, run 47252854155](https://github.com/SolvensAmoris/criptocromo/actions/runs/47252854155).
- Commit de control y disparo: `6976cd061e5ec57a06885c15db6774f4d6ab0283`.
- Fuente congelada efectivamente ejecutada: `9d9898709d508f55f7edf778a24b88dd8c9b02d2`.
- El log confirma ambos checkouts, Python 3.13.18, NumPy 2.3.5 y la ejecución del runner con el SHA congelado.
- El workflow terminó `success`: 90 ejecuciones, 30 primarias (`dt=0.1`) y 60 de sensibilidad (`dt=0.05, 0.025`).
- CI independiente del commit de control: [run 47252716938](https://github.com/SolvensAmoris/criptocromo/actions/runs/47252716938), completada. Registró 29 pruebas Python de AT-004, 36 pruebas JavaScript, compilación y auditoría de dependencias sin vulnerabilidades reportadas. Esta CI valida controles de software; no sustituye la auditoría del artefacto ni valida afirmaciones científicas.

La diferencia entre el commit de control y el SHA de fuente no es una discrepancia: el workflow consulta la autorización desde `main` y después hace checkout explícito del commit congelado. El log acredita esa secuencia.

## 2. Integridad del artefacto

Artefacto de Actions: `ATANOR-AT004-001-47252854155-1`, ID `15803825178`.

- Tamaño descargado: 11,216,069 bytes.
- Copia permanente publicada en [GitHub Release `ATANOR-AT004-001-v1.0.0`](https://github.com/SolvensAmoris/criptocromo/releases/tag/ATANOR-AT004-001-v1.0.0), asset `ATANOR-AT004-001-47252854155-1.zip` (11,216,069 bytes). La publicación se realizó mediante workflow [run 48019443363](https://github.com/SolvensAmoris/criptocromo/actions/runs/48019443363), con verificación SHA-256 antes de la carga. GitHub reporta el asset como `uploaded`.
- SHA-256 del ZIP: `616b021efbaab83156174e861663c6093cd5f5cf8e69c13efe878c6e47aaa1c1`; coincide con el digest publicado por GitHub.
- El ZIP supera la prueba de integridad y contiene 182 entradas: 90 `results.json`, 90 manifiestos individuales, `summary.json` y `campaign-manifest.json`.
- Los 90 hashes y tamaños de `results.json` coinciden con sus manifiestos.
- Se recalcularon los 90 `run_id` a partir de sus identidades canónicas: 90/90 coinciden.
- Los cuatro SHA-256 de insumos declarados en los manifiestos coinciden con los archivos recuperados del commit congelado: modelo, dependencias, runner y protocolo.
- El hash de `summary.json` coincide con `campaign-manifest.json`.

**Retención:** GitHub indica expiración del artefacto el 2027-03-04. La preservación de largo plazo sigue pendiente.

## 3. Reproducción de métricas

Se recalcularon las métricas primarias desde los 90 historiales `r_history` y el promedio trapezoidal de la ventana [490.1, 500.0]. No se encontraron valores no finitos, ejes temporales no crecientes ni discrepancias en los valores publicados. Una reejecución independiente de la semilla 0 para los tres valores de K en `dt=0.1` reprodujo exactamente las trazas completas de la campaña.

### Resultados primarios

| K | Criterio preregistrado | Cumplimiento | Media | DE muestral | Mediana | Rango | IC Wilson 95% de proporción |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0.2 | R < 0.4 | 0/10 | 0.765069 | 0.116438 | 0.794984 | 0.522648–0.886721 | 0.000–0.278 |
| 0.5 | 0.4 ≤ R ≤ 0.8 | 0/10 | 0.969734 | 0.013170 | 0.969894 | 0.947779–0.989403 | 0.000–0.278 |
| 0.85 | R > 0.7 | 10/10 | 0.990485 | 0.003938 | 0.990198 | 0.983738–0.996399 | 0.722–1.000 |

La campaña completó su ejecución, pero eso no significa que todos los criterios experimentales se hayan satisfecho. Los resultados no respaldan los criterios registrados para K=0.2 ni K=0.5; sí satisfacen el criterio de K=0.85 en las diez semillas. El protocolo no define un umbral agregado de éxito de campaña.

## 4. Sensibilidad al paso temporal

La comparación usa el promedio trapezoidal en la misma ventana física para los tres pasos. Las diferencias absolutas medias respecto de `dt=0.1` fueron:

| K | dt=0.05 | dt=0.025 |
|---:|---:|---:|
| 0.2 | 0.029307 | 0.026579 |
| 0.5 | 0.00000542 | 0.00000810 |
| 0.85 | 0.00000124 | 0.00000183 |

En K=0.2 la mediana de las diferencias fue 0.001984 y 0.005808, pero los máximos alcanzaron 0.148631 y 0.156422. La media está influida por unas pocas semillas y la diferencia no disminuye de forma uniforme al refinar el paso. Para K=0.5 y K=0.85 las diferencias observadas son mucho menores, pero no existe tolerancia preregistrada para convertirlas en una prueba formal de convergencia.

**Conclusión numérica:** sensibilidad descriptiva completada; convergencia numérica no demostrada.

## 5. Interpretación y límites

1. El resultado describe únicamente el modelo computacional especificado y los parámetros de esta campaña.
2. La asignación de cuatro grupos a ciclos, las amplitudes iguales y la normalización global son decisiones prospectivas del modelo, no hallazgos arqueológicos.
3. La campaña no demuestra que el mecanismo histórico de Anticitera operara como una red de Kuramoto, ni establece causalidad, emergencia, sinergia o validez externa.
4. El parámetro global (r(t)) mide concentración de fases; por sí solo no demuestra bloqueo de fase sostenido, igualdad de frecuencias ni organización local.
5. Los intervalos de Wilson describen la proporción de semillas que satisface cada criterio bajo este diseño; no corrigen la ausencia de validez externa ni convierten las semillas en una muestra representativa de sistemas físicos.

## 6. Disposición

- **Ejecución:** verificada.
- **Integridad de artefactos y manifiestos:** verificada.
- **Métricas derivadas del artefacto:** reproducidas.
- **Criterios primarios:** K=0.2 FAIL (0/10); K=0.5 FAIL (0/10); K=0.85 PASS (10/10).
- **Convergencia numérica:** no establecida.
- **Correspondencia histórica y validez externa:** no evaluadas / no establecidas.
- **Archivo permanente del artefacto:** pendiente.

Este informe actualiza el estado de ejecución respecto de la auditoría de preparación v0.3, que permanece como registro histórico del estado previo a la campaña. No modifica el preregistro original ni la enmienda congelada.
