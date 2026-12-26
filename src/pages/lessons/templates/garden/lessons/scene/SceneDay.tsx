/** Ziua, mare, cât trece timpul: atunci dispare tot textul. */
export default function SceneDay({ day }: { day: number }) {
  return (
    <p className="scene-day-big">
      Ziua <strong>{day}</strong>
    </p>
  );
}
