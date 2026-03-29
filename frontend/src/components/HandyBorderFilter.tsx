/**
 * Injects SVG filter definitions used by the `.handy-border` CSS class.
 * Must be rendered once at the app root so `url(#handy-border-filter)` resolves globally.
 *
 * Pipeline: blur → displace → sharpen
 *   1. Pre-blur converts hard pixel edges into smooth alpha gradients.
 *   2. Displacement moves those gradients — no hard pixel scatter, no fringe.
 *   3. Alpha sharpening snaps the gradient back to a clean hard edge at the
 *      new (wobbly) position. Result: crisp vector-quality edges with natural wobble.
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
          x='-20%'
          y='-20%'
          width='140%'
          height='140%'
          colorInterpolationFilters='sRGB'
        >
          {/* 1. Soften edges — turns hard pixel edge into a smooth gradient for clean displacement */}
          <feGaussianBlur
            in='SourceGraphic'
            stdDeviation='0.4'
            result='blurred'
          />

          {/* 2. Low-frequency noise — long wavelengths = smooth hand-like curves, not grainy */}
          <feTurbulence
            type='fractalNoise'
            baseFrequency='0.012 0.028'
            numOctaves='2'
            seed='7'
            result='noise'
          />

          {/* 3. Displace the softened source — gradients move cleanly, no pixel scatter */}
          <feDisplacementMap
            in='blurred'
            in2='noise'
            scale='3.5'
            xChannelSelector='R'
            yChannelSelector='G'
            result='displaced'
          />

          {/* 4. Sharpen alpha — removes semi-transparent fringe, restores clean hard edge */}
          <feComponentTransfer in='displaced'>
            <feFuncA type='linear' slope='8' intercept='-2' />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}
