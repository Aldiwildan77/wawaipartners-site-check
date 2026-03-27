/**
 * Injects SVG filter definitions used by the `.handy-border` CSS class.
 * Must be rendered once at the app root so `url(#handy-border-filter)` resolves globally.
 */
export function HandyBorderFilter() {
  return (
    <svg
      width='0'
      height='0'
      aria-hidden='true'
      style={{
        position: 'absolute',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter
          id='handy-border-filter'
          x='-5%'
          y='-20%'
          width='110%'
          height='140%'
        >
          <feTurbulence
            type='fractalNoise'
            baseFrequency='0.018 0.06'
            numOctaves='3'
            seed='7'
            result='noise'
          />
          <feDisplacementMap
            in='SourceGraphic'
            in2='noise'
            scale='3'
            xChannelSelector='R'
            yChannelSelector='G'
          />
        </filter>
      </defs>
    </svg>
  );
}
