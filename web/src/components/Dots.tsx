/** Dots that appear one by one and start over, so a waiting screen is seen to be alive. */
export const Dots = () => (
  <span aria-hidden="true" className="inline-block text-left">
    {[0, 1, 2].map((i) => (
      <span key={i} style={{ animation: `dot-${i + 1} 1.6s step-end infinite` }}>
        .
      </span>
    ))}
  </span>
)
