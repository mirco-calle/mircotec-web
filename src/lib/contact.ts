import { SITE } from '../config/site';

export const whatsappUrl = (message: string): string =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;

export const telUrl = `tel:${SITE.phone}`;
export const mailtoUrl = `mailto:${SITE.email}`;
