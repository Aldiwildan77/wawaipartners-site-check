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
          {/* 1. Wider pre-blur — wider alpha gradient = more room for anti-aliasing after sharpening.
               stdDeviation 1.2 (vs 0.4) gives ~1px visible AA zone at 1× (Windows) instead of ~0.1px. */}
          <feGaussianBlur
            in='SourceGraphic'
            stdDeviation='1.2'
            result='blurred'
          />

          {/* 2. Low-frequency noise — long wavelengths = smooth hand-like curves, not grainy */}
          <feTurbulence
            type='fractalNoise'
            baseFrequency='0.010 0.025'
            numOctaves='2'
            seed='7'
            result='noise'
          />

          {/* 3. Displace the softened source — scale raised to 4 to compensate for wider blur */}
          <feDisplacementMap
            in='blurred'
            in2='noise'
            scale='4'
            xChannelSelector='R'
            yChannelSelector='G'
            result='displaced'
          />

          {/* 4. Gentle alpha sharpening — slope 3 (vs 8) leaves ~1px AA transition at 1× DPI.
               On Mac Retina (2×) it is ~0.5px — still crisp. On Windows (1×) it looks smooth. */}
          <feComponentTransfer in='displaced'>
            <feFuncA type='linear' slope='3' intercept='-1' />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}
