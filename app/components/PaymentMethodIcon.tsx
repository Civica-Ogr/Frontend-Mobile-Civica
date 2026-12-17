import React from 'react';
import Svg, {
  Circle,
  Ellipse,
  G,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { ModePaiement } from '../types';

interface PaymentMethodIconProps {
  mode: ModePaiement | string;
  size?: number;
}

export const PaymentMethodIcon: React.FC<PaymentMethodIconProps> = ({
  mode,
  size = 40,
}) => {
  const normalized = (mode || '').toUpperCase();

  // MTN Mobile Money (MOMO)
  if (normalized === 'MOMO' || normalized === 'MTN_MOMO') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill="#FFCC00"
          stroke="#EAB308"
          strokeWidth="2"
        />
        <Path
          d="M47 13C50 13 52 15 52 18"
          stroke="#004F71"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M47 9C52.5 9 56 12.5 56 18"
          stroke="#004F71"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <Ellipse cx="32" cy="24.5" rx="20" ry="10.5" fill="#004F71" />
        <SvgText
          x="32"
          y="28.5"
          textAnchor="middle"
          fill="#FFCC00"
          fontSize="12.5"
          fontWeight="900"
          letterSpacing="0.8"
        >
          MTN
        </SvgText>
        <SvgText
          x="32"
          y="48"
          textAnchor="middle"
          fill="#004F71"
          fontSize="13.5"
          fontWeight="900"
        >
          MoMo
        </SvgText>
        <Rect x="18" y="52" width="28" height="3" rx="1.5" fill="#E11D48" />
      </Svg>
    );
  }

  // Orange Money (OM)
  if (normalized === 'OM' || normalized === 'ORANGE_MONEY') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill="#111827"
          stroke="#374151"
          strokeWidth="2"
        />
        <Path
          d="M2 16C2 8.268 8.268 2 16 2H46L28 32H2V16Z"
          fill="#FF7900"
        />
        <Path
          d="M15 24C19 16 29 14 39 18L42 13L50 23L37 26L39.5 21.8C31 18.8 23 20.5 19.5 26.5L15 24Z"
          fill="#FFFFFF"
        />
        <Path
          d="M49 38C45 46 35 48 25 44L22 49L14 39L27 36L24.5 40.2C33 43.2 41 41.5 44.5 35.5L49 38Z"
          fill="#FF7900"
        />
        <Rect x="44" y="45" width="11" height="11" rx="2.5" fill="#FF7900" />
        <SvgText
          x="49.5"
          y="53"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="6.5"
          fontWeight="900"
        >
          OM
        </SvgText>
      </Svg>
    );
  }

  // Carte Bancaire (Visa / Mastercard / GIMAC)
  if (normalized === 'CARTE_BANCAIRE') {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill="#EFF6FF"
          stroke="#BFDBFE"
          strokeWidth="2"
        />
        <Rect x="7" y="15" width="50" height="34" rx="6" fill="#0E2B5C" />
        <Path d="M7 23H57V29H7V23Z" fill="#1D4ED8" opacity="0.7" />
        <Rect x="13" y="25" width="11" height="8.5" rx="2" fill="#FCD116" />
        <Path
          d="M18.5 25V33.5M13 29.25H24"
          stroke="#B45309"
          strokeWidth="0.9"
          fill="none"
        />
        <Path
          d="M44 22C46 23.5 46 26.5 44 28M47.5 20.5C50.5 23 50.5 27 47.5 29.5"
          stroke="#DBEAFE"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        <Rect x="13" y="38.5" width="18" height="3" rx="1.5" fill="#93C5FD" />
        <Circle cx="42" cy="40" r="5" fill="#EB001B" />
        <Circle cx="48" cy="40" r="5" fill="#F79E1B" opacity="0.92" />
      </Svg>
    );
  }

  // Compte Bancaire / Virement RIB-IBAN (ou Guichet Trésor legacy)
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="#ECFDF5"
        stroke="#A7F3D0"
        strokeWidth="2"
      />
      <G>
        <Polygon points="32,12 12,23 52,23" fill="#0E2B5C" />
        <Rect x="11" y="24" width="42" height="3.5" rx="1.5" fill="#1D4ED8" />
        <Rect x="16" y="29" width="5.5" height="14" rx="1.5" fill="#0E2B5C" />
        <Rect x="29.25" y="29" width="5.5" height="14" rx="1.5" fill="#0E2B5C" />
        <Rect x="42.5" y="29" width="5.5" height="14" rx="1.5" fill="#0E2B5C" />
        <Rect x="11" y="44.5" width="42" height="4.5" rx="1.5" fill="#0E2B5C" />
      </G>
      <Circle
        cx="48"
        cy="48"
        r="10"
        fill="#059669"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      <Path
        d="M44 46.5H51.5M51.5 46.5L49 44M52 49.5H44.5M44.5 49.5L47 52"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};
