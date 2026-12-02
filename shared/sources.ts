/**
 * Every constant the engine uses points at one of these sources, so the UI and docs can
 * show where a number came from. Keep entries short; full citations live in docs/METHODOLOGY.md.
 */
export const SOURCES = {
  epaEfh: {
    id: 'epaEfh',
    title: 'US EPA Exposure Factors Handbook (2011), Chapter 6, Table 6-2',
    url: 'https://www.epa.gov/expobox/about-exposure-factors-handbook',
  },
  persily: {
    id: 'persily',
    title: 'Persily & de Jonge (2017), Indoor Air 27(5), Table 5',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5666301/',
  },
  cpcb: {
    id: 'cpcb',
    title: 'CPCB National Air Quality Index (2014) breakpoints',
    url: 'https://cpcb.nic.in/national-air-quality-index/',
  },
  teri: {
    id: 'teri',
    title: 'TERI, per-passenger emissions by mode in Delhi (2023)',
    url: 'https://teriin.org/sites/default/transport/Per_passenger_emission_in_Delhi_Different_Modes.pdf',
  },
  indoorSources: {
    id: 'indoorSources',
    title: 'Published indoor PM2.5 emission rates (cooking, incense, mosquito coils)',
    url: 'https://www.osti.gov/biblio/1172959',
  },
  chenZhao: {
    id: 'chenZhao',
    title: 'Chen & Zhao (2011), Atmos. Environ. 45:275, indoor/outdoor particle model',
    url: 'https://doi.org/10.1016/j.atmosenv.2010.09.048',
  },
  openaq: {
    id: 'openaq',
    title: 'OpenAQ API v3 (measured stations)',
    url: 'https://docs.openaq.org',
  },
  openMeteo: {
    id: 'openMeteo',
    title: 'Open-Meteo Air Quality API (CAMS model forecast)',
    url: 'https://open-meteo.com/en/docs/air-quality-api',
  },
  product: {
    id: 'product',
    title: 'Hawa Prahari product rule (not an official standard)',
    url: '',
  },
} as const;

export type SourceId = keyof typeof SOURCES;
