import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Polygon, Rect, Stop, G } from 'react-native-svg';

export type CivicaLogoLayer = 'all' | 'crescent' | 'temple';

interface CivicaLogoProps {
  size?: number;
  layer?: CivicaLogoLayer;
  monochromeColor?: string;
}

export const CivicaLogo: React.FC<CivicaLogoProps> = ({
  size = 40,
  layer = 'all',
  monochromeColor,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const greenFill = monochromeColor || `url(#${uid}-cmGreen)`;
  const redFill = monochromeColor || `url(#${uid}-cmRed)`;
  const yellowFill = monochromeColor || `url(#${uid}-cmYellow)`;
  const blueFill = monochromeColor || `url(#${uid}-civicaBlue)`;

  const showCrescent = layer === 'all' || layer === 'crescent';
  const showTemple = layer === 'all' || layer === 'temple';

  return (
    <Svg width={size} height={size} viewBox="0 0 500 500">
      {!monochromeColor && (
        <Defs>
          <LinearGradient id={`${uid}-cmGreen`} x1="0%" y1="100%" x2="50%" y2="0%">
            <Stop offset="0%" stopColor="#006a35" />
            <Stop offset="100%" stopColor="#009647" />
          </LinearGradient>
          <LinearGradient id={`${uid}-cmRed`} x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#cf1126" />
            <Stop offset="100%" stopColor="#e22134" />
          </LinearGradient>
          <LinearGradient id={`${uid}-cmYellow`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#fcd116" />
            <Stop offset="100%" stopColor="#f8a51d" />
          </LinearGradient>
          <LinearGradient id={`${uid}-civicaBlue`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#0e2b5c" />
            <Stop offset="100%" stopColor="#07193b" />
          </LinearGradient>
        </Defs>
      )}

      {showCrescent && (
        <G>
          <Path
            d="M 115 340 C 45 270, 50 150, 140 75 C 185 40, 245 35, 275 45 C 220 70, 155 125, 145 205 C 138 255, 158 305, 185 340 C 155 343, 132 342, 115 340 Z"
            fill={greenFill}
          />
          <Path
            d="M 275 45 C 345 55, 410 105, 425 180 C 380 135, 315 115, 255 125 C 200 135, 165 170, 145 205 C 155 125, 220 70, 275 45 Z"
            fill={redFill}
          />
          <Polygon
            points="315,80 322,98 341,98 326,110 332,128 315,116 298,128 304,110 289,98 308,98"
            fill={yellowFill}
          />
          <Path
            d="M 75 305 C 60 355, 95 415, 160 435 C 235 455, 315 420, 360 380 C 295 405, 215 405, 155 375 C 115 355, 90 325, 75 305 Z"
            fill={yellowFill}
          />
          <Path
            d="M 85 370 C 135 430, 225 465, 315 435 C 245 450, 165 425, 120 385 C 102 372, 92 362, 85 370 Z"
            fill={blueFill}
          />
        </G>
      )}

      {showTemple && (
        <G fill={blueFill}>
          <Polygon points="275,150 155,215 395,215" />
          <Rect x="165" y="222" width="220" height="15" rx="3" />
          <Rect x="180" y="244" width="22" height="95" rx="4" />
          <Rect x="175" y="240" width="32" height="6" rx="2" />
          <Rect x="175" y="336" width="32" height="6" rx="2" />
          <Rect x="230" y="244" width="22" height="95" rx="4" />
          <Rect x="225" y="240" width="32" height="6" rx="2" />
          <Rect x="225" y="336" width="32" height="6" rx="2" />
          <Rect x="280" y="244" width="22" height="95" rx="4" />
          <Rect x="275" y="240" width="32" height="6" rx="2" />
          <Rect x="275" y="336" width="32" height="6" rx="2" />
          <Rect x="330" y="244" width="22" height="95" rx="4" />
          <Rect x="325" y="240" width="32" height="6" rx="2" />
          <Rect x="325" y="336" width="32" height="6" rx="2" />
          <Rect x="160" y="344" width="230" height="15" rx="3" />
          <Rect x="145" y="362" width="260" height="18" rx="4" />
        </G>
      )}
    </Svg>
  );
};

