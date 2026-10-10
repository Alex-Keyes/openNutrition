// The openNutrition mark: same palette and blocky geometry as openGym's dumbbell mark, drawn
// as an apple: a round body, a stem and one leaf.
export function Mark({ size = 40, rounded = true }: { size?: number; rounded?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="openNutrition">
      {rounded && <rect width="512" height="512" rx="114" fill="#0c0e12" />}
      <g fill="#a3e635">
        <path d="M256 168c-30-22-74-26-108-4-44 28-56 90-36 150 20 60 64 110 104 110 16 0 26-8 40-8s24 8 40 8c40 0 84-50 104-110 20-60 8-122-36-150-34-22-78-18-108 4Z" />
        <rect x="244" y="96" width="24" height="76" rx="6" />
        <path d="M276 132c18-38 58-52 96-44-8 38-44 64-96 60Z" />
      </g>
    </svg>
  )
}
