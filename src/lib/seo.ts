import type { ShowcaseProject } from '../data/projects';
import {
  DEFAULT_HOME_DESCRIPTION,
  DEFAULT_HOME_TITLE,
  SITE_NAME,
  SITE_ORIGIN,
  getCategoryPath,
  getProjectPath,
  toAbsoluteUrl,
} from './slug';

const JSON_LD_SCRIPT_ID = 'vz-dynamic-jsonld';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export interface PageMetaOptions {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: 'website' | 'article';
  robots?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function applyPageMeta(options: PageMetaOptions): void {
  if (typeof document === 'undefined') return;
  const canonical = toAbsoluteUrl(options.path);
  const desc = options.description.trim().slice(0, 165) || DEFAULT_HOME_DESCRIPTION;
  const title = options.title.trim() || DEFAULT_HOME_TITLE;

  document.title = title;
  upsertMeta('name', 'description', desc);
  upsertMeta('name', 'robots', options.robots ?? 'index, follow');
  upsertLink('canonical', canonical);

  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', desc);
  upsertMeta('property', 'og:type', options.type ?? 'website');
  upsertMeta('property', 'og:url', canonical);

  upsertMeta('name', 'twitter:card', options.image ? 'summary_large_image' : 'summary');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', desc);

  if (options.image && /^https?:\/\//i.test(options.image)) {
    upsertMeta('property', 'og:image', options.image);
    upsertMeta('name', 'twitter:image', options.image);
  } else if (options.image && options.image.startsWith('/')) {
    const absImg = toAbsoluteUrl(options.image);
    upsertMeta('property', 'og:image', absImg);
    upsertMeta('name', 'twitter:image', absImg);
  }

  let scriptEl = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!options.jsonLd) {
    scriptEl?.remove();
    return;
  }
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = JSON_LD_SCRIPT_ID;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  const graph = Array.isArray(options.jsonLd) ? options.jsonLd : [options.jsonLd];
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

export function buildHomeJsonLd(): Array<Record<string, unknown>> {
  return [
    {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_ORIGIN,
      logo: `${SITE_ORIGIN}/assets/aistudio/vibezode-logo-light.webp`,
      sameAs: [
        'https://www.youtube.com/@vibezode',
        'https://www.instagram.com/vibezode',
        'https://x.com/vibezode',
        'https://github.com/vibezode',
      ],
    },
    {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_ORIGIN,
      description: DEFAULT_HOME_DESCRIPTION,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_ORIGIN}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildProjectJsonLd(project: ShowcaseProject): Array<Record<string, unknown>> {
  const path = getProjectPath(project);
  const absUrl = toAbsoluteUrl(path);
  const isGame = project.category === 'Game';
  const image = project.imageUrl
    ? project.imageUrl.startsWith('/')
      ? toAbsoluteUrl(project.imageUrl)
      : /^https?:\/\//i.test(project.imageUrl)
        ? project.imageUrl
        : undefined
    : undefined;

  const entity: Record<string, unknown> = isGame
    ? {
        '@type': 'VideoGame',
        name: project.title,
        url: absUrl,
        description: project.summary || project.description,
        genre: project.genre || 'Browser Game',
        gamePlatform: 'Web Browser',
        applicationCategory: 'Game',
        operatingSystem: 'Any',
        ...(image ? { image } : {}),
        ...(project.author ? { author: { '@type': 'Person', name: project.author } } : {}),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      }
    : {
        '@type': 'SoftwareApplication',
        name: project.title,
        url: absUrl,
        description: project.summary || project.description,
        applicationCategory: project.category === 'Dashboard' ? 'BusinessApplication' : 'WebApplication',
        operatingSystem: 'Web Browser',
        ...(image ? { image } : {}),
        ...(project.author ? { author: { '@type': 'Person', name: project.author } } : {}),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      };

  const breadcrumbs: Record<string, unknown> = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
      ...(project.genre
        ? [
            {
              '@type': 'ListItem',
              position: 2,
              name: project.genre,
              item: toAbsoluteUrl(getCategoryPath(project.genre)),
            },
            { '@type': 'ListItem', position: 3, name: project.title, item: absUrl },
          ]
        : [{ '@type': 'ListItem', position: 2, name: project.title, item: absUrl }]),
    ],
  };

  return [entity, breadcrumbs];
}

export function buildCategoryJsonLd(
  label: string,
  path: string,
  items: ShowcaseProject[]
): Array<Record<string, unknown>> {
  const absUrl = toAbsoluteUrl(path);
  return [
    {
      '@type': 'ItemList',
      name: `${label} on ${SITE_NAME}`,
      url: absUrl,
      numberOfItems: items.length,
      itemListElement: items.slice(0, 20).map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.title,
        url: toAbsoluteUrl(getProjectPath(item)),
      })),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
        { '@type': 'ListItem', position: 2, name: label, item: absUrl },
      ],
    },
  ];
}
