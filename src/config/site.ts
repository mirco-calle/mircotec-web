export interface NavItem {
  label: string;
  href: string;
  cta?: boolean;
}

export interface StoryChapter {
  id: string;
  number: string;
  eyebrow: string;
  title: string;
  description: string;
  side: 'left' | 'right';
  progressRange: readonly [number, number];
}

export interface ServicePackage {
  id: string;
  badge: string;
  name: string;
  audience: string;
  focus: string;
  includes: readonly string[];
  valueProp: string;
  ctaLabel: string;
  featured?: boolean;
}

export interface ServiceBlock {
  id: string;
  title: string;
  description: string;
  idealFor?: string;
  deliverables: readonly string[];
}

export interface MethodologyStep {
  number: string;
  title: string;
  description: string;
}

export interface ProjectCase {
  id: string;
  tag: string;
  title: string;
  clientType: string;
  challenge: string;
  solution: string;
  deliverables: string;
  isTemplate?: boolean;
}

export const SITE = {
  name: 'MircoTec',
  legalName: 'MircoTec — Ingeniería Estructural, BIM y Automatización',
  founderName: 'Mirco',
  founderRole: 'Ingeniero Civil · Fundador de MircoTec & CEO de EC Construct',
  portfolioCompany: 'EC Construct',
  university: 'Universidad Mayor de San Andrés (UMSA)',
  url: (import.meta.env.SITE ?? 'https://mircotec.bo') as `https://${string}`,
  locale: 'es',
  ogLocale: 'es_BO',
  phone: '+59163136673',
  phoneDisplay: '+591 63136673',
  whatsapp: '59163136673',
  email: 'ecconstructbo@gmail.com',
  facebook: 'https://www.facebook.com/profile.php?id=61592847403991',
  address: {
    city: 'La Paz',
    region: 'La Paz',
    country: 'BO',
    display: 'La Paz, Bolivia (Atención nacional e internacional remota)',
  },
  sameAs: ['https://www.facebook.com/profile.php?id=61592847403991'] as const,
  defaultOg: '/og/default.jpg',
  nav: [
    { label: 'Inicio', href: '/' },
    { label: 'Servicios', href: '/servicios/' },
    { label: 'Metodología', href: '/metodologia/' },
    { label: 'Proyectos', href: '/proyectos/' },
    { label: 'Sobre Mí', href: '/sobre-mi/' },
    { label: 'Contacto', href: '/contacto/', cta: true },
  ] satisfies readonly NavItem[],
  stack: [
    'ETABS',
    'Autodesk Robot',
    'SAFE',
    'Autodesk Revit',
    'AutoCAD',
    'LaTeX',
  ] as const,
  hero: {
    eyebrow: 'MircoTec · Ingeniería Estructural B2B · La Paz, Bolivia',
    title: 'Cálculo Estructural de Alta Precisión y Modelado BIM para Estudios y Constructoras.',
    subtitle:
      'Transformamos tus diseños arquitectónicos en estructuras seguras, optimizadas y listas para construir en tiempos récord.',
    primaryCtaLabel: 'Solicitar Cotización',
    primaryCtaHref: '/contacto/',
    secondaryCtaLabel: 'Ver Servicios',
    secondaryCtaHref: '/servicios/',
    founderCaption: 'Ing. Mirco — Fundador de MircoTec · CEO de EC Construct',
    scrollHint: 'Haz scroll para construir la estructura en 3D',
  },
  storyChapters: [
    {
      id: 'recorrido-cimentacion',
      number: '01',
      eyebrow: 'Velocidad sin sacrificar rigor',
      title: 'Cimentaciones y pórticos diseñados en días, no semanas',
      description:
        'Desde zapatas y muros hasta el último nivel: flujos automatizados en ETABS, Robot y SAFE para reducir tiempos de entrega e iteración ante cambios arquitectónicos.',
      side: 'left',
      progressRange: [0.05, 0.36],
    },
    {
      id: 'recorrido-bim',
      number: '02',
      eyebrow: 'Cero conflictos en obra (BIM)',
      title: 'Modelo estructural en Revit coordinado con tu arquitectura',
      description:
        'Hablo el mismo idioma que tu equipo de arquitectura. Entrego modelos en Revit (LOD 300–350) coordinados para evitar interferencias e imprevistos en obra.',
      side: 'right',
      progressRange: [0.36, 0.68],
    },
    {
      id: 'recorrido-optimizacion',
      number: '03',
      eyebrow: 'Estructuras optimizadas y auditables',
      title: 'Optimización de acero y hormigón con memoria en LaTeX',
      description:
        'Un sobredimensionamiento innecesario cuesta caro. Analizo alternativas para optimizar cuantías cumpliendo estrictamente la normativa vigente y documentando cada verificación.',
      side: 'left',
      progressRange: [0.68, 1.0],
    },
  ] satisfies readonly StoryChapter[],
  pillars: [
    {
      title: 'Velocidad sin sacrificar rigor',
      description:
        'Gracias a flujos de trabajo automatizados, reduzco los tiempos de entrega e iteración ante cambios arquitectónicos.',
    },
    {
      title: 'Cero conflictos en obra (BIM)',
      description:
        'Hablo el mismo idioma que tu equipo de arquitectura. Entrego modelos en Revit coordinados para evitar choques e imprevistos.',
    },
    {
      title: 'Estructuras optimizadas',
      description:
        'Un sobredimensionamiento innecesario cuesta caro. Analizo alternativas para optimizar el uso de acero y hormigón cumpliendo estrictamente la norma.',
    },
  ] as const,
  homeServices: [
    {
      title: 'Cálculo y Diseño Estructural',
      description: 'Edificaciones, viviendas y naves industriales con planos ejecutivos y memoria en LaTeX.',
      href: '/servicios/#calculo-diseno',
    },
    {
      title: 'Modelado y Coordinación BIM',
      description: 'Revit estructural (LOD 300/350), detección temprana de interferencias y cómputos métricos.',
      href: '/servicios/#modelado-bim',
    },
    {
      title: 'Tercerización para Estudios',
      description: 'Soporte ágil y continuo para estudios de arquitectura, BIM e ingeniería en el exterior.',
      href: '/servicios/#paquetes',
    },
  ] as const,
  packages: [
    {
      id: 'esencial',
      badge: 'Paquete 1',
      name: 'Esencial',
      audience: 'Ideal para Estudios de Arquitectura',
      focus: 'Viviendas unifamiliares, multifamiliares pequeñas, comercios y remodelaciones.',
      includes: [
        'Análisis y diseño estructural completo (ETABS / Robot / SAFE).',
        'Planos estructurales ejecutivos listos para aprobación y obra (AutoCAD / PDF).',
        'Memoria de cálculo profesional maquetada en LaTeX.',
        '1 ronda de ajustes por cambios arquitectónicos sin costo adicional.',
      ],
      valueProp:
        'Entregas rápidas para que tu estudio no frene la aprobación municipal ni el inicio de obra.',
      ctaLabel: 'Cotizar Paquete Esencial',
    },
    {
      id: 'bim-pro',
      badge: 'Paquete 2 · Recomendado',
      name: 'BIM Pro & Optimización',
      audience: 'Ideal para Constructoras e Inmobiliarias',
      focus: 'Edificios de departamentos, naves industriales, proyectos comerciales medianos y grandes.',
      includes: [
        'Todo lo del Paquete Esencial.',
        'Modelo estructural BIM en Revit (LOD 300/350) coordinado con la arquitectura para evitar interferencias en obra.',
        'Optimización estructural: análisis comparativo de alternativas para reducir cuantías de acero y hormigón sin comprometer la normativa vigente.',
        'Cómputos métricos base extraídos directamente del modelo.',
        'Reunión de coordinación técnica con el equipo de obra o arquitectura.',
      ],
      valueProp:
        'Ahorra miles de dólares en materiales y elimina los sobrecostos por errores de coordinación en obra.',
      ctaLabel: 'Cotizar BIM Pro',
      featured: true,
    },
    {
      id: 'partner',
      badge: 'Paquete 3',
      name: 'Partner Estructural / Tercerización',
      audience: 'Ideal para Estudios BIM y Exterior',
      focus: 'Firmas de ingeniería, estudios de arquitectura con alto volumen y clientes en Latinoamérica, España o EE.UU.',
      includes: [
        'Soporte continuo por proyecto o bolsa de proyectos mensual.',
        'Interoperabilidad completa entre cálculo (ETABS / Robot / SAFE) y modelado (Revit).',
        'Detallado de planos estructurales bajo estándares del cliente.',
        'Reportes técnicos y memorias de cálculo automatizadas y auditables.',
      ],
      valueProp: 'Escala la capacidad técnica de tu firma sin aumentar tu planilla fija.',
      ctaLabel: 'Consultar Alianza B2B',
    },
  ] satisfies readonly ServicePackage[],
  serviceBlocks: [
    {
      id: 'calculo-diseno',
      title: 'Cálculo y Diseño Estructural',
      description:
        'Desarrollo integral de ingeniería estructural para edificaciones de hormigón armado, estructuras metálicas y fundaciones.',
      deliverables: [
        'Modelos analíticos en ETABS, Robot Structural Analysis y SAFE.',
        'Planos estructurales detallados en AutoCAD / Revit.',
        'Memoria de cálculo clara, auditable y maquetada profesionalmente en LaTeX.',
      ],
    },
    {
      id: 'modelado-bim',
      title: 'Modelado BIM Estructural (Revit)',
      description:
        'Integración total con el flujo de trabajo de tu estudio de arquitectura o constructora.',
      deliverables: [
        'Modelo 3D estructural en Revit (LOD 300 a 350).',
        'Detección temprana de interferencias con arquitectura.',
        'Extracción de tablas de planificación y cómputos métricos base.',
      ],
    },
    {
      id: 'optimizacion',
      title: 'Optimización y Revisión de Estructuras',
      description:
        'Auditoría y recalibración de proyectos existentes para reducir costos de materiales sin comprometer la seguridad estructural.',
      idealFor:
        'Constructoras e inmobiliarias que buscan proteger su margen frente a la variación de precios de materiales.',
      deliverables: [
        'Comparativa técnica de secciones y cuantías de acero y hormigón.',
        'Verificación normativa estricta de los elementos críticos.',
        'Recomendaciones ejecutivas para reducir desperdicio y costo de obra.',
      ],
    },
  ] satisfies readonly ServiceBlock[],
  methodologySteps: [
    {
      number: '01',
      title: 'Recepción y Diagnóstico',
      description:
        'Revisión de la arquitectura (CAD o Revit), estudio de suelos y definición del sistema estructural más eficiente.',
    },
    {
      number: '02',
      title: 'Análisis y Optimización Automatizada',
      description:
        'Modelado en ETABS, Robot o SAFE asistido por herramientas de automatización para evaluar múltiples escenarios y optimizar cuantías.',
    },
    {
      number: '03',
      title: 'Modelado BIM y Detallado',
      description:
        'Traslado del cálculo a Revit y AutoCAD para generar planos limpios, constructivos y sin ambigüedades.',
    },
    {
      number: '04',
      title: 'Documentación y Entrega',
      description:
        'Entrega de planos ejecutivos, modelo 3D y memoria de cálculo generada en LaTeX con estándar editorial.',
    },
  ] satisfies readonly MethodologyStep[],
  techEcosystem: [
    {
      category: 'Cálculo y Análisis',
      items: ['CSI ETABS', 'CSI SAFE', 'Autodesk Robot Structural Analysis'],
    },
    {
      category: 'Modelado y Planos',
      items: ['Autodesk Revit', 'AutoCAD'],
    },
    {
      category: 'Automatización y Documentación',
      items: [
        'Hojas de cálculo avanzadas (Excel)',
        'Automatización de flujos de ingeniería',
        'Documentación técnica en LaTeX',
      ],
    },
  ] as const,
  projects: [
    {
      id: 'ec-construct-portafolio',
      tag: 'Empresa en Portafolio · CEO',
      title: 'EC Construct — Ingeniería Estructural y Gestión de Proyectos',
      clientType: 'Firma dirigida por Mirco (Portafolio MircoTec)',
      challenge:
        'Consolidar servicios de cálculo estructural, modelado BIM y coordinación técnica bajo una estructura ágil enfocada en constructoras y estudios de arquitectura.',
      solution:
        'Dirección técnica e implementación de flujos estandarizados entre análisis estructural (ETABS, Robot, SAFE), Revit y documentación en LaTeX.',
      deliverables: 'Dirección Estructural + Coordinación BIM + Paquetes B2B.',
    },
    {
      id: 'edificio-8-niveles-robot',
      tag: 'Modelo 3D en Portada',
      title: 'Estructura Aporticada de Hormigón Armado — 8 Niveles',
      clientType: 'Proyecto de referencia técnica (Robot Structural Analysis)',
      challenge:
        'Representación integral de la secuencia constructiva de un edificio de 8 niveles con zapatas, muros, columnas, vigas, losas y escaleras coordinadas.',
      solution:
        'Flujo de análisis en Autodesk Robot Structural Analysis exportado a modelo 3D interactivo para visualizar la secuencia estructural completa al hacer scroll en la portada.',
      deliverables: 'Modelo analítico Robot + Secuencia 3D + Documentación técnica auditable.',
    },
    {
      id: 'caso-multifamiliar-referencia',
      tag: 'Caso Modelo · Vivienda / Edificio',
      title: 'Edificio Multifamiliar 6 Niveles — Zona Sur, La Paz',
      clientType: 'Estudio de Arquitectura / Constructora',
      challenge:
        'Terreno con pendiente pronunciada y necesidad de reducir tiempos de entrega sin perder coordinación con arquitectura.',
      solution:
        'Análisis sísmico y de fundaciones en ETABS y SAFE, coordinación estructural en Revit y optimización de losas y vigas.',
      deliverables: 'Modelo BIM + Planos Ejecutivos + Memoria en LaTeX.',
      isTemplate: true,
    },
  ] satisfies readonly ProjectCase[],
  values: [
    {
      title: 'Rigor Técnico',
      description: 'Cumplimiento estricto de normativas estructurales vigentes en cada verificación.',
    },
    {
      title: 'Claridad Documental',
      description: 'Planos fáciles de leer en obra y memorias de cálculo impecables en LaTeX.',
    },
    {
      title: 'Compromiso con los Plazos',
      description: 'Entregas puntuales para que tus proyectos y aprobaciones nunca se detengan.',
    },
  ] as const,
} as const;
