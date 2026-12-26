import { Link } from 'react-router-dom';
import { Clock, HeartPulse, Mail, MapPin, Phone } from 'lucide-react';

const OTHER_LINKS = [
  'Terms and Conditions',
  'FAQ',
  'Feedback',
  'Privacy Policy',
  'User Consent',
];

const ABOUT_LINKS = [
  'The Company',
  'Investor Relations',
  'Partners',
  'Awards',
  'Careers',
];

export default function PublicFooter() {
  return (
    <footer className="bg-gradient-to-r from-slate-900 via-teal-900 to-sky-900 text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Column 1: CarePulse HMS logo, hotline/email, operating hours, and address */}
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 flex items-center justify-center shadow-md shadow-teal-950/40">
                <HeartPulse className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">CarePulse HMS</span>
            </div>
            <div className="space-y-2 pt-1 text-xs text-teal-100/90">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>Hotline: +94 11 234 5678</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>care@carepulse.lk</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>24/7 Emergency &bull; OPD 7:00 AM &ndash; 10:00 PM</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>No. 45 Ward Place, Colombo 07, Sri Lanka</span>
              </div>
            </div>
          </div>

          {/* Column 2: Other */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-200 mb-3">
              Other
            </h3>
            <ul className="space-y-2 text-sm text-teal-50/90">
              {OTHER_LINKS.map((label) => (
                <li key={label}>
                  <Link to="/login" className="hover:text-white transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: About */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-200 mb-3">
              About
            </h3>
            <ul className="space-y-2 text-sm text-teal-50/90">
              {ABOUT_LINKS.map((label) => (
                <li key={label}>
                  <Link to="/" className="hover:text-white transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-teal-100/75">
          <span>&copy; {new Date().getFullYear()} CarePulse HMS. All rights reserved.</span>
          <span>Secure Healthcare Access</span>
        </div>
      </div>
    </footer>
  );
}
