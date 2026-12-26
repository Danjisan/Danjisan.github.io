import SceneIcon from "./SceneIcon";

export default function SceneNext({ label = "Mai departe", onClick }: { label?: string; onClick: () => void }) {
  return (
    <button type="button" className="scene-next" onClick={onClick}>
      {label} <SceneIcon name="arrow" />
    </button>
  );
}
