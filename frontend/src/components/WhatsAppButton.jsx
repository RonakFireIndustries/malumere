import { clinic } from '@/data';
import Icon from './Icon';

export default function WhatsAppButton() {
  const number = clinic.whatsapp?.replace(/\D/g, '');
  if (!number) return null;
  const href = `https://wa.me/91${number}`;

  return (
    <a
      className="whatsapp-fab"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      title="Chat on WhatsApp"
    >
      <Icon name="whatsapp" size={28} />
      <span className="visually-hidden">Chat on WhatsApp</span>
    </a>
  );
}
