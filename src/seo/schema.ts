import type { Thing } from 'schema-dts';
import { SITE } from '../config/site';

const origin = SITE.url.replace(/\/$/, '');

export const ids = {
  org: `${origin}/#organization`,
  site: `${origin}/#website`,
  business: `${origin}/#business`,
  founder: `${origin}/#mirco`,
} as const;

export const abs = (path: string): string => new URL(path, `${origin}/`).href;

export function organizationNode(): Thing {
  return {
    '@type': 'Organization',
    '@id': ids.org,
    name: SITE.legalName,
    url: `${origin}/`,
    logo: abs('/favicon.ico'),
    founder: { '@id': ids.founder },
    sameAs: [...SITE.sameAs],
  };
}

export function founderNode(): Thing {
  return {
    '@type': 'Person',
    '@id': ids.founder,
    name: SITE.founderName,
    jobTitle: SITE.founderRole,
    worksFor: { '@id': ids.org },
    alumniOf: {
      '@type': 'CollegeOrUniversity',
      name: SITE.university,
    },
    knowsAbout: [
      'Cálculo estructural',
      'Ingeniería civil',
      'Modelado BIM estructural',
      'Autodesk Revit',
      'CSI ETABS',
      'Autodesk Robot Structural Analysis',
      'CSI SAFE',
      'LaTeX',
      'EC Construct',
    ],
  };
}

export function websiteNode(): Thing {
  return {
    '@type': 'WebSite',
    '@id': ids.site,
    url: `${origin}/`,
    name: SITE.name,
    inLanguage: SITE.locale,
    publisher: { '@id': ids.org },
  };
}

export function businessNode(): Thing {
  return {
    '@type': 'ProfessionalService',
    '@id': ids.business,
    name: SITE.name,
    description:
      'Cálculo y diseño estructural de alta precisión, modelado BIM en Revit y optimización de acero y hormigón para estudios de arquitectura y constructoras. Portafolio que incluye a EC Construct.',
    url: `${origin}/`,
    telephone: SITE.phone,
    email: SITE.email,
    image: abs(SITE.defaultOg),
    founder: { '@id': ids.founder },
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE.address.city,
      addressRegion: SITE.address.region,
      addressCountry: SITE.address.country,
    },
    areaServed: [
      { '@type': 'City', name: 'La Paz' },
      { '@type': 'Country', name: 'Bolivia' },
      { '@type': 'AdministrativeArea', name: 'Latinoamérica, España y EE.UU. (remoto)' },
    ],
    sameAs: [...SITE.sameAs],
    parentOrganization: { '@id': ids.org },
  };
}

export function webPageNode(path: string, name: string, description: string): Thing {
  return {
    '@type': 'WebPage',
    '@id': `${abs(path)}#webpage`,
    url: abs(path),
    name,
    description,
    isPartOf: { '@id': ids.site },
    about: { '@id': ids.business },
    inLanguage: SITE.locale,
  };
}

export function contactPageNode(path: string, name: string, description: string): Thing {
  return {
    '@type': 'ContactPage',
    '@id': `${abs(path)}#webpage`,
    url: abs(path),
    name,
    description,
    isPartOf: { '@id': ids.site },
    about: { '@id': ids.business },
    inLanguage: SITE.locale,
  };
}

export function serviceNode(path: string, name: string, description: string): Thing {
  return {
    '@type': 'Service',
    '@id': `${abs(path)}#service`,
    name,
    description,
    serviceType: name,
    provider: { '@id': ids.business },
    areaServed: [
      { '@type': 'Country', name: 'Bolivia' },
      { '@type': 'AdministrativeArea', name: 'Latinoamérica, España y EE.UU.' },
    ],
  };
}

export function breadcrumbs(trail: ReadonlyArray<{ name: string; path: string }>): Thing {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      item: abs(t.path),
    })),
  };
}
