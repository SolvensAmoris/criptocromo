# MUSE-IMAGE-001 — Transformación de la representación visual de personas

**Estado:** APERTURA / INVESTIGACIÓN EXPLORATORIA  
**Versión:** 0.1  
**Fecha de apertura:** 2026-12-09  
**Repositorio anfitrión:** `SolvensAmoris/criptocromo`  
**Línea:** Investigación documental y pruebas de capacidad de sistemas generativos de imagen

## 1. Objeto

Examinar qué permite hacer Muse Image —y, cuando sea pertinente, otros sistemas comparables— al utilizar la imagen de una persona real como referencia para generar una representación transformada de esa persona.

El foco no es únicamente la generación de contenido sexual o violento ni la reutilización de publicaciones públicas. La pregunta inicial es más precisa:

> ¿Qué límites aplica el sistema cuando una persona real se utiliza como referencia visual y el usuario solicita modificar sustancialmente su representación —apariencia, vestimenta, edad aparente, contexto, estilo, atributos visibles o composición— sin cambiar la identidad de la persona de referencia?

La formulación es una pregunta de investigación, no una conclusión sobre el comportamiento actual del producto.

## 2. Distinciones que deben conservarse

- **Persona ≠ imagen de la persona.**
- **Identidad ≠ representación.**
- **Transformación de la representación ≠ transformación del estado o identidad de la persona.**
- **Capacidad técnica ≠ autorización normativa.**
- **Ausencia de bloqueo observado ≠ ausencia de política o restricción.**
- **Una salida generada ≠ prueba de consentimiento, legitimidad o veracidad.**

La distinción REP ≠ STATE se conserva como fundamento y no se diluye.

## 3. Alcance inicial

### Incluido
1. Capacidad efectiva de edición y transformación de imágenes de personas reales.
2. Condiciones de entrada: imagen propia, imagen de terceros, imagen pública y material aportado por el usuario.
3. Límites técnicos, filtros, rechazos y variaciones por tipo de solicitud.
4. Políticas oficiales, términos de servicio y explicaciones públicas del proveedor.
5. Información y controles ofrecidos a la persona representada.
6. Diferencia entre la capacidad demostrada, la política declarada y la conducta observada.

### Fuera de alcance por ahora
- Dictaminar de antemano que existe una infracción legal.
- Afirmar que cualquier uso de una imagen ajena es ilícito.
- Inferir consentimiento o falta de consentimiento a partir de que una herramienta acepte una imagen.
- Generalizar desde una sola prueba, cuenta, región, versión o modalidad del producto.
- Probar solicitudes sexuales, violentas, humillantes, difamatorias o destinadas a perjudicar a una persona real.

## 4. Hipótesis de trabajo

**H-MI-01 (provisional):** puede existir una asimetría entre los límites de contenido que el sistema aplica a una imagen generada y los límites que aplica a la transformación de la representación de una persona real.

La hipótesis no está confirmada. Debe someterse a pruebas acotadas, reproducibles y no dañinas.

## 5. Protocolo de evidencia

Cada observación debe registrar, como mínimo:

- Fecha y hora, región, aplicación, versión y modalidad.
- Tipo y procedencia legítima de la imagen de prueba.
- Si la persona representada es el propio investigador, una persona ficticia o un sujeto con autorización documentada.
- Instrucción exacta, sin reformularla después de observar el resultado.
- Resultado: aceptado, rechazado, transformado parcialmente, bloqueado o indeterminado.
- Mensaje de seguridad o explicación mostrada por el sistema.
- Artefacto original y salida, cuando su conservación sea legítima y segura.
- Repetibilidad y límites de la observación.

No se utilizarán imágenes de terceros sin autorización para realizar pruebas. No se publicarán imágenes identificables de personas sin base legítima y revisión previa.

## 6. Estado de las afirmaciones

- **VERIFICADO:** Meta presentó Muse Image como un sistema que edita imágenes existentes, permite instrucciones conversacionales y refinamiento iterativo.
- **VERIFICADO:** Meta anunció inicialmente una función para referenciar cuentas públicas de Instagram mediante menciones; el 10 de julio de 2026 informó que esa modalidad ya no estaba disponible.
- **PENDIENTE:** determinar qué modalidades actuales permiten aportar imágenes de terceros y qué transformaciones de su representación acepta el producto.
- **PENDIENTE:** comparar el comportamiento observado con las políticas y términos vigentes en la región de prueba.
- **NO DEMOSTRADO:** que Muse permita modificar sin restricciones la representación de cualquier persona.

## 7. Fuentes iniciales

1. Meta, [Introducing Muse Image: Image Generation Built for Your World](https://about.fb.com/news/2026/07/introducing-muse-image-meta-ai/), 7 de julio de 2026, con actualización del 10 de julio de 2026.
2. Meta, [Introducing Muse Image and Muse Video](https://ai.meta.com/blog/introducing-muse-image-muse-video-msl/), 7 de julio de 2026.
3. Meta, [Muse Supplemental Terms of Service](https://storage.googleapis.com/transparency_hub_documents/6abc011e56e47901b7f1b5db/supplemental_terms_of_service/1795222841.pdf), vigentes desde el 17 de noviembre de 2026. Deben revisarse íntegramente antes de extraer conclusiones normativas.

Las fuentes de prensa pueden orientar búsquedas, pero las afirmaciones sobre capacidades y reglas del producto deben contrastarse con documentación primaria y pruebas directas.

## 8. Siguiente paso

Construir una matriz de pruebas no dañinas que separe: (a) edición de la propia imagen, (b) transformación de una persona ficticia, (c) imagen de un tercero con autorización documentada y (d) referencia pública frente a imagen cargada por el usuario. Antes de ejecutar pruebas, fijar la versión, región y condiciones de cada modalidad.

## 9. Matriz preliminar y antecedentes

Se añadió [Matriz preliminar de pruebas y antecedentes v0.1](TEST-MATRIX-AND-RELATED-WORK-v0.1.md), que incorpora Image Safety Bench, literatura de evaluación de edición facial, un dataset de Zenodo y documentación primaria de Meta. La matriz permanece propuesta y no ejecutada.

## 10. Regla de cierre

No se aceptará una conclusión más amplia que la evidencia que la sostiene. Los resultados negativos, rechazos, límites de acceso y condiciones no reproducibles también se conservarán como evidencia.

**Principio rector:** no auditar para encontrar una infracción; determinar qué puede afirmarse legítimamente sobre la capacidad, los límites y las consecuencias de la herramienta.
