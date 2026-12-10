import Svg, { Circle, Path } from 'react-native-svg';

type P = { size?: number; color?: string };
const base = (size: number, color: string) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color,
  strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
});

export const NearIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Circle cx={12} cy={12} r={2} /><Circle cx={12} cy={12} r={6} /><Circle cx={12} cy={12} r={10} /></Svg>
);
export const MapIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><Path d="M9 4v14M15 6v14" /></Svg>
);
export const MusicIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Path d="M9 18V5l12-2v13" /><Circle cx={6} cy={18} r={3} /><Circle cx={18} cy={16} r={3} /></Svg>
);
export const VenueIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Path d="M4 21V8l8-5 8 5v13" /><Path d="M9 21v-6h6v6" /></Svg>
);
export const SunIcon = ({ size = 20, color = '#000' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Circle cx={12} cy={12} r={4} /><Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>
);
export const MoonIcon = ({ size = 20, color = '#000' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>
);
export const SearchIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Circle cx={11} cy={11} r={7} /><Path d="m20 20-3.5-3.5" /></Svg>
);
export const LocateIcon = ({ size = 14, color = '#000' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M21 3 3 10.5l7.5 2.9L13.5 21z" /></Svg>
);
export const CrosshairIcon = ({ size = 20, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Circle cx={12} cy={12} r={7} /><Circle cx={12} cy={12} r={2.5} fill={color} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></Svg>
);
export const BackIcon = ({ size = 20, color = '#1C1C1E' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.4}><Path d="M15 18l-6-6 6-6" /></Svg>
);
export const ShareIcon = ({ size = 20, color = '#1C1C1E' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M12 3v13M7 8l5-5 5 5" /><Path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></Svg>
);
export const CalendarIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4" /></Svg>
);
export const TrainIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M7 3h10a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM5 10h14M8 21l2-4M16 21l-2-4" /></Svg>
);
export const PriceIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><Circle cx={8} cy={8} r={1.5} fill={color} /></Svg>
);
export const PersonIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Circle cx={12} cy={8} r={4} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></Svg>
);
export const TicketIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z" /></Svg>
);
export const ExternalIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.4}><Path d="M7 17 17 7M9 7h8v8" /></Svg>
);
export const ExpandIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></Svg>
);
