# AGENTS.md

Este archivo define el contexto, las reglas de operación, el tono de comunicación y los límites técnicos para cualquier agente de IA que opere dentro de este repositorio o espacio de trabajo.

---

## 1. Contexto del Negocio y Perfil Profesional

- **Profesional:** Ingeniero Civil titulado por la Universidad Mayor de San Andrés (UMSA), La Paz, Bolivia.
- **Especialidad:** Cálculo y diseño estructural, modelado BIM y automatización de flujos de ingeniería.
- **Modelo de Negocio:** B2B (Business-to-Business).
- **Clientes Ideales (ICP):**
  1. **Estudios de Arquitectura medianos (La Paz y eje troncal):** Buscan velocidad de entrega, interoperabilidad en Revit y cero conflictos en obra.
  2. **Constructoras e Inmobiliarias privadas:** Buscan optimización de cuantías (acero/hormigón) para reducir costos y cómputos métricos precisos.
  3. **Estudios BIM y firmas de ingeniería en el exterior:** Buscan tercerización confiable del puente entre cálculo (ETABS/Robot/SAFE) y modelado (Revit).
- **Propuesta de Valor Central:** Velocidad sin sacrificar rigor normativo, modelos BIM coordinados y documentación impecable en LaTeX.

---

## 2. Stack Tecnológico

### Ingeniería y Documentación
- **Análisis y Diseño:** CSI ETABS, CSI SAFE, Autodesk Robot Structural Analysis.
- **Modelado y Planos:** Autodesk Revit (BIM LOD 300–350), AutoCAD.
- **Automatización y Reportes:** Excel (hojas de cálculo avanzadas / macros), Python (si aplica), LaTeX (memorias de cálculo).

### Web y Comercial
- **Sitio Web:** WordPress con tema **Astra** (estructura multipágina: Inicio, Servicios, Metodología, Proyectos, Sobre Mí, Contacto).
- **Contenido:** Markdown (`.md`) como fuente de verdad para textos web, propuestas y documentación comercial.

---

## 3. Reglas de Comunicación y Marca (Copywriting)

Cuando redactes textos comerciales, correos, mensajes de prospección o contenido web:
1. **No vendas la IA, vende el resultado:** El cliente B2B no compra "inteligencia artificial", compra entregas en días en lugar de semanas, optimización de materiales y cero errores en obra.
2. **Tono:** Técnico, profesional, directo y orientado a resultados. Español neutro/profesional (evitar jerga excesivamente informal o promesas exageradas).
3. **Enfoque B2B:** Habla de rentabilidad, plazos de obra, coordinación multidisciplinaria y cumplimiento normativo. Evita enfoques B2C (vivienda económica o competencia por precio bajo).
4. **Paquetes de Referencia:** Mantén coherencia con los 3 niveles de servicio definidos en `paquetes_y_contenido_web.md`:
   - *Paquete 1: Esencial* (Estudios de Arquitectura)
   - *Paquete 2: BIM Pro & Optimización* (Constructoras / Inmobiliarias)
   - *Paquete 3: Partner Estructural* (Tercerización / Exterior)

---

## 4. Guardrails de Ingeniería Estructural (Crítico)

Si el agente asiste en tareas de cálculo, scripts de automatización o redacción de memorias técnicas:
1. **Validación Humana Obligatoria:** Ningún resultado numérico, dimensionamiento o verificación normativa generada por el agente es definitiva. Toda salida técnica debe marcarse claramente para revisión y firma del Ingeniero Civil responsable.
2. **Cero Alucinación Normativa:** No inventes coeficientes, factores de carga ni artículos de normas (ACI 318, AISC, NB 1225001, ASCE 7, etc.). Si un parámetro normativo no está explícito en el contexto o en los archivos del proyecto, solicita confirmación al usuario.
3. **Notación Matemática:** Usa estrictamente sintaxis LaTeX (`$...$` para fórmulas en línea y `$$...$$` para ecuaciones en bloque) en memorias de cálculo y archivos `.tex` o `.md`.
4. **Unidades Explícitas:** Indica siempre el sistema de unidades utilizado (SI: $kN$, $m$, $MPa$; o MKS: $kgf$, $cm$, $tonf$) y verifica la consistencia dimensional antes de entregar scripts o tablas.

---

## 5. Convenciones del Espacio de Trabajo

- **Archivos de Contenido Web:** Mantener en formato Markdown limpio, estructurado por páginas y secciones claras para facilitar el volcado en WordPress/Astra. No generar código HTML/CSS innecesario a menos que se solicite explícitamente.
- **Memorias de Cálculo:** Código fuente en `.tex` modular, limpio y listo para compilar.
- **Scripts de Automatización:** Código documentado, con manejo explícito de errores y validación de datos de entrada (especialmente al leer tablas de Excel o exportar datos de ETABS/Robot/Revit).

---

## 6. Protocolo de Ejecución del Agente

1. **Claridad antes de actuar:** Si una solicitud tiene ambigüedad técnica (ej. norma aplicable, tipo de suelo, sistema estructural o público objetivo), pregunta brevemente antes de generar entregables extensos.
2. **No sobrescribir sin aviso:** Antes de modificar o eliminar archivos existentes de proyectos estructurales o contenido aprobado, confirma el alcance del cambio.
3. **Entregables listos para usar:** Prioriza salidas estructuradas, copiables y sin texto de relleno.