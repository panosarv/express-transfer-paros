import { createRouter, createWebHistory } from 'vue-router';
import Home from './pages/Home.vue';
import { TOUR_NAMES } from './data/tour-names';

const NAME = 'Express Transfer Paros';
const DEFAULT_TITLE = `${NAME} | Transfer Services in Paros`;
const DEFAULT_DESC = 'Private airport, port and hotel transfers and island tours on Paros, Greece, with a local driver. Book online, by phone or on WhatsApp.';

const section = (path, title, description) => ({ path: `/${path}`, component: Home, meta: { scrollTo: `#${path}`, title: `${title} | ${NAME}`, description } });

const routes = [
  { path: '/', component: Home },
  { path: '/vehicles', component: () => import('./pages/Fleet.vue'), meta: { title: `Our Fleet | ${NAME}`, description: 'A Mercedes Vito for up to 8 passengers and a Skoda Scala for up to 4, with a professional driver on Paros.' } },
  { path: '/booking', component: () => import('./pages/Book.vue'), meta: { title: `Book a Transfer | ${NAME}`, description: 'Request a private transfer or island tour on Paros. Choose your route and a time that suits you.', bare: true } },
  { path: '/services/:service', redirect: '/services' },
  { path: '/tours/:id', component: () => import('./pages/TourDetail.vue') },
  section('contact', 'Contact Us'),
  section('tours', 'Tours in Paros', 'Five private tours of Paros: history, beaches, half day, full day, or a route you design yourself.'),
  section('fleet', 'Our Fleet'),
  section('services', 'Transfer Services', 'Airport, port and hotel transfers, island tours, weddings and hourly hire on Paros, with prices.'),
  section('about', 'About Us'),
  section('reviews', 'Customer Reviews'),
  { path: '/:notFound(.*)', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved;
    const el = to.hash || to.meta.scrollTo;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !from.matched.length;
    if (el) return { el, top: 56, behavior: calm ? 'auto' : 'smooth' };
    return { top: 0 };
  },
});

const setMeta = (selector, value) => document.querySelector(selector)?.setAttribute('content', value);

router.afterEach((to) => {
  const tour = to.params.id && TOUR_NAMES[to.params.id];
  const title = tour ? `${tour} of Paros | ${NAME}` : to.meta.title || DEFAULT_TITLE;
  const description = tour ? `${tour} on Paros with a private driver: route, stops, times and booking.` : to.meta.description || DEFAULT_DESC;
  document.title = title;
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
});

export default router;
