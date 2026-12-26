import { ShieldCheck, Stethoscope } from 'lucide-react';

const GRADIENTS = [
  'from-sky-600 to-teal-500',
  'from-teal-600 to-emerald-500',
  'from-indigo-600 to-sky-500',
  'from-cyan-600 to-blue-500',
];

const DOCTOR_PORTRAITS = [
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=240&q=80',
];

const STAFF_PORTRAITS = [
  'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1551601651-2a8555f1a136?auto=format&fit=crop&w=240&q=80',
];

function getInitials(name = '') {
  const cleaned = String(name)
    .replace(/^dr\.?\s+/i, '')
    .trim();
  if (!cleaned) return 'MD';
  const parts = cleaned.split(/[\s_]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function AvatarBadge({ name, variant = 'doctor', size = 'md', imageUrl = '' }) {
  const initials = getInitials(name);
  const hash = initials.charCodeAt(0) + (initials.charCodeAt(1) || 0);
  const gradient = GRADIENTS[hash % GRADIENTS.length];
  const portraits = variant === 'doctor' ? DOCTOR_PORTRAITS : STAFF_PORTRAITS;
  const portraitUrl = imageUrl || portraits[hash % portraits.length];
  const sizeClass = size === 'sm' ? 'w-9 h-9 text-xs' : 'w-12 h-12 text-sm';
  const BadgeIcon = variant === 'doctor' ? Stethoscope : ShieldCheck;

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${sizeClass} relative overflow-hidden rounded-full bg-gradient-to-br ${gradient} text-white font-bold flex items-center justify-center ring-2 ring-white shadow-sm`}
      >
        <span>{initials}</span>
        <img
          src={portraitUrl}
          alt={name || 'Medical staff'}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      </div>
      <span
        className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center shadow-2xs ${
          variant === 'doctor' ? 'bg-teal-600 text-white' : 'bg-sky-600 text-white'
        }`}
      >
        <BadgeIcon className="w-2.5 h-2.5" />
      </span>
    </div>
  );
}
