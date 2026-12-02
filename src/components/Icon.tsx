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
export const SearchIcon = ({ size = 24, color = '#000' }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Circle cx={11} cy={11} r={7} /><Path d="m20 20-3.5-3.5" /></Svg>
);
export const LocateIcon = ({ size = 14, color = '#000' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}><Path d="M21 3 3 10.5l7.5 2.9L13.5 21z" /></Svg>
);
export const CrosshairIcon = ({ size = 20, color = '#000' }: P) => (
  <Svg {...base(size, color)}><Circle cx={12} cy={12} r={7} /><Circle cx={12} cy={12} r={2.5} fill={color} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></Svg>
);
